/*
 * Il Maestro virtuale: voce (sintesi vocale), spiegazioni delle mosse,
 * risposte alle domande predefinite e glossario.
 * Tutto funziona offline: le spiegazioni nascono dall'analisi del motore
 * e da regole scacchistiche, trasformate in frasi italiane.
 */
(function () {
  'use strict';
  const C = () => window.Chess;

  const NAME = ['', 'pedone', 'cavallo', 'alfiere', 'torre', 'donna', 're'];
  const ART = ['', 'il pedone', 'il cavallo', "l'alfiere", 'la torre', 'la donna', 'il re'];
  const IT_LETTER = { K: 'R', Q: 'D', R: 'T', B: 'A', N: 'C' };

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  function joinList(arr) {
    if (arr.length <= 1) return arr.join('');
    return arr.slice(0, -1).join(', ') + ' e ' + arr[arr.length - 1];
  }

  // ------------------------------------------------------------ notazione
  function displaySan(san) {
    const notation = (window.App && App.settings && App.settings.notation) || 'it';
    if (notation !== 'it' || !san) return san;
    return san.replace(/[KQRBN]/g, c => IT_LETTER[c]);
  }
  function mv(san) { return '<b class="mv" data-san="' + esc(san) + '">' + esc(displaySan(san)) + '</b>'; }

  function sanToWords(san) {
    if (!san) return '';
    const clean = san.replace(/[!?]/g, '');
    let suffix = '';
    if (clean.endsWith('#')) suffix = ', scacco matto';
    else if (clean.endsWith('+')) suffix = ', scacco';
    const s = clean.replace(/[+#]/g, '');
    if (s === 'O-O') return 'arrocco corto' + suffix;
    if (s === 'O-O-O') return 'arrocco lungo' + suffix;
    const m = s.match(/^([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])(=?([QRBN]))?$/);
    if (!m) return san;
    const pieceIdx = m[1] ? ' PNBRQK'.indexOf(m[1]) : 1;
    let out = NAME[pieceIdx];
    if (m[4]) out += ' prende in ' + m[5]; else out += ' in ' + m[5];
    if (m[7]) out += ', promuove a ' + NAME[' PNBRQK'.indexOf(m[7])];
    return out + suffix;
  }

  // testo semplice per la voce, partendo dall'HTML con le mosse marcate
  function toSpeech(html) {
    const div = document.createElement('div');
    div.innerHTML = html;
    div.querySelectorAll('.mv').forEach(el => { el.replaceWith(document.createTextNode(sanToWords(el.dataset.san))); });
    div.querySelectorAll('.nospeak').forEach(el => el.remove());
    return div.textContent.replace(/\s+/g, ' ').replace(/\+(\d)/g, 'più $1').trim();
  }

  // testo delle lezioni: [[Nf3]] = mossa, {{termine}} = voce del glossario, **x** = grassetto
  function rich(text) {
    return esc(text)
      .replace(/\[\[([^\]]+)\]\]/g, (_, s) => mv(s))
      .replace(/\{\{([^}]+)\}\}/g, (_, t) => '<span class="term" data-term="' + t + '">' + t + '</span>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\n/g, '<br>');
  }

  // ------------------------------------------------------------ voce
  const Voice = {
    voices: [],
    queue: [],
    load() {
      if (!('speechSynthesis' in window)) return;
      const fill = () => {
        this.voices = speechSynthesis.getVoices().filter(v => /^it/i.test(v.lang));
        if (window.App && App.onVoices) App.onVoices(this.voices);
      };
      fill();
      speechSynthesis.onvoiceschanged = fill;
    },
    available() { return 'speechSynthesis' in window; },
    stop() { if (this.available()) speechSynthesis.cancel(); },
    speak(text, force) {
      const st = (window.App && App.settings) || {};
      if (!this.available() || (!force && st.voice === false)) return;
      speechSynthesis.cancel();
      // frasi brevi: alcuni browser interrompono le frasi lunghe
      const parts = text.match(/[^.!?;:]+[.!?;:]*/g) || [text];
      const chunks = [];
      let cur = '';
      for (const p of parts) { if ((cur + p).length > 180 && cur) { chunks.push(cur); cur = ''; } cur += p; }
      if (cur.trim()) chunks.push(cur);
      const voice = this.voices.find(v => v.name === st.voiceName) || this.voices.find(v => /it-IT/i.test(v.lang)) || this.voices[0];
      for (const c of chunks) {
        const u = new SpeechSynthesisUtterance(c.trim());
        u.lang = 'it-IT';
        if (voice) u.voice = voice;
        u.rate = st.voiceRate || 1;
        u.pitch = 1;
        speechSynthesis.speak(u);
      }
    }
  };

  // ------------------------------------------------------------ avatar
  const AVATAR = '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<circle cx="50" cy="50" r="48" fill="#2f5d3a"/>' +
    '<path d="M18 92 C22 72 36 66 50 66 C64 66 78 72 82 92 Z" fill="#7a4b2a"/>' +
    '<path d="M42 66 L50 80 L58 66 Z" fill="#f3efe6"/>' +
    '<ellipse cx="50" cy="46" rx="22" ry="25" fill="#f2c9a0"/>' +
    '<path d="M28 50 C28 76 72 76 72 50 C66 66 34 66 28 50 Z" fill="#eeeeee"/>' +
    '<path d="M40 56 C45 53 55 53 60 56 C55 59 45 59 40 56 Z" fill="#dcdcdc"/>' +
    '<circle cx="41" cy="44" r="6.5" fill="none" stroke="#3b2a1a" stroke-width="2.2"/>' +
    '<circle cx="59" cy="44" r="6.5" fill="none" stroke="#3b2a1a" stroke-width="2.2"/>' +
    '<path d="M47.5 44 L52.5 44" stroke="#3b2a1a" stroke-width="2.2"/>' +
    '<circle cx="41" cy="44.5" r="2" fill="#3b2a1a"/><circle cx="59" cy="44.5" r="2" fill="#3b2a1a"/>' +
    '<path d="M33 36 C37 33 43 34 45 36 M55 36 C57 34 63 33 67 36" stroke="#cfcfcf" stroke-width="3" stroke-linecap="round" fill="none"/>' +
    '<path d="M26 34 C26 18 74 18 74 34 C70 26 30 26 26 34 Z" fill="#dddddd"/>' +
    '<path d="M24 24 L50 12 L76 24 L50 34 Z" fill="#1d2b22"/>' +
    '<path d="M74 25 L74 38" stroke="#e8b730" stroke-width="2"/><circle cx="74" cy="39" r="2.5" fill="#e8b730"/>' +
    '</svg>';

  // ------------------------------------------------------------ analisi della posizione
  function features(pos) {
    const Ch = C(), b = pos.b;
    const f = {
      material: [0, 0], counts: [[0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0]],
      doubled: [0, 0], isolated: [[], []], passed: [[], []], undeveloped: [0, 0],
      king: ['', ''], mobility: [0, 0], openFiles: [], phase: 0, rim: [[], []], hanging: [[], []]
    };
    const files = [[0, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0]];
    const pawns = [[], []];
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) continue;
      const p = b[sq]; if (!p) continue;
      const t = p & 7, c = p >> 3;
      f.counts[c][t]++;
      if (t !== 6) f.material[c] += Ch.VALUE[t];
      f.phase += [0, 0, 1, 1, 2, 4, 0][t];
      if (t === 1) { files[c][sq & 7]++; pawns[c].push(sq); }
      if (t === 2 && ((sq & 7) === 0 || (sq & 7) === 7)) f.rim[c].push(sq);
    }
    for (let c = 0; c < 2; c++) {
      for (let x = 0; x < 8; x++) if (files[c][x] > 1) f.doubled[c] += files[c][x] - 1;
      for (const sq of pawns[c]) {
        const x = sq & 7, r = sq >> 4;
        if ((x === 0 || !files[c][x - 1]) && (x === 7 || !files[c][x + 1])) f.isolated[c].push(sq);
        let passed = true;
        for (const o of pawns[1 - c]) {
          const ox = o & 7, or = o >> 4;
          if (Math.abs(ox - x) <= 1 && (c === 0 ? or > r : or < r)) { passed = false; break; }
        }
        if (passed) f.passed[c].push(sq);
      }
    }
    for (let x = 0; x < 8; x++) if (!files[0][x] && !files[1][x]) f.openFiles.push('abcdefgh'[x]);
    const home = [[1, 6, 2, 5], [113, 118, 114, 117]];
    for (let c = 0; c < 2; c++) {
      const color = c * 8;
      for (const sq of home[c]) { const t = b[sq] & 7; if (b[sq] && (b[sq] & 8) === color && (t === 2 || t === 3)) f.undeveloped[c]++; }
      const k = pos.kings[c], kf = k & 7, kr = k >> 4, hr = c === 0 ? 0 : 7;
      const rights = c === 0 ? (pos.castle & 3) : (pos.castle & 12);
      if (kr === hr && (kf >= 6 || kf <= 2)) f.king[c] = 'castled';
      else if (kr === hr && kf === 4 && rights) f.king[c] = 'center';
      else f.king[c] = rights ? 'center' : 'lost';
    }
    // mobilità (mosse pseudo-legali di ogni parte)
    const saveTurn = pos.turn;
    for (let c = 0; c < 2; c++) { pos.turn = c * 8; f.mobility[c] = pos.gen([], false).length; }
    pos.turn = saveTurn;
    // pezzi in presa
    for (let sq = 0; sq < 128; sq++) {
      if (sq & 0x88) continue;
      const p = b[sq]; if (!p || (p & 7) === 6) continue;
      const c = p >> 3, color = p & 8;
      const att = pos.attackers(sq, color ^ 8);
      if (!att.length) continue;
      const def = pos.attackers(sq, color);
      const v = Ch.VALUE[p & 7];
      if (!def.length || att.some(s => Ch.VALUE[b[s] & 7] < v)) f.hanging[c].push(sq);
    }
    return f;
  }

  // individua inchiodature e infilate create da un pezzo a lungo raggio in sq
  function lineTactics(pos, sq) {
    const Ch = C(), b = pos.b, p = b[sq], t = p & 7, us = p & 8, them = us ^ 8;
    const out = [];
    if (t !== 3 && t !== 4 && t !== 5) return out;
    const dirs = t === 3 ? [17, 15, -17, -15] : t === 4 ? [16, -16, 1, -1] : [17, 15, -17, -15, 16, -16, 1, -1];
    for (const d of dirs) {
      let s = sq + d, first = -1;
      while (!(s & 0x88)) {
        if (b[s]) {
          if (first < 0) { if ((b[s] & 8) !== them) break; first = s; }
          else {
            if ((b[s] & 8) === them) {
              const a = b[first] & 7, bb = b[s] & 7;
              if (bb === 6 && a !== 6) out.push({ kind: 'pin', piece: a, sq: first, behind: 6 });
              else if (a === 6 && bb !== 6) out.push({ kind: 'skewer', piece: 6, sq: first, behind: bb, bsq: s });
              else if (Ch.VALUE[bb] > Ch.VALUE[a] && Ch.VALUE[bb] > Ch.VALUE[t]) out.push({ kind: 'pin', piece: a, sq: first, behind: bb });
              else if (Ch.VALUE[a] > Ch.VALUE[bb] && a !== 6 && Ch.VALUE[a] > Ch.VALUE[t]) out.push({ kind: 'skewer', piece: a, sq: first, behind: bb, bsq: s });
            }
            break;
          }
        }
        s += d;
      }
    }
    return out;
  }

  // descrive cosa fa una mossa (pos = posizione prima della mossa)
  function describeMove(pos, m) {
    const Ch = C(), b = pos.b;
    const from = Ch.mFrom(m), to = Ch.mTo(m), fl = Ch.mFlags(m), promo = Ch.mPromo(m);
    const pc = b[from], t = pc & 7, us = pc & 8, them = us ^ 8;
    const capT = (fl & Ch.F_EP) ? 1 : (b[to] & 7);
    const san = pos.san(m);
    const ph = [], tags = [];
    const sqn = Ch.sqName;
    const full = pos.full;
    const before = features(pos);
    const negText = {};
    if (fl & Ch.F_CASTLE) { ph.push(pick(['arrocca, mettendo il re al sicuro e portando in gioco la torre', 'arrocca: il re si ripara e le torri si collegano'])); tags.push('castle'); }
    if (capT) { ph.push('cattura ' + ART[capT] + ' in ' + sqn(to)); tags.push('capture'); }
    if (promo) { ph.push('promuove il pedone a ' + NAME[promo]); tags.push('promo'); }
    const homeRank = us === Ch.WHITE ? 0 : 7;
    if (!capT && (t === 2 || t === 3) && (from >> 4) === homeRank && full <= 15) { ph.push(pick(['sviluppa ' + ART[t], 'porta in gioco ' + ART[t]])); tags.push('develop'); }
    if (t === 1 && [51, 52, 67, 68].indexOf(to) >= 0 && full <= 12) { ph.push(pick(['occupa il centro', 'conquista spazio al centro'])); tags.push('center'); }
    if (t === 2 && ((to & 7) === 0 || (to & 7) === 7) && !capT) { negText.rim = 'mette il cavallo sul bordo, dove controlla poche case'; ph.push(negText.rim); tags.push('rim'); }
    if (t === 5 && full <= 6 && !capT) { negText.earlyqueen = 'fa uscire la donna molto presto, rischiando di perdere tempi'; ph.push(negText.earlyqueen); tags.push('earlyqueen'); }
    if (t === 6 && !(fl & Ch.F_CASTLE) && before.phase > 10 && full < 25) { negText.kingwalk = 'muove il re e perde il diritto di arroccare'; ph.push(negText.kingwalk); tags.push('kingwalk'); }

    pos.make(m);
    const nb = pos.b;
    const mate = san.endsWith('#'), check = san.endsWith('+');
    if (mate) { ph.push('dà scacco matto!'); tags.push('mate'); }
    else if (check) { ph.push('dà scacco al re'); tags.push('check'); }
    if (!mate) {
      const att = pos.attacksFrom(to).filter(s => nb[s] && (nb[s] & 8) === them && (nb[s] & 7) !== 6);
      const targets = att.filter(s => Ch.VALUE[nb[s] & 7] > Ch.VALUE[t] || !pos.attackers(s, them).length);
      if (targets.length >= 2 || (targets.length >= 1 && check)) {
        const names = targets.map(s => ART[nb[s] & 7] + ' in ' + sqn(s));
        if (check) names.unshift('il re');
        ph.push('fa una {{forchetta}}: attacca insieme ' + joinList(names)); tags.push('fork');
      } else if (targets.length === 1) {
        ph.push('attacca ' + ART[nb[targets[0]] & 7] + ' in ' + sqn(targets[0])); tags.push('attack');
      }
      for (const lt of lineTactics(pos, to)) {
        if (lt.kind === 'pin') { ph.push('crea un\'{{inchiodatura}}: ' + ART[lt.piece] + ' in ' + sqn(lt.sq) + ' non può muoversi senza esporre ' + ART[lt.behind]); tags.push('pin'); }
        else { ph.push('crea un\'{{infilata}} contro ' + ART[lt.piece] + ' e ' + ART[lt.behind]); tags.push('skewer'); }
        break;
      }
      // scacco o attacco di scoperta
      if (check && pos.attackers(pos.kings[them >> 3], us).indexOf(to) < 0) { ph.push('con uno {{scacco di scoperta}}'); tags.push('discovered'); }
    }
    // pezzo lasciato in presa
    if (t !== 6 && !mate) {
      const att = pos.attackers(to, them), def = pos.attackers(to, us);
      const v = Ch.VALUE[promo || t];
      const hang = att.length && (!def.length || att.some(s => Ch.VALUE[nb[s] & 7] < v));
      if (hang && !(capT && Ch.VALUE[capT] >= v)) { tags.push('hangs'); negText.hangs = 'ma lascia ' + ART[promo || t] + ' in presa in ' + sqn(to); ph.push(negText.hangs); }
    }
    if (t === 6 && before.phase <= 8 && !(fl & Ch.F_CASTLE)) { ph.push('attiva il re, che nel finale diventa un pezzo forte'); tags.push('kingactive'); }
    const after = features(pos);
    if (t === 1 && after.passed[us >> 3].indexOf(to) >= 0 && !promo) { ph.push('spinge un {{pedone passato}}'); tags.push('passed'); }
    pos.unmake();
    if (!ph.length) {
      ph.push(t === 1 ? pick(['avanza il pedone e guadagna spazio', 'spinge il pedone']) :
        pick(['migliora la posizione ' + ['', '', 'del cavallo', "dell'alfiere", 'della torre', 'della donna', 'del re'][t], 'riposiziona ' + ART[t] + ' su una casa più attiva']));
      tags.push('quiet');
    }
    const NEG = ['rim', 'earlyqueen', 'kingwalk', 'hangs'];
    const good = ph.filter(x => !NEG.some(n => negText[n] === x));
    return { san, phrases: ph, good: good.length ? good : ['migliora la posizione ' + ['', 'del pedone', 'del cavallo', "dell'alfiere", 'della torre', 'della donna', 'del re'][t]], tags, piece: t, capture: capT, check, mate };
  }

  // ------------------------------------------------------------ classificazione
  const CLASSES = {
    brilliant: { name: 'Brillante', icon: '!!', color: '#1baca6' },
    best: { name: 'Ottima', icon: '★', color: '#5c8bb0' },
    good: { name: 'Buona', icon: '✓', color: '#81b64c' },
    inaccuracy: { name: 'Imprecisione', icon: '?!', color: '#f7c631' },
    mistake: { name: 'Errore', icon: '?', color: '#e58f2a' },
    blunder: { name: 'Svista', icon: '??', color: '#ca3431' },
    book: { name: 'Teoria', icon: '📖', color: '#a88865' }
  };

  function classify(lossWin, isBest, sacrifice, scoreAfterMover) {
    if (isBest && sacrifice && scoreAfterMover > -50) return 'brilliant';
    if (isBest || lossWin < 2) return 'best';
    if (lossWin < 5) return 'good';
    if (lossWin < 10) return 'inaccuracy';
    if (lossWin < 20) return 'mistake';
    return 'blunder';
  }

  function accuracyFromLoss(loss) {
    return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
  }

  function evalText(scoreWhite) {
    const Ch = C();
    if (Ch.isMateScore(scoreWhite)) {
      const n = Ch.mateIn(scoreWhite);
      return (n > 0 ? '' : '-') + 'M' + Math.abs(n);
    }
    const v = scoreWhite / 100;
    return (v > 0 ? '+' : '') + v.toFixed(1);
  }

  function verdict(scoreWhite) {
    const Ch = C();
    if (Ch.isMateScore(scoreWhite)) {
      const n = Ch.mateIn(scoreWhite);
      return (n > 0 ? 'il Bianco' : 'il Nero') + ' ha uno scacco matto forzato in ' + Math.abs(n) + (Math.abs(n) === 1 ? ' mossa' : ' mosse');
    }
    const a = Math.abs(scoreWhite), side = scoreWhite > 0 ? 'il Bianco' : 'il Nero';
    if (a < 35) return 'la posizione è in equilibrio';
    if (a < 100) return side + ' sta leggermente meglio';
    if (a < 250) return side + ' sta meglio';
    if (a < 600) return side + ' sta nettamente meglio';
    return side + ' è in posizione vincente';
  }

  // ------------------------------------------------------------ frasi del maestro
  function colorName(c) { return c === 0 || c === 'w' ? 'il Bianco' : 'il Nero'; }

  // spiegazione completa di una mossa analizzata
  function explainAnalysed(a) {
    // a: {fenBefore, uci, cls, bestUci, replyUci, scoreAfterWhite, color}
    const Ch = C();
    const pos = new Ch.Position(a.fenBefore);
    const m = pos.parseMove(a.uci);
    if (!m) return '';
    const d = describeMove(pos, m);
    const who = cap(colorName(a.color));
    let html = who + ' gioca ' + mv(d.san) + ': ' + d.phrases.join(', ') + '. ';
    let best = null;
    if (a.bestUci && a.bestUci !== a.uci) {
      const bm = pos.parseMove(a.bestUci);
      if (bm) best = describeMove(pos, bm);
    }
    const cls = a.cls;
    if (cls === 'book') html += pick(['È una mossa di teoria, conosciuta da secoli.', 'Mossa da manuale: fa parte della teoria delle aperture.']);
    else if (cls === 'brilliant') html += pick(['Mossa brillante! Sembra regalare materiale, ma i calcoli dicono che funziona.', 'Che colpo! È un sacrificio corretto: la posizione resta ottima.']);
    else if (cls === 'best') html += pick(['È la mossa migliore.', 'Ottima scelta, proprio quella che avrei giocato io.', 'Perfetto: è la mossa più forte.']);
    else if (cls === 'good') html += 'Mossa buona' + (best ? ', anche se ' + mv(best.san) + ' era un po\' più precisa.' : '.');
    else {
      const intro = cls === 'inaccuracy' ? pick(["È un'imprecisione: si perde un po' di vantaggio.", "Piccola imprecisione."]) :
        cls === 'mistake' ? pick(['È un errore.', 'Questa mossa è un errore.']) :
          pick(['È una svista grave!', 'Attenzione, questa è una svista!']);
      html += intro + ' ';
      if (a.replyUci) {
        const after = new Ch.Position(a.fenBefore); after.make(m);
        const rm = after.parseMove(a.replyUci);
        if (rm && (cls === 'blunder' || cls === 'mistake')) {
          const r = describeMove(after, rm);
          const important = r.tags.some(x => ['capture', 'mate', 'check', 'fork', 'pin', 'skewer', 'attack'].indexOf(x) >= 0);
          if (important) html += "Ora l'avversario può rispondere " + mv(r.san) + ', che ' + r.phrases.slice(0, 2).join(' e ') + '. ';
        }
      }
      if (best) html += 'Era meglio ' + mv(best.san) + ', che ' + best.good.slice(0, 2).join(' e ') + '.';
    }
    return linkTerms(html);
  }

  // spiegazione breve della mossa migliore
  function explainBest(fen, bestUci, pvUci) {
    const Ch = C();
    const pos = new Ch.Position(fen);
    const m = pos.parseMove(bestUci);
    if (!m) return 'Non ci sono mosse da giocare in questa posizione.';
    const d = describeMove(pos, m);
    let html = 'La mossa migliore era ' + mv(d.san) + ': ' + d.good.join(', ') + '.';
    if (pvUci && pvUci.length > 1) {
      const sans = [];
      for (const u of pvUci.slice(0, 5)) { const mm = pos.parseMove(u); if (!mm) break; sans.push(mv(pos.san(mm))); pos.make(mm); }
      if (sans.length > 1) html += ' Una possibile continuazione: ' + sans.join(' ') + '.';
    }
    return linkTerms(html);
  }

  // quale minaccia ha l'avversario? (threat = risultato dell'analisi con il turno passato all'avversario)
  function explainThreat(fen, threat, myScore) {
    const Ch = C();
    const pos = new Ch.Position(fen);
    const me = pos.turn >> 3;
    let html = '';
    if (pos.inCheck(pos.turn)) {
      html = 'Sei sotto scacco! Prima di tutto devi parare lo scacco: puoi muovere il re, catturare il pezzo che dà scacco oppure metterti in mezzo.';
      return linkTerms(html);
    }
    if (threat && threat.uci) {
      const flipped = flipTurn(fen);
      const tp = new Ch.Position(flipped);
      const tm = tp.parseMove(threat.uci);
      const gain = threat.score - (-(myScore || 0));
      if (tm) {
        const d = describeMove(tp, tm);
        const serious = Ch.isMateScore(threat.score) || gain > 120 || d.tags.indexOf('capture') >= 0 && gain > 60;
        if (serious) {
          if (Ch.isMateScore(threat.score) && threat.score > 0) html += 'Attenzione: l\'avversario minaccia lo scacco matto! ';
          html += 'Se fosse il suo turno giocherebbe ' + mv(d.san) + ', che ' + d.phrases.slice(0, 2).join(' e ') + '. ';
        } else {
          html += 'Non vedo minacce immediate: la mossa più utile per l\'avversario sarebbe ' + mv(d.san) + ', ma non è pericolosa. ';
        }
      }
    }
    const f = features(pos);
    const hanging = f.hanging[me].filter(s => (pos.b[s] & 7) !== 1 || f.hanging[me].length < 3);
    if (hanging.length) {
      html += 'Controlla i tuoi pezzi: ' + joinList(hanging.slice(0, 3).map(s => ART[pos.b[s] & 7] + ' in ' + Ch.sqName(s))) + (hanging.length > 1 ? ' sono attaccati e poco difesi.' : ' è attaccato e poco difeso.');
    }
    if (!html) html = 'Non vedo minacce: puoi pensare con calma al tuo piano.';
    return linkTerms(html);
  }

  function flipTurn(fen) {
    const p = fen.split(' ');
    p[1] = p[1] === 'w' ? 'b' : 'w';
    p[3] = '-';
    return p.join(' ');
  }

  // qual è il piano?
  function explainPlan(fen, bestUci) {
    const Ch = C();
    const pos = new Ch.Position(fen);
    const me = pos.turn >> 3, op = 1 - me;
    const f = features(pos);
    const tips = [];
    const opening = f.phase >= 20 && pos.full <= 14;
    const endgame = f.phase <= 8;
    const matDiff = f.material[me] - f.material[op];
    if (opening) {
      if (f.undeveloped[me] >= 2) tips.push('completa lo {{sviluppo}}: hai ancora ' + f.undeveloped[me] + ' pezzi minori sulla prima traversa');
      if (f.king[me] === 'center') tips.push('metti il re al sicuro con l\'{{arrocco}}');
      if (f.undeveloped[me] < 2 && f.king[me] === 'castled') tips.push('collega le torri e porta una torre al centro');
      tips.push('controlla il {{centro}} con pedoni e pezzi');
    } else if (endgame) {
      tips.push('attiva il re e portalo verso il centro');
      if (f.passed[me].length) tips.push('spingi il {{pedone passato}} in ' + Ch.sqName(f.passed[me][0]) + ', accompagnandolo con il re o con la torre');
      if (f.passed[op].length) tips.push('blocca il pedone passato avversario in ' + Ch.sqName(f.passed[op][0]) + ' con un pezzo davanti a lui');
      if (!f.passed[me].length && f.counts[me][1] > f.counts[op][1]) tips.push('crea un pedone passato sfruttando la tua {{maggioranza di pedoni}}');
    } else {
      if (f.king[op] === 'center' && f.openFiles.length) tips.push('il re avversario è ancora al centro: apri il gioco e attaccalo');
      const myRooksOpen = f.openFiles.length;
      if (myRooksOpen) tips.push('occupa con una torre la {{colonna aperta}} ' + f.openFiles[0]);
      if (f.isolated[op].length) tips.push('attacca il {{pedone isolato}} avversario in ' + Ch.sqName(f.isolated[op][0]));
      if (f.rim[me].length) tips.push('riporta al centro il cavallo in ' + Ch.sqName(f.rim[me][0]) + ': sul bordo rende poco');
      if (f.king[me] === 'center') tips.push('non dimenticare la sicurezza del tuo re: arrocca appena puoi');
      if (!tips.length) tips.push('migliora il pezzo meno attivo e cerca le case deboli dell\'avversario');
    }
    if (matDiff >= 200) tips.unshift('sei in vantaggio di materiale: semplifica scambiando i pezzi, non i pedoni');
    else if (matDiff <= -200) tips.unshift('sei sotto di materiale: cerca attività e complicazioni, evita gli scambi');
    let html = 'Ecco il piano che ti consiglio: ' + tips.slice(0, 3).join('; ') + '.';
    if (bestUci) {
      const bm = pos.parseMove(bestUci);
      if (bm) { const d = describeMove(pos, bm); html += ' In concreto, una buona mossa ora è ' + mv(d.san) + ', che ' + d.good.slice(0, 2).join(' e ') + '.'; }
    }
    return linkTerms(html);
  }

  // chi sta meglio e perché?
  function explainWhoIsBetter(fen, scoreWhite) {
    const Ch = C();
    const pos = new Ch.Position(fen);
    const f = features(pos);
    const reasons = [];
    const diff = (f.material[0] - f.material[1]) / 100;
    if (Math.abs(diff) >= 1) reasons.push((diff > 0 ? 'il Bianco' : 'il Nero') + ' ha più materiale (circa ' + Math.round(Math.abs(diff)) + (Math.round(Math.abs(diff)) === 1 ? ' pedone' : ' pedoni') + ' di vantaggio)');
    else reasons.push('il materiale è pari');
    if (f.counts[0][3] >= 2 && f.counts[1][3] < 2) reasons.push('il Bianco ha la {{coppia degli alfieri}}');
    if (f.counts[1][3] >= 2 && f.counts[0][3] < 2) reasons.push('il Nero ha la {{coppia degli alfieri}}');
    if (f.phase >= 16) {
      if (f.king[0] === 'castled' && f.king[1] !== 'castled') reasons.push('il re nero non è ancora al sicuro');
      if (f.king[1] === 'castled' && f.king[0] !== 'castled') reasons.push('il re bianco non è ancora al sicuro');
      if (f.undeveloped[0] - f.undeveloped[1] >= 2) reasons.push('il Nero è più sviluppato');
      if (f.undeveloped[1] - f.undeveloped[0] >= 2) reasons.push('il Bianco è più sviluppato');
    }
    if (f.passed[0].length > f.passed[1].length) reasons.push('il Bianco ha ' + (f.passed[0].length > 1 ? 'pedoni passati' : 'un {{pedone passato}}'));
    if (f.passed[1].length > f.passed[0].length) reasons.push('il Nero ha ' + (f.passed[1].length > 1 ? 'pedoni passati' : 'un {{pedone passato}}'));
    if (f.isolated[0].length + f.doubled[0] > f.isolated[1].length + f.doubled[1] + 1) reasons.push('il Bianco ha una {{struttura pedonale}} più debole');
    if (f.isolated[1].length + f.doubled[1] > f.isolated[0].length + f.doubled[0] + 1) reasons.push('il Nero ha una {{struttura pedonale}} più debole');
    const mob = f.mobility[0] - f.mobility[1];
    if (Math.abs(mob) >= 8) reasons.push((mob > 0 ? 'i pezzi bianchi' : 'i pezzi neri') + ' sono più attivi');
    let html = cap(verdict(scoreWhite)) + ' (valutazione ' + evalText(scoreWhite) + '). ';
    html += 'Motivi: ' + reasons.join('; ') + '.';
    return linkTerms(html);
  }

  // ------------------------------------------------------------ glossario
  const GLOSSARY = [
    ['Apertura', 'La prima fase della partita: si sviluppano i pezzi, si lotta per il centro e si mette al sicuro il re.'],
    ['Mediogioco', 'La fase centrale della partita, dopo lo sviluppo dei pezzi: è il momento dei piani e degli attacchi.'],
    ['Finale', 'L\'ultima fase della partita, con pochi pezzi sulla scacchiera. Il re diventa un pezzo attivo.'],
    ['Sviluppo', 'Portare in gioco i pezzi (soprattutto cavalli e alfieri) dalle loro case iniziali.'],
    ['Centro', 'Le quattro case centrali e4, d4, e5, d5. Chi le controlla ha più spazio e pezzi più mobili.'],
    ['Arrocco', 'Mossa speciale di re e torre: il re si sposta di due case verso la torre e la torre lo scavalca. Serve a proteggere il re.'],
    ['Scacco', 'Attacco diretto al re. Chi è sotto scacco deve pararlo subito.'],
    ['Scacco matto', 'Scacco a cui non si può sfuggire: la partita finisce e vince chi dà matto.'],
    ['Stallo', 'Chi deve muovere non è sotto scacco ma non ha mosse legali: la partita è patta.'],
    ['Patta', 'Partita finita in parità.'],
    ['En passant', 'Cattura speciale: un pedone può catturare un pedone avversario appena avanzato di due case, come se fosse avanzato di una sola. Va fatta subito.'],
    ['Promozione', 'Quando un pedone raggiunge l\'ultima traversa diventa un altro pezzo a scelta (quasi sempre la donna).'],
    ['Forchetta', 'Un pezzo attacca contemporaneamente due o più pezzi avversari. Il cavallo è il re delle forchette.'],
    ['Inchiodatura', 'Un pezzo non può muoversi perché dietro di lui c\'è un pezzo più prezioso (o il re) che resterebbe esposto.'],
    ['Infilata', 'Il contrario dell\'inchiodatura: si attacca un pezzo prezioso che, spostandosi, lascia scoperto un pezzo dietro di sé.'],
    ['Attacco di scoperta', 'Si muove un pezzo che "copriva" la linea di un altro pezzo, scoprendo un attacco.'],
    ['Scacco di scoperta', 'Attacco di scoperta in cui il pezzo scoperto dà scacco al re.'],
    ['Scacco doppio', 'Scacco dato contemporaneamente da due pezzi: l\'unica difesa è muovere il re.'],
    ['Deviazione', 'Si costringe un pezzo avversario ad abbandonare un compito importante (es. difendere una casa).'],
    ['Adescamento', 'Si attira un pezzo avversario (spesso il re) su una casa dove sarà colpito da una tattica.'],
    ['Eliminazione del difensore', 'Si cattura o si allontana il pezzo che difende qualcosa di importante.'],
    ['Sacrificio', 'Si cede materiale volontariamente per ottenere un vantaggio maggiore: attacco, matto o posizione.'],
    ['Gambetto', 'Apertura in cui si sacrifica un pedone per ottenere sviluppo rapido o iniziativa.'],
    ['Pedone passato', 'Pedone che non ha pedoni avversari davanti a sé né sulle colonne vicine: può correre verso la promozione.'],
    ['Pedone isolato', 'Pedone senza pedoni amici sulle colonne vicine: non può essere difeso da altri pedoni.'],
    ['Pedoni doppiati', 'Due pedoni dello stesso colore sulla stessa colonna: di solito sono una debolezza.'],
    ['Pedone arretrato', 'Pedone rimasto indietro rispetto ai pedoni vicini, che non può avanzare facilmente.'],
    ['Struttura pedonale', 'La disposizione dei pedoni: decide i piani di entrambi i giocatori.'],
    ['Catena di pedoni', 'Pedoni disposti in diagonale che si proteggono a vicenda. Si attacca alla base.'],
    ['Maggioranza di pedoni', 'Avere più pedoni dell\'avversario su un lato della scacchiera: serve a creare un pedone passato.'],
    ['Casa debole', 'Casa che non può più essere difesa dai pedoni: ottima per piazzarci un pezzo avversario.'],
    ['Avamposto', 'Casa avanzata, protetta da un proprio pedone e non attaccabile dai pedoni avversari. Ideale per un cavallo.'],
    ['Colonna aperta', 'Colonna senza pedoni: è l\'autostrada delle torri.'],
    ['Colonna semiaperta', 'Colonna in cui manca solo il proprio pedone: la torre attacca il pedone avversario.'],
    ['Settima traversa', 'Per il Bianco la settima, per il Nero la seconda: una torre lì attacca pedoni e blocca il re.'],
    ['Alfiere buono', 'Alfiere che non è ostacolato dai propri pedoni (che stanno su case dell\'altro colore).'],
    ['Alfiere cattivo', 'Alfiere bloccato dai propri pedoni, piazzati su case del suo stesso colore.'],
    ['Coppia degli alfieri', 'Avere entrambi gli alfieri contro alfiere e cavallo o due cavalli: un vantaggio nelle posizioni aperte.'],
    ['Fianchetto', 'Sviluppo dell\'alfiere in b2/g2 (o b7/g7) dopo aver spinto il pedone b o g.'],
    ['Opposizione', 'Nei finali di pedoni: i re uno di fronte all\'altro con una casa in mezzo. Chi NON deve muovere ha l\'opposizione.'],
    ['Regola del quadrato', 'Metodo per capire se il re raggiunge un pedone passato: se il re entra nel "quadrato" del pedone, lo ferma.'],
    ['Zugzwang', 'Situazione in cui qualsiasi mossa peggiora la propria posizione: si vorrebbe "passare".'],
    ['Tempo', 'Una mossa. "Guadagnare un tempo" significa fare una mossa utile costringendo l\'avversario a reagire.'],
    ['Iniziativa', 'La possibilità di fare minacce continue, costringendo l\'avversario a difendersi.'],
    ['Qualità', 'La differenza fra una torre e un pezzo minore. "Vincere la qualità" = prendere una torre cedendo un alfiere o un cavallo.'],
    ['In presa', 'Pezzo che può essere catturato senza adeguata difesa.'],
    ['Matto del corridoio', 'Scacco matto dato da torre o donna sull\'ultima traversa, con il re chiuso dai propri pedoni.'],
    ['Matto dell\'imbecille', 'Il matto più veloce possibile, in due mosse: 1.f3 e5 2.g4 Dh4#. Nasce da due mosse che indeboliscono il re.'],
    ['Matto affogato', 'Matto dato dal cavallo a un re circondato e bloccato dai propri pezzi.'],
    ['Profilassi', 'Mossa che previene i piani dell\'avversario prima che diventino pericolosi.'],
    ['Variante', 'Una sequenza di mosse possibili analizzata a partire da una posizione.'],
    ['Valutazione', 'Il giudizio numerico sulla posizione: +1 vuol dire che il Bianco è avanti di circa un pedone.'],
    ['Notazione algebrica', 'Il modo di scrivere le mosse: lettera del pezzo + casa d\'arrivo (es. Cf3). Il pedone non ha lettera.'],
    ['Lucena', 'Posizione vinta di finale torre e pedone contro torre: si vince "costruendo il ponte" con la torre.'],
    ['Philidor', 'Posizione patta di finale torre e pedone contro torre: la torre difende dalla terza traversa.']
  ];
  const GLOSS_MAP = {};
  for (const [t, d] of GLOSSARY) GLOSS_MAP[t.toLowerCase()] = d;

  function linkTerms(html) {
    html = html.replace(/ e ma /g, ', ma ').replace(/, ma lascia/g, ', ma lascia');
    return html.replace(/\{\{([^}]+)\}\}/g, (_, t) => '<span class="term" data-term="' + t + '">' + t + '</span>');
  }
  function definition(term) {
    const key = term.toLowerCase();
    if (GLOSS_MAP[key]) return GLOSS_MAP[key];
    // forme al plurale o simili
    for (const k in GLOSS_MAP) if (key.indexOf(k) === 0 || k.indexOf(key) === 0) return GLOSS_MAP[k];
    return null;
  }

  window.Tutor = {
    NAME, ART, AVATAR, CLASSES, GLOSSARY, Voice,
    displaySan, mv, sanToWords, toSpeech, rich, esc,
    features, describeMove, classify, accuracyFromLoss, evalText, verdict,
    explainAnalysed, explainBest, explainThreat, explainPlan, explainWhoIsBetter, flipTurn,
    linkTerms, definition, pick
  };
})();
