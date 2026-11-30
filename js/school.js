/*
 * Scuola di scacchi (lezioni), Puzzle, Appunti e Impostazioni.
 */
(function () {
  'use strict';
  const C = () => window.Chess;
  const T = () => window.Tutor;

  function allLessons() {
    const out = [];
    LESSONS.forEach((lv, li) => lv.lessons.forEach((ls, i) => out.push({ level: lv, li, lesson: ls, i })));
    return out;
  }
  function findLesson(id) { return allLessons().find(x => x.lesson.id === id); }
  function lessonDone(id) { return !!(App.progress.lessons[id] && App.progress.lessons[id].done); }
  function levelDone(lv) { return lv.lessons.every(l => lessonDone(l.id)); }
  function isUnlocked(li, i) {
    if (App.settings.unlockAll) return true;
    if (li === 0 && i === 0) return true;
    if (i > 0) return lessonDone(LESSONS[li].lessons[i - 1].id);
    return levelDone(LESSONS[li - 1]);
  }
  function opts(s) { return String(s).split('|').map(x => C().cleanSan(x)); }

  // ============================================================ SCUOLA
  const School = {
    init() { },
    onShow() { this.render(); },

    render() {
      const el = document.getElementById('view-school');
      const all = allLessons();
      const done = all.filter(x => lessonDone(x.lesson.id)).length;
      const pct = all.length ? Math.round(done / all.length * 100) : 0;
      let html = '<div class="page"><div class="page-head"><div><h1>🎓 Scuola di scacchi</h1><p class="muted" style="margin:0">Un percorso completo, dalle regole al gioco da professionista. Il Maestro Ettore ti spiega ogni passaggio.</p></div>' +
        '<div style="min-width:220px"><div class="small muted">Avanzamento: ' + done + ' / ' + all.length + ' lezioni</div><div class="progress"><div style="width:' + pct + '%"></div></div>' +
        '<div class="small muted" style="margin-top:4px">Elo stimato: <b>' + App.progress.rating + '</b></div></div></div><div class="levels">';
      LESSONS.forEach((lv, li) => {
        const ld = lv.lessons.filter(l => lessonDone(l.id)).length;
        const unlockedLevel = isUnlocked(li, 0);
        html += '<div class="level' + (unlockedLevel ? '' : ' locked') + '"><div class="level-top"><div class="level-num">' + (li + 1) + '</div><div><h3 style="margin:0">' + lv.title + '</h3><div class="small muted">' + lv.desc + '</div></div></div>' +
          '<div class="progress"><div style="width:' + Math.round(ld / lv.lessons.length * 100) + '%"></div></div><div class="lesson-list">';
        lv.lessons.forEach((ls, i) => {
          const unlocked = isUnlocked(li, i);
          const pr = App.progress.lessons[ls.id];
          const st = pr && pr.done ? '✅' : unlocked ? '▶️' : '🔒';
          const score = pr && pr.done ? '★'.repeat(pr.stars || 1) : '';
          html += '<button class="lesson-item' + (unlocked ? '' : ' locked') + '" data-id="' + ls.id + '"' + (unlocked ? '' : ' disabled') + '><span class="st">' + st + '</span><span>' + ls.title + '</span><span class="score">' + score + '</span></button>';
        });
        html += '</div></div>';
      });
      html += '</div><p class="small muted" style="margin-top:16px">Le lezioni si sbloccano una dopo l\'altra. Se sai già giocare puoi sbloccarle tutte dalle Impostazioni.</p></div>';
      el.innerHTML = html;
      el.querySelectorAll('.lesson-item[data-id]').forEach(b => b.onclick = () => { if (!b.disabled) Lesson.open(b.dataset.id); });
    }
  };

  // ============================================================ LEZIONE
  const Lesson = {
    built: false,
    build() {
      if (this.built) return;
      this.built = true;
      const el = document.getElementById('view-lesson');
      el.innerHTML = `
      <div class="game-layout">
        <div class="board-col">
          <div class="player-bar"><button class="btn small" id="ls-back">← Scuola</button><div class="player-info" style="text-align:right"><div class="player-name" id="ls-title"></div><div class="small muted" id="ls-level"></div></div></div>
          <div id="board-lesson"></div>
          <div class="progress" style="margin-top:8px"><div id="ls-prog"></div></div>
        </div>
        <div class="side-col panel lesson-panel">
          <div class="tab-body">
            <div class="step-head"><span class="pill" id="ls-step"></span><span><button class="icon-btn" id="ls-flip" title="Ruota">⇅</button></span></div>
            <div id="ls-tutor"></div>
            <div id="ls-extra"></div>
            <div class="btn-row" style="margin-top:12px;justify-content:space-between">
              <button class="btn" id="ls-prev">◀ Indietro</button>
              <button class="btn" id="ls-hint">💡 Aiuto</button>
              <button class="btn primary" id="ls-next">Avanti ▶</button>
            </div>
          </div>
        </div>
      </div>`;
      this.board = new BoardView(document.getElementById('board-lesson'), {
        onMove: (uci) => this.onMove(uci),
        onSquare: (sq) => this.onSquare(sq)
      });
      this.tutor = App.tutorBox(document.getElementById('ls-tutor'));
      el.querySelector('#ls-back').onclick = () => App.show('school');
      el.querySelector('#ls-prev').onclick = () => this.prev();
      el.querySelector('#ls-next').onclick = () => this.next();
      el.querySelector('#ls-hint').onclick = () => this.hint();
      el.querySelector('#ls-flip').onclick = () => this.board.flip();
    },

    open(id) {
      const f = findLesson(id);
      if (!f) return;
      this.build();
      this.ref = f;
      this.lesson = f.lesson;
      this.stepIdx = 0;
      this.score = { total: 0, ok: 0 };
      this.results = {};
      document.getElementById('ls-title').textContent = f.lesson.title;
      document.getElementById('ls-level').textContent = 'Livello ' + (f.li + 1) + ' · ' + f.level.title;
      App.show('lesson');
      this.renderStep();
    },

    onShow() { if (this.board) this.board.render(); },
    onHide() { clearTimeout(this.timer); },

    get step() { return this.lesson.steps[this.stepIdx]; },

    renderStep() {
      clearTimeout(this.timer);
      const s = this.step, Ch = C();
      const n = this.lesson.steps.length;
      document.getElementById('ls-step').textContent = (s.final ? 'Verifica finale · ' : '') + 'Passo ' + (this.stepIdx + 1) + ' di ' + n;
      document.getElementById('ls-prog').style.width = Math.round(this.stepIdx / n * 100) + '%';
      this.lineIdx = 0; this.wrong = 0; this.solved = false; this.found = {};
      this.demoIdx = 0;
      const fen = s.fen || '8/8/8/8/8/8/8/8 w - - 0 1';
      this.pos = s.fen ? new Ch.Position(fen) : null;
      const orient = s.orient || (s.t === 'move' && this.pos ? (this.pos.turn ? 'b' : 'w') : 'w');
      this.board.setOrientation(orient);
      this.board.selectMode = s.t === 'select';
      this.board.movable = null;
      if (this.pos) this.board.setPosition(this.pos, { lastMove: null, arrows: s.arrows || [], marks: s.marks || {} });
      else { this.board.pos = null; this.board.lastMove = null; this.board.arrows = s.arrows || []; this.board.marks = s.marks || {}; this.board.selected = null; this.board.render(); }
      this.playMoves = 0; this.playBusy = false;
      const extra = document.getElementById('ls-extra');
      extra.innerHTML = '';
      const next = document.getElementById('ls-next');
      document.getElementById('ls-prev').disabled = this.stepIdx === 0;
      document.getElementById('ls-hint').disabled = !(s.t === 'move' || s.t === 'select' || s.t === 'play');
      let intro = (s.final ? '<span class="final-tag nospeak">VERIFICA</span><br>' : '') + T().rich(s.text || '');
      if (s.t === 'info') next.disabled = false;
      else if (s.t === 'demo') {
        next.disabled = false;
        extra.innerHTML = '<div class="small muted" style="margin-top:8px">Premi <b>Avanti</b> per vedere la mossa successiva (' + s.moves.length + ' mosse).</div>';
      } else if (s.t === 'move') {
        next.disabled = true;
        this.board.movable = this.pos.turn ? 'b' : 'w';
        this.score.total += this.results[this.stepIdx] === undefined ? 1 : 0;
        if (this.results[this.stepIdx] === undefined) this.results[this.stepIdx] = null;
        intro += '<div class="small muted nospeak" style="margin-top:6px">Muove il ' + (this.pos.turn ? 'Nero' : 'Bianco') + '.</div>';
      } else if (s.t === 'quiz') {
        next.disabled = true;
        if (this.results[this.stepIdx] === undefined) { this.results[this.stepIdx] = null; this.score.total++; }
        extra.innerHTML = '<div class="quiz-opts">' + s.options.map((o, i) => '<button class="quiz-opt" data-i="' + i + '">' + T().rich(o) + '</button>').join('') + '</div><div id="ls-fb"></div>';
        extra.querySelectorAll('.quiz-opt').forEach(b => b.onclick = () => this.answer(+b.dataset.i, b));
      } else if (s.t === 'select') {
        next.disabled = true;
        if (this.results[this.stepIdx] === undefined) { this.results[this.stepIdx] = null; this.score.total++; }
        extra.innerHTML = '<div class="small muted" style="margin-top:8px">Trovate: <b id="ls-found">0</b> / ' + s.squares.length + '</div><div id="ls-fb"></div>';
      } else if (s.t === 'play') {
        next.disabled = true;
        if (this.results[this.stepIdx] === undefined) { this.results[this.stepIdx] = null; this.score.total++; }
        this.board.movable = this.pos.turn ? 'b' : 'w';
        this.playColor = this.pos.turn;
        extra.innerHTML = '<div class="small muted" style="margin-top:8px">Mosse: <b id="ls-pm">0</b> / ' + s.maxMoves + '</div><div class="btn-row" style="margin-top:6px"><button class="btn small" id="ls-restart">↺ Ricomincia</button><button class="btn small" id="ls-skip">Salta l\'esercizio</button></div><div id="ls-fb"></div>';
        extra.querySelector('#ls-restart').onclick = () => { this.markResult(false); this.renderStep(); };
        extra.querySelector('#ls-skip').onclick = () => { this.markResult(false); this.solved = true; this.board.movable = null; document.getElementById('ls-next').disabled = false; this.feedback(false, 'Esercizio saltato: puoi ripeterlo quando vuoi.'); };
      }
      if (!document.getElementById('ls-fb')) extra.insertAdjacentHTML('beforeend', '<div id="ls-fb"></div>');
      this.tutor.say(intro);
    },

    feedback(ok, html) {
      const fb = document.getElementById('ls-fb');
      if (fb) fb.innerHTML = '<div class="feedback ' + (ok ? 'ok' : 'no') + '">' + html + '</div>';
    },

    markResult(ok) {
      if (this.results[this.stepIdx] === null) {
        this.results[this.stepIdx] = ok;
        if (ok) this.score.ok++;
      }
    },

    // ------------------------------------------------ mosse dell'allievo
    // esercizio libero contro la CPU (finali)
    onPlayMove(uci) {
      const s = this.step, Ch = C();
      if (this.solved || this.playBusy) return false;
      const m = this.pos.parseMove(uci);
      if (!m) return false;
      const promo = Ch.mPromo(m);
      this.play(m);
      this.playMoves++;
      const pm = document.getElementById('ls-pm'); if (pm) pm.textContent = this.playMoves;
      const fail = (msg) => {
        this.markResult(false);
        this.board.movable = null;
        Sound.play('bad');
        this.feedback(false, msg + ' <button class="btn small" id="ls-again">↺ Riprova</button>');
        this.tutor.say(msg);
        const b = document.getElementById('ls-again'); if (b) b.onclick = () => this.renderStep();
      };
      const st = this.pos.status();
      if (st === 'checkmate') { this.success(); return true; }
      if (st !== 'ongoing') { fail(st === 'stalemate' ? 'Stallo! Il re avversario non ha più mosse ma non è sotto scacco: è patta.' : 'La partita è patta.'); return true; }
      if (s.goal === 'promote' && promo) {
        const sq = Ch.mTo(m);
        const attacked = this.pos.attacked(sq, this.pos.turn);
        const defended = this.pos.attacked(sq, this.pos.turn ^ 8);
        if (!attacked || defended) { this.success(); return true; }
        fail('Hai promosso, ma la nuova donna viene catturata. Riprova accompagnando il pedone con il re.');
        return true;
      }
      if (this.playMoves >= s.maxMoves) { fail('Hai usato tutte le ' + s.maxMoves + ' mosse a disposizione. Riprova con il metodo che ti ho spiegato.'); return true; }
      this.board.movable = null;
      this.playBusy = true;
      const fen = this.pos.fen();
      Engine.analyse(fen, [], 350).then(r => {
        this.playBusy = false;
        if (this.step !== s || this.solved || this.pos.fen() !== fen) return;
        const rm = r.uci ? this.pos.parseMove(r.uci) : 0;
        if (!rm) return;
        this.play(rm);
        const st2 = this.pos.status();
        if (st2 !== 'ongoing') { fail('La CPU è riuscita a pareggiare. Riprova!'); return; }
        if (s.goal === 'promote' && !this.hasPawn(this.playColor)) { fail('Il pedone è stato catturato. Riprova!'); return; }
        if (s.goal === 'mate' && !this.pos.hasPieces(this.playColor)) { fail('Hai perso il pezzo che serviva per dare matto. Riprova!'); return; }
        this.board.movable = this.playColor ? 'b' : 'w';
      }).catch(() => { this.playBusy = false; this.board.movable = this.playColor ? 'b' : 'w'; });
      return true;
    },

    hasPawn(color) {
      const b = this.pos.b;
      for (let sq = 0; sq < 128; sq++) if (!(sq & 0x88) && b[sq] === (1 | color)) return true;
      return false;
    },

    onMove(uci) {
      const s = this.step, Ch = C();
      if (s.t === 'play') return this.onPlayMove(uci);
      if (s.t !== 'move' || this.solved) return false;
      const m = this.pos.parseMove(uci);
      if (!m) return false;
      const san = this.pos.san(m);
      const expected = opts(s.line[this.lineIdx]);
      let ok = expected.indexOf(Ch.cleanSan(san)) >= 0;
      if (!ok && s.anyMate && san.endsWith('#') && this.lineIdx === s.line.length - 1) ok = true;
      if (ok) {
        this.play(m);
        this.lineIdx++;
        if (this.lineIdx >= s.line.length) return this.success(), true;
        // risposta automatica dell'avversario
        this.board.movable = null;
        this.timer = setTimeout(() => {
          const rm = this.pos.parseMove(opts(s.line[this.lineIdx])[0]);
          if (rm) this.play(rm);
          this.lineIdx++;
          if (this.lineIdx >= s.line.length) { this.success(); return; }
          this.board.movable = this.pos.turn ? 'b' : 'w';
          this.feedback(true, T().pick(['Giusto! Continua.', 'Bene, ora la prossima mossa.', 'Esatto. E adesso?']));
        }, 650);
        return true;
      }
      // mossa sbagliata
      this.wrong++;
      this.markResult(false);
      Sound.play('bad');
      const d = T().describeMove(new Ch.Position(this.pos.fen()), m);
      let why = '';
      if (d.tags.indexOf('hangs') >= 0) why = ' Attento: questa mossa ' + d.phrases[d.phrases.length - 1] + '.';
      let txt = T().pick(['Non è la mossa giusta.', 'No, riprova.', 'Quasi! Ma c\'è di meglio.']) + why;
      if (this.wrong === 2 && s.hint) txt += ' Aiuto: ' + T().rich(s.hint);
      if (this.wrong >= 3) {
        const sol = this.pos.parseMove(opts(s.line[this.lineIdx])[0]);
        if (sol) { this.board.setArrows([[Ch.sqName(Ch.mFrom(sol)), Ch.sqName(Ch.mTo(sol)), 'green']]); txt += ' Guarda la freccia: la mossa giusta è ' + T().mv(this.pos.san(sol)) + '.'; }
      }
      this.feedback(false, txt);
      if (this.wrong <= 3) this.tutor.say(txt, { speak: this.wrong >= 2 });
      // mostra la mossa e poi la annulla
      this.pos.make(m);
      this.board.setPosition(this.pos, { lastMove: { from: uci.slice(0, 2), to: uci.slice(2, 4) }, keepArrows: true, keepMarks: true });
      this.board.movable = null;
      this.timer = setTimeout(() => {
        this.pos.unmake();
        this.board.setPosition(this.pos, { lastMove: null, keepArrows: true, keepMarks: true });
        this.board.movable = this.pos.turn ? 'b' : 'w';
      }, 700);
      return true;
    },

    play(m) {
      const Ch = C();
      const uci = this.pos.uci(m), san = this.pos.san(m), fl = Ch.mFlags(m);
      this.pos.make(m);
      this.board.setPosition(this.pos, { lastMove: { from: uci.slice(0, 2), to: uci.slice(2, 4) }, animate: true, keepMarks: false });
      if (/[+#]/.test(san)) Sound.play('check'); else if (fl & Ch.F_CAP) Sound.play('capture'); else Sound.play('move');
      return san;
    },

    success() {
      const s = this.step;
      this.solved = true;
      this.board.movable = null;
      this.markResult(true);
      Sound.play('good');
      const txt = s.success ? T().rich(s.success) : T().pick(['Perfetto!', 'Esatto, bravo!', 'Ottimo lavoro!']);
      this.feedback(true, '✓ ' + txt);
      this.tutor.say(txt);
      document.getElementById('ls-next').disabled = false;
    },

    answer(i, btn) {
      const s = this.step;
      if (this.solved) return;
      const ok = i === s.answer;
      this.markResult(ok);
      btn.classList.add(ok ? 'ok' : 'no');
      if (ok) {
        this.solved = true;
        Sound.play('good');
        const txt = '✓ ' + T().pick(['Risposta corretta!', 'Esatto!', 'Giusto!']) + (s.explain ? ' ' + T().rich(s.explain) : '');
        this.feedback(true, txt);
        this.tutor.say(txt);
        document.getElementById('ls-next').disabled = false;
      } else {
        Sound.play('bad');
        this.feedback(false, T().pick(['Non è corretto, riprova.', 'No, pensaci ancora un attimo.']));
      }
    },

    onSquare(sq) {
      const s = this.step;
      if (s.t !== 'select' || this.solved) return;
      const marks = Object.assign({}, this.board.marks);
      if (s.squares.indexOf(sq) >= 0) {
        if (this.found[sq]) return;
        this.found[sq] = true;
        marks[sq] = 'good';
        Sound.play('move');
      } else {
        this.wrong++;
        this.markResult(false);
        marks[sq] = 'bad';
        Sound.play('bad');
        setTimeout(() => { const mk = Object.assign({}, this.board.marks); if (mk[sq] === 'bad') delete mk[sq]; this.board.setMarks(mk); }, 600);
      }
      this.board.setMarks(marks);
      const n = Object.keys(this.found).length;
      const fe = document.getElementById('ls-found'); if (fe) fe.textContent = n;
      if (n === s.squares.length) this.success();
    },

    hint() {
      const s = this.step, Ch = C();
      if (s.t === 'play' && !this.solved && !this.playBusy) {
        Engine.analyse(this.pos.fen(), [], 600).then(r => {
          if (r.uci && this.step === s) { this.board.setArrows([[r.uci.slice(0, 2), r.uci.slice(2, 4), 'blue']]); this.tutor.say(T().explainBest(this.pos.fen(), r.uci).replace('La mossa migliore era', 'Prova')); }
        }).catch(() => { });
        return;
      }
      if (s.t === 'move' && !this.solved) {
        this.wrong = Math.max(this.wrong, 1);
        this.markResult(false);
        const sol = this.pos.parseMove(opts(s.line[this.lineIdx])[0]);
        if (s.hint && !this._hinted) { this._hinted = true; this.tutor.say('Aiuto: ' + T().rich(s.hint)); }
        else if (sol) { this.board.setMarks({ [Ch.sqName(Ch.mFrom(sol))]: 'hint' }); this.tutor.say('Il pezzo da muovere è evidenziato in giallo.'); }
      } else if (s.t === 'select' && !this.solved) {
        this.markResult(false);
        const left = s.squares.filter(q => !this.found[q]);
        if (left.length) { const mk = Object.assign({}, this.board.marks); mk[left[0]] = 'hint'; this.board.setMarks(mk); }
      }
    },

    next() {
      const s = this.step;
      this._hinted = false;
      if (s.t === 'demo' && this.demoIdx < s.moves.length) {
        const m = this.pos.parseMove(s.moves[this.demoIdx]);
        if (!m) { this.demoIdx = s.moves.length; return; }
        const san = this.play(m);
        const comment = s.comments && s.comments[this.demoIdx];
        const no = this.moveNumber();
        this.demoIdx++;
        const arrows = s.arrowsAfter && s.arrowsAfter[this.demoIdx - 1] ? s.arrowsAfter[this.demoIdx - 1] : [];
        if (arrows.length) setTimeout(() => this.board.setArrows(arrows), 200);
        this.tutor.say('<b class="nospeak">' + no + '</b> ' + T().mv(san) + (comment ? ' — ' + T().rich(comment) : ''), { speak: !!comment || true });
        return;
      }
      if (this.stepIdx < this.lesson.steps.length - 1) { this.stepIdx++; this.renderStep(); }
      else this.complete();
    },

    moveNumber() {
      const p = this.pos;
      return p.turn === 0 ? (p.full - 1) + '...' : p.full + '.';
    },

    prev() {
      if (this.stepIdx > 0) { this.stepIdx--; this.renderStep(); }
    },

    complete() {
      const id = this.lesson.id;
      const total = this.score.total, ok = this.score.ok;
      const pct = total ? Math.round(ok / total * 100) : 100;
      const stars = pct >= 90 ? 3 : pct >= 60 ? 2 : 1;
      const prev = App.progress.lessons[id] || {};
      App.progress.lessons[id] = { done: true, best: Math.max(prev.best || 0, pct), stars: Math.max(prev.stars || 0, stars), date: new Date().toISOString() };
      if (!prev.done) App.progress.rating = Math.max(App.progress.rating, 300 + (this.ref.li + 1) * 120 + this.ref.i * 15);
      App.saveProgress();
      document.getElementById('ls-prog').style.width = '100%';
      const all = allLessons();
      const idx = all.findIndex(x => x.lesson.id === id);
      const nextL = all[idx + 1];
      const extra = document.getElementById('ls-extra');
      document.getElementById('ls-step').textContent = 'Lezione completata';
      extra.innerHTML = '<div class="done-box"><div class="big">🎉</div><div class="stars">' + '★'.repeat(stars) + '☆'.repeat(3 - stars) + '</div>' +
        '<p>Esercizi risolti al primo colpo: <b>' + ok + ' / ' + total + '</b> (' + pct + '%)</p>' +
        '<div class="btn-row" style="justify-content:center">' +
        (nextL ? '<button class="btn primary" id="ls-nextlesson">Prossima lezione ▶</button>' : '') +
        '<button class="btn" id="ls-notes">📒 Appunti della lezione</button><button class="btn" id="ls-redo">↺ Ripeti</button><button class="btn" id="ls-school">Scuola</button></div></div>';
      document.getElementById('ls-next').disabled = true;
      document.getElementById('ls-hint').disabled = true;
      const msg = stars === 3 ? 'Lezione completata alla perfezione! ' : stars === 2 ? 'Lezione completata, bel lavoro! ' : 'Lezione completata. Ti consiglio di ripeterla per fissare i concetti. ';
      this.tutor.say(msg + 'Ho aggiunto il riassunto negli Appunti, così puoi ripassarlo quando vuoi.');
      Sound.play('end');
      const b1 = document.getElementById('ls-nextlesson');
      if (b1) b1.onclick = () => { const li = LESSONS.indexOf(nextL.level); if (isUnlocked(li, nextL.i)) this.open(nextL.lesson.id); else { App.toast('Completa tutte le lezioni del livello per sbloccare il successivo'); App.show('school'); } };
      document.getElementById('ls-notes').onclick = () => { App.show('notes', { anchor: id }); };
      document.getElementById('ls-redo').onclick = () => this.open(id);
      document.getElementById('ls-school').onclick = () => App.show('school');
    }
  };

  // ============================================================ PUZZLE
  const THEMES = {
    mate1: 'Matto in 1', mate2: 'Matto in 2', mate3: 'Matto in 3', fork: 'Forchetta', pin: 'Inchiodatura', skewer: 'Infilata',
    discovered: 'Attacco di scoperta', double: 'Scacco doppio', deflection: 'Deviazione', decoy: 'Adescamento',
    defender: 'Eliminazione del difensore', hanging: 'Pezzo in presa', backrank: 'Matto del corridoio', endgame: 'Finale', promotion: 'Promozione', sacrifice: 'Sacrificio'
  };
  const LEVELS = { 1: 'Facile', 2: 'Medio', 3: 'Difficile' };

  const Puzzles = {
    built: false,
    filter: { level: 0, theme: '' },
    build() {
      if (this.built) return;
      this.built = true;
      const el = document.getElementById('view-puzzles');
      el.innerHTML = `
      <div class="game-layout">
        <div class="board-col">
          <div class="player-bar"><div class="player-info"><div class="player-name" id="pz-title">Puzzle</div><div class="small muted" id="pz-sub"></div></div><span class="pill green" id="pz-rating"></span></div>
          <div id="board-puzzle"></div>
        </div>
        <div class="side-col panel">
          <div class="tab-body">
            <div class="stat-grid" id="pz-stats"></div>
            <div id="pz-tutor"></div>
            <div id="pz-fb"></div>
            <div class="btn-row" style="margin-top:12px">
              <button class="btn" id="pz-hint">💡 Aiuto</button>
              <button class="btn" id="pz-sol">👁 Soluzione</button>
              <button class="btn primary" id="pz-next">Prossimo ▶</button>
            </div>
            <h3 style="margin-top:18px">Filtri</h3>
            <div class="puzzle-filters" id="pz-lv"></div>
            <div class="puzzle-filters" id="pz-th"></div>
          </div>
        </div>
      </div>`;
      this.board = new BoardView(document.getElementById('board-puzzle'), { onMove: (u) => this.onMove(u) });
      this.tutor = App.tutorBox(document.getElementById('pz-tutor'));
      el.querySelector('#pz-hint').onclick = () => this.hint();
      el.querySelector('#pz-sol').onclick = () => this.solution();
      el.querySelector('#pz-next').onclick = () => this.nextPuzzle();
      this.renderFilters();
    },

    init() { },
    onShow() {
      this.build();
      if (!this.cur) this.nextPuzzle(); else this.board.render();
      this.renderStats();
    },
    onHide() { clearTimeout(this.timer); },

    list() {
      return PUZZLES.filter(p => (!this.filter.level || p.level === this.filter.level) && (!this.filter.theme || p.themes.indexOf(this.filter.theme) >= 0));
    },

    renderFilters() {
      const lv = document.getElementById('pz-lv'), th = document.getElementById('pz-th');
      lv.innerHTML = [0, 1, 2, 3].map(l => '<button class="chip' + (this.filter.level === l ? ' on' : '') + '" data-l="' + l + '">' + (l ? LEVELS[l] : 'Tutti') + '</button>').join('');
      const used = {};
      PUZZLES.forEach(p => p.themes.forEach(t => used[t] = (used[t] || 0) + 1));
      th.innerHTML = '<button class="chip' + (!this.filter.theme ? ' on' : '') + '" data-t="">Tutti i temi</button>' +
        Object.keys(THEMES).filter(t => used[t]).map(t => '<button class="chip' + (this.filter.theme === t ? ' on' : '') + '" data-t="' + t + '">' + THEMES[t] + ' (' + used[t] + ')</button>').join('');
      lv.querySelectorAll('.chip').forEach(b => b.onclick = () => { this.filter.level = +b.dataset.l; this.renderFilters(); this.nextPuzzle(); });
      th.querySelectorAll('.chip').forEach(b => b.onclick = () => { this.filter.theme = b.dataset.t; this.renderFilters(); this.nextPuzzle(); });
    },

    renderStats() {
      const p = App.progress.puzzles;
      const solved = Object.keys(p.solved).length;
      document.getElementById('pz-stats').innerHTML =
        '<div class="stat"><div class="v">' + solved + '/' + PUZZLES.length + '</div><div class="k">risolti</div></div>' +
        '<div class="stat"><div class="v">' + p.streak + '</div><div class="k">serie attuale</div></div>' +
        '<div class="stat"><div class="v">' + p.best + '</div><div class="k">serie record</div></div>';
      document.getElementById('pz-rating').textContent = 'Elo ' + App.progress.rating;
    },

    nextPuzzle() {
      const list = this.list();
      if (!list.length) { App.toast('Nessun puzzle con questi filtri'); return; }
      const solved = App.progress.puzzles.solved;
      let pool = list.filter(p => !solved[p.id] && (!this.cur || p.id !== this.cur.id));
      if (!pool.length) pool = list.filter(p => !this.cur || p.id !== this.cur.id);
      if (!pool.length) pool = list;
      const r = App.progress.rating;
      pool.sort((a, b) => Math.abs(a.r - r) - Math.abs(b.r - r));
      const pick = pool[Math.floor(Math.random() * Math.min(4, pool.length))];
      this.load(pick);
    },

    load(p) {
      clearTimeout(this.timer);
      const Ch = C();
      this.cur = p;
      this.pos = new Ch.Position(p.fen);
      this.idx = 0; this.failed = false; this.done = false; this.hints = 0;
      // alcuni puzzle iniziano con la mossa dell'avversario
      const side = this.pos.turn ? 'b' : 'w';
      this.board.setOrientation(p.pre ? (side === 'w' ? 'b' : 'w') : side);
      this.board.setPosition(this.pos, { lastMove: null });
      this.board.movable = null;
      document.getElementById('pz-fb').innerHTML = '';
      document.getElementById('pz-title').textContent = 'Puzzle n. ' + (PUZZLES.indexOf(p) + 1) + ' · ' + LEVELS[p.level];
      document.getElementById('pz-sub').textContent = 'Valore ' + p.r;
      const run = () => {
        const toMove = this.pos.turn ? 'Nero' : 'Bianco';
        this.board.movable = this.pos.turn ? 'b' : 'w';
        const goal = p.themes.indexOf('mate1') >= 0 ? 'dai scacco matto in una mossa' : p.themes.indexOf('mate2') >= 0 ? 'dai scacco matto in due mosse' : p.themes.indexOf('mate3') >= 0 ? 'dai scacco matto in tre mosse' : 'trova la mossa migliore';
        this.tutor.say('Muove il ' + toMove + ': ' + goal + '.', { speak: false });
      };
      if (p.pre) {
        this.tutor.say('Guarda la mossa dell\'avversario…', { speak: false });
        this.timer = setTimeout(() => { const m = this.pos.parseMove(p.pre); this.playMove(m); run(); }, 700);
      } else run();
    },

    playMove(m) {
      const Ch = C();
      const uci = this.pos.uci(m), san = this.pos.san(m), fl = Ch.mFlags(m);
      this.pos.make(m);
      this.board.setPosition(this.pos, { lastMove: { from: uci.slice(0, 2), to: uci.slice(2, 4) }, animate: true });
      if (/[+#]/.test(san)) Sound.play('check'); else if (fl & Ch.F_CAP) Sound.play('capture'); else Sound.play('move');
    },

    onMove(uci) {
      const p = this.cur, Ch = C();
      if (this.done) return false;
      const m = this.pos.parseMove(uci); if (!m) return false;
      const san = this.pos.san(m);
      const expected = opts(p.line[this.idx]);
      const lastUser = this.idx >= p.line.length - 1;
      const ok = expected.indexOf(Ch.cleanSan(san)) >= 0 || (lastUser && san.endsWith('#') && p.themes.some(t => /mate|backrank/.test(t)));
      if (!ok) {
        Sound.play('bad');
        if (!this.failed) { this.failed = true; this.rate(false); }
        document.getElementById('pz-fb').innerHTML = '<div class="feedback no">✗ ' + T().pick(['Non è la mossa giusta.', 'Sbagliato, ma puoi riprovare.']) + ' Puoi riprovare o vedere la soluzione.</div>';
        this.pos.make(m);
        this.board.setPosition(this.pos, { lastMove: { from: uci.slice(0, 2), to: uci.slice(2, 4) } });
        this.board.movable = null;
        this.timer = setTimeout(() => { this.pos.unmake(); this.board.setPosition(this.pos, { lastMove: null }); this.board.movable = this.pos.turn ? 'b' : 'w'; }, 700);
        return true;
      }
      this.playMove(m);
      this.idx++;
      if (this.idx >= p.line.length) { this.solved(); return true; }
      this.board.movable = null;
      document.getElementById('pz-fb').innerHTML = '<div class="feedback ok">✓ Giusto! Continua…</div>';
      this.timer = setTimeout(() => {
        const rm = this.pos.parseMove(opts(p.line[this.idx])[0]);
        if (rm) this.playMove(rm);
        this.idx++;
        if (this.idx >= p.line.length) { this.solved(); return; }
        this.board.movable = this.pos.turn ? 'b' : 'w';
      }, 600);
      return true;
    },

    rate(win) {
      const pz = App.progress.puzzles;
      pz.attempts++;
      if (win) { pz.streak++; pz.best = Math.max(pz.best, pz.streak); pz.solved[this.cur.id] = true; }
      else { pz.streak = 0; pz.failed[this.cur.id] = true; }
      App.updateRating(this.cur.r, win ? 1 : 0, 16);
      this.renderStats();
    },

    solved() {
      this.done = true;
      this.board.movable = null;
      Sound.play('good');
      if (!this.failed && this.hints === 0) this.rate(true);
      else if (!this.failed) { App.progress.puzzles.solved[this.cur.id] = true; App.saveProgress(); this.renderStats(); }
      const p = this.cur;
      const themes = p.themes.map(t => THEMES[t]).filter(Boolean).join(', ');
      document.getElementById('pz-fb').innerHTML = '<div class="feedback ok">✓ Puzzle risolto! Tema: ' + themes + '</div>';
      this.tutor.say((this.failed ? 'Ce l\'hai fatta, anche se non al primo tentativo. ' : T().pick(['Bravissimo! ', 'Ottimo colpo! ', 'Perfetto! '])) + T().rich(p.explain || ''));
    },

    hint() {
      if (this.done) return;
      const p = this.cur, Ch = C();
      this.hints++;
      if (this.hints === 1) this.tutor.say('Aiuto: il tema di questo puzzle è ' + p.themes.map(t => '{{' + (THEMES[t] || t) + '}}').map(x => T().linkTerms(x)).join(', ') + '.');
      else {
        const m = this.pos.parseMove(opts(p.line[this.idx])[0]);
        if (m) { this.board.setMarks({ [Ch.sqName(Ch.mFrom(m))]: 'hint' }); this.tutor.say('Il pezzo da muovere è evidenziato in giallo.'); }
      }
    },

    solution() {
      if (this.done) return;
      const p = this.cur;
      if (!this.failed) { this.failed = true; this.rate(false); }
      this.board.movable = null;
      const step = () => {
        if (this.idx >= p.line.length) { this.done = true; this.tutor.say('Ecco la soluzione. ' + T().rich(p.explain || '')); return; }
        const m = this.pos.parseMove(opts(p.line[this.idx])[0]);
        if (!m) return;
        this.playMove(m);
        this.idx++;
        this.timer = setTimeout(step, 900);
      };
      step();
    }
  };

  // ============================================================ APPUNTI
  const Notes = {
    tab: 'notes', query: '', onlyStars: false,
    init() { },
    onShow(opts) {
      this.render();
      if (opts && opts.anchor) setTimeout(() => { const n = document.getElementById('note-' + opts.anchor); if (n) n.scrollIntoView({ behavior: 'smooth' }); }, 60);
    },

    render() {
      const el = document.getElementById('view-notes');
      el.innerHTML = '<div class="page"><h1 class="print-only">Scacchi Maestro · Appunti della Scuola di scacchi</h1><div class="page-head no-print"><div><h1>📒 Appunti</h1><p class="muted" style="margin:0">Il riassunto di ogni lezione, con diagrammi e le tue note personali.</p></div>' +
        '<div class="btn-row"><button class="btn" id="nt-pdf">⬇ Esporta PDF</button></div></div>' +
        '<div class="no-print" style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;align-items:center">' +
        '<div class="seg" style="min-width:280px"><button data-t="notes">Appunti</button><button data-t="gloss">Glossario</button><button data-t="mine">Le mie note</button></div>' +
        '<input type="search" id="nt-q" placeholder="Cerca una parola (es. forchetta, arrocco…)" style="flex:1;min-width:200px" value="' + T().esc(this.query) + '">' +
        '<label class="check"><span class="switch"><input type="checkbox" id="nt-stars"' + (this.onlyStars ? ' checked' : '') + '><span></span></span> Solo segnalibri ⭐</label></div>' +
        '<div id="nt-body"></div></div>';
      el.querySelectorAll('.seg button').forEach(b => { b.classList.toggle('on', b.dataset.t === this.tab); b.onclick = () => { this.tab = b.dataset.t; this.render(); }; });
      const q = el.querySelector('#nt-q');
      q.oninput = () => { this.query = q.value; this.renderBody(); };
      el.querySelector('#nt-stars').onchange = (e) => { this.onlyStars = e.target.checked; this.renderBody(); };
      el.querySelector('#nt-pdf').onclick = () => this.exportPdf();
      this.renderBody();
    },

    noteText(ls) {
      return [ls.title, ls.desc || '', ...(ls.notes.points || [])].join(' ') + ' ' + (App.notes.personal[ls.id] || '');
    },

    renderBody() {
      const body = document.getElementById('nt-body');
      const q = this.query.trim().toLowerCase();
      if (this.tab === 'gloss') {
        const items = T().GLOSSARY.filter(([t, d]) => !q || (t + ' ' + d).toLowerCase().indexOf(q) >= 0);
        body.innerHTML = '<div class="note"><h2>Glossario degli scacchi</h2><dl class="gloss-list">' + items.map(([t, d]) => '<dt>' + T().esc(t) + '</dt><dd>' + T().esc(d) + '</dd>').join('') + '</dl>' + (items.length ? '' : '<p class="muted">Nessun termine trovato.</p>') + '</div>';
        this.highlight(body, q);
        return;
      }
      let index = '', content = '', count = 0;
      LESSONS.forEach((lv, li) => {
        let lvHtml = '', lvIdx = '';
        lv.lessons.forEach(ls => {
          if (this.onlyStars && !App.notes.bookmarks[ls.id]) return;
          if (q && this.noteText(ls).toLowerCase().indexOf(q) < 0) return;
          if (this.tab === 'mine' && !App.notes.personal[ls.id]) return;
          count++;
          lvIdx += '<a href="#" data-go="' + ls.id + '">' + T().esc(ls.title) + (App.notes.bookmarks[ls.id] ? ' ⭐' : '') + '</a>';
          lvHtml += this.noteCard(ls, li);
        });
        if (lvHtml) { index += '<div class="lvl">Livello ' + (li + 1) + ' · ' + T().esc(lv.title) + '</div>' + lvIdx; content += lvHtml; }
      });
      if (!count) content = '<div class="note"><p class="muted">' + (this.tab === 'mine' ? 'Non hai ancora scritto note personali. Puoi aggiungerle sotto ogni appunto.' : 'Nessun appunto trovato.') + '</p></div>';
      body.innerHTML = '<div class="notes-layout"><nav class="notes-index card">' + index + '</nav><div>' + content + '</div></div>';
      body.querySelectorAll('[data-go]').forEach(a => a.onclick = (e) => { e.preventDefault(); const n = document.getElementById('note-' + a.dataset.go); if (n) n.scrollIntoView({ behavior: 'smooth' }); });
      body.querySelectorAll('.star-btn').forEach(b => b.onclick = () => {
        const id = b.dataset.id;
        if (App.notes.bookmarks[id]) delete App.notes.bookmarks[id]; else App.notes.bookmarks[id] = true;
        App.saveNotes(); b.classList.toggle('on'); b.textContent = App.notes.bookmarks[id] ? '★' : '☆';
      });
      body.querySelectorAll('.my-note textarea').forEach(ta => ta.oninput = () => {
        const id = ta.dataset.id;
        if (ta.value.trim()) App.notes.personal[id] = ta.value; else delete App.notes.personal[id];
        const pn = ta.parentNode.querySelector('.print-note'); if (pn) pn.textContent = ta.value;
        clearTimeout(this._st); this._st = setTimeout(() => App.saveNotes(), 400);
      });
      body.querySelectorAll('[data-open]').forEach(b => b.onclick = () => {
        const f = findLesson(b.dataset.open);
        if (f && isUnlocked(f.li, f.i)) Lesson.open(b.dataset.open); else App.toast('Questa lezione non è ancora sbloccata');
      });
      this.highlight(body.querySelector('.notes-layout > div:last-child'), q);
    },

    noteCard(ls, li) {
      const n = ls.notes || {};
      const done = lessonDone(ls.id);
      const star = !!App.notes.bookmarks[ls.id];
      const diagrams = (n.diagrams || []).map(d => '<figure>' + Diagram(d.fen, { marks: d.marks, orientation: d.orient }) + '<figcaption>' + T().rich(d.caption || '') + '</figcaption></figure>').join('');
      const mine = App.notes.personal[ls.id] || '';
      return '<article class="note" id="note-' + ls.id + '"><div class="note-head"><div><span class="pill">Livello ' + (li + 1) + '</span> ' + (done ? '<span class="pill green">completata</span>' : '') +
        '<h2 style="margin-top:6px">' + T().esc(ls.title) + '</h2></div><div style="display:flex;gap:6px;align-items:center"><button class="btn small no-print" data-open="' + ls.id + '">Apri lezione</button>' +
        '<button class="star-btn' + (star ? ' on' : '') + '" data-id="' + ls.id + '" title="Segnalibro">' + (star ? '★' : '☆') + '</button></div></div>' +
        '<div class="note-body"><div>' + (ls.desc ? '<p class="muted">' + T().esc(ls.desc) + '</p>' : '') + '<ul>' + (n.points || []).map(p => '<li>' + T().rich(p) + '</li>').join('') + '</ul></div>' +
        '<div class="note-diagrams">' + diagrams + '</div></div>' +
        '<div class="my-note"><div class="small muted no-print">Le mie note</div><textarea data-id="' + ls.id + '" placeholder="Scrivi qui le tue osservazioni…">' + T().esc(mine) + '</textarea><div class="print-note">' + T().esc(mine) + '</div></div></article>';
    },

    highlight(root, q) {
      if (!root || !q || q.length < 2) return;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
      const nodes = [];
      while (walker.nextNode()) { const n = walker.currentNode; if (n.parentNode.closest('textarea,script,button')) continue; if (n.nodeValue.toLowerCase().indexOf(q) >= 0) nodes.push(n); }
      for (const n of nodes) {
        const txt = n.nodeValue, low = txt.toLowerCase();
        const frag = document.createDocumentFragment();
        let i = 0, k;
        while ((k = low.indexOf(q, i)) >= 0) {
          frag.appendChild(document.createTextNode(txt.slice(i, k)));
          const mk = document.createElement('mark'); mk.textContent = txt.slice(k, k + q.length); frag.appendChild(mk);
          i = k + q.length;
        }
        frag.appendChild(document.createTextNode(txt.slice(i)));
        n.parentNode.replaceChild(frag, n);
      }
    },

    exportPdf() {
      App.toast('Nella finestra di stampa scegli "Salva come PDF"', 3500);
      setTimeout(() => window.print(), 400);
    }
  };

  // ============================================================ IMPOSTAZIONI
  const Settings = {
    init() { },
    onShow() { this.render(); },
    render() {
      const s = App.settings;
      const el = document.getElementById('view-settings');
      const boards = { verde: ['#ebecd0', '#779556'], legno: ['#f0d9b5', '#b58863'], blu: ['#dee3e6', '#8ca2ad'], grigio: ['#e0e0e0', '#8b8b8b'], corallo: ['#f4e4d4', '#d18b6f'] };
      const voices = Tutor.Voice.voices;
      const row = (lbl, desc, ctrl) => '<div class="set-row"><div><div class="lbl">' + lbl + '</div>' + (desc ? '<div class="desc">' + desc + '</div>' : '') + '</div>' + ctrl + '</div>';
      const sw = (key) => '<label class="switch"><input type="checkbox" data-k="' + key + '"' + (s[key] ? ' checked' : '') + '><span></span></label>';
      el.innerHTML = '<div class="settings"><h1>⚙️ Impostazioni</h1>' +
        '<div class="card"><h2>Aspetto</h2>' +
        row('Tema dell\'app', '', '<div class="seg" style="width:200px"><button data-theme="dark" class="' + (s.theme === 'dark' ? 'on' : '') + '">Scuro</button><button data-theme="light" class="' + (s.theme === 'light' ? 'on' : '') + '">Chiaro</button></div>') +
        row('Scacchiera', '', '<div class="theme-swatches">' + Object.keys(boards).map(k => '<button class="swatch' + (s.board === k ? ' on' : '') + '" data-board="' + k + '" title="' + k + '"><i style="background:' + boards[k][0] + '"></i><i style="background:' + boards[k][1] + '"></i><i style="background:' + boards[k][1] + '"></i><i style="background:' + boards[k][0] + '"></i></button>').join('') + '</div>') +
        row('Pezzi', '', '<div class="theme-swatches">' + ['classico', 'avorio', 'moderno'].map(k => '<button class="swatch' + (s.pieces === k ? ' on' : '') + '" data-pieces="' + k + '" title="' + k + '" style="display:flex;background:var(--light)"><img alt="" style="width:50%" src="' + Pieces.url('wN', k) + '"><img alt="" style="width:50%" src="' + Pieces.url('bN', k) + '"></button>').join('') + '</div>') +
        row('Coordinate sulla scacchiera', '', sw('coords')) +
        row('Mostra le mosse possibili', 'Puntini sulle case dove il pezzo può andare', sw('legalHints')) +
        row('Barra di valutazione', 'Mostra chi sta meglio durante la partita', sw('evalBar')) +
        row('Notazione', 'Lettere dei pezzi nelle mosse', '<select data-k="notation"><option value="it">Italiana (R D T A C)</option><option value="en">Internazionale (K Q R B N)</option></select>') +
        '</div>' +
        '<div class="card"><h2>Suoni e voce del Maestro</h2>' +
        row('Suoni', '', sw('sound')) +
        row('Voce del Maestro', Tutor.Voice.available() ? 'Il Maestro legge ad alta voce le spiegazioni' : 'Il tuo browser non supporta la sintesi vocale', sw('voice')) +
        row('Voce', voices.length ? '' : 'Nessuna voce italiana trovata: verrà usata quella predefinita. Su Windows puoi aggiungere voci italiane da Impostazioni → Ora e lingua → Voce.', '<select data-k="voiceName"><option value="">Automatica</option>' + voices.map(v => '<option value="' + T().esc(v.name) + '"' + (s.voiceName === v.name ? ' selected' : '') + '>' + T().esc(v.name) + '</option>').join('') + '</select>') +
        row('Velocità della voce', '<span id="rate-v">' + s.voiceRate.toFixed(1) + '×</span>', '<input type="range" min="0.6" max="1.6" step="0.1" value="' + s.voiceRate + '" id="set-rate" style="width:190px">') +
        row('Prova la voce', '', '<button class="btn small" id="set-test">🔊 Ascolta</button>') +
        '</div>' +
        '<div class="card"><h2>Motore scacchistico</h2>' +
        row('Motore', 'Stockfish 11 per i livelli 9-20, l\'analisi e il Maestro. Il motore integrato è più leggero.', '<select data-k="engine"><option value="auto">Stockfish 11 (consigliato)</option><option value="internal">Motore integrato</option></select>') +
        row('Stato di Stockfish', '<span id="sf-state">' + Engine.stockfishStatus() + '</span>', '') +
        '</div>' +
        '<div class="card"><h2>Maestro e analisi</h2>' +
        row('Commenti durante la partita', '', '<select data-k="commentary"><option value="errors">Solo errori e colpi brillanti</option><option value="always">Su ogni mia mossa</option><option value="off">Nessun commento</option></select>') +
        row('Velocità dell\'analisi post-partita', 'Più lenta = più precisa', '<select data-k="analysisTime"><option value="150">Rapida</option><option value="250">Normale</option><option value="500">Approfondita</option><option value="1000">Molto approfondita</option></select>') +
        '</div>' +
        '<div class="card"><h2>Lezioni e progressi</h2>' +
        row('Sblocca tutte le lezioni', 'Per chi sa già giocare e vuole saltare i livelli', sw('unlockAll')) +
        row('Partite contro la CPU', 'Vinte ' + App.progress.games.w + ' · Patte ' + App.progress.games.d + ' · Perse ' + App.progress.games.l, '<span class="pill green">Elo ' + App.progress.rating + '</span>') +
        row('Backup dei dati', 'Salva o ripristina progressi, note e impostazioni', '<div class="btn-row"><button class="btn small" id="set-exp">Esporta</button><label class="btn small">Importa<input type="file" id="set-imp" accept=".json" hidden></label></div>') +
        row('Azzera i progressi', 'Cancella lezioni completate, puzzle, Elo e partite', '<button class="btn small danger" id="set-reset">Azzera</button>') +
        '</div>' +
        '<div class="card small muted"><b>Scacchi Maestro</b> · funziona offline, senza account e senza servizi a pagamento. Motore Stockfish 11 (GPL v3, github.com/nmrugg/stockfish.js) e motore integrato. Pezzi basati sul set Cburnett (CC BY-SA 3.0).</div></div>';

      el.querySelectorAll('[data-theme]').forEach(b => b.onclick = () => { s.theme = b.dataset.theme; App.saveSettings(); this.render(); });
      el.querySelectorAll('[data-board]').forEach(b => b.onclick = () => { s.board = b.dataset.board; App.saveSettings(); this.render(); });
      el.querySelectorAll('[data-pieces]').forEach(b => b.onclick = () => { s.pieces = b.dataset.pieces; App.saveSettings(); this.render(); Play.board && Play.board.render(); Play.renderBars && Play.renderBars(); });
      el.querySelectorAll('input[type=checkbox][data-k]').forEach(i => i.onchange = () => { s[i.dataset.k] = i.checked; App.saveSettings(); if (i.dataset.k === 'voice' && !i.checked) Tutor.Voice.stop(); });
      el.querySelectorAll('select[data-k]').forEach(sel => {
        sel.value = String(s[sel.dataset.k]);
        sel.onchange = () => { const k = sel.dataset.k; s[k] = k === 'analysisTime' ? +sel.value : sel.value; App.saveSettings(); if (k === 'notation') { Play.refresh && Play.refresh(); } if (k === 'engine') { Engine.reset(); if (s.engine !== 'internal') Engine.SF.load(); const st = el.querySelector('#sf-state'); if (st) st.textContent = Engine.stockfishStatus(); Play.renderBars && Play.renderBars(); } };
      });
      const rate = el.querySelector('#set-rate');
      rate.oninput = () => { s.voiceRate = +rate.value; el.querySelector('#rate-v').textContent = s.voiceRate.toFixed(1) + '×'; };
      rate.onchange = () => App.saveSettings();
      el.querySelector('#set-test').onclick = () => Tutor.Voice.speak('Ciao, sono il Maestro Ettore. Il cavallo in f3 sviluppa un pezzo e controlla il centro.', true);
      el.querySelector('#set-reset').onclick = () => App.confirm('Vuoi davvero cancellare tutti i progressi? L\'operazione non si può annullare.', 'Azzera tutto', true).then(ok => {
        if (!ok) return;
        App.progress = { lessons: {}, puzzles: { solved: {}, failed: {}, attempts: 0, streak: 0, best: 0 }, rating: 800, rated: 0, games: { w: 0, d: 0, l: 0 } };
        App.saveProgress(); App.save('archive', []);
        App.toast('Progressi azzerati'); this.render();
      });
      el.querySelector('#set-exp').onclick = () => {
        const data = { app: 'scacchi-maestro', v: 1, settings: App.settings, progress: App.progress, notes: App.notes, archive: App.load('archive', []) };
        App.download('scacchi-maestro-backup.json', JSON.stringify(data, null, 1), 'application/json');
      };
      el.querySelector('#set-imp').onchange = (e) => {
        const f = e.target.files[0]; if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          try {
            const d = JSON.parse(rd.result);
            if (d.app !== 'scacchi-maestro') throw new Error('file non valido');
            App.settings = Object.assign(App.settings, d.settings); App.progress = d.progress; App.notes = d.notes;
            App.saveSettings(); App.saveProgress(); App.saveNotes(); App.save('archive', d.archive || []);
            App.toast('Dati ripristinati'); this.render();
          } catch (err) { App.toast('Impossibile leggere il backup'); }
        };
        rd.readAsText(f);
      };
    }
  };
  App.onVoices = () => { if (App.view === 'settings') Settings.render(); };
  App.onEngineState = () => {
    const st = document.getElementById('sf-state'); if (st) st.textContent = Engine.stockfishStatus();
    if (window.Play && Play.game) Play.renderBars();
  };

  window.School = School;
  window.Lesson = Lesson;
  window.Puzzles = Puzzles;
  window.Notes = Notes;
  App.register('school', School);
  App.register('lesson', Lesson);
  App.register('puzzles', Puzzles);
  App.register('notes', Notes);
  App.register('settings', Settings);
})();
