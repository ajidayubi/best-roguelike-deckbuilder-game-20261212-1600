// Tiny WebAudio synth: no assets, no network. Created on first gesture.
let ctx = null, muted = false;
export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', vol = 0.12, slide = 0, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.08, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource(); src.buffer = buf;
  const g = c.createGain(); g.gain.value = vol;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
  src.connect(f).connect(g).connect(c.destination);
  src.start(t);
}
export const sfx = {
  click: () => tone(660, 0.06, 'triangle', 0.06),
  draw: () => noise(0.08, 0.04),
  play: () => { noise(0.12, 0.07); tone(392, 0.12, 'triangle', 0.07, 120); },
  hit: () => { noise(0.14, 0.12); tone(140, 0.16, 'sawtooth', 0.08, -70); },
  block: () => tone(240, 0.12, 'square', 0.05, -60),
  hurt: () => tone(196, 0.22, 'sawtooth', 0.09, -90),
  death: () => { tone(320, 0.4, 'triangle', 0.1, -240); noise(0.3, 0.05, 0.05); },
  coin: () => { tone(988, 0.09, 'square', 0.05); tone(1319, 0.16, 'square', 0.05, 0, 0.07); },
  heal: () => [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'sine', 0.07, 0, i * 0.08)),
  potion: () => tone(440, 0.2, 'sine', 0.08, 330),
  win: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.09, 0, i * 0.12)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, 'triangle', 0.09, 0, i * 0.16)),
  turn: () => tone(330, 0.1, 'triangle', 0.05, 60),
};
