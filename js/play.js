/*
 * Modalità "Gioca": partita contro la CPU, orologio, annulla, suggerimento,
 * patta/abbandono, importazione/esportazione PGN-FEN, analisi post-partita
 * e domande al Maestro.
 */
(function () {
  'use strict';
  const C = () => window.Chess;
  const T = () => window.Tutor;

  const TIME_CONTROLS = [
    { id: 'none', label: 'Senza tempo', base: 0, inc: 0 },
    { id: '1+0', label: 'Bullet 1 min', base: 60, inc: 0 },
    { id: '3+2', label: 'Blitz 3 min + 2 s', base: 180, inc: 2 },
    { id: '5+0', label: 'Blitz 5 min', base: 300, inc: 0 },
    { id: '10+0', label: 'Rapid 10 min', base: 600, inc: 0 },
    { id: '15+10', label: 'Rapid 15 min + 10 s', base: 900, inc: 10 },
    { id: '30+0', label: 'Classica 30 min', base: 1800, inc: 0 }
  ];

  const Play = {
    game: null,
    pos: null,
    viewPly: 0,
    token: 0,
    thinking: false,
    clockTimer: null,
    tab: 'game',
    busy: false,

    init() {
      const el = document.getElementById('view-play');
      el.innerHTML = `
      <div class="game-layout">
        <div class="board-col">
          <div class="player-bar" id="pb-top"></div>
          <div class="board-area"><div class="evalbar" id="evalbar"><div class="fill"></div><span class="num top"></span><span class="num bottom"></span></div><div id="board-play"></div></div>
          <div class="player-bar" id="pb-bottom"></div>
        </div>
        <div class="side-col panel">
          <div class="tabs">
            <button class="tab on" data-tab="game">Partita</button>
            <button class="tab" data-tab="tutor">Maestro</button>
            <button class="tab" data-tab="analysis">Analisi</button>
          </div>
          <div class="tab-body" id="tab-game">
            <div class="opening-name" id="opening-name"></div>
            <div class="moves" id="move-list"></div>
            <div class="nav-row">
              <button class="icon-btn" data-nav="first" title="Inizio">⏮</button>
              <button class="icon-btn" data-nav="prev" title="Indietro">◀</button>
              <button class="icon-btn" data-nav="next" title="Avanti">▶</button>
              <button class="icon-btn" data-nav="last" title="Posizione attuale">⏭</button>
              <button class="icon-btn" data-act="flip" title="Ruota scacchiera">⇅</button>
            </div>
            <div id="game-status"></div>
            <div class="btn-row" id="game-actions">
              <button class="btn small" data-act="hint">💡 Suggerimento</button>
              <button class="btn small" data-act="undo">↶ Annulla mossa</button>
              <button class="btn small" data-act="draw">½ Proponi patta</button>
              <button class="btn small" data-act="resign">🏳 Abbandona</button>
            </div>
            <div class="btn-row" style="margin-top:8px">
              <button class="btn primary" data-act="new">＋ Nuova partita</button>
              <button class="btn small" data-act="import">Importa PGN/FEN</button>
              <button class="btn small" data-act="export">Esporta</button>
              <button class="btn small" data-act="archive">Partite salvate</button>
            </div>
          </div>
          <div class="tab-body hidden" id="tab-tutor">
            <div id="play-tutor"></div>
            <div class="q-grid" id="q-grid">
              <button class="q-btn" data-q="why">Perché questa mossa?</button>
              <button class="q-btn" data-q="best">Qual era la mossa migliore?</button>
              <button class="q-btn" data-q="threat">Cosa minaccia l'avversario?</button>
              <button class="q-btn" data-q="plan">Qual è il piano adesso?</button>
              <button class="q-btn" data-q="who">Chi sta meglio e perché?</button>
              <button class="q-btn" data-q="repeat">Ripeti la spiegazione</button>
            </div>
            <p class="small muted" style="margin-top:12px">Le domande si riferiscono alla posizione mostrata sulla scacchiera. Puoi tornare indietro nella partita e chiedere spiegazioni su qualsiasi mossa.</p>
          </div>
          <div class="tab-body hidden" id="tab-analysis"></div>
        </div>
      </div>`;

      this.board = new BoardView(document.getElementById('board-play'), {
        onMove: (uci) => this.onUserMove(uci)
      });
      this.tutor = App.tutorBox(document.getElementById('play-tutor'));
      this.tutor.say('Ciao! Sono il Maestro Ettore. Durante la partita puoi chiedermi perché una mossa è buona o sbagliata, quale sarebbe stata la migliore e qual è il piano. Buon divertimento!', { speak: false });

      el.querySelectorAll('.tab').forEach(t => t.onclick = () => this.setTab(t.dataset.tab));
      el.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => this.nav(b.dataset.nav));
      el.querySelectorAll('[data-act]').forEach(b => b.onclick = () => this.action(b.dataset.act));
      el.querySelectorAll('[data-q]').forEach(b => b.onclick = () => this.question(b.dataset.q));
      document.getElementById('move-list').addEventListener('click', e => {
        const m = e.target.closest('.m[data-ply]');
        if (m) this.goto(+m.dataset.ply);
      });
      document.addEventListener('keydown', e => {
        if (App.view !== 'play' || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
        if (e.key === 'ArrowLeft') { this.nav('prev'); e.preventDefault(); }
        if (e.key === 'ArrowRight') { this.nav('next'); e.preventDefault(); }
      });
      window.addEventListener('resize', () => this.renderBars());

      const saved = App.load('game', null);
      if (saved && saved.moves) {
        try { this.restore(saved); } catch (e) { this.game = null; }
      }
      if (!this.game) this.startGame({ color: 'w', level: 4, time: 'none' }, true);
    },

    onShow() {
      if (this.board) this.board.render();
      if (!App.load('welcomed', false)) {
        App.save('welcomed', true);
        this.newGameDialog();
      }
    },
    onHide() { },

    // ------------------------------------------------ gestione partita
    startGame(cfg, silent) {
      Engine.reset();
      this.token++;
      const tc = TIME_CONTROLS.find(t => t.id === cfg.time) || TIME_CONTROLS[0];
      let color = cfg.color;
      if (color === 'r') color = Math.random() < 0.5 ? 'w' : 'b';
      const startFen = cfg.fen || C().START_FEN;
      this.game = {
        startFen, moves: [], userColor: color, level: cfg.level, time: tc.id,
        clocks: tc.base ? { w: tc.base * 1000, b: tc.base * 1000 } : null, inc: tc.inc * 1000,
        result: null, reason: '', analysis: null, live: {}, date: new Date().toISOString(), review: false
      };
      this.pos = new (C().Position)(startFen);
      this.viewPly = 0;
      this.board.setOrientation(color);
      this.board.setPosition(this.pos, { lastMove: null });
      this.setTab('game');
      document.getElementById('tab-analysis').innerHTML = '<p class="muted">L\'analisi sarà disponibile a fine partita.</p>';
      this.refresh();
      this.save();
      if (!silent) {
        const info = Engine.levelInfo(cfg.level);
        this.tutor.say('Nuova partita contro la CPU di livello ' + cfg.level + ' (' + info.name + '). Giochi con il ' + (color === 'w' ? 'Bianco' : 'Nero') + '. ' + T().pick(['In bocca al lupo!', 'Ricorda: sviluppa i pezzi e arrocca presto.', 'Pensa prima di muovere: cosa minaccia l\'avversario?']), { speak: false });
      }
      this.startClock();
      this.maybeCpu();
    },

    restore(s) {
      const pos = new (C().Position)(s.startFen);
      const moves = [];
      for (const u of s.moves) {
        const m = pos.parseMove(u);
        if (!m) break;
        const fenBefore = pos.fen(), san = pos.san(m), by = pos.turn ? 'b' : 'w';
        pos.make(m);
        moves.push({ uci: u, san, fenBefore, by });
      }
      this.game = Object.assign({}, s, { moves, live: {} });
      this.pos = pos;
      this.viewPly = moves.length;
      this.board.setOrientation(this.game.userColor);
      const lm = moves.length ? { from: moves[moves.length - 1].uci.slice(0, 2), to: moves[moves.length - 1].uci.slice(2, 4) } : null;
      this.board.setPosition(this.pos, { lastMove: lm });
      this.refresh();
      if (this.game.analysis) this.renderAnalysis();
      this.startClock();
      this.maybeCpu();
    },

    save() {
      const g = this.game;
      App.save('game', {
        startFen: g.startFen, moves: g.moves.map(m => m.uci), userColor: g.userColor, level: g.level, time: g.time,
        clocks: g.clocks, inc: g.inc, result: g.result, reason: g.reason, analysis: g.analysis, date: g.date, review: g.review, headers: g.headers
      });
    },

    isUserTurn() {
      return this.game && !this.game.result && !this.game.review && (this.pos.turn ? 'b' : 'w') === this.game.userColor;
    },

    onUserMove(uci) {
      if (!this.isUserTurn() || this.viewPly !== this.game.moves.length || this.thinking) return false;
      const m = this.pos.parseMove(uci);
      if (!m) return false;
      const fenBefore = this.pos.fen();
      this.applyMove(m);
      if (this.game.result) return true;
      if (App.settings.commentary !== 'off') this.liveComment(fenBefore, uci, this.game.moves.length - 1).then(() => this.maybeCpu());
      else this.maybeCpu();
      return true;
    },

    applyMove(m) {
      const g = this.game, pos = this.pos, Ch = C();
      const fenBefore = pos.fen(), san = pos.san(m), uci = pos.uci(m), by = pos.turn ? 'b' : 'w';
      const fl = Ch.mFlags(m);
      pos.make(m);
      g.moves.push({ uci, san, fenBefore, by });
      if (g.clocks && g.moves.length > 1) g.clocks[by] += g.inc;
      this.viewPly = g.moves.length;
      this.board.setPosition(pos, { lastMove: { from: uci.slice(0, 2), to: uci.slice(2, 4) }, animate: true });
      if (san.indexOf('+') >= 0 || san.indexOf('#') >= 0) Sound.play('check');
      else if (fl & Ch.F_CASTLE) Sound.play('castle');
      else if (fl & Ch.F_CAP) Sound.play('capture');
      else Sound.play('move');
      const st = pos.status();
      if (st !== 'ongoing') {
        const reasons = { checkmate: 'scacco matto', stalemate: 'stallo', insufficient: 'materiale insufficiente', fifty: 'regola delle 50 mosse', threefold: 'triplice ripetizione' };
        this.finish(st === 'checkmate' ? (by === 'w' ? '1-0' : '0-1') : '1/2-1/2', reasons[st]);
      }
      this.refresh();
      this.save();
    },

    maybeCpu() {
      const g = this.game;
      if (!g || g.result || g.review || this.thinking) return;
      if ((this.pos.turn ? 'b' : 'w') === g.userColor) return;
      this.cpuMove();
    },

    async cpuMove() {
      const g = this.game, token = this.token;
      this.thinking = true;
      this.renderBars();
      const t0 = Date.now();
      let uci = null, score = null;
      try {
        let bookSan = g.level >= 6 && g.startFen === C().START_FEN ? Openings.bookMove(this.pos) : null;
        if (bookSan) {
          const m = this.pos.parseMove(bookSan);
          uci = m ? this.pos.uci(m) : null;
        }
        if (!uci) {
          let maxTime;
          if (g.clocks) {
            const left = g.clocks[this.pos.turn ? 'b' : 'w'];
            maxTime = Math.max(80, Math.min(left / 30 + g.inc * 0.6, left / 4));
          }
          const r = await Engine.think(g.startFen, g.moves.map(m => m.uci), g.level, maxTime);
          if (token !== this.token) return;
          uci = r.uci; score = r.score;
        }
      } catch (e) {
        if (token !== this.token) return;
        this.thinking = false;
        this.renderBars();
        return;
      }
      const wait = Math.max(0, (g.level < 6 ? 500 : 300) - (Date.now() - t0));
      await new Promise(r => setTimeout(r, wait));
      if (token !== this.token || g.result) { this.thinking = false; return; }
      this.thinking = false;
      const white = score != null ? (this.pos.turn === 0 ? score : -score) : null;
      const m = this.pos.parseMove(uci);
      if (m) this.applyMove(m);
      if (white != null && g.level >= 10) { g.live[g.moves.length] = white; this.renderEval(); }
      this.renderBars();
    },

    finish(result, reason) {
      const g = this.game;
      if (g.result) return;
      g.result = result; g.reason = reason;
      this.stopClock();
      Engine.reset();
      this.token++;
      this.thinking = false;
      Sound.play('end');
      let score = null;
      if (!g.review) {
        const userWhite = g.userColor === 'w';
        score = result === '1/2-1/2' ? 0.5 : ((result === '1-0') === userWhite ? 1 : 0);
        const gs = App.progress.games;
        if (score === 1) gs.w++; else if (score === 0) gs.l++; else gs.d++;
        const before = App.progress.rating;
        const after = App.updateRating(Engine.levelInfo(g.level).elo, score);
        g.ratingChange = after - before;
        this.archive();
      }
      this.refresh();
      this.save();
      if (!g.review) setTimeout(() => this.resultDialog(score), 500);
    },

    resultDialog(score) {
      const g = this.game;
      const title = score === 1 ? '🏆 Hai vinto!' : score === 0 ? 'Hai perso' : '½ Patta';
      const ch = g.ratingChange || 0;
      const m = App.modal('<h2>' + title + '<button class="x" data-close>✕</button></h2>' +
        '<p>' + this.resultText() + '</p>' +
        '<p class="muted">Elo stimato: <b>' + App.progress.rating + '</b> (' + (ch >= 0 ? '+' : '') + ch + ')</p>' +
        '<div class="btn-row"><button class="btn primary" data-a="an">🔍 Analizza la partita</button><button class="btn" data-a="re">Rivincita</button><button class="btn" data-a="new">Nuova partita</button></div>');
      m.el.querySelector('[data-a=an]').onclick = () => { m.close(); this.analyseGame(); };
      m.el.querySelector('[data-a=re]').onclick = () => { m.close(); this.startGame({ color: g.userColor === 'w' ? 'b' : 'w', level: g.level, time: g.time }); };
      m.el.querySelector('[data-a=new]').onclick = () => { m.close(); this.newGameDialog(); };
      const say = score === 1 ? T().pick(['Complimenti, bella vittoria!', 'Ottimo lavoro! Ora analizziamo la partita per capire cosa hai fatto bene.']) :
        score === 0 ? T().pick(['Non ti abbattere: ogni sconfitta è una lezione. Analizziamo insieme la partita.', 'Peccato! Guardiamo la partita per capire dove si poteva fare meglio.']) :
          'Patta! Vediamo insieme i momenti chiave della partita.';
      this.tutor.say(say);
    },

    resultText() {
      const g = this.game;
      if (!g.result) return '';
      const r = g.result === '1-0' ? 'Vince il Bianco' : g.result === '0-1' ? 'Vince il Nero' : 'Patta';
      return r + (g.reason ? ' per ' + g.reason : '') + ' (' + g.result + ')';
    },

    archive() {
      const g = this.game;
      const list = App.load('archive', []);
      list.unshift({ date: g.date, result: g.result, reason: g.reason, level: g.level, userColor: g.userColor, pgn: this.pgn() });
      App.save('archive', list.slice(0, 30));
    },

    // ------------------------------------------------ orologio
    startClock() {
      this.stopClock();
      const g = this.game;
      if (!g.clocks || g.result || g.review) { this.renderBars(); return; }
      let last = Date.now();
      this.clockTimer = setInterval(() => {
        const now = Date.now(), dt = now - last; last = now;
        if (!g.moves.length || g.result) { this.renderClocks(); return; }
        const side = this.pos.turn ? 'b' : 'w';
        g.clocks[side] -= dt;
        if (g.clocks[side] <= 0) {
          g.clocks[side] = 0;
          const opp = side === 'w' ? 'b' : 'w';
          const oppCanMate = this.hasMatingMaterial(opp);
          this.finish(oppCanMate ? (opp === 'w' ? '1-0' : '0-1') : '1/2-1/2', 'tempo scaduto');
        }
        if (g.clocks[side] < 10000 && g.clocks[side] > 9800 && side === g.userColor) Sound.play('low');
        this.renderClocks();
      }, 100);
    },
    stopClock() { clearInterval(this.clockTimer); this.clockTimer = null; },
    hasMatingMaterial(color) {
      const b = this.pos.b, c = color === 'w' ? 0 : 8;
      let minors = 0;
      for (let sq = 0; sq < 128; sq++) {
        if (sq & 0x88) continue;
        const p = b[sq]; if (!p || (p & 8) !== c) continue;
        const t = p & 7;
        if (t === 1 || t === 4 || t === 5) return true;
        if (t === 2 || t === 3) minors++;
      }
      return minors >= 2;
    },
    fmtClock(ms) {
      ms = Math.max(0, ms);
      if (ms < 10000) return (ms / 1000).toFixed(1);
      const s = Math.ceil(ms / 1000), m = Math.floor(s / 60);
      return m + ':' + String(s % 60).padStart(2, '0');
    },

    // ------------------------------------------------ disegno pannelli
    refresh() {
      this.renderBars();
      this.renderMoves();
      this.renderStatus();
      this.renderEval();
      const g = this.game;
      const name = Openings.name(g.startFen, g.moves.slice(0, Math.max(this.viewPly, 1)).map(m => m.san));
      document.getElementById('opening-name').innerHTML = name ? 'Apertura: <b>' + name + '</b>' : (g.headers && g.headers.White ? T().esc(g.headers.White + ' – ' + g.headers.Black) : '');
      const over = !!g.result || g.review;
      document.querySelector('[data-act=hint]').disabled = over;
      document.querySelector('[data-act=undo]').disabled = over || g.moves.length === 0;
      document.querySelector('[data-act=draw]').disabled = over || g.moves.length < 2;
      document.querySelector('[data-act=resign]').disabled = over || g.moves.length < 1;
      this.board.movable = (!over && this.viewPly === g.moves.length) ? g.userColor : null;
    },

    renderBars() {
      const g = this.game; if (!g) return;
      const top = this.board.orientation === 'w' ? 'b' : 'w';
      const bottom = top === 'w' ? 'b' : 'w';
      document.getElementById('pb-top').innerHTML = this.barHtml(top);
      document.getElementById('pb-bottom').innerHTML = this.barHtml(bottom);
    },

    barHtml(color) {
      const g = this.game;
      const isUser = !g.review && color === g.userColor;
      let name, avatar;
      if (g.review) {
        const h = g.headers || {};
        name = T().esc((color === 'w' ? h.White : h.Black) || (color === 'w' ? 'Bianco' : 'Nero'));
        avatar = '<span class="avatar" style="background:' + (color === 'w' ? '#ddd' : '#444') + '"><img alt="" src="' + Pieces.url(color + 'K', App.settings.pieces) + '"></span>';
      } else if (isUser) {
        name = 'Tu <span class="elo">(' + App.progress.rating + ')</span>';
        avatar = App.userAvatar();
      } else {
        const info = Engine.levelInfo(g.level);
        name = (info.stockfish ? 'Stockfish' : 'CPU') + ' · ' + info.name + ' <span class="elo">(liv. ' + g.level + ' · ~' + info.elo + ')</span>';
        avatar = App.cpuAvatar(g.level);
      }
      const view = this.viewPos();
      const cap = this.captured(view, color);
      const thinking = !isUser && !g.review && this.thinking ? '<div class="thinking">sta pensando…</div>' : '';
      const clock = g.clocks ? '<div class="clock' + ((!g.result && (this.pos.turn ? 'b' : 'w') === color && g.moves.length) ? ' run' : '') + (g.clocks[color] < 20000 ? ' low' : '') + '" data-clock="' + color + '">' + this.fmtClock(g.clocks[color]) + '</div>' : '';
      return avatar + '<div class="player-info"><div class="player-name">' + name + '</div><div class="captured">' + cap + '</div>' + thinking + '</div>' + clock;
    },

    renderClocks() {
      const g = this.game; if (!g.clocks) return;
      document.querySelectorAll('[data-clock]').forEach(el => {
        const c = el.dataset.clock;
        el.textContent = this.fmtClock(g.clocks[c]);
        el.classList.toggle('run', !g.result && (this.pos.turn ? 'b' : 'w') === c && g.moves.length > 0);
        el.classList.toggle('low', g.clocks[c] < 20000);
      });
    },

    // pezzi catturati DA "color"
    captured(pos, color) {
      const start = new (C().Position)(this.game.startFen);
      const count = (p, c) => { const n = [0, 0, 0, 0, 0, 0, 0]; for (let s = 0; s < 128; s++) { if (s & 0x88) continue; const x = p.b[s]; if (x && (x & 8) === c) n[x & 7]++; } return n; };
      const opp = color === 'w' ? 8 : 0, me = color === 'w' ? 0 : 8;
      const s0 = count(start, opp), s1 = count(pos, opp);
      const vals = [0, 1, 3, 3, 5, 9, 0];
      let html = '';
      const oppCode = color === 'w' ? 'b' : 'w';
      for (const t of [1, 2, 3, 4, 5]) {
        const n = Math.max(0, s0[t] - s1[t]);
        for (let i = 0; i < n; i++) html += '<img alt="" src="' + Pieces.url(oppCode + ' PNBRQK'[t], App.settings.pieces) + '">';
      }
      const mine = count(pos, me), theirs = s1;
      let diff = 0;
      for (let t = 1; t <= 5; t++) diff += (mine[t] - theirs[t]) * vals[t];
      if (diff > 0) html += '<span class="adv">+' + diff + '</span>';
      return html;
    },

    viewPos() {
      if (this.viewPly === this.game.moves.length) return this.pos;
      const p = new (C().Position)(this.game.startFen);
      for (let i = 0; i < this.viewPly; i++) p.make(p.parseMove(this.game.moves[i].uci));
      return p;
    },

    renderMoves() {
      const g = this.game, el = document.getElementById('move-list');
      const start = new (C().Position)(g.startFen);
      let html = '', no = start.full;
      let i = 0;
      const an = g.analysis;
      const cell = (k) => {
        const mv = g.moves[k];
        let badge = '';
        if (an && an.classes && an.classes[k]) {
          const cl = T().CLASSES[an.classes[k]];
          if (['brilliant', 'inaccuracy', 'mistake', 'blunder', 'best', 'book'].indexOf(an.classes[k]) >= 0)
            badge = '<span class="cls-badge" style="background:' + cl.color + '" title="' + cl.name + '">' + (an.classes[k] === 'book' ? '·' : cl.icon) + '</span>';
        }
        return '<div class="m' + (this.viewPly === k + 1 ? ' cur' : '') + '" data-ply="' + (k + 1) + '">' + T().esc(T().displaySan(mv.san)) + badge + '</div>';
      };
      let row = 0;
      if (start.turn === 8 && g.moves.length) {
        html += '<div class="no">' + no + '.</div><div class="m">…</div>' + cell(0);
        i = 1; no++; row++;
      }
      for (; i < g.moves.length; i += 2) {
        html += '<div class="no">' + no + '.</div>' + cell(i) + (i + 1 < g.moves.length ? cell(i + 1) : '<div></div>');
        no++; row++;
      }
      if (!g.moves.length) html = '<div class="no"></div><div class="m muted" style="grid-column: span 2">Nessuna mossa</div>';
      el.innerHTML = html;
      const cur = el.querySelector('.m.cur');
      if (cur) cur.scrollIntoView({ block: 'nearest' });
      else el.scrollTop = el.scrollHeight;
    },

    renderStatus() {
      const g = this.game, el = document.getElementById('game-status');
      if (g.result) {
        let cls = '';
        if (!g.review) {
          const userWhite = g.userColor === 'w';
          if (g.result === '1-0') cls = userWhite ? 'win' : 'loss';
          if (g.result === '0-1') cls = userWhite ? 'loss' : 'win';
        }
        el.innerHTML = '<div class="status-line ' + cls + '">' + this.resultText() + '</div>' +
          (g.analysis && g.analysis.done ? '' : '<button class="btn primary block" id="btn-analyse">🔍 Analizza la partita</button>');
        const b = document.getElementById('btn-analyse');
        if (b) b.onclick = () => this.analyseGame();
      } else if (g.review) {
        el.innerHTML = '<div class="status-line">Partita importata</div><button class="btn primary block" id="btn-analyse">🔍 Analizza la partita</button>';
        document.getElementById('btn-analyse').onclick = () => this.analyseGame();
      } else {
        const turn = this.pos.turn ? 'b' : 'w';
        const txt = turn === g.userColor ? 'Tocca a te' + (this.pos.inCheck(this.pos.turn) ? ' — sei sotto scacco!' : '') : 'Muove la CPU';
        el.innerHTML = '<div class="status-line">' + txt + '</div>';
      }
    },

    scoreAtPly(ply) {
      const g = this.game;
      if (g.analysis && g.analysis.scores && g.analysis.scores[ply] != null) return g.analysis.scores[ply];
      for (let p = ply; p >= 0; p--) if (g.live[p] != null) return g.live[p];
      return 0;
    },

    renderEval() {
      const s = this.scoreAtPly(this.viewPly);
      const bar = document.getElementById('evalbar');
      const pct = C().winPercent(C().isMateScore(s) ? (s > 0 ? 3000 : -3000) : s);
      bar.classList.toggle('flipped', this.board.orientation === 'b');
      bar.querySelector('.fill').style.height = pct + '%';
      const txt = T().evalText(s);
      const white = s >= 0;
      const topEl = bar.querySelector('.num.top'), botEl = bar.querySelector('.num.bottom');
      const whiteBottom = this.board.orientation === 'w';
      topEl.textContent = ''; botEl.textContent = '';
      const target = (white === whiteBottom) ? botEl : topEl;
      target.textContent = txt.replace('+', '');
      target.style.color = white ? '#333' : '#eee';
    },

    // ------------------------------------------------ navigazione
    goto(ply) {
      const g = this.game;
      ply = Math.max(0, Math.min(g.moves.length, ply));
      this.viewPly = ply;
      const p = this.viewPos();
      const lm = ply > 0 ? { from: g.moves[ply - 1].uci.slice(0, 2), to: g.moves[ply - 1].uci.slice(2, 4) } : null;
      const arrows = [];
      if (g.analysis && g.analysis.done && ply > 0) {
        const best = g.analysis.best[ply - 1];
        const cls = g.analysis.classes[ply - 1];
        if (best && best !== g.moves[ply - 1].uci && ['good', 'inaccuracy', 'mistake', 'blunder'].indexOf(cls) >= 0) arrows.push([best.slice(0, 2), best.slice(2, 4), 'green']);
      }
      this.board.setPosition(p, { lastMove: lm, arrows });
      this.board.movable = (!g.result && !g.review && ply === g.moves.length) ? g.userColor : null;
      this.renderMoves();
      this.renderEval();
      this.renderBars();
      const name = Openings.name(g.startFen, g.moves.slice(0, Math.max(ply, 1)).map(m => m.san));
      document.getElementById('opening-name').innerHTML = name ? 'Apertura: <b>' + name + '</b>' : '';
      if (g.analysis && g.analysis.done) this.highlightGraph();
      if (g.analysis && g.analysis.done && ply > 0 && this.tab !== 'game') this.explainPly(ply, true);
    },

    nav(dir) {
      const g = this.game;
      if (dir === 'first') this.goto(0);
      else if (dir === 'prev') this.goto(this.viewPly - 1);
      else if (dir === 'next') { this.goto(this.viewPly + 1); if (this.viewPly <= g.moves.length) Sound.play('move'); }
      else this.goto(g.moves.length);
    },

    setTab(t) {
      this.tab = t;
      document.querySelectorAll('#view-play .tab').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
      ['game', 'tutor', 'analysis'].forEach(x => document.getElementById('tab-' + x).classList.toggle('hidden', x !== t));
      if (t === 'analysis') this.renderAnalysis();
    },

    // ------------------------------------------------ azioni
    action(a) {
      const g = this.game;
      if (a === 'new') return this.newGameDialog();
      if (a === 'flip') { this.board.flip(); this.renderBars(); this.renderEval(); return; }
      if (a === 'import') return this.importDialog();
      if (a === 'export') return this.exportDialog();
      if (a === 'archive') return this.archiveDialog();
      if (g.result || g.review) return;
      if (a === 'hint') return this.hint();
      if (a === 'undo') return this.undo();
      if (a === 'resign') {
        App.confirm('Vuoi davvero abbandonare la partita?', 'Abbandona', true).then(ok => {
          if (ok) this.finish(g.userColor === 'w' ? '0-1' : '1-0', 'abbandono');
        });
      }
      if (a === 'draw') return this.offerDraw();
    },

    undo() {
      const g = this.game;
      if (!g.moves.length) return;
      Engine.reset(); this.token++; this.thinking = false;
      let n = 1;
      const lastBy = g.moves[g.moves.length - 1].by;
      if (lastBy !== g.userColor && g.moves.length >= 2) n = 2;
      for (let i = 0; i < n; i++) { g.moves.pop(); this.pos.unmake(); delete g.live[g.moves.length + 1]; }
      this.viewPly = g.moves.length;
      const lm = g.moves.length ? { from: g.moves[g.moves.length - 1].uci.slice(0, 2), to: g.moves[g.moves.length - 1].uci.slice(2, 4) } : null;
      this.board.setPosition(this.pos, { lastMove: lm });
      this.refresh();
      this.save();
      this.maybeCpu();
    },

    async hint() {
      if (!this.isUserTurn() || this.viewPly !== this.game.moves.length) return;
      const g = this.game;
      App.toast('Il Maestro sta pensando…', 1200);
      try {
        const r = await Engine.analyse(g.startFen, g.moves.map(m => m.uci), 900);
        if (!r.uci) return;
        this.board.setArrows([[r.uci.slice(0, 2), r.uci.slice(2, 4), 'blue']]);
        const html = T().explainBest(this.pos.fen(), r.uci, r.pv).replace('La mossa migliore era', 'Ti suggerisco');
        this.setTab('tutor');
        this.tutor.say(html);
      } catch (e) { /* annullato */ }
    },

    async offerDraw() {
      const g = this.game;
      try {
        const r = await Engine.analyse(g.startFen, g.moves.map(m => m.uci), 500);
        const cpuToMove = (this.pos.turn ? 'b' : 'w') !== g.userColor;
        const cpuScore = cpuToMove ? r.score : -r.score;
        const accept = cpuScore < -150 || (cpuScore <= 30 && this.pos.full >= 20);
        if (accept) { App.toast('La CPU accetta la patta'); this.finish('1/2-1/2', 'accordo'); }
        else { App.toast('La CPU rifiuta la patta e continua a giocare'); }
      } catch (e) { /* annullato */ }
    },

    // ------------------------------------------------ commento in diretta
    async liveComment(fenBefore, uci, idx) {
      const g = this.game, token = this.token;
      const t = Math.min(350, App.settings.analysisTime + 100);
      try {
        const movesBefore = g.moves.slice(0, idx).map(m => m.uci);
        const a = await Engine.analyse(g.startFen, movesBefore, t);
        const b = await Engine.analyse(g.startFen, movesBefore.concat([uci]), t);
        if (token !== this.token) return;
        const pBefore = new (C().Position)(fenBefore);
        const moverWhite = pBefore.turn === 0;
        const scoreBeforeMover = a.score;
        const scoreAfterMover = b.none ? (b.score === -C().MATE ? C().MATE : 0) : -b.score;
        const wb = C().winPercent(clampMate(scoreBeforeMover)), wa = C().winPercent(clampMate(scoreAfterMover));
        const loss = Math.max(0, wb - wa);
        const isBest = a.uci === uci;
        const m = pBefore.parseMove(uci);
        const d = T().describeMove(new (C().Position)(fenBefore), m);
        const sac = d.tags.indexOf('hangs') >= 0 && d.piece > 1;
        const cls = T().classify(loss, isBest, sac, scoreAfterMover);
        g.live[idx + 1] = moverWhite ? scoreAfterMover : -scoreAfterMover;
        this.renderEval();
        const mode = App.settings.commentary;
        const notable = ['brilliant', 'inaccuracy', 'mistake', 'blunder'].indexOf(cls) >= 0;
        if (mode === 'always' || notable) {
          const html = T().explainAnalysed({ fenBefore, uci, cls, bestUci: a.uci, replyUci: b.uci, color: moverWhite ? 'w' : 'b' })
            .replace(/^Il (Bianco|Nero) gioca/, 'Hai giocato');
          this.tutor.say(html, { speak: mode === 'always' ? notable || Math.random() < 0.5 : true });
          if (notable && this.tab === 'game' && window.innerWidth > 760) this.setTab('tutor');
          if (notable && window.innerWidth <= 760) App.toast(T().CLASSES[cls].name + ': apri la scheda Maestro per la spiegazione', 2600);
        }
      } catch (e) { /* annullato */ }
    },

    // ------------------------------------------------ domande al Maestro
    async question(q) {
      if (q === 'repeat') { this.tutor.repeat(); return; }
      if (this.busy) return;
      const g = this.game, Ch = C();
      const ply = this.viewPly;
      const btns = document.querySelectorAll('#q-grid .q-btn');
      const setBusy = (v) => { this.busy = v; btns.forEach(b => b.disabled = v); };
      setBusy(true);
      try {
        const time = 600;
        const movesTo = (n) => g.moves.slice(0, n).map(m => m.uci);
        if (q === 'why' || q === 'best') {
          if (ply === 0) { this.tutor.say('Siamo alla posizione iniziale: non è ancora stata giocata nessuna mossa. Torna su una mossa della partita e chiedimi di nuovo.'); return; }
          const mv = g.moves[ply - 1];
          let best = null, pv = null, reply = null, cls = null;
          if (g.analysis && g.analysis.done) {
            best = g.analysis.best[ply - 1]; pv = g.analysis.pv[ply - 1]; reply = g.analysis.best[ply]; cls = g.analysis.classes[ply - 1];
          } else {
            const a = await Engine.analyse(g.startFen, movesTo(ply - 1), time);
            const b = await Engine.analyse(g.startFen, movesTo(ply), time);
            best = a.uci; pv = a.pv; reply = b.uci;
            const sb = a.score, sa = b.none ? (b.score === -Ch.MATE ? Ch.MATE : 0) : -b.score;
            const loss = Math.max(0, Ch.winPercent(clampMate(sb)) - Ch.winPercent(clampMate(sa)));
            const d = T().describeMove(new Ch.Position(mv.fenBefore), new Ch.Position(mv.fenBefore).parseMove(mv.uci));
            cls = T().classify(loss, best === mv.uci, d.tags.indexOf('hangs') >= 0 && d.piece > 1, sa);
          }
          if (q === 'why') {
            this.tutor.say(T().explainAnalysed({ fenBefore: mv.fenBefore, uci: mv.uci, cls, bestUci: best, replyUci: reply, color: mv.by }));
          } else {
            if (best === mv.uci) this.tutor.say(T().explainBest(mv.fenBefore, best, pv).replace('La mossa migliore era', 'È stata giocata proprio la mossa migliore,') + ' ' + T().pick(['Non c\'era niente di meglio.', 'Bravo!']));
            else this.tutor.say(T().explainBest(mv.fenBefore, best, pv));
            if (best) this.board.setArrows([[best.slice(0, 2), best.slice(2, 4), 'green']]);
          }
        } else if (q === 'threat') {
          const p = this.viewPos();
          if (p.legalMoves().length === 0) { this.tutor.say('La partita è finita in questa posizione.'); return; }
          const fen = p.fen();
          const now = await Engine.analyse(g.startFen, movesTo(ply), 400);
          let threat = null;
          if (!p.inCheck(p.turn)) {
            threat = await Engine.analyse(T().flipTurn(fen), [], 500);
            if (threat && threat.uci) this.board.setArrows([[threat.uci.slice(0, 2), threat.uci.slice(2, 4), 'red']]);
          }
          this.tutor.say(T().explainThreat(fen, threat, now.score));
        } else if (q === 'plan') {
          const p = this.viewPos();
          if (p.legalMoves().length === 0) { this.tutor.say('La partita è finita in questa posizione.'); return; }
          const r = await Engine.analyse(g.startFen, movesTo(ply), time);
          this.tutor.say(T().explainPlan(p.fen(), r.uci));
          if (r.uci) this.board.setArrows([[r.uci.slice(0, 2), r.uci.slice(2, 4), 'blue']]);
        } else if (q === 'who') {
          const p = this.viewPos();
          let s;
          if (g.analysis && g.analysis.done) s = g.analysis.scores[ply];
          else {
            const st = p.status();
            if (st === 'checkmate') s = p.turn ? Ch.MATE : -Ch.MATE;
            else if (st !== 'ongoing') s = 0;
            else { const r = await Engine.analyse(g.startFen, movesTo(ply), time); s = p.turn === 0 ? r.score : -r.score; }
          }
          this.tutor.say(T().explainWhoIsBetter(p.fen(), s));
        }
      } catch (e) {
        /* richiesta annullata */
      } finally { setBusy(false); }
    },

    // ------------------------------------------------ analisi post-partita
    async analyseGame() {
      const g = this.game, Ch = C();
      if (!g.moves.length) { App.toast('Non ci sono mosse da analizzare'); return; }
      if (g.analysis && g.analysis.done) { this.setTab('analysis'); return; }
      this.setTab('analysis');
      Engine.reset();
      const token = ++this.token;
      const n = g.moves.length;
      const res = { scores: [], best: [], pv: [], raw: [], done: false };
      g.analysis = res;
      const box = document.getElementById('tab-analysis');
      const time = App.settings.analysisTime;
      for (let i = 0; i <= n; i++) {
        box.innerHTML = '<h3>Analisi in corso…</h3><div class="progress"><div style="width:' + Math.round(i / (n + 1) * 100) + '%"></div></div><p class="muted small">Mossa ' + i + ' di ' + n + '. Puoi cambiare la velocità dell\'analisi nelle Impostazioni.</p>';
        let r;
        try { r = await Engine.analyse(g.startFen, g.moves.slice(0, i).map(m => m.uci), time); } catch (e) { return; }
        if (token !== this.token) return;
        const p = new Ch.Position(i === 0 ? g.startFen : (i < n ? g.moves[i].fenBefore : this.pos.fen()));
        let white;
        if (r.none) white = r.score === -Ch.MATE ? (p.turn === 0 ? -Ch.MATE + 1 : Ch.MATE - 1) : 0;
        else white = p.turn === 0 ? r.score : -r.score;
        res.scores.push(white); res.best.push(r.uci || null); res.pv.push(r.pv || []);
      }
      // classificazione
      const classes = [], losses = [[], []];
      const bookPos = new Ch.Position(g.startFen);
      let inBook = g.startFen === Ch.START_FEN;
      for (let i = 0; i < n; i++) {
        const mv = g.moves[i];
        const moverWhite = mv.by === 'w';
        const before = moverWhite ? res.scores[i] : -res.scores[i];
        const after = moverWhite ? res.scores[i + 1] : -res.scores[i + 1];
        const loss = Math.max(0, Ch.winPercent(clampMate(before)) - Ch.winPercent(clampMate(after)));
        if (inBook && Openings.isBook(bookPos, mv.san)) { classes.push('book'); losses[moverWhite ? 0 : 1].push(0); bookPos.make(bookPos.parseMove(mv.uci)); continue; }
        inBook = false;
        const pos = new Ch.Position(mv.fenBefore);
        const d = T().describeMove(pos, pos.parseMove(mv.uci));
        const sac = d.tags.indexOf('hangs') >= 0 && d.piece > 1;
        classes.push(T().classify(loss, res.best[i] === mv.uci, sac, after));
        losses[moverWhite ? 0 : 1].push(loss);
      }
      res.classes = classes;
      res.accuracy = losses.map(l => l.length ? l.reduce((s, x) => s + T().accuracyFromLoss(x), 0) / l.length : 100);
      res.done = true;
      this.save();
      this.renderAnalysis();
      this.renderMoves();
      this.renderStatus();
      const userIdx = g.review ? 0 : (g.userColor === 'w' ? 0 : 1);
      const acc = Math.round(res.accuracy[userIdx]);
      const counts = this.countClasses(userIdx === 0 ? 'w' : 'b');
      const who = g.review ? 'Il Bianco ha' : 'Hai';
      let msg = 'Analisi completata. ' + who + ' giocato con una precisione del ' + acc + ' per cento. ';
      if (counts.blunder) msg += 'Ci sono ' + counts.blunder + (counts.blunder === 1 ? ' svista' : ' sviste') + ' da rivedere. ';
      else if (counts.mistake) msg += 'Nessuna svista grave, ma ' + counts.mistake + (counts.mistake === 1 ? ' errore' : ' errori') + ' da capire. ';
      else msg += 'Nessun errore grave, complimenti! ';
      msg += 'Usa le frecce per scorrere le mosse: ti spiego ognuna.';
      this.setTab('tutor');
      this.tutor.say(msg);
      setTimeout(() => this.setTab('analysis'), 50);
    },

    countClasses(color) {
      const g = this.game, out = {};
      if (!g.analysis || !g.analysis.classes) return out;
      g.analysis.classes.forEach((c, i) => { if (g.moves[i].by === color) out[c] = (out[c] || 0) + 1; });
      return out;
    },

    renderAnalysis() {
      const g = this.game, box = document.getElementById('tab-analysis');
      if (!g.analysis || !g.analysis.done) {
        if (!g.analysis || g.analysis.done !== false) box.innerHTML = '<p class="muted">L\'analisi sarà disponibile a fine partita.</p>' + (g.result || g.review ? '<button class="btn primary block" id="an-go">🔍 Analizza la partita</button>' : '');
        const b = document.getElementById('an-go'); if (b) b.onclick = () => this.analyseGame();
        return;
      }
      const a = g.analysis;
      const cw = this.countClasses('w'), cb = this.countClasses('b');
      const order = ['brilliant', 'best', 'good', 'book', 'inaccuracy', 'mistake', 'blunder'];
      let rows = '';
      for (const c of order) {
        const cl = T().CLASSES[c];
        rows += '<tr><td>' + (cw[c] || 0) + '</td><td><span class="cls-badge" style="background:' + cl.color + '">' + (c === 'book' ? '·' : cl.icon) + '</span> ' + cl.name + '</td><td>' + (cb[c] || 0) + '</td></tr>';
      }
      box.innerHTML = '<div class="acc-row"><div class="acc-box w"><div class="small muted">Bianco</div><div class="v">' + a.accuracy[0].toFixed(1) + '</div><div class="small muted">precisione</div></div>' +
        '<div class="acc-box b"><div class="small muted">Nero</div><div class="v">' + a.accuracy[1].toFixed(1) + '</div><div class="small muted">precisione</div></div></div>' +
        '<svg class="graph" id="an-graph" viewBox="0 0 400 100" preserveAspectRatio="none"></svg>' +
        '<table class="cls-table"><tr class="muted small"><td>B</td><td></td><td>N</td></tr>' + rows + '</table>' +
        '<div class="btn-row" style="margin-top:10px"><button class="btn small" id="an-first-err">Vai al primo errore</button><button class="btn small" id="an-review">Rivedi con il Maestro</button></div>';
      this.drawGraph();
      document.getElementById('an-first-err').onclick = () => {
        const i = a.classes.findIndex((c, k) => ['mistake', 'blunder'].indexOf(c) >= 0 && (g.review || g.moves[k].by === g.userColor));
        if (i >= 0) { this.goto(i + 1); this.explainPly(i + 1); } else App.toast('Nessun errore grave da rivedere');
      };
      document.getElementById('an-review').onclick = () => { this.goto(1); this.setTab('tutor'); this.explainPly(1); };
    },

    drawGraph() {
      const g = this.game, svg = document.getElementById('an-graph');
      if (!svg) return;
      const s = g.analysis.scores, n = s.length - 1 || 1;
      const y = v => 100 - C().winPercent(clampMate(v));
      let pts = '0,100 ';
      s.forEach((v, i) => { pts += (i / n * 400).toFixed(1) + ',' + y(v).toFixed(1) + ' '; });
      pts += '400,100';
      let marks = '';
      g.analysis.classes.forEach((c, i) => {
        if (['mistake', 'blunder', 'brilliant'].indexOf(c) >= 0) marks += '<circle cx="' + ((i + 1) / n * 400).toFixed(1) + '" cy="' + y(s[i + 1]).toFixed(1) + '" r="3.5" fill="' + T().CLASSES[c].color + '"/>';
      });
      svg.innerHTML = '<polygon points="' + pts + '" fill="#f0f0f0"/><line x1="0" y1="50" x2="400" y2="50" stroke="#888" stroke-width="0.6" stroke-dasharray="3 3"/>' + marks + '<line id="g-cur" x1="0" y1="0" x2="0" y2="100" stroke="#81b64c" stroke-width="2"/>';
      svg.onclick = (e) => {
        const r = svg.getBoundingClientRect();
        const ply = Math.round((e.clientX - r.left) / r.width * n);
        this.goto(ply);
      };
      this.highlightGraph();
    },

    highlightGraph() {
      const l = document.getElementById('g-cur'); if (!l) return;
      const n = (this.game.analysis.scores.length - 1) || 1;
      const x = (this.viewPly / n * 400).toFixed(1);
      l.setAttribute('x1', x); l.setAttribute('x2', x);
    },

    explainPly(ply, quiet) {
      const g = this.game, a = g.analysis;
      if (!a || !a.done || ply < 1) return;
      const mv = g.moves[ply - 1];
      const html = T().explainAnalysed({ fenBefore: mv.fenBefore, uci: mv.uci, cls: a.classes[ply - 1], bestUci: a.best[ply - 1], replyUci: a.best[ply], color: mv.by });
      const cl = T().CLASSES[a.classes[ply - 1]];
      const head = '<span class="cls-badge nospeak" style="background:' + cl.color + '">' + (a.classes[ply - 1] === 'book' ? '·' : cl.icon) + '</span> <b class="nospeak">' + cl.name + '</b> <span class="nospeak muted small">(' + T().evalText(a.scores[ply]) + ')</span><br>';
      this.tutor.say(head + html, { speak: !quiet || App.settings.voice });
    },

    // ------------------------------------------------ dialoghi
    newGameDialog() {
      const g = this.game || {};
      let color = g.userColor || 'w', level = g.level || 4, time = g.time || 'none';
      const m = App.modal(`<h2>Nuova partita <button class="x" data-close>✕</button></h2>
        <div class="field"><span class="lbl">Giochi con</span>
          <div class="seg" id="ng-color"><button data-v="w">♔ Bianco</button><button data-v="r">🎲 Casuale</button><button data-v="b">♚ Nero</button></div></div>
        <div class="field"><span class="lbl">Avversario: livello <span id="ng-lv"></span> di 20</span>
          <div class="level-card" id="ng-card"></div>
          <input type="range" min="1" max="20" step="1" id="ng-level"></div>
        <div class="field"><span class="lbl">Cadenza</span><select id="ng-time">${TIME_CONTROLS.map(t => '<option value="' + t.id + '">' + t.label + '</option>').join('')}</select></div>
        <div class="field"><span class="lbl">Commenti del Maestro durante la partita</span>
          <select id="ng-comm"><option value="errors">Solo per errori e colpi brillanti</option><option value="always">Su ogni mia mossa</option><option value="off">Nessun commento</option></select></div>
        <button class="btn primary big block" id="ng-go">Gioca</button>`);
      const el = m.el;
      const segBtns = el.querySelectorAll('#ng-color button');
      const setColor = (v) => { color = v; segBtns.forEach(b => b.classList.toggle('on', b.dataset.v === v)); };
      segBtns.forEach(b => b.onclick = () => setColor(b.dataset.v));
      setColor(color);
      const range = el.querySelector('#ng-level');
      const card = () => {
        const info = Engine.levelInfo(level);
        el.querySelector('#ng-lv').textContent = level;
        el.querySelector('#ng-card').innerHTML = App.cpuAvatar(level, 52) + '<div><b>' + info.name + '</b><div class="muted small">Forza stimata circa ' + info.elo + ' Elo · ' + (info.stockfish ? 'Stockfish 11' : 'motore integrato') + '</div><div class="small">' + this.levelDesc(level, info.stockfish) + '</div></div>';
      };
      range.value = level; card();
      range.oninput = () => { level = +range.value; card(); };
      el.querySelector('#ng-time').value = time;
      el.querySelector('#ng-comm').value = App.settings.commentary;
      el.querySelector('#ng-go').onclick = () => {
        App.settings.commentary = el.querySelector('#ng-comm').value;
        App.saveSettings();
        m.close();
        this.startGame({ color, level, time: el.querySelector('#ng-time').value });
      };
    },

    levelDesc(l, sf) {
      if (l <= 3) return 'Sbaglia spesso e lascia pezzi in presa: ideale per chi inizia.';
      if (l <= 6) return 'Conosce le regole di base ma commette errori tattici.';
      if (l <= 8) return 'Vede le tattiche semplici, ogni tanto sbaglia.';
      if (!sf) return l <= 12 ? 'Gioca solido e punisce gli errori evidenti.' : 'Calcola a fondo: serve un buon gioco tattico.';
      if (l <= 11) return 'Stockfish con forza ridotta: gioca solido, ogni tanto concede qualcosa.';
      if (l <= 14) return 'Stockfish da torneo: punisce quasi ogni errore tattico.';
      if (l <= 17) return 'Livello da maestro: servono piani profondi e calcolo preciso.';
      if (l <= 19) return 'Più forte di qualsiasi campione umano.';
      return 'Stockfish a piena forza, 3,5 secondi a mossa. Buona fortuna!';
    },

    pgn() {
      const g = this.game;
      const info = Engine.levelInfo(g.level);
      const d = new Date(g.date || Date.now());
      const date = d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
      const cpuName = (info.stockfish ? 'Stockfish 11' : 'CPU') + ' livello ' + g.level + ' (' + info.name + ')';
      const h = g.review && g.headers ? Object.assign({}, g.headers) : {
        Event: 'Partita contro la CPU', Date: date,
        White: g.userColor === 'w' ? 'Giocatore' : cpuName, Black: g.userColor === 'b' ? 'Giocatore' : cpuName
      };
      h.Result = g.result || '*';
      return C().buildPgn(h, g.startFen, g.moves.map(m => m.san), g.result || '*');
    },

    exportDialog() {
      const pgn = this.pgn(), fen = this.viewPos().fen();
      const m = App.modal(`<h2>Esporta <button class="x" data-close>✕</button></h2>
        <div class="field"><span class="lbl">PGN della partita</span><textarea readonly id="ex-pgn" rows="7">${T().esc(pgn)}</textarea>
        <div class="btn-row" style="margin-top:6px"><button class="btn small" id="ex-cp">Copia PGN</button><button class="btn small" id="ex-dl">Scarica .pgn</button></div></div>
        <div class="field"><span class="lbl">FEN della posizione mostrata</span><input type="text" readonly value="${T().esc(fen)}">
        <div class="btn-row" style="margin-top:6px"><button class="btn small" id="ex-fen">Copia FEN</button></div></div>`);
      m.el.querySelector('#ex-cp').onclick = () => App.copy(pgn);
      m.el.querySelector('#ex-dl').onclick = () => App.download('partita.pgn', pgn, 'application/x-chess-pgn');
      m.el.querySelector('#ex-fen').onclick = () => App.copy(fen);
    },

    importDialog() {
      const m = App.modal(`<h2>Importa <button class="x" data-close>✕</button></h2>
        <p class="muted small">Incolla un PGN (una partita intera) per rivederla e analizzarla, oppure una FEN per giocare contro la CPU da quella posizione.</p>
        <textarea id="im-text" rows="8" placeholder="1. e4 e5 2. Cf3 ... oppure una FEN"></textarea>
        <div class="field"><span class="lbl">Oppure apri un file .pgn</span><input type="file" id="im-file" accept=".pgn,.txt"></div>
        <div id="im-err" class="feedback no hidden"></div>
        <button class="btn primary block" id="im-go">Importa</button>`);
      const el = m.el;
      el.querySelector('#im-file').onchange = (e) => {
        const f = e.target.files[0]; if (!f) return;
        const rd = new FileReader();
        rd.onload = () => { el.querySelector('#im-text').value = rd.result; };
        rd.readAsText(f);
      };
      el.querySelector('#im-go').onclick = () => {
        let text = el.querySelector('#im-text').value.trim();
        const err = el.querySelector('#im-err');
        if (!text) return;
        try {
          if (/^([rnbqkpRNBQKP1-8]+\/){7}[rnbqkpRNBQKP1-8]+\s+[wb]/.test(text)) {
            const p = new (C().Position)(text);
            m.close();
            this.startGame({ color: p.turn ? 'b' : 'w', level: this.game.level || 6, time: 'none', fen: p.fen() });
            App.toast('Posizione caricata: giochi tu con chi ha il tratto');
            return;
          }
          // converte la notazione italiana nella notazione internazionale
          text = text.replace(/\b([RDTAC])(?=[a-h1-8x]*[a-h][1-8])/g, c => ({ R: 'K', D: 'Q', T: 'R', A: 'B', C: 'N' }[c]));
          text = text.replace(/=([DTAC])/g, (_, c) => '=' + ({ D: 'Q', T: 'R', A: 'B', C: 'N' }[c]));
          const parsed = C().parsePgn(text);
          if (!parsed.moves.length) throw new Error('Nessuna mossa trovata');
          m.close();
          this.loadReview(parsed);
        } catch (e) {
          err.textContent = 'Non riesco a leggere il testo: ' + e.message;
          err.classList.remove('hidden');
        }
      };
    },

    loadReview(parsed) {
      Engine.reset(); this.token++; this.stopClock();
      const pos = new (C().Position)(parsed.fen);
      const moves = [];
      for (const s of parsed.moves) {
        const m = pos.parseMove(s);
        const fenBefore = pos.fen(), by = pos.turn ? 'b' : 'w', san = pos.san(m), uci = pos.uci(m);
        pos.make(m);
        moves.push({ uci, san, fenBefore, by });
      }
      const st = pos.status();
      let result = parsed.result && parsed.result !== '*' ? parsed.result : (st === 'checkmate' ? (pos.turn ? '1-0' : '0-1') : null);
      this.game = { startFen: parsed.fen, moves, userColor: 'w', level: this.game ? this.game.level : 6, time: 'none', clocks: null, inc: 0, result, reason: '', analysis: null, live: {}, date: new Date().toISOString(), review: true, headers: parsed.headers };
      this.pos = pos;
      this.board.setOrientation('w');
      this.goto(0);
      this.refresh();
      this.save();
      this.tutor.say('Ho caricato la partita: ' + moves.length + ' semimosse. Premi "Analizza la partita" e ti spiegherò ogni mossa.', { speak: false });
    },

    archiveDialog() {
      const list = App.load('archive', []);
      let html = '<h2>Partite salvate <button class="x" data-close>✕</button></h2>';
      if (!list.length) html += '<p class="muted">Non hai ancora finito nessuna partita.</p>';
      html += '<div class="lesson-list">';
      list.forEach((g, i) => {
        const d = new Date(g.date);
        const userWhite = g.userColor === 'w';
        const res = g.result === '1/2-1/2' ? '½ Patta' : ((g.result === '1-0') === userWhite ? '✅ Vittoria' : '❌ Sconfitta');
        html += '<button class="lesson-item" data-i="' + i + '"><span>' + res + '</span><span class="muted small">liv. ' + g.level + ' · ' + d.toLocaleDateString('it-IT') + '</span><span class="score">' + (g.reason || '') + '</span></button>';
      });
      html += '</div>';
      const m = App.modal(html);
      m.el.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
        const g = list[+b.dataset.i];
        m.close();
        try { const parsed = C().parsePgn(g.pgn); this.loadReview(parsed); this.game.result = g.result; this.refresh(); } catch (e) { App.toast('Partita non leggibile'); }
      });
    }
  };

  function clampMate(s) {
    const Ch = C();
    if (Ch.isMateScore(s)) return s > 0 ? 3000 : -3000;
    return s;
  }

  // controllo "mossa di teoria"
  Openings.isBook = Openings.isBook || function (pos, san) {
    const key = pos.key();
    const p = new (C().Position)(pos.fen());
    const m = p.parseMove(san); if (!m) return false;
    for (const [, line] of Openings.LINES) {
      const q = new (C().Position)();
      const toks = line.split(/\s+/).filter(t => t && t !== '|');
      for (let i = 0; i < toks.length; i++) {
        if (q.key() === key) { const mm = q.parseMove(toks[i]); if (mm && q.uci(mm) === p.uci(m)) return true; break; }
        const mm = q.parseMove(toks[i]); if (!mm) break; q.make(mm);
      }
    }
    return false;
  };

  window.Play = Play;
  App.register('play', Play);
})();
