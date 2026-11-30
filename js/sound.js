/* Suoni generati al volo con Web Audio (nessun file audio da scaricare). */
(function () {
  'use strict';
  let ctx = null;
  function ac() {
    if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function knock(freq, dur, vol, type) {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq) {
    const c = ac(); if (!c) return;
    const t = c.currentTime;
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    const g = c.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(c.destination);
    s.start(t);
  }
  const Sound = {
    play(kind) {
      if (window.App && App.settings && App.settings.sound === false) return;
      try {
        if (kind === 'move') { noise(0.07, 0.9, 1800); knock(260, 0.06, 0.25); }
        else if (kind === 'capture') { noise(0.11, 1.1, 1100); knock(170, 0.1, 0.35); }
        else if (kind === 'check') { knock(660, 0.12, 0.18, 'sine'); setTimeout(() => knock(880, 0.14, 0.18, 'sine'), 90); }
        else if (kind === 'castle') { noise(0.06, 0.9, 1800); setTimeout(() => noise(0.06, 0.9, 1600), 90); }
        else if (kind === 'end') { [523, 659, 784].forEach((f, i) => setTimeout(() => knock(f, 0.35, 0.15, 'sine'), i * 110)); }
        else if (kind === 'good') { knock(784, 0.12, 0.15, 'sine'); setTimeout(() => knock(1046, 0.18, 0.15, 'sine'), 100); }
        else if (kind === 'bad') { knock(220, 0.2, 0.2, 'sawtooth'); }
        else if (kind === 'low') { knock(440, 0.08, 0.12, 'square'); }
      } catch (e) { /* audio non disponibile */ }
    },
    unlock() { ac(); }
  };
  window.Sound = Sound;
})();
