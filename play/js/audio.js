// Tiny synthesized sounds, so the prototype needs no audio files.
let ctx = null;
export let soundOn = true;
export function setSound(on) { soundOn = on; }

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// plucked string (Karplus-Strong)
function pluck(freq, when, vol = 0.25) {
  const c = ac(), sr = c.sampleRate, len = Math.floor(sr * 1.6), buf = c.createBuffer(1, len, sr), d = buf.getChannelData(0);
  const period = Math.floor(sr / freq), ring = new Float32Array(period);
  for (let i = 0; i < period; i++) ring[i] = Math.random() * 2 - 1;
  let p = 0;
  for (let i = 0; i < len; i++) {
    const n = (p + 1) % period, v = (ring[p] + ring[n]) * 0.4985;
    d[i] = ring[p]; ring[p] = v; p = n;
  }
  const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 3200;
  s.buffer = buf; g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination); s.start(when);
}

const hz = m => 440 * Math.pow(2, (m - 69) / 12);
// an open G chord, strummed down then up
export function strum() {
  if (!soundOn) return;
  const c = ac(), t = c.currentTime + 0.02, G = [43, 47, 50, 55, 59, 67];
  [0, 0.5, 0.75, 1.25].forEach((off, k) => {
    const notes = k % 2 ? [...G].reverse().slice(0, 4) : G;
    notes.forEach((m, i) => pluck(hz(m), t + off + i * 0.018, k % 2 ? 0.12 : 0.18));
  });
}
export function blip(up = true) {
  if (!soundOn) return;
  const c = ac(), t = c.currentTime;
  pluck(hz(up ? 76 : 71), t, 0.12);
}
export function chime() {
  if (!soundOn) return;
  const c = ac(), t = c.currentTime;
  [72, 76, 79, 84].forEach((m, i) => pluck(hz(m), t + i * 0.12, 0.14));
}
export function unlockAudio() { if (soundOn) ac(); }
