/*
 * Componente scacchiera 2D: disegno, trascinamento/tocco, mosse legali,
 * frecce, evidenziazioni, promozione e animazioni.
 */
(function () {
  'use strict';

  const FILES = 'abcdefgh';

  class BoardView {
    constructor(el, opts) {
      this.el = el;
      this.opts = opts || {};
      this.orientation = 'w';
      this.pos = null;
      this.movable = null;      // 'w', 'b', 'both' o null
      this.selected = null;
      this.lastMove = null;
      this.arrows = [];
      this.marks = {};
      this.selectMode = false;
      this.drag = null;
      this.build();
    }

    build() {
      this.el.classList.add('board');
      this.el.innerHTML = '<div class="b-squares"></div><div class="b-pieces"></div>' +
        '<svg class="b-arrows" viewBox="0 0 800 800" preserveAspectRatio="none"></svg><div class="b-promo hidden"></div>';
      this.sqLayer = this.el.querySelector('.b-squares');
      this.pcLayer = this.el.querySelector('.b-pieces');
      this.arLayer = this.el.querySelector('.b-arrows');
      this.promoLayer = this.el.querySelector('.b-promo');
      this.squares = {};
      for (let i = 0; i < 64; i++) {
        const d = document.createElement('div');
        d.className = 'sq';
        this.sqLayer.appendChild(d);
      }
      this.layoutSquares();
      this.el.addEventListener('pointerdown', e => this.onDown(e));
      window.addEventListener('pointermove', e => this.onMove(e));
      window.addEventListener('pointerup', e => this.onUp(e));
      window.addEventListener('pointercancel', () => this.cancelDrag());
      this.el.addEventListener('contextmenu', e => e.preventDefault());
    }

    layoutSquares() {
      const kids = this.sqLayer.children;
      this.squares = {};
      for (let i = 0; i < 64; i++) {
        const row = Math.floor(i / 8), col = i % 8;
        const file = this.orientation === 'w' ? col : 7 - col;
        const rank = this.orientation === 'w' ? 7 - row : row;
        const name = FILES[file] + (rank + 1);
        const d = kids[i];
        d.className = 'sq ' + ((file + rank) % 2 ? 'light' : 'dark');
        d.dataset.sq = name;
        let coord = '';
        if (col === 0) coord += '<span class="c-rank">' + (rank + 1) + '</span>';
        if (row === 7) coord += '<span class="c-file">' + FILES[file] + '</span>';
        d.innerHTML = coord;
        this.squares[name] = d;
      }
    }

    setOrientation(o) {
      if (o === this.orientation) return;
      this.orientation = o;
      this.layoutSquares();
      this.render();
    }
    flip() { this.setOrientation(this.orientation === 'w' ? 'b' : 'w'); }

    // coordinate (in caselle) di una casa
    xy(name) {
      const f = FILES.indexOf(name[0]), r = +name[1] - 1;
      return this.orientation === 'w' ? [f, 7 - r] : [7 - f, r];
    }

    squareAt(clientX, clientY) {
      const rect = this.el.getBoundingClientRect();
      const x = Math.floor((clientX - rect.left) / rect.width * 8);
      const y = Math.floor((clientY - rect.top) / rect.height * 8);
      if (x < 0 || x > 7 || y < 0 || y > 7) return null;
      const f = this.orientation === 'w' ? x : 7 - x;
      const r = this.orientation === 'w' ? 7 - y : y;
      return FILES[f] + (r + 1);
    }

    setPosition(pos, opts) {
      opts = opts || {};
      const prevLast = this.lastMove;
      this.pos = pos;
      this.lastMove = opts.lastMove !== undefined ? opts.lastMove : this.lastMove;
      this.selected = null;
      if (opts.keepArrows !== true) this.arrows = opts.arrows || [];
      if (opts.marks) this.marks = opts.marks; else if (opts.keepMarks !== true) this.marks = {};
      if (opts.animate && this.lastMove && this.lastMove !== prevLast) this.animate(this.lastMove);
      else this.render();
    }

    pieceAt(name) {
      if (!this.pos) return null;
      const C = window.Chess;
      const p = this.pos.b[C.sqFromName(name)];
      if (!p) return null;
      return (p & 8 ? 'b' : 'w') + ' PNBRQK'[p & 7];
    }

    render() {
      const C = window.Chess;
      const theme = (window.App && App.settings && App.settings.pieces) || 'classico';
      let html = '';
      if (this.pos) {
        for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
          const p = this.pos.b[r * 16 + f];
          if (!p) continue;
          const code = (p & 8 ? 'b' : 'w') + ' PNBRQK'[p & 7];
          const name = FILES[f] + (r + 1);
          const [x, y] = this.xy(name);
          html += '<div class="pc" data-sq="' + name + '" style="transform:translate(' + (x * 100) + '%,' + (y * 100) + '%);background-image:url(&quot;' + Pieces.url(code, theme) + '&quot;)"></div>';
        }
      }
      this.pcLayer.innerHTML = html;
      this.renderMarks();
      this.renderArrows();
    }

    animate(lm) {
      const el = this.pcLayer.querySelector('.pc[data-sq="' + lm.from + '"]');
      if (!el) { this.render(); return; }
      const [x, y] = this.xy(lm.to);
      const victim = this.pcLayer.querySelector('.pc[data-sq="' + lm.to + '"]');
      if (victim) victim.style.opacity = '0.4';
      el.classList.add('moving');
      requestAnimationFrame(() => { el.style.transform = 'translate(' + (x * 100) + '%,' + (y * 100) + '%)'; });
      clearTimeout(this.animTimer);
      this.animTimer = setTimeout(() => this.render(), 170);
    }

    renderMarks() {
      for (const name in this.squares) {
        const d = this.squares[name];
        d.classList.remove('last', 'sel', 'check', 'dot', 'ring', 'mk-good', 'mk-bad', 'mk-mark', 'mk-hint', 'mk-target');
      }
      if (this.lastMove) {
        this.squares[this.lastMove.from] && this.squares[this.lastMove.from].classList.add('last');
        this.squares[this.lastMove.to] && this.squares[this.lastMove.to].classList.add('last');
      }
      if (this.pos) {
        const C = window.Chess;
        if (this.pos.inCheck(this.pos.turn)) {
          const k = C.sqName(this.pos.kings[this.pos.turn >> 3]);
          this.squares[k].classList.add('check');
        }
      }
      for (const name in this.marks) if (this.squares[name]) this.squares[name].classList.add('mk-' + this.marks[name]);
      if (this.selected) {
        this.squares[this.selected].classList.add('sel');
        const showDots = !window.App || !App.settings || App.settings.legalHints !== false;
        if (showDots) {
          for (const t of this.targetsFrom(this.selected)) {
            this.squares[t].classList.add(this.pieceAt(t) || this.isEpTarget(t) ? 'ring' : 'dot');
          }
        }
      }
    }

    isEpTarget(t) {
      const C = window.Chess;
      return this.pos && this.pos.ep >= 0 && C.sqName(this.pos.ep) === t;
    }

    legalFrom(name) {
      if (!this.pos) return [];
      const C = window.Chess;
      const s = C.sqFromName(name);
      if (!this._legalCache || this._legalFen !== this.pos.lo + ':' + this.pos.hi + ':' + this.pos.turn) {
        this._legalCache = this.pos.legalMoves();
        this._legalFen = this.pos.lo + ':' + this.pos.hi + ':' + this.pos.turn;
      }
      return this._legalCache.filter(m => C.mFrom(m) === s);
    }

    targetsFrom(name) {
      const C = window.Chess;
      const set = {};
      for (const m of this.legalFrom(name)) set[C.sqName(C.mTo(m))] = 1;
      return Object.keys(set);
    }

    canMove(name) {
      const pc = this.pieceAt(name);
      if (!pc || !this.movable || !this.pos) return false;
      const turn = this.pos.turn ? 'b' : 'w';
      if (pc[0] !== turn) return false;
      return this.movable === 'both' || this.movable === turn;
    }

    // ---------------------------------------------------------------- frecce
    setArrows(arr) { this.arrows = arr || []; this.renderArrows(); }
    setMarks(m) { this.marks = m || {}; this.renderMarks(); }

    renderArrows() {
      const colors = { green: 'rgba(21,120,27,0.85)', blue: 'rgba(38,110,200,0.85)', red: 'rgba(200,40,40,0.85)', yellow: 'rgba(240,170,20,0.9)' };
      let s = '';
      for (const a of this.arrows) {
        const [from, to, color] = a;
        const [x1, y1] = this.xy(from), [x2, y2] = this.xy(to);
        const cx1 = x1 * 100 + 50, cy1 = y1 * 100 + 50, cx2 = x2 * 100 + 50, cy2 = y2 * 100 + 50;
        const dx = cx2 - cx1, dy = cy2 - cy1, len = Math.hypot(dx, dy);
        if (!len) continue;
        const ux = dx / len, uy = dy / len, px = -uy, py = ux;
        const w = 9, hw = 22, hl = 34, start = 22;
        const sx = cx1 + ux * start, sy = cy1 + uy * start;
        const ex = cx2 - ux * hl, ey = cy2 - uy * hl;
        const pts = [
          [sx + px * w, sy + py * w], [ex + px * w, ey + py * w], [ex + px * hw, ey + py * hw], [cx2 - ux * 6, cy2 - uy * 6],
          [ex - px * hw, ey - py * hw], [ex - px * w, ey - py * w], [sx - px * w, sy - py * w]
        ];
        s += '<polygon points="' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '" fill="' + (colors[color] || colors.green) + '"/>';
      }
      this.arLayer.innerHTML = s;
    }

    // ---------------------------------------------------------------- input
    onDown(e) {
      if (e.button && e.button !== 0) return;
      const name = this.squareAt(e.clientX, e.clientY);
      if (!name) return;
      if (!this.promoLayer.classList.contains('hidden')) return;
      if (this.selectMode) {
        e.preventDefault();
        this.opts.onSquare && this.opts.onSquare(name);
        return;
      }
      if (!this.movable) return;
      e.preventDefault();
      if (this.selected && this.selected !== name && this.targetsFrom(this.selected).indexOf(name) >= 0) {
        this.tryMove(this.selected, name);
        return;
      }
      if (this.canMove(name)) {
        const was = this.selected === name;
        this.selected = name;
        this.renderMarks();
        const el = this.pcLayer.querySelector('.pc[data-sq="' + name + '"]');
        this.drag = { from: name, el, x: e.clientX, y: e.clientY, moved: false, wasSelected: was };
        try { this.el.setPointerCapture(e.pointerId); } catch (err) { /* ignorato */ }
      } else {
        this.selected = null;
        this.renderMarks();
      }
    }

    onMove(e) {
      const d = this.drag;
      if (!d || !d.el) return;
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
      d.moved = true;
      const rect = this.el.getBoundingClientRect();
      const size = rect.width / 8;
      const x = (e.clientX - rect.left - size / 2) / size * 100;
      const y = (e.clientY - rect.top - size / 2) / size * 100;
      d.el.classList.add('dragging');
      d.el.style.transform = 'translate(' + x + '%,' + y + '%)';
      const over = this.squareAt(e.clientX, e.clientY);
      if (this._over && this.squares[this._over]) this.squares[this._over].classList.remove('over');
      this._over = over;
      if (over && this.squares[over]) this.squares[over].classList.add('over');
    }

    onUp(e) {
      const d = this.drag;
      if (!d) return;
      this.drag = null;
      if (this._over && this.squares[this._over]) this.squares[this._over].classList.remove('over');
      if (d.moved) {
        const to = this.squareAt(e.clientX, e.clientY);
        if (to && to !== d.from && this.targetsFrom(d.from).indexOf(to) >= 0) { this.tryMove(d.from, to, true); return; }
        this.render();
        if (to === d.from) { this.selected = d.from; this.renderMarks(); }
      } else if (d.wasSelected) {
        this.selected = null;
        this.renderMarks();
      }
    }

    cancelDrag() { if (this.drag) { this.drag = null; this.render(); } }

    tryMove(from, to, dragged) {
      const C = window.Chess;
      const moves = this.legalFrom(from).filter(m => C.sqName(C.mTo(m)) === to);
      if (!moves.length) return;
      this.selected = null;
      if (moves.length > 1 && C.mPromo(moves[0])) {
        this.render();
        this.askPromotion(to, (pr) => {
          if (!pr) return;
          this.emitMove(from + to + pr, from, to, dragged);
        });
        return;
      }
      this.emitMove(from + to, from, to, dragged);
    }

    emitMove(uci, from, to, dragged) {
      if (dragged) {
        // il pezzo trascinato si posa subito sulla casa di arrivo
        const el = this.pcLayer.querySelector('.pc[data-sq="' + from + '"]');
        if (el) { const [x, y] = this.xy(to); el.classList.remove('dragging'); el.style.transform = 'translate(' + (x * 100) + '%,' + (y * 100) + '%)'; }
      }
      const ok = this.opts.onMove ? this.opts.onMove(uci, { dragged }) : true;
      if (ok === false) this.render();
    }

    askPromotion(to, cb) {
      const theme = (window.App && App.settings && App.settings.pieces) || 'classico';
      const color = this.pos.turn ? 'b' : 'w';
      const [x, y] = this.xy(to);
      const down = y === 0;
      let html = '<div class="promo-box" style="left:' + (x * 12.5) + '%;' + (down ? 'top:0' : 'bottom:0') + '">';
      for (const p of ['q', 'n', 'r', 'b']) {
        html += '<button class="promo-pc" data-p="' + p + '" style="background-image:url(&quot;' + Pieces.url(color + p.toUpperCase(), theme) + '&quot;)" aria-label="promuovi"></button>';
      }
      html += '<button class="promo-x" data-p="">✕</button></div>';
      this.promoLayer.innerHTML = html;
      this.promoLayer.classList.remove('hidden');
      const handler = (e) => {
        const b = e.target.closest('button');
        if (!b && e.target !== this.promoLayer) return;
        e.stopPropagation();
        this.promoLayer.classList.add('hidden');
        this.promoLayer.removeEventListener('pointerdown', handler);
        cb(b ? b.dataset.p : '');
      };
      this.promoLayer.addEventListener('pointerdown', handler);
    }
  }

  // piccolo diagramma statico (per appunti e anteprime)
  function diagram(fen, opts) {
    opts = opts || {};
    const C = window.Chess;
    const theme = (window.App && App.settings && App.settings.pieces) || 'classico';
    let pos;
    try { pos = new C.Position(fen); } catch (e) { return ''; }
    const flip = opts.orientation === 'b';
    let html = '<div class="diagram' + (opts.cls ? ' ' + opts.cls : '') + '">';
    for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
      const f = flip ? 7 - col : col, r = flip ? row : 7 - row;
      const p = pos.b[r * 16 + f];
      const light = (f + r) % 2;
      const name = FILES[f] + (r + 1);
      const mark = opts.marks && opts.marks[name] ? ' mk-' + opts.marks[name] : '';
      html += '<div class="dsq ' + (light ? 'light' : 'dark') + mark + '">' +
        (p ? '<img alt="" src="' + Pieces.url((p & 8 ? 'b' : 'w') + ' PNBRQK'[p & 7], theme) + '">' : '') + '</div>';
    }
    return html + '</div>';
  }

  window.BoardView = BoardView;
  window.Diagram = diagram;
})();
