/*
 * App: avvio, navigazione, salvataggi, impostazioni e componenti condivisi
 * (finestre modali, notifiche, riquadro del Maestro).
 */
(function () {
  'use strict';

  const DEFAULTS = {
    theme: 'dark', board: 'verde', pieces: 'classico', coords: true, legalHints: true, evalBar: true,
    sound: true, voice: true, voiceName: '', voiceRate: 1, notation: 'it', commentary: 'errors',
    analysisTime: 250, unlockAll: false, engine: 'auto'
  };

  function load(key, def) {
    try { const v = localStorage.getItem('sm_' + key); return v ? JSON.parse(v) : def; } catch (e) { return def; }
  }
  function save(key, val) {
    try { localStorage.setItem('sm_' + key, JSON.stringify(val)); } catch (e) { /* memoria piena o disattivata */ }
  }

  const App = {
    settings: null,
    progress: null,
    notes: null,
    view: null,
    views: {},

    start() {
      this.settings = Object.assign({}, DEFAULTS, load('settings', {}));
      this.progress = Object.assign({ lessons: {}, puzzles: { solved: {}, failed: {}, attempts: 0, streak: 0, best: 0 }, rating: 800, rated: 0, games: { w: 0, d: 0, l: 0 } }, load('progress', {}));
      this.notes = Object.assign({ bookmarks: {}, personal: {} }, load('notes', {}));
      this.applySettings();
      Tutor.Voice.load();
      Engine.init();

      document.querySelectorAll('.nav-btn').forEach(b => b.addEventListener('click', () => this.show(b.dataset.view)));
      document.addEventListener('click', e => this.onDocClick(e));
      document.addEventListener('pointerdown', () => Sound.unlock(), { once: true });
      window.addEventListener('hashchange', () => { const v = location.hash.slice(1); if (v && v !== this.view && this.views[v]) this.show(v, { fromHash: true }); });

      if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) {
        navigator.serviceWorker.register('sw.js').catch(() => { /* offline non disponibile */ });
      }
      this.updateElo();
      const inited = new Set();
      for (const name in this.views) {
        const v = this.views[name];
        if (v.init && !inited.has(v)) { inited.add(v); try { v.init(); } catch (e) { console.error('Errore avvio', name, e); } }
      }
      const first = location.hash.slice(1);
      this.show(this.views[first] && first !== 'lesson' ? first : 'play');
    },

    register(name, obj) { this.views[name] = obj; },

    show(name, opts) {
      opts = opts || {};
      if (!this.views[name]) return;
      if (this.view && this.views[this.view].onHide) this.views[this.view].onHide();
      Tutor.Voice.stop();
      this.view = name;
      document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + name));
      const navName = name === 'lesson' ? 'school' : name;
      document.querySelectorAll('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.view === navName));
      if (!opts.fromHash && name !== 'lesson') history.replaceState(null, '', '#' + name);
      this.views[name].onShow && this.views[name].onShow(opts);
      window.scrollTo(0, 0);
    },

    saveSettings() { save('settings', this.settings); this.applySettings(); },
    saveProgress() { save('progress', this.progress); this.updateElo(); },
    saveNotes() { save('notes', this.notes); },

    applySettings() {
      const s = this.settings, b = document.body;
      b.classList.toggle('light', s.theme === 'light');
      b.dataset.board = s.board;
      b.classList.toggle('nocoords', !s.coords);
      b.classList.toggle('noeval', !s.evalBar);
      const meta = document.querySelector('meta[name=theme-color]');
      if (meta) meta.content = s.theme === 'light' ? '#ffffff' : '#262421';
    },

    // ------------------------------------------------ Elo stimato
    updateRating(oppRating, score, k) {
      const p = this.progress;
      const exp = 1 / (1 + Math.pow(10, (oppRating - p.rating) / 400));
      const K = k || (p.rated < 20 ? 40 : 20);
      p.rating = Math.max(100, Math.round(p.rating + K * (score - exp)));
      p.rated++;
      this.saveProgress();
      return p.rating;
    },
    updateElo() {
      const el = document.getElementById('elo-chip');
      if (el) el.innerHTML = 'Elo stimato <b>' + this.progress.rating + '</b>';
    },

    // ------------------------------------------------ finestre e messaggi
    modal(html, opts) {
      opts = opts || {};
      const root = document.getElementById('modal-root');
      const back = document.createElement('div');
      back.className = 'modal-back';
      back.innerHTML = '<div class="modal" role="dialog">' + html + '</div>';
      root.appendChild(back);
      const close = () => { back.remove(); opts.onClose && opts.onClose(); };
      back.addEventListener('click', e => { if (e.target === back && !opts.sticky) close(); });
      back.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
      return { el: back.querySelector('.modal'), close };
    },

    confirm(text, okLabel, danger) {
      return new Promise(res => {
        const m = this.modal('<h2>Conferma</h2><p>' + text + '</p><div class="btn-row" style="justify-content:flex-end">' +
          '<button class="btn" data-a="no">Annulla</button><button class="btn ' + (danger ? 'danger' : 'primary') + '" data-a="ok">' + (okLabel || 'OK') + '</button></div>', { onClose: () => res(false) });
        m.el.querySelector('[data-a=no]').onclick = () => { m.close(); };
        m.el.querySelector('[data-a=ok]').onclick = () => { res(true); m.el.parentNode.remove(); };
      });
    },

    toast(text, ms) {
      const t = document.getElementById('toast');
      t.textContent = text;
      t.classList.remove('hidden');
      clearTimeout(this._toastT);
      this._toastT = setTimeout(() => t.classList.add('hidden'), ms || 2200);
    },

    copy(text) {
      const done = () => this.toast('Copiato negli appunti');
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, () => this.copyFallback(text));
      else this.copyFallback(text);
    },
    copyFallback(text) {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); this.toast('Copiato negli appunti'); } catch (e) { this.toast('Copia non riuscita'); }
      ta.remove();
    },

    download(name, text, type) {
      const blob = new Blob([text], { type: type || 'text/plain' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },

    onDocClick(e) {
      const pop = document.getElementById('term-pop');
      const term = e.target.closest('.term');
      if (term) {
        const def = Tutor.definition(term.dataset.term);
        if (def) {
          pop.innerHTML = '<b>' + Tutor.esc(term.dataset.term) + '</b><br>' + Tutor.esc(def);
          pop.classList.remove('hidden');
          const r = term.getBoundingClientRect();
          const w = Math.min(300, window.innerWidth - 20);
          pop.style.left = Math.max(10, Math.min(r.left, window.innerWidth - w - 10)) + 'px';
          const top = r.bottom + 8;
          pop.style.top = (top + 140 > window.innerHeight ? Math.max(10, r.top - 150) : top) + 'px';
          return;
        }
      }
      if (!e.target.closest('#term-pop')) pop.classList.add('hidden');
    },

    // ------------------------------------------------ riquadro del Maestro
    tutorBox(container) {
      container.innerHTML = '<div class="tutor"><div class="t-avatar">' + Tutor.AVATAR + '</div>' +
        '<div class="bubble"><div class="who"><span>Maestro Ettore</span>' +
        '<button class="speak-btn" title="Ascolta di nuovo" aria-label="Ascolta di nuovo">🔊</button></div><div class="txt"></div></div></div>';
      const txt = container.querySelector('.txt'), av = container.querySelector('.t-avatar');
      let last = '';
      let talkT = null;
      const box = {
        say(html, opts) {
          opts = opts || {};
          last = html;
          txt.innerHTML = html;
          if (opts.speak !== false && App.settings.voice) {
            const plain = Tutor.toSpeech(html);
            Tutor.Voice.speak(plain);
            av.classList.add('talking');
            clearTimeout(talkT);
            talkT = setTimeout(() => av.classList.remove('talking'), Math.min(15000, plain.length * 65 / (App.settings.voiceRate || 1)));
          }
        },
        repeat() {
          if (!last) return;
          const plain = Tutor.toSpeech(last);
          Tutor.Voice.speak(plain, true);
          av.classList.add('talking');
          clearTimeout(talkT);
          talkT = setTimeout(() => av.classList.remove('talking'), Math.min(15000, plain.length * 65));
        },
        get last() { return last; }
      };
      container.querySelector('.speak-btn').onclick = () => box.repeat();
      return box;
    },

    // avatar della CPU in base al livello
    cpuAvatar(level, size) {
      const info = Engine.levelInfo(level);
      return '<span class="avatar" style="background:' + info.color + (size ? ';width:' + size + 'px;height:' + size + 'px;flex-basis:' + size + 'px' : '') + '"><img alt="" src="' + Pieces.url('w' + info.piece, this.settings.pieces) + '"></span>';
    },
    userAvatar() {
      return '<span class="avatar" style="background:#4b6b8a"><img alt="" src="' + Pieces.url('wP', this.settings.pieces) + '"></span>';
    },

    load, save
  };

  window.App = App;
})();
