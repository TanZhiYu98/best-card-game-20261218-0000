// Synthesised sound: filtered-noise brush, wood taps, Wake plucks, bell, victory phrase and a falling loss dyad. Starts on a gesture.
const MASTER = 0.22;
const MAX_VOICES = 10;

export function createSound(prefs) {
  let ctx = null; let master = null; let voices = 0;

  function ensure() {
    if (ctx || prefs.muted) return ctx;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor(); master = ctx.createGain(); master.gain.value = MASTER; master.connect(ctx.destination);
    return ctx;
  }

  /** One enveloped oscillator note; capped by MAX_VOICES so rapid input cannot pile up. */
  function note(freq, start, dur, type = 'sine', gain = 0.5, partial = 0) {
    if (!ctx || prefs.muted || voices >= MAX_VOICES) return;
    const t = ctx.currentTime + start; voices += 1;
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
    o.onended = () => { voices -= 1; };
    if (partial) note(freq * partial, start, dur * 0.7, 'sine', gain * 0.35);
  }

  function noise(start, dur, freq) {
    if (!ctx || prefs.muted || voices >= MAX_VOICES) return;
    const len = Math.floor(ctx.sampleRate * dur); const buf = ctx.createBuffer(1, len, ctx.sampleRate); const d = buf.getChannelData(0);
    let s = 7; for (let i = 0; i < len; i += 1) { s = (s * 1103515245 + 12345) >>> 0; d[i] = (s / 4294967296 - 0.5) * (1 - i / len); }
    const src = ctx.createBufferSource(); const f = ctx.createBiquadFilter(); const g = ctx.createGain(); voices += 1;
    src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = 0.35;
    src.connect(f); f.connect(g); g.connect(master); src.start(ctx.currentTime + start); src.onended = () => { voices -= 1; };
  }

  const api = {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    deal(n = 1) { ensure(); for (let i = 0; i < n; i += 1) noise(i * 0.048, 0.09, 2400); },
    tap() { ensure(); note(180, 0, 0.09, 'triangle', 0.7); note(320, 0, 0.05, 'square', 0.12); },
    wake() { ensure(); note(520, 0, 0.18, 'sine', 0.4); note(780, 0.1, 0.24, 'sine', 0.4); },
    bell() { ensure(); note(660, 0, 1.2, 'sine', 0.5, 2.76); },
    win() { ensure(); [523, 587, 659, 784, 1047].forEach((f, i) => note(f, 0.1 + i * 0.16, 0.7, 'sine', 0.4, 2)); },
    lose() { ensure(); note(294, 0, 1.1, 'triangle', 0.45); note(233, 0.25, 1.4, 'triangle', 0.45); },
    setMuted(m) { prefs.muted = m; if (m && ctx) ctx.suspend(); else if (ctx) ctx.resume(); },
    /** Silence while the tab is hidden. */
    visibility(hidden) { if (ctx) (hidden ? ctx.suspend() : (!prefs.muted && ctx.resume())); },
  };
  return api;
}
