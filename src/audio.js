// Tiny synthesized sound effects. Everything is gated by the mute flag.
let ctx = null, master = null, muted = false;
const last = {};

export function setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; }
export function isMuted() { return muted; }

function ensure() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', vol = 0.2, delay = 0, slide = 0 } = {}) {
  const c = ensure(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}

function throttle(key, ms) {
  const now = performance.now();
  if (last[key] && now - last[key] < ms) return false;
  last[key] = now; return true;
}

export const sfx = {
  click() { tone(660, 0.06, { type: 'triangle', vol: 0.12 }); },
  buy() { tone(1320, 0.07, { type: 'square', vol: 0.05 }); tone(1760, 0.1, { type: 'square', vol: 0.05, delay: 0.05 }); },
  coin() { if (!throttle('coin', 90)) return; tone(1568 + Math.random() * 80, 0.08, { type: 'triangle', vol: 0.09 }); tone(2093, 0.1, { type: 'triangle', vol: 0.07, delay: 0.06 }); },
  sad() { if (!throttle('sad', 260)) return; tone(330, 0.16, { type: 'sine', vol: 0.07, slide: -120 }); },
  open() { [523, 659, 784].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.12, delay: i * 0.08 })); },
  close() { [784, 659, 523, 784].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.11, delay: i * 0.1 })); },
  achieve() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.16, { type: 'square', vol: 0.06, delay: i * 0.07 })); },
  error() { tone(200, 0.15, { type: 'sawtooth', vol: 0.06 }); },
};
