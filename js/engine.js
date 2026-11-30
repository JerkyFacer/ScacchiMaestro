/*
 * Motore CPU: esegue la ricerca in un Web Worker (creato da un Blob, così funziona
 * anche aprendo index.html con un doppio clic). Se i worker non sono disponibili,
 * la ricerca gira nella pagina.
 */
(function () {
  'use strict';

  // Livelli di difficoltà: profondità, "rumore" in centipedoni, probabilità di mossa casuale
  const LEVELS = [
    { d: 1, noise: 350, rand: 0.30 }, { d: 1, noise: 260, rand: 0.22 }, { d: 1, noise: 200, rand: 0.15 },
    { d: 2, noise: 150, rand: 0.10 }, { d: 2, noise: 120, rand: 0.07 }, { d: 2, noise: 90, rand: 0.05 },
    { d: 3, noise: 70, rand: 0.03 }, { d: 3, noise: 55, rand: 0.02 }, { d: 3, noise: 40, rand: 0.01 },
    { d: 4, noise: 30, rand: 0 }, { d: 4, noise: 22, rand: 0 }, { d: 5, noise: 15, rand: 0 },
    { t: 250, d: 5 }, { t: 400, d: 6 }, { t: 600, d: 7 }, { t: 900, d: 8 },
    { t: 1300, d: 10 }, { t: 1800, d: 12 }, { t: 2500, d: 16 }, { t: 3500, d: 64 }
  ];
  // Livelli 9-20 con Stockfish: "Skill Level" (0-20), profondità massima e tempo per mossa
  const SF_LEVELS = [
    { skill: 0, depth: 4, t: 300 }, { skill: 2, depth: 5, t: 400 }, { skill: 4, depth: 6, t: 500 },
    { skill: 6, depth: 7, t: 600 }, { skill: 8, depth: 8, t: 700 }, { skill: 10, depth: 9, t: 800 },
    { skill: 12, depth: 10, t: 900 }, { skill: 14, depth: 12, t: 1000 }, { skill: 16, depth: 14, t: 1200 },
    { skill: 18, t: 1500 }, { skill: 20, t: 2000 }, { skill: 20, t: 3500 }
  ];
  const SF_ELO = [1250, 1400, 1550, 1700, 1850, 2000, 2150, 2300, 2450, 2600, 2800, 3000];
  const TIERS = [
    { from: 1, name: 'Principiante', piece: 'P', color: '#8bc34a' },
    { from: 4, name: 'Esordiente', piece: 'N', color: '#4caf50' },
    { from: 7, name: 'Amatore', piece: 'B', color: '#26a69a' },
    { from: 9, name: 'Giocatore di club', piece: 'R', color: '#42a5f5' },
    { from: 12, name: 'Esperto', piece: 'Q', color: '#7e57c2' },
    { from: 14, name: 'Candidato Maestro', piece: 'K', color: '#ec407a' },
    { from: 16, name: 'Maestro', piece: 'Q', color: '#ff7043' },
    { from: 18, name: 'Gran Maestro', piece: 'K', color: '#ffb300' },
    { from: 20, name: 'Stockfish al massimo', piece: 'K', color: '#e53935' }
  ];
  function levelInfo(level) {
    let tier = TIERS[0];
    for (const t of TIERS) if (level >= t.from) tier = t;
    const sf = level >= 9 && Engine.stockfishUsable();
    const elo = level <= 8 ? 300 + level * 100 : sf ? SF_ELO[level - 9] : 300 + level * 100;
    return { level, elo, name: sf || level < 20 ? tier.name : 'Gran Maestro', piece: tier.piece, color: tier.color, stockfish: sf };
  }

  // ------------------------------------------------------------ Stockfish 11
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = () => res(); s.onerror = () => rej(new Error('impossibile caricare ' + src));
      document.head.appendChild(s);
    });
  }

  const SF = {
    state: 'idle', kind: '', worker: null, queue: [], current: null, readyP: null, waiters: [],

    load() {
      if (this.readyP) return this.readyP;
      this.state = 'loading';
      this.readyP = (async () => {
        let ok = false;
        try {
          await loadScript('js/stockfish/sf-engine.js');
          if (typeof WebAssembly === 'object') {
            await loadScript('js/stockfish/sf-wasm.js');
            ok = await this.start('wasm');
          }
        } catch (e) { ok = false; }
        if (!ok) {
          try { await loadScript('js/stockfish/sf-asm.js'); ok = await this.start('asm'); } catch (e) { ok = false; }
        }
        this.state = ok ? 'ready' : 'failed';
        window.SF_JS = window.SF_WASM_B64 = window.SF_ASM = undefined; // libera memoria
        if (window.App && App.onEngineState) App.onEngineState(this.state);
        return ok;
      })();
      return this.readyP;
    },

    start(kind) {
      return new Promise((resolve) => {
        let src;
        if (kind === 'wasm') {
          src = 'self.__SF_BIN__=(function(b){var s=atob(b),n=s.length,u=new Uint8Array(n);for(var i=0;i<n;i++)u[i]=s.charCodeAt(i);return u;})("' + window.SF_WASM_B64 + '");\n' + window.SF_JS;
        } else src = window.SF_ASM;
        if (!src) return resolve(false);
        let w;
        try { w = new Worker(URL.createObjectURL(new Blob([src], { type: 'application/javascript' }))); } catch (e) { return resolve(false); }
        let done = false;
        const fail = () => { if (done) return; done = true; try { w.terminate(); } catch (e) { /* ignorato */ } resolve(false); };
        const timer = setTimeout(fail, 20000);
        w.onerror = (e) => { if (e && e.preventDefault) e.preventDefault(); fail(); };
        w.onmessage = (e) => {
          const line = String(e.data);
          if (!done) {
            if (line === 'uciok') { w.postMessage('setoption name Hash value 32'); w.postMessage('isready'); }
            else if (line === 'readyok') {
              done = true; clearTimeout(timer);
              this.worker = w; this.kind = kind;
              w.onmessage = (ev) => this.onLine(String(ev.data));
              w.onerror = () => { this.state = 'failed'; this.rejectAll(new Error('Stockfish si è fermato')); };
              resolve(true);
            }
            return;
          }
        };
        w.postMessage('uci');
      });
    },

    onLine(line) {
      const job = this.current;
      if (!job) return;
      if (line.indexOf('info ') === 0 && line.indexOf(' pv ') > 0 && (line.indexOf(' multipv ') < 0 || line.indexOf(' multipv 1 ') > 0)) {
        const d = line.match(/ depth (\d+)/), cp = line.match(/ score cp (-?\d+)/), mt = line.match(/ score mate (-?\d+)/), pv = line.match(/ pv (.+)$/);
        if (line.indexOf(' lowerbound') > 0 || line.indexOf(' upperbound') > 0) return;
        job.info = { depth: d ? +d[1] : 0, cp: cp ? +cp[1] : null, mate: mt ? +mt[1] : null, pv: pv ? pv[1].trim().split(/\s+/) : [] };
      } else if (line.indexOf('bestmove') === 0) {
        this.current = null;
        const best = line.split(/\s+/)[1];
        if (job.cancelled) job.reject(new Error('annullato'));
        else job.resolve({ best, info: job.info || {} });
        this.pump();
      }
    },

    run(cmds) {
      return new Promise((resolve, reject) => {
        this.queue.push({ cmds, resolve, reject, info: null });
        this.pump();
      });
    },

    pump() {
      if (this.current || !this.queue.length || !this.worker) return;
      this.current = this.queue.shift();
      for (const c of this.current.cmds) this.worker.postMessage(c);
    },

    cancelAll() {
      const q = this.queue; this.queue = [];
      for (const j of q) j.reject(new Error('annullato'));
      if (this.current && !this.current.cancelled) { this.current.cancelled = true; this.worker && this.worker.postMessage('stop'); }
    },

    rejectAll(err) {
      const q = this.queue; this.queue = [];
      for (const j of q) j.reject(err);
      if (this.current) { this.current.reject(err); this.current = null; }
    }
  };

  // converte il risultato di Stockfish nel formato usato dall'app
  function sfResult(fen, moves, r) {
    const C = window.Chess;
    const pos = new C.Position(fen);
    for (const u of moves || []) { const m = pos.parseMove(u); if (!m) break; pos.make(m); }
    const m = pos.parseMove(r.best);
    if (!m) throw new Error('mossa di Stockfish non valida: ' + r.best);
    const info = r.info;
    let score = 0;
    if (info.mate != null) score = info.mate > 0 ? C.MATE - (2 * info.mate - 1) : -(C.MATE - 2 * Math.abs(info.mate));
    else if (info.cp != null) score = info.cp;
    let pv = info.pv && info.pv.length && info.pv[0] === r.best ? info.pv : [r.best];
    return { uci: pos.uci(m), san: pos.san(m), score, depth: info.depth || 0, pv, engine: 'stockfish' };
  }

  function noMoves(fen, moves) {
    const C = window.Chess;
    const pos = new C.Position(fen);
    for (const u of moves || []) { const m = pos.parseMove(u); if (!m) break; pos.make(m); }
    if (pos.legalMoves().length) return null;
    return { none: true, score: pos.inCheck(pos.turn) ? -C.MATE : 0, pv: [] };
  }

  function posCmd(fen, moves) {
    return 'position fen ' + fen + (moves && moves.length ? ' moves ' + moves.join(' ') : '');
  }

  // Codice eseguito dentro il worker (o nella pagina come ripiego)
  function workerMain(scope, C, LEVELS) {
    const searcher = new C.Searcher();
    function build(fen, moves) {
      const pos = new C.Position(fen);
      for (const u of moves || []) {
        const m = pos.parseMove(u);
        if (!m) break;
        pos.make(m);
      }
      return pos;
    }
    function gauss() {
      let u = 0, v = 0;
      while (!u) u = Math.random();
      while (!v) v = Math.random();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }
    function result(pos, r) {
      return {
        uci: pos.uci(r.move), san: pos.san(r.move), score: r.score, depth: r.depth,
        pv: (function () {
          const out = []; let n = 0;
          for (const m of r.pv) { out.push(pos.uci(m)); pos.make(m); n++; }
          while (n--) pos.unmake();
          return out;
        })(), nodes: r.nodes
      };
    }
    function handle(msg) {
      const pos = build(msg.fen, msg.moves);
      if (msg.cmd === 'think') {
        const cfg = LEVELS[Math.max(0, Math.min(19, (msg.level || 10) - 1))];
        const legal = pos.legalMoves();
        if (!legal.length) return { none: true };
        if (cfg.t) {
          const t = msg.maxTime ? Math.min(cfg.t, msg.maxTime) : cfg.t;
          const r = searcher.search(pos, { timeMs: t, maxDepth: cfg.d });
          return result(pos, r);
        }
        if (cfg.rand && Math.random() < cfg.rand) {
          const m = legal[Math.floor(Math.random() * legal.length)];
          return { uci: pos.uci(m), san: pos.san(m), score: 0, depth: 0, pv: [pos.uci(m)] };
        }
        const r = searcher.search(pos, { timeMs: 1500, maxDepth: cfg.d, multi: true });
        let bi = 0, bs = -Infinity;
        for (let i = 0; i < r.scores.length; i++) {
          const mate = C.isMateScore(r.scores[i]);
          const s = r.scores[i] + (mate && cfg.noise < 100 ? 0 : gauss() * cfg.noise);
          if (s > bs) { bs = s; bi = i; }
        }
        const m = r.legal[bi];
        return { uci: pos.uci(m), san: pos.san(m), score: r.scores[bi], depth: r.depth, pv: [pos.uci(m)] };
      }
      if (msg.cmd === 'analyse') {
        if (!pos.legalMoves().length) {
          const st = pos.inCheck(pos.turn) ? -C.MATE : 0;
          return { none: true, score: st, pv: [] };
        }
        const r = searcher.search(pos, { timeMs: msg.timeMs || 500, maxDepth: msg.depth || 64 });
        return result(pos, r);
      }
      if (msg.cmd === 'clear') { searcher.clear(); return { ok: true }; }
      return { error: 'comando sconosciuto' };
    }
    if (scope) {
      scope.onmessage = function (e) {
        let out;
        try { out = handle(e.data); } catch (err) { out = { error: String(err && err.message || err) }; }
        out.id = e.data.id;
        scope.postMessage(out);
      };
    }
    return handle;
  }

  const Engine = {
    LEVELS, SF_LEVELS, levelInfo, SF,
    worker: null, local: null, pending: {}, nextId: 1,

    // Stockfish è utilizzabile (o lo sarà a breve)?
    stockfishUsable() {
      const pref = window.App && App.settings ? App.settings.engine : 'auto';
      return pref !== 'internal' && SF.state !== 'failed';
    },
    stockfishStatus() {
      if (window.App && App.settings && App.settings.engine === 'internal') return 'disattivato';
      return { idle: 'non ancora avviato', loading: 'in avvio…', ready: 'attivo (' + (SF.kind === 'wasm' ? 'WebAssembly' : 'asm.js') + ')', failed: 'non disponibile su questo dispositivo' }[SF.state];
    },
    async useSF() {
      if (!this.stockfishUsable()) return false;
      if (SF.state === 'idle') SF.load();
      if (SF.state === 'loading') await SF.readyP;
      return SF.state === 'ready';
    },

    init() {
      if (!SF.readyP && this.stockfishUsable() && typeof document !== 'undefined') setTimeout(() => SF.load(), 1500);
      if (this.worker || this.local) return;
      try {
        const src = 'var ChessCore = ' + ChessCore.toString() + ';\n' +
          'var LEVELS = ' + JSON.stringify(LEVELS) + ';\n' +
          '(' + workerMain.toString() + ')(self, ChessCore(), LEVELS);';
        const url = URL.createObjectURL(new Blob([src], { type: 'application/javascript' }));
        this.worker = new Worker(url);
        this.worker.onmessage = (e) => {
          const p = this.pending[e.data.id];
          if (!p) return;
          delete this.pending[e.data.id];
          if (e.data.error) p.reject(new Error(e.data.error)); else p.resolve(e.data);
        };
        this.worker.onerror = () => { this.fallback(); };
      } catch (err) {
        this.fallback();
      }
    },

    fallback() {
      if (this.worker) { try { this.worker.terminate(); } catch (e) { /* ignorato */ } }
      this.worker = null;
      this.local = workerMain(null, window.Chess, LEVELS);
      const waiting = this.pending; this.pending = {};
      for (const id in waiting) waiting[id].reject(new Error('motore riavviato'));
    },

    request(msg) {
      this.init();
      const id = this.nextId++;
      msg.id = id;
      return new Promise((resolve, reject) => {
        if (this.worker) {
          this.pending[id] = { resolve, reject };
          this.worker.postMessage(msg);
        } else {
          setTimeout(() => {
            try { const r = this.local(msg); r.id = id; resolve(r); } catch (e) { reject(e); }
          }, 20);
        }
      });
    },

    // annulla le ricerche in corso (es. nuova partita)
    reset() {
      SF.cancelAll();
      const waiting = this.pending; this.pending = {};
      for (const id in waiting) waiting[id].reject(new Error('annullato'));
      if (this.worker) { this.worker.terminate(); this.worker = null; }
      this.init();
    },

    async think(fen, moves, level, maxTime) {
      if (level >= 9 && await this.useSF()) {
        const none = noMoves(fen, moves); if (none) return none;
        const cfg = SF_LEVELS[Math.min(19, level) - 9];
        const t = Math.max(60, maxTime ? Math.min(cfg.t, maxTime) : cfg.t);
        const r = await SF.run(['setoption name Skill Level value ' + cfg.skill, posCmd(fen, moves), 'go movetime ' + t + (cfg.depth ? ' depth ' + cfg.depth : '')]);
        return sfResult(fen, moves, r);
      }
      return this.request({ cmd: 'think', fen, moves, level, maxTime });
    },
    async analyse(fen, moves, timeMs, depth) {
      if (await this.useSF()) {
        const none = noMoves(fen, moves); if (none) return none;
        const r = await SF.run(['setoption name Skill Level value 20', posCmd(fen, moves), 'go movetime ' + Math.max(50, timeMs || 500) + (depth ? ' depth ' + depth : '')]);
        return sfResult(fen, moves, r);
      }
      return this.request({ cmd: 'analyse', fen, moves, timeMs, depth });
    }
  };

  window.Engine = Engine;
})();
