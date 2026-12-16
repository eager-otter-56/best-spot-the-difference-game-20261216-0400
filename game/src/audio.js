// Tiny WebAudio workshop sounds: chime arpeggios for found slips, a thud
// for wrong guesses, a stamp thump for the verdict. No audio files.
let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; if (m) stopMusicBox(); else startMusicBox(); }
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

// --- music-box loop -------------------------------------------------------
// A slow original waltz for a workshop music box: bright sine partials with
// a long decay, scheduled a little ahead of the clock. Starts on the first
// interaction (autoplay rules), stops when muted.
const MELODY = [
  // [semitones from A4, beats] — a gentle 3/4 tune in A minor / C major.
  [0, 1], [3, 1], [7, 1], [12, 2], [7, 1], [3, 1], [5, 1], [8, 1],
  [7, 2], [3, 1], [0, 1], [-2, 1], [0, 1], [3, 3],
  [0, 1], [3, 1], [7, 1], [12, 2], [10, 1], [7, 1], [8, 1], [5, 1],
  [3, 2], [5, 1], [3, 1], [0, 1], [-2, 1], [0, 3],
];
const BASS = [[-12, 3], [-17, 3], [-14, 3], [-12, 3], [-12, 3], [-17, 3], [-19, 3], [-12, 3]];
let musicTimer = null;
let musicStep = 0;
let musicNextAt = 0;

function musicNote(semi, at, dur, gain) {
  const a = ac(); if (!a) return;
  const freq = 440 * Math.pow(2, semi / 12);
  for (const [mult, g] of [[1, gain], [2, gain * 0.35], [3, gain * 0.12]]) {
    const osc = a.createOscillator();
    const gn = a.createGain();
    osc.type = 'sine'; osc.frequency.value = freq * mult;
    gn.gain.setValueAtTime(0, at);
    gn.gain.linearRampToValueAtTime(g, at + 0.008);
    gn.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(gn).connect(a.destination);
    osc.start(at); osc.stop(at + dur + 0.05);
  }
}

export function startMusicBox() {
  if (musicTimer || muted) return;
  const a = ac(); if (!a) return;
  musicNextAt = a.currentTime + 0.1;
  const beat = 0.52;
  const tick = () => {
    if (muted) { stopMusicBox(); return; }
    const now = a.currentTime;
    while (musicNextAt < now + 0.9) {
      const [semi, beats] = MELODY[musicStep % MELODY.length];
      musicNote(semi + 12, musicNextAt, beats * beat * 1.9, 0.045);
      if (musicStep % 3 === 0) {
        const [bs] = BASS[Math.floor(musicStep / 3) % BASS.length];
        musicNote(bs, musicNextAt, beat * 2.6, 0.035);
      }
      musicNextAt += beats * beat;
      musicStep++;
    }
  };
  tick();
  musicTimer = setInterval(tick, 300);
}

export function stopMusicBox() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}

export function sfxBlink() {
  tone(1180, 0, 0.09, 'sine', 0.07);
  tone(1560, 0.05, 0.12, 'sine', 0.06);
}
