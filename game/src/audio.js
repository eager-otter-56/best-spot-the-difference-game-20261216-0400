// Tiny WebAudio workshop sounds: chime arpeggios for found slips, a thud
// for wrong guesses, a stamp thump for the verdict. No audio files.
let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, t0, dur, type = 'sine', gain = 0.16) {
  const a = ac(); if (!a || muted) return;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type; osc.frequency.value = freq;
  const start = a.currentTime + t0;
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(gain, start + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(g).connect(a.destination);
  osc.start(start); osc.stop(start + dur + 0.05);
}

export function sfxFind(combo = 1) {
  const base = 660 * Math.pow(1.059, Math.min(combo, 8));
  tone(base, 0, 0.22, 'sine', 0.18);
  tone(base * 1.25, 0.07, 0.24, 'sine', 0.16);
  tone(base * 1.5, 0.14, 0.32, 'triangle', 0.15);
}

export function sfxWrong() {
  tone(140, 0, 0.22, 'square', 0.07);
  tone(98, 0.05, 0.3, 'sine', 0.2);
}

export function sfxHint() {
  tone(880, 0, 0.3, 'sine', 0.1);
  tone(1174, 0.12, 0.36, 'sine', 0.09);
}

export function sfxClear() {
  [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, i * 0.11, 0.42, 'triangle', 0.16));
}

export function sfxStamp() {
  tone(72, 0, 0.4, 'sine', 0.32);
  tone(180, 0, 0.12, 'square', 0.08);
  tone(1046, 0.22, 0.4, 'triangle', 0.12);
}

export function sfxClick() { tone(520, 0, 0.07, 'triangle', 0.06); }
