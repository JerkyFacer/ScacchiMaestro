/*
 * Scacchi Maestro — nucleo del gioco.
 * Contiene: rappresentazione della scacchiera (0x88), generazione delle mosse legali,
 * notazione SAN/FEN/PGN, valutazione della posizione e ricerca alpha-beta.
 * Il file è scritto come una funzione "fabbrica" (ChessCore) così può essere usato
 * sia nella pagina sia dentro un Web Worker (vedi engine.js).
 */
function ChessCore() {
  'use strict';

  // ---------------------------------------------------------------- costanti
  const WHITE = 0, BLACK = 8;
  const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6;
  const F_CAP = 1, F_EP = 2, F_CASTLE = 4, F_DOUBLE = 8;
  const N_OFF = [33, 31, 18, 14, -33, -31, -18, -14];
  const B_OFF = [17, 15, -17, -15];
  const R_OFF = [16, -16, 1, -1];
  const K_OFF = [17, 16, 15, 1, -1, -15, -16, -17];
  const PIECE_CHARS = ' PNBRQK  pnbrqk';
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const VALUE = [0, 100, 320, 330, 500, 900, 20000];
  const INF = 32000, MATE = 30000, MAXPLY = 100;

  function sqName(sq) { return 'abcdefgh'[sq & 7] + ((sq >> 4) + 1); }
  function sqFromName(n) { return (n.charCodeAt(1) - 49) * 16 + (n.charCodeAt(0) - 97); }
  function mFrom(m) { return m & 127; }
  function mTo(m) { return (m >> 7) & 127; }
  function mPromo(m) { return (m >> 14) & 7; }
  function mFlags(m) { return m >>> 17; }
  function encode(from, to, promo, flags) { return from | (to << 7) | (promo << 14) | (flags << 17); }

  // ---------------------------------------------------------------- zobrist
  let seed = 0x2545F491;
  function rnd() { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; }
  const ZP_LO = new Int32Array(16 * 128), ZP_HI = new Int32Array(16 * 128);
  for (let i = 0; i < 16 * 128; i++) { ZP_LO[i] = rnd(); ZP_HI[i] = rnd(); }
  const ZC_LO = new Int32Array(16), ZC_HI = new Int32Array(16);
  for (let i = 0; i < 16; i++) { ZC_LO[i] = rnd(); ZC_HI[i] = rnd(); }
  const ZE_LO = new Int32Array(8), ZE_HI = new Int32Array(8);
  for (let i = 0; i < 8; i++) { ZE_LO[i] = rnd(); ZE_HI[i] = rnd(); }
  const ZS_LO = rnd(), ZS_HI = rnd();

  // maschere dei diritti di arrocco: 1=K 2=Q 4=k 8=q
  const CM = new Int8Array(128).fill(15);
  CM[0] = 15 & ~2; CM[7] = 15 & ~1; CM[4] = 15 & ~3;
  CM[112] = 15 & ~8; CM[119] = 15 & ~4; CM[116] = 15 & ~12;

  // ---------------------------------------------------------------- posizione
  function Position(fen) {
    this.b = new Int8Array(128);
    this.kings = [0, 0];
    const S = 1024;
    this.uM = new Int32Array(S); this.uCp = new Int8Array(S); this.uCa = new Int8Array(S);
    this.uEp = new Int16Array(S); this.uHa = new Int16Array(S); this.uLo = new Int32Array(S); this.uHi = new Int32Array(S);
    this.hl = new Int32Array(S); this.hh = new Int32Array(S);
    this.load(fen || START_FEN);
  }

  const P = Position.prototype;

  P.load = function (fen) {
    const parts = fen.trim().split(/\s+/);
    if (parts.length < 4) throw new Error('FEN non valida');
    const b = this.b; b.fill(0);
    const rows = parts[0].split('/');
    if (rows.length !== 8) throw new Error('FEN non valida: servono 8 traverse');
    let kc = [0, 0];
    for (let r = 0; r < 8; r++) {
      let f = 0;
      for (const ch of rows[r]) {
        if (ch >= '1' && ch <= '8') { f += +ch; continue; }
        const idx = PIECE_CHARS.indexOf(ch);
        if (idx <= 0 || ch === ' ') throw new Error('FEN non valida: pezzo "' + ch + '"');
        if (f > 7) throw new Error('FEN non valida: traversa troppo lunga');
        const sq = (7 - r) * 16 + f;
        b[sq] = idx;
        if ((idx & 7) === KING) { this.kings[idx >> 3] = sq; kc[idx >> 3]++; }
        f++;
      }
      if (f !== 8) throw new Error('FEN non valida: traversa ' + (8 - r));
    }
    if (kc[0] !== 1 || kc[1] !== 1) throw new Error('FEN non valida: serve un re per parte');
    this.turn = parts[1] === 'b' ? BLACK : WHITE;
    let c = 0;
    if (parts[2].indexOf('K') >= 0 && b[4] === KING && b[7] === ROOK) c |= 1;
    if (parts[2].indexOf('Q') >= 0 && b[4] === KING && b[0] === ROOK) c |= 2;
    if (parts[2].indexOf('k') >= 0 && b[116] === (KING | 8) && b[119] === (ROOK | 8)) c |= 4;
    if (parts[2].indexOf('q') >= 0 && b[116] === (KING | 8) && b[112] === (ROOK | 8)) c |= 8;
    this.castle = c;
    this.ep = parts[3] && parts[3] !== '-' ? sqFromName(parts[3]) : -1;
    this.half = parts[4] ? parseInt(parts[4], 10) || 0 : 0;
    this.full = parts[5] ? parseInt(parts[5], 10) || 1 : 1;
    this.sp = 0;
    this.computeHash();
    this.hn = 0;
    this.hl[0] = this.lo; this.hh[0] = this.hi; this.hn = 1;
    if (this.inCheck(this.turn ^ 8)) throw new Error('FEN non valida: il re di chi non muove è sotto scacco');
  };

  P.epHashable = function () {
    const ep = this.ep; if (ep < 0) return false;
    const b = this.b;
    if (this.turn === WHITE) {
      return (!((ep - 15) & 0x88) && b[ep - 15] === PAWN) || (!((ep - 17) & 0x88) && b[ep - 17] === PAWN);
    }
    return (!((ep + 15) & 0x88) && b[ep + 15] === (PAWN | 8)) || (!((ep + 17) & 0x88) && b[ep + 17] === (PAWN | 8));
  };

  P.computeHash = function () {
    let lo = 0, hi = 0;
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) continue;
      const p = this.b[sq];
      if (p) { lo ^= ZP_LO[p * 128 + sq]; hi ^= ZP_HI[p * 128 + sq]; }
    }
    lo ^= ZC_LO[this.castle]; hi ^= ZC_HI[this.castle];
    if (this.epHashable()) { lo ^= ZE_LO[this.ep & 7]; hi ^= ZE_HI[this.ep & 7]; }
    if (this.turn === BLACK) { lo ^= ZS_LO; hi ^= ZS_HI; }
    this.lo = lo; this.hi = hi;
  };

  P.fen = function () {
    let s = '';
    for (let r = 7; r >= 0; r--) {
      let empty = 0;
      for (let f = 0; f < 8; f++) {
        const p = this.b[r * 16 + f];
        if (!p) { empty++; continue; }
        if (empty) { s += empty; empty = 0; }
        s += PIECE_CHARS[p];
      }
      if (empty) s += empty;
      if (r) s += '/';
    }
    let c = '';
    if (this.castle & 1) c += 'K'; if (this.castle & 2) c += 'Q';
    if (this.castle & 4) c += 'k'; if (this.castle & 8) c += 'q';
    return s + ' ' + (this.turn ? 'b' : 'w') + ' ' + (c || '-') + ' ' +
      (this.ep >= 0 ? sqName(this.ep) : '-') + ' ' + this.half + ' ' + this.full;
  };

  P.key = function () { return this.fen().split(' ').slice(0, 4).join(' '); };

  P.clone = function () {
    const p = new Position(this.fen());
    return p;
  };

  // la casa sq è attaccata dal colore "by"?
  P.attacked = function (sq, by) {
    const b = this.b;
    let s;
    if (by === WHITE) {
      s = sq - 15; if (!(s & 0x88) && b[s] === PAWN) return true;
      s = sq - 17; if (!(s & 0x88) && b[s] === PAWN) return true;
    } else {
      s = sq + 15; if (!(s & 0x88) && b[s] === (PAWN | 8)) return true;
      s = sq + 17; if (!(s & 0x88) && b[s] === (PAWN | 8)) return true;
    }
    const kn = KNIGHT | by, kg = KING | by, bi = BISHOP | by, ro = ROOK | by, qu = QUEEN | by;
    for (let i = 0; i < 8; i++) {
      s = sq + N_OFF[i]; if (!(s & 0x88) && b[s] === kn) return true;
      s = sq + K_OFF[i]; if (!(s & 0x88) && b[s] === kg) return true;
    }
    for (let i = 0; i < 4; i++) {
      let o = B_OFF[i]; s = sq + o;
      while (!(s & 0x88)) { const p = b[s]; if (p) { if (p === bi || p === qu) return true; break; } s += o; }
      o = R_OFF[i]; s = sq + o;
      while (!(s & 0x88)) { const p = b[s]; if (p) { if (p === ro || p === qu) return true; break; } s += o; }
    }
    return false;
  };

  // elenco delle case da cui il colore "by" attacca sq
  P.attackers = function (sq, by) {
    const b = this.b, out = [];
    let s;
    const pd = by === WHITE ? [-15, -17] : [15, 17];
    for (const d of pd) { s = sq + d; if (!(s & 0x88) && b[s] === (PAWN | by)) out.push(s); }
    for (let i = 0; i < 8; i++) {
      s = sq + N_OFF[i]; if (!(s & 0x88) && b[s] === (KNIGHT | by)) out.push(s);
      s = sq + K_OFF[i]; if (!(s & 0x88) && b[s] === (KING | by)) out.push(s);
    }
    for (let i = 0; i < 4; i++) {
      let o = B_OFF[i]; s = sq + o;
      while (!(s & 0x88)) { const p = b[s]; if (p) { if (p === (BISHOP | by) || p === (QUEEN | by)) out.push(s); break; } s += o; }
      o = R_OFF[i]; s = sq + o;
      while (!(s & 0x88)) { const p = b[s]; if (p) { if (p === (ROOK | by) || p === (QUEEN | by)) out.push(s); break; } s += o; }
    }
    return out;
  };

  // case attaccate dal pezzo che sta in sq (indipendentemente da chi muove)
  P.attacksFrom = function (sq) {
    const b = this.b, p = b[sq], out = [];
    if (!p) return out;
    const t = p & 7, c = p & 8;
    if (t === PAWN) {
      const ds = c === WHITE ? [15, 17] : [-15, -17];
      for (const d of ds) if (!((sq + d) & 0x88)) out.push(sq + d);
    } else if (t === KNIGHT || t === KING) {
      const offs = t === KNIGHT ? N_OFF : K_OFF;
      for (const o of offs) if (!((sq + o) & 0x88)) out.push(sq + o);
    } else {
      const offs = t === BISHOP ? B_OFF : t === ROOK ? R_OFF : K_OFF;
      for (const o of offs) {
        let s = sq + o;
        while (!(s & 0x88)) { out.push(s); if (b[s]) break; s += o; }
      }
    }
    return out;
  };

  P.inCheck = function (color) { return this.attacked(this.kings[color >> 3], color ^ 8); };

  P.gen = function (list, capsOnly) {
    const b = this.b, us = this.turn;
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const pc = b[sq];
      if (!pc || (pc & 8) !== us) continue;
      const t = pc & 7;
      if (t === PAWN) {
        const dir = us === WHITE ? 16 : -16;
        const r = sq >> 4;
        const lastR = us === WHITE ? 6 : 1;
        const startR = us === WHITE ? 1 : 6;
        let to = sq + dir;
        if (!b[to]) {
          if (r === lastR) {
            list.push(encode(sq, to, QUEEN, 0));
            if (!capsOnly) { list.push(encode(sq, to, KNIGHT, 0)); list.push(encode(sq, to, ROOK, 0)); list.push(encode(sq, to, BISHOP, 0)); }
          } else if (!capsOnly) {
            list.push(encode(sq, to, 0, 0));
            if (r === startR && !b[to + dir]) list.push(encode(sq, to + dir, 0, F_DOUBLE));
          }
        }
        for (let k = -1; k <= 1; k += 2) {
          to = sq + dir + k;
          if (to & 0x88) continue;
          const tp = b[to];
          if (tp && (tp & 8) !== us) {
            if (r === lastR) {
              list.push(encode(sq, to, QUEEN, F_CAP));
              if (!capsOnly) { list.push(encode(sq, to, KNIGHT, F_CAP)); list.push(encode(sq, to, ROOK, F_CAP)); list.push(encode(sq, to, BISHOP, F_CAP)); }
            } else list.push(encode(sq, to, 0, F_CAP));
          } else if (to === this.ep && !tp) {
            list.push(encode(sq, to, 0, F_CAP | F_EP));
          }
        }
      } else if (t === KNIGHT || t === KING) {
        const offs = t === KNIGHT ? N_OFF : K_OFF;
        for (let i = 0; i < 8; i++) {
          const to = sq + offs[i];
          if (to & 0x88) continue;
          const tp = b[to];
          if (!tp) { if (!capsOnly) list.push(encode(sq, to, 0, 0)); }
          else if ((tp & 8) !== us) list.push(encode(sq, to, 0, F_CAP));
        }
        if (t === KING && !capsOnly) {
          const them = us ^ 8;
          if (us === WHITE && sq === 4) {
            if ((this.castle & 1) && !b[5] && !b[6] && b[7] === ROOK && !this.attacked(4, them) && !this.attacked(5, them) && !this.attacked(6, them)) list.push(encode(4, 6, 0, F_CASTLE));
            if ((this.castle & 2) && !b[3] && !b[2] && !b[1] && b[0] === ROOK && !this.attacked(4, them) && !this.attacked(3, them) && !this.attacked(2, them)) list.push(encode(4, 2, 0, F_CASTLE));
          } else if (us === BLACK && sq === 116) {
            if ((this.castle & 4) && !b[117] && !b[118] && b[119] === (ROOK | 8) && !this.attacked(116, them) && !this.attacked(117, them) && !this.attacked(118, them)) list.push(encode(116, 118, 0, F_CASTLE));
            if ((this.castle & 8) && !b[115] && !b[114] && !b[113] && b[112] === (ROOK | 8) && !this.attacked(116, them) && !this.attacked(115, them) && !this.attacked(114, them)) list.push(encode(116, 114, 0, F_CASTLE));
          }
        }
      } else {
        const offs = t === BISHOP ? B_OFF : t === ROOK ? R_OFF : K_OFF;
        for (let i = 0; i < offs.length; i++) {
          const o = offs[i];
          let to = sq + o;
          while (!(to & 0x88)) {
            const tp = b[to];
            if (!tp) { if (!capsOnly) list.push(encode(sq, to, 0, 0)); }
            else { if ((tp & 8) !== us) list.push(encode(sq, to, 0, F_CAP)); break; }
            to += o;
          }
        }
      }
    }
    return list;
  };

  P.make = function (m) {
    const b = this.b, from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, fl = m >>> 17;
    const pc = b[from], us = this.turn;
    const sp = this.sp++;
    this.uM[sp] = m; this.uCa[sp] = this.castle; this.uEp[sp] = this.ep; this.uHa[sp] = this.half;
    this.uLo[sp] = this.lo; this.uHi[sp] = this.hi;
    let lo = this.lo, hi = this.hi;
    if (this.epHashable()) { lo ^= ZE_LO[this.ep & 7]; hi ^= ZE_HI[this.ep & 7]; }
    lo ^= ZC_LO[this.castle]; hi ^= ZC_HI[this.castle];
    let cap;
    if (fl & F_EP) {
      const cs = to + (us === WHITE ? -16 : 16);
      cap = b[cs]; b[cs] = 0;
      lo ^= ZP_LO[cap * 128 + cs]; hi ^= ZP_HI[cap * 128 + cs];
    } else {
      cap = b[to];
      if (cap) { lo ^= ZP_LO[cap * 128 + to]; hi ^= ZP_HI[cap * 128 + to]; }
    }
    this.uCp[sp] = cap;
    lo ^= ZP_LO[pc * 128 + from]; hi ^= ZP_HI[pc * 128 + from];
    b[from] = 0;
    const np = promo ? (promo | us) : pc;
    b[to] = np;
    lo ^= ZP_LO[np * 128 + to]; hi ^= ZP_HI[np * 128 + to];
    if ((pc & 7) === KING) {
      this.kings[us >> 3] = to;
      if (fl & F_CASTLE) {
        let rf, rt;
        if (to === from + 2) { rf = from + 3; rt = from + 1; } else { rf = from - 4; rt = from - 1; }
        const rk = b[rf]; b[rf] = 0; b[rt] = rk;
        lo ^= ZP_LO[rk * 128 + rf] ^ ZP_LO[rk * 128 + rt]; hi ^= ZP_HI[rk * 128 + rf] ^ ZP_HI[rk * 128 + rt];
      }
    }
    this.castle &= CM[from] & CM[to];
    lo ^= ZC_LO[this.castle]; hi ^= ZC_HI[this.castle];
    this.ep = (fl & F_DOUBLE) ? (from + to) >> 1 : -1;
    this.half = ((pc & 7) === PAWN || cap) ? 0 : this.half + 1;
    if (us === BLACK) this.full++;
    this.turn = us ^ 8;
    lo ^= ZS_LO; hi ^= ZS_HI;
    if (this.epHashable()) { lo ^= ZE_LO[this.ep & 7]; hi ^= ZE_HI[this.ep & 7]; }
    this.lo = lo; this.hi = hi;
    this.hl[this.hn] = lo; this.hh[this.hn] = hi; this.hn++;
  };

  P.unmake = function () {
    const sp = --this.sp;
    const m = this.uM[sp];
    const from = m & 127, to = (m >> 7) & 127, promo = (m >> 14) & 7, fl = m >>> 17;
    this.hn--;
    this.turn ^= 8;
    const us = this.turn, b = this.b;
    let pc = b[to];
    if (promo) pc = PAWN | us;
    b[from] = pc;
    const cap = this.uCp[sp];
    if (fl & F_EP) { b[to] = 0; b[to + (us === WHITE ? -16 : 16)] = cap; }
    else b[to] = cap;
    if ((pc & 7) === KING) {
      this.kings[us >> 3] = from;
      if (fl & F_CASTLE) {
        let rf, rt;
        if (to === from + 2) { rf = from + 3; rt = from + 1; } else { rf = from - 4; rt = from - 1; }
        b[rf] = b[rt]; b[rt] = 0;
      }
    }
    if (us === BLACK) this.full--;
    this.castle = this.uCa[sp]; this.ep = this.uEp[sp]; this.half = this.uHa[sp];
    this.lo = this.uLo[sp]; this.hi = this.uHi[sp];
  };

  P.makeNull = function () {
    const sp = this.sp++;
    this.uM[sp] = 0; this.uEp[sp] = this.ep; this.uHa[sp] = this.half; this.uLo[sp] = this.lo; this.uHi[sp] = this.hi; this.uCa[sp] = this.castle;
    let lo = this.lo, hi = this.hi;
    if (this.epHashable()) { lo ^= ZE_LO[this.ep & 7]; hi ^= ZE_HI[this.ep & 7]; }
    this.ep = -1; this.half = 0;
    this.turn ^= 8; lo ^= ZS_LO; hi ^= ZS_HI;
    this.lo = lo; this.hi = hi;
    this.hl[this.hn] = lo; this.hh[this.hn] = hi; this.hn++;
  };

  P.unmakeNull = function () {
    const sp = --this.sp;
    this.hn--;
    this.turn ^= 8;
    this.ep = this.uEp[sp]; this.half = this.uHa[sp]; this.lo = this.uLo[sp]; this.hi = this.uHi[sp];
  };

  P.legalMoves = function () {
    const list = this.gen([], false), out = [];
    const us = this.turn;
    for (const m of list) {
      this.make(m);
      if (!this.inCheck(us)) out.push(m);
      this.unmake();
    }
    return out;
  };

  P.isLegal = function (m) { return this.legalMoves().indexOf(m) >= 0; };

  // ripetizione (anche una sola) nella storia: usata dalla ricerca
  P.isRepetition = function () {
    const lo = this.lo, hi = this.hi, n = this.hn - 1;
    const stop = Math.max(0, n - this.half);
    for (let i = n - 2; i >= stop; i -= 2) if (this.hl[i] === lo && this.hh[i] === hi) return true;
    return false;
  };

  P.repetitionCount = function () {
    const lo = this.lo, hi = this.hi, n = this.hn - 1;
    let c = 1;
    const stop = Math.max(0, n - this.half);
    for (let i = n - 2; i >= stop; i -= 2) if (this.hl[i] === lo && this.hh[i] === hi) c++;
    return c;
  };

  P.insufficient = function () {
    const b = this.b;
    let minors = [0, 0], bishopsColor = [], others = 0;
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = b[sq]; if (!p) continue;
      const t = p & 7;
      if (t === KING) continue;
      if (t === PAWN || t === ROOK || t === QUEEN) return false;
      minors[p >> 3]++;
      if (t === BISHOP) bishopsColor.push(((sq >> 4) + (sq & 7)) & 1); else others++;
    }
    const total = minors[0] + minors[1];
    if (total <= 1) return true;
    if (others === 0 && bishopsColor.every(c => c === bishopsColor[0])) return true; // solo alfieri dello stesso colore
    return false;
  };

  P.hasPieces = function (color) {
    const b = this.b;
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = b[sq];
      if (p && (p & 8) === color) { const t = p & 7; if (t !== PAWN && t !== KING) return true; }
    }
    return false;
  };

  // stato della partita
  P.status = function () {
    const moves = this.legalMoves();
    if (!moves.length) return this.inCheck(this.turn) ? 'checkmate' : 'stalemate';
    if (this.insufficient()) return 'insufficient';
    if (this.half >= 100) return 'fifty';
    if (this.repetitionCount() >= 3) return 'threefold';
    return 'ongoing';
  };

  // ---------------------------------------------------------------- notazione
  const LETTER = ['', '', 'N', 'B', 'R', 'Q', 'K'];

  P.san = function (m, legal) {
    legal = legal || this.legalMoves();
    const b = this.b, from = mFrom(m), to = mTo(m), fl = mFlags(m), promo = mPromo(m);
    const pc = b[from], t = pc & 7;
    let s;
    if (fl & F_CASTLE) s = (to & 7) === 6 ? 'O-O' : 'O-O-O';
    else if (t === PAWN) {
      s = (fl & F_CAP) ? 'abcdefgh'[from & 7] + 'x' + sqName(to) : sqName(to);
      if (promo) s += '=' + LETTER[promo];
    } else {
      let amb = false, sameFile = false, sameRank = false;
      for (const o of legal) {
        if (o === m) continue;
        if (mTo(o) === to && (b[mFrom(o)] === pc)) {
          amb = true;
          if ((mFrom(o) & 7) === (from & 7)) sameFile = true;
          if ((mFrom(o) >> 4) === (from >> 4)) sameRank = true;
        }
      }
      let dis = '';
      if (amb) {
        if (!sameFile) dis = 'abcdefgh'[from & 7];
        else if (!sameRank) dis = String((from >> 4) + 1);
        else dis = sqName(from);
      }
      s = LETTER[t] + dis + ((fl & F_CAP) ? 'x' : '') + sqName(to);
    }
    this.make(m);
    if (this.inCheck(this.turn)) s += this.legalMoves().length ? '+' : '#';
    this.unmake();
    return s;
  };

  P.uci = function (m) {
    return sqName(mFrom(m)) + sqName(mTo(m)) + (mPromo(m) ? ' pnbrqk'[mPromo(m)] : '');
  };

  function cleanSan(s) {
    return s.replace(/[+#!?]/g, '').replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O').replace(/=/, '').trim();
  }

  P.parseMove = function (str) {
    if (str == null) return 0;
    str = String(str).trim();
    const legal = this.legalMoves();
    if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(str)) {
      const from = sqFromName(str.slice(0, 2)), to = sqFromName(str.slice(2, 4));
      const pr = str[4] ? ' pnbrqk'.indexOf(str[4]) : 0;
      for (const m of legal) if (mFrom(m) === from && mTo(m) === to && (mPromo(m) === pr || (!pr && mPromo(m) === QUEEN && false))) return m;
      if (!pr) for (const m of legal) if (mFrom(m) === from && mTo(m) === to && mPromo(m) === QUEEN) return m;
      return 0;
    }
    const target = cleanSan(str);
    for (const m of legal) if (cleanSan(this.san(m, legal)) === target) return m;
    // tolleranza: promozione senza "=" o con lettera minuscola
    for (const m of legal) {
      const s = cleanSan(this.san(m, legal));
      if (s.toLowerCase() === target.toLowerCase() && /[a-h]/.test(target[0])) return m;
    }
    return 0;
  };

  P.moveSan = function (str) {
    const m = this.parseMove(str);
    if (!m) throw new Error('Mossa non valida: ' + str + ' in ' + this.fen());
    const s = this.san(m);
    this.make(m);
    return s;
  };

  // ---------------------------------------------------------------- PGN
  function parsePgn(text) {
    const headers = {};
    text = text.replace(/\r/g, '');
    text = text.replace(/\[(\w+)\s+"([^"]*)"\]/g, function (_, k, v) { headers[k] = v; return ''; });
    let body = text.replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
    // rimuove varianti annidate
    let prev;
    do { prev = body; body = body.replace(/\([^()]*\)/g, ' '); } while (body !== prev);
    body = body.replace(/\$\d+/g, ' ').replace(/\d+\.(\.\.)?/g, ' ');
    const tokens = body.split(/\s+/).filter(t => t && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
    const fen = headers.FEN || START_FEN;
    const pos = new Position(fen);
    const moves = [];
    for (const t of tokens) {
      const m = pos.parseMove(t);
      if (!m) throw new Error('Mossa non riconosciuta nel PGN: ' + t);
      moves.push(pos.san(m));
      pos.make(m);
    }
    return { headers, fen, moves, result: headers.Result || '*' };
  }

  function buildPgn(headers, startFen, sans, result) {
    let out = '';
    const h = Object.assign({ Event: 'Partita', Site: 'Scacchi Maestro', Date: '????.??.??', White: '?', Black: '?', Result: result || '*' }, headers || {});
    if (startFen && startFen !== START_FEN) { h.SetUp = '1'; h.FEN = startFen; }
    for (const k in h) out += '[' + k + ' "' + h[k] + '"]\n';
    out += '\n';
    const pos = new Position(startFen || START_FEN);
    let line = '', moveNo = pos.full, black = pos.turn === BLACK;
    const parts = [];
    if (black) parts.push(moveNo + '...');
    for (const s of sans) {
      if (!black) parts.push(moveNo + '.');
      parts.push(s);
      if (black) moveNo++;
      black = !black;
    }
    parts.push(h.Result);
    for (const p of parts) {
      if ((line + ' ' + p).length > 80) { out += line.trim() + '\n'; line = ''; }
      line += ' ' + p;
    }
    out += line.trim() + '\n';
    return out;
  }

  // ---------------------------------------------------------------- valutazione
  // Tabelle posizionali (dal punto di vista del Bianco, traversa 8 in alto)
  const PST = {};
  PST[PAWN] = [
    0, 0, 0, 0, 0, 0, 0, 0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
    5, 5, 10, 25, 25, 10, 5, 5,
    0, 0, 0, 20, 20, 0, 0, 0,
    5, -5, -10, 0, 0, -10, -5, 5,
    5, 10, 10, -20, -20, 10, 10, 5,
    0, 0, 0, 0, 0, 0, 0, 0];
  PST[KNIGHT] = [
    -50, -40, -30, -30, -30, -30, -40, -50,
    -40, -20, 0, 0, 0, 0, -20, -40,
    -30, 0, 10, 15, 15, 10, 0, -30,
    -30, 5, 15, 20, 20, 15, 5, -30,
    -30, 0, 15, 20, 20, 15, 0, -30,
    -30, 5, 10, 15, 15, 10, 5, -30,
    -40, -20, 0, 5, 5, 0, -20, -40,
    -50, -40, -30, -30, -30, -30, -40, -50];
  PST[BISHOP] = [
    -20, -10, -10, -10, -10, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 10, 10, 5, 0, -10,
    -10, 5, 5, 10, 10, 5, 5, -10,
    -10, 0, 10, 10, 10, 10, 0, -10,
    -10, 10, 10, 10, 10, 10, 10, -10,
    -10, 5, 0, 0, 0, 0, 5, -10,
    -20, -10, -10, -10, -10, -10, -10, -20];
  PST[ROOK] = [
    0, 0, 0, 0, 0, 0, 0, 0,
    5, 10, 10, 10, 10, 10, 10, 5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    -5, 0, 0, 0, 0, 0, 0, -5,
    0, 0, 0, 5, 5, 0, 0, 0];
  PST[QUEEN] = [
    -20, -10, -10, -5, -5, -10, -10, -20,
    -10, 0, 0, 0, 0, 0, 0, -10,
    -10, 0, 5, 5, 5, 5, 0, -10,
    -5, 0, 5, 5, 5, 5, 0, -5,
    0, 0, 5, 5, 5, 5, 0, -5,
    -10, 5, 5, 5, 5, 5, 0, -10,
    -10, 0, 5, 0, 0, 0, 0, -10,
    -20, -10, -10, -5, -5, -10, -10, -20];
  const KING_MG = [
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -30, -40, -40, -50, -50, -40, -40, -30,
    -20, -30, -30, -40, -40, -30, -30, -20,
    -10, -20, -20, -20, -20, -20, -20, -10,
    20, 20, 0, 0, 0, 0, 20, 20,
    20, 30, 10, 0, 0, 10, 30, 20];
  const KING_EG = [
    -50, -40, -30, -20, -20, -30, -40, -50,
    -30, -20, -10, 0, 0, -10, -20, -30,
    -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -10, 30, 40, 40, 30, -10, -30,
    -30, -10, 30, 40, 40, 30, -10, -30,
    -30, -10, 20, 30, 30, 20, -10, -30,
    -30, -30, 0, 0, 0, 0, -30, -30,
    -50, -30, -30, -30, -30, -30, -30, -50];
  const MG_VAL = [0, 82, 337, 365, 477, 1025, 0];
  const EG_VAL = [0, 94, 281, 297, 512, 936, 0];
  const PHASE_W = [0, 0, 1, 1, 2, 4, 0];
  const PASSED_MG = [0, 5, 10, 15, 25, 45, 70, 0];
  const PASSED_EG = [0, 10, 20, 35, 60, 95, 140, 0];

  const wMin = new Int8Array(8), wMax = new Int8Array(8), bMin = new Int8Array(8), bMax = new Int8Array(8);
  const wCnt = new Int8Array(8), bCnt = new Int8Array(8);

  P.evaluate = function () {
    const b = this.b;
    wMin.fill(8); bMin.fill(8); wMax.fill(-1); bMax.fill(-1); wCnt.fill(0); bCnt.fill(0);
    let nonPawn = [0, 0], pawnsTot = [0, 0];
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = b[sq]; if (!p) continue;
      const t = p & 7, f = sq & 7, r = sq >> 4;
      if (t === PAWN) {
        if (p & 8) { bCnt[f]++; if (r < bMin[f]) bMin[f] = r; if (r > bMax[f]) bMax[f] = r; pawnsTot[1]++; }
        else { wCnt[f]++; if (r < wMin[f]) wMin[f] = r; if (r > wMax[f]) wMax[f] = r; pawnsTot[0]++; }
      } else if (t !== KING) nonPawn[p >> 3] += VALUE[t];
    }
    // materiale insufficiente
    if (!pawnsTot[0] && !pawnsTot[1] && nonPawn[0] <= 330 && nonPawn[1] <= 330) return 0;

    let mgW = 0, mgB = 0, egW = 0, egB = 0, phase = 0, bishW = 0, bishB = 0;
    for (let sq = 0; sq < 120; sq++) {
      if (sq & 0x88) { sq += 7; continue; }
      const p = b[sq]; if (!p) continue;
      const t = p & 7, f = sq & 7, r = sq >> 4;
      const white = !(p & 8);
      const idx = white ? (7 - r) * 8 + f : r * 8 + f;
      let mg = MG_VAL[t], eg = EG_VAL[t];
      phase += PHASE_W[t];
      if (t === KING) { mg += KING_MG[idx]; eg += KING_EG[idx]; }
      else {
        mg += PST[t][idx]; eg += (t === PAWN ? 0 : PST[t][idx]);
      }
      if (t === PAWN) {
        const rr = white ? r : 7 - r; // traversa relativa
        eg += rr * 4;
        let passed = true;
        for (let ff = f - 1; ff <= f + 1; ff++) {
          if (ff < 0 || ff > 7) continue;
          if (white ? (bMax[ff] > r) : (wMin[ff] < r)) { passed = false; break; }
        }
        if (passed) { mg += PASSED_MG[rr]; eg += PASSED_EG[rr]; }
        const own = white ? wCnt : bCnt;
        if ((f === 0 || !own[f - 1]) && (f === 7 || !own[f + 1])) { mg -= 12; eg -= 15; }
        if (own[f] > 1) { mg -= 8; eg -= 12; }
      } else if (t === BISHOP) { if (white) bishW++; else bishB++; }
      else if (t === ROOK) {
        const own = white ? wCnt : bCnt, opp = white ? bCnt : wCnt;
        if (!own[f]) { if (!opp[f]) { mg += 20; eg += 10; } else { mg += 10; eg += 5; } }
        if ((white && r === 6) || (!white && r === 1)) { mg += 15; eg += 20; }
      } else if (t === KING) {
        // scudo di pedoni davanti al re
        const dir = white ? 16 : -16;
        let shield = 0;
        for (let k = -1; k <= 1; k++) {
          const s1 = sq + dir + k, s2 = sq + 2 * dir + k;
          if (!(s1 & 0x88) && b[s1] === (PAWN | (p & 8))) shield += 12;
          else if (!(s2 & 0x88) && b[s2] === (PAWN | (p & 8))) shield += 6;
        }
        mg += shield;
      }
      if (white) { mgW += mg; egW += eg; } else { mgB += mg; egB += eg; }
    }
    if (bishW >= 2) { mgW += 30; egW += 45; }
    if (bishB >= 2) { mgB += 30; egB += 45; }
    if (phase > 24) phase = 24;
    let score = ((mgW - mgB) * phase + (egW - egB) * (24 - phase)) / 24;

    // spingere il re avversario sul bordo quando si ha un grande vantaggio senza pedoni avversari
    const matDiff = nonPawn[0] + pawnsTot[0] * 100 - nonPawn[1] - pawnsTot[1] * 100;
    if (Math.abs(matDiff) >= 300) {
      const winner = matDiff > 0 ? 0 : 1, loser = 1 - winner;
      if (!pawnsTot[loser] && nonPawn[loser] === 0) {
        const lk = this.kings[loser], wk = this.kings[winner];
        const lf = lk & 7, lr = lk >> 4;
        const cmd = Math.max(3 - lf, lf - 4) + Math.max(3 - lr, lr - 4);
        const dist = Math.abs((lk & 7) - (wk & 7)) + Math.abs((lk >> 4) - (wk >> 4));
        const bonus = 25 * cmd + 8 * (14 - dist);
        score += winner === 0 ? bonus : -bonus;
      }
    }
    // senza pedoni il vantaggio piccolo non basta a vincere
    if (score > 0 && !pawnsTot[0] && nonPawn[0] - nonPawn[1] < 400) score /= 4;
    if (score < 0 && !pawnsTot[1] && nonPawn[1] - nonPawn[0] < 400) score /= 4;

    score = score | 0;
    return (this.turn === WHITE ? score : -score) + 10;
  };

  // ---------------------------------------------------------------- ricerca
  const TT_BITS = 19, TT_SIZE = 1 << TT_BITS, TT_MASK = TT_SIZE - 1;

  function Searcher() {
    this.ttLo = new Int32Array(TT_SIZE); this.ttHi = new Int32Array(TT_SIZE);
    this.ttMove = new Int32Array(TT_SIZE); this.ttScore = new Int16Array(TT_SIZE);
    this.ttDepth = new Int8Array(TT_SIZE); this.ttFlag = new Uint8Array(TT_SIZE);
    this.killers = new Int32Array(MAXPLY * 2 + 4);
    this.hist = new Int32Array(16 * 128);
    this.pvT = []; this.pvL = new Int32Array(MAXPLY + 2);
    for (let i = 0; i < MAXPLY + 2; i++) this.pvT.push(new Int32Array(MAXPLY + 2));
    this.nodes = 0; this.stopped = false; this.deadline = 0; this.canStop = true;
  }
  const S = Searcher.prototype;

  S.clear = function () {
    this.ttLo.fill(0); this.ttHi.fill(0); this.ttFlag.fill(0); this.hist.fill(0);
  };

  function scoreToTT(s, ply) { return s > MATE - 1000 ? s + ply : s < -MATE + 1000 ? s - ply : s; }
  function scoreFromTT(s, ply) { return s > MATE - 1000 ? s - ply : s < -MATE + 1000 ? s + ply : s; }

  S.order = function (pos, moves, ttm, ply) {
    const b = pos.b, sc = new Array(moves.length);
    const k1 = this.killers[ply * 2], k2 = this.killers[ply * 2 + 1];
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      if (m === ttm) sc[i] = 10000000;
      else if (mFlags(m) & F_CAP) {
        const victim = (mFlags(m) & F_EP) ? PAWN : (b[mTo(m)] & 7);
        sc[i] = 1000000 + VALUE[victim] * 10 - VALUE[b[mFrom(m)] & 7] / 10 + (mPromo(m) ? 800 : 0);
      } else if (mPromo(m)) sc[i] = 900000 + VALUE[mPromo(m)];
      else if (m === k1) sc[i] = 800000;
      else if (m === k2) sc[i] = 700000;
      else sc[i] = this.hist[b[mFrom(m)] * 128 + mTo(m)];
    }
    return sc;
  };

  function pick(moves, sc, i) {
    let bi = i;
    for (let j = i + 1; j < moves.length; j++) if (sc[j] > sc[bi]) bi = j;
    if (bi !== i) {
      const tm = moves[i]; moves[i] = moves[bi]; moves[bi] = tm;
      const ts = sc[i]; sc[i] = sc[bi]; sc[bi] = ts;
    }
    return moves[i];
  }

  S.qs = function (pos, alpha, beta, ply) {
    this.pvL[ply] = ply;
    if ((++this.nodes & 2047) === 0 && this.canStop && Date.now() > this.deadline) this.stopped = true;
    if (this.stopped) return 0;
    const stand = pos.evaluate();
    if (ply >= MAXPLY - 1) return stand;
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    const moves = pos.gen([], true);
    const sc = this.order(pos, moves, 0, ply);
    const us = pos.turn;
    for (let i = 0; i < moves.length; i++) {
      const m = pick(moves, sc, i);
      if (!mPromo(m)) {
        const victim = (mFlags(m) & F_EP) ? PAWN : (pos.b[mTo(m)] & 7);
        if (stand + VALUE[victim] + 200 < alpha) continue;
      }
      pos.make(m);
      if (pos.inCheck(us)) { pos.unmake(); continue; }
      const s = -this.qs(pos, -beta, -alpha, ply + 1);
      pos.unmake();
      if (this.stopped) return 0;
      if (s > alpha) {
        alpha = s;
        this.updatePv(ply, m);
        if (s >= beta) return s;
      }
    }
    return alpha;
  };

  S.updatePv = function (ply, m) {
    const row = this.pvT[ply], next = this.pvT[ply + 1];
    row[ply] = m;
    const len = this.pvL[ply + 1];
    for (let j = ply + 1; j < len; j++) row[j] = next[j];
    this.pvL[ply] = Math.max(len, ply + 1);
  };

  S.nm = function (pos, depth, alpha, beta, ply, nullOk) {
    this.pvL[ply] = ply;
    if ((++this.nodes & 2047) === 0 && this.canStop && Date.now() > this.deadline) this.stopped = true;
    if (this.stopped) return 0;
    const us = pos.turn;
    const inChk = pos.inCheck(us);
    if (ply > 0) {
      if (pos.half >= 100 || pos.isRepetition() || pos.insufficient()) return 0;
      const ma = -MATE + ply, mb = MATE - ply - 1;
      if (alpha < ma) alpha = ma;
      if (beta > mb) beta = mb;
      if (alpha >= beta) return alpha;
    }
    if (inChk) depth++;
    if (depth <= 0) return this.qs(pos, alpha, beta, ply);
    if (ply >= MAXPLY - 1) return pos.evaluate();

    const idx = pos.lo & TT_MASK;
    let ttm = 0;
    if (this.ttFlag[idx] && this.ttLo[idx] === pos.lo && this.ttHi[idx] === pos.hi) {
      ttm = this.ttMove[idx];
      if (ply > 0 && this.ttDepth[idx] >= depth) {
        const s = scoreFromTT(this.ttScore[idx], ply), f = this.ttFlag[idx];
        if (f === 1) return s;
        if (f === 2 && s >= beta) return s;
        if (f === 3 && s <= alpha) return s;
      }
    }
    const pvNode = beta - alpha > 1;

    if (nullOk && !inChk && !pvNode && depth >= 3 && Math.abs(beta) < MATE - 1000 && pos.hasPieces(us) && pos.evaluate() >= beta) {
      pos.makeNull();
      const s = -this.nm(pos, depth - 1 - (depth > 6 ? 3 : 2), -beta, -beta + 1, ply + 1, false);
      pos.unmakeNull();
      if (this.stopped) return 0;
      if (s >= beta) return beta;
    }

    const moves = pos.gen([], false);
    const sc = this.order(pos, moves, ttm, ply);
    let best = -INF, bestM = 0, legal = 0;
    const origAlpha = alpha;
    for (let i = 0; i < moves.length; i++) {
      const m = pick(moves, sc, i);
      pos.make(m);
      if (pos.inCheck(us)) { pos.unmake(); continue; }
      legal++;
      const quiet = !(mFlags(m) & F_CAP) && !mPromo(m);
      const givesChk = pos.inCheck(pos.turn);
      let s;
      if (legal === 1) s = -this.nm(pos, depth - 1, -beta, -alpha, ply + 1, true);
      else {
        let red = 0;
        if (depth >= 3 && legal > 3 && quiet && !inChk && !givesChk && sc[i] < 700000) red = legal > 10 ? 2 : 1;
        s = -this.nm(pos, depth - 1 - red, -alpha - 1, -alpha, ply + 1, true);
        if (s > alpha && red) s = -this.nm(pos, depth - 1, -alpha - 1, -alpha, ply + 1, true);
        if (s > alpha && s < beta) s = -this.nm(pos, depth - 1, -beta, -alpha, ply + 1, true);
      }
      pos.unmake();
      if (this.stopped) return 0;
      if (s > best) {
        best = s; bestM = m;
        if (s > alpha) {
          alpha = s;
          this.updatePv(ply, m);
          if (s >= beta) {
            if (quiet) {
              if (this.killers[ply * 2] !== m) { this.killers[ply * 2 + 1] = this.killers[ply * 2]; this.killers[ply * 2] = m; }
              const hi = pos.b[mFrom(m)] * 128 + mTo(m);
              this.hist[hi] += depth * depth;
              if (this.hist[hi] > 600000) for (let k = 0; k < this.hist.length; k++) this.hist[k] >>= 1;
            }
            break;
          }
        }
      }
    }
    if (!legal) return inChk ? -MATE + ply : 0;
    this.ttLo[idx] = pos.lo; this.ttHi[idx] = pos.hi; this.ttMove[idx] = bestM;
    this.ttScore[idx] = scoreToTT(best, ply); this.ttDepth[idx] = depth;
    this.ttFlag[idx] = best <= origAlpha ? 3 : best >= beta ? 2 : 1;
    return best;
  };

  /*
   * Ricerca principale.
   * opts.maxDepth, opts.timeMs, opts.multi (punteggio di ogni mossa alla radice)
   */
  S.search = function (pos, opts) {
    opts = opts || {};
    const maxDepth = opts.maxDepth || 64, timeMs = opts.timeMs || 1000;
    const start = Date.now();
    this.deadline = start + timeMs;
    this.stopped = false; this.nodes = 0;
    this.killers.fill(0);
    for (let k = 0; k < this.hist.length; k++) this.hist[k] >>= 2;
    const legal = pos.legalMoves();
    if (!legal.length) return null;
    let bestMove = legal[0], bestScore = 0, pv = [legal[0]], depthDone = 0, scores = null;
    for (let d = 1; d <= maxDepth; d++) {
      this.canStop = d > 1;
      if (opts.multi) {
        const arr = [];
        for (let i = 0; i < legal.length; i++) {
          pos.make(legal[i]);
          const s = -this.nm(pos, d - 1, -INF, INF, 1, true);
          pos.unmake();
          if (this.stopped) break;
          arr.push(s);
        }
        if (this.stopped) break;
        scores = arr;
        let bi = 0;
        for (let i = 1; i < arr.length; i++) if (arr[i] > arr[bi]) bi = i;
        bestMove = legal[bi]; bestScore = arr[bi]; pv = [bestMove];
      } else {
        const s = this.nm(pos, d, -INF, INF, 0, false);
        if (this.stopped) break;
        bestScore = s;
        if (this.pvL[0] > 0) {
          pv = Array.from(this.pvT[0].slice(0, this.pvL[0]));
          bestMove = pv[0];
        }
      }
      depthDone = d;
      if (Math.abs(bestScore) > MATE - 200 && d >= (MATE - Math.abs(bestScore)) + 1) break;
      if (legal.length === 1 && !opts.multi && d >= 4) break;
      if (Date.now() - start > timeMs * 0.5) break;
    }
    // verifica che la variante principale sia legale (protezione)
    const clean = [];
    const tmp = pos;
    let made = 0;
    for (const m of pv) {
      if (!m || tmp.legalMoves().indexOf(m) < 0) break;
      clean.push(m); tmp.make(m); made++;
    }
    while (made--) tmp.unmake();
    return { move: bestMove, score: bestScore, pv: clean.length ? clean : [bestMove], depth: depthDone, nodes: this.nodes, scores, legal, time: Date.now() - start };
  };

  // ---------------------------------------------------------------- utilità
  function winPercent(cp) {
    // probabilità di vittoria (0-100) partendo dai centipedoni, formula usata da Lichess
    const c = Math.max(-1500, Math.min(1500, cp));
    return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * c)) - 1);
  }
  function isMateScore(s) { return Math.abs(s) > MATE - 500; }
  function mateIn(s) { return s > 0 ? Math.ceil((MATE - s) / 2) : -Math.ceil((MATE + s) / 2); }

  return {
    WHITE, BLACK, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING,
    F_CAP, F_EP, F_CASTLE, F_DOUBLE, VALUE, MATE, INF, START_FEN, PIECE_CHARS,
    Position, Searcher, sqName, sqFromName, mFrom, mTo, mPromo, mFlags, encode,
    parsePgn, buildPgn, winPercent, isMateScore, mateIn, cleanSan
  };
}

if (typeof module !== 'undefined' && module.exports) module.exports = ChessCore;
