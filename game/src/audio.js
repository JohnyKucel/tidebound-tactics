// Tidebound Tactics — every sound synthesized with WebAudio, no files.
// A low sea-wind pad under short wooden, brass and water noises.

let ctx = null;
let muted = false;
let padNodes = null;

export function setMuted(value) {
  muted = value;
  if (muted && padNodes) { padNodes.gain.gain.value = 0; }
  if (!muted && padNodes) { padNodes.gain.gain.value = 0.035; }
}
export function isMuted() { return muted; }

function ensure() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return ctx; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  startPad();
  return ctx;
}

function startPad() {
  const gain = ctx.createGain();
  gain.gain.value = muted ? 0 : 0.035;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass"; filter.frequency.value = 420;
  const a = ctx.createOscillator(); a.type = "sine"; a.frequency.value = 110;
  const b = ctx.createOscillator(); b.type = "sine"; b.frequency.value = 164.8;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 90;
  lfo.connect(lfoGain); lfoGain.connect(filter.frequency);
  a.connect(filter); b.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
  a.start(); b.start(); lfo.start();
  padNodes = { gain };
}

function tone(freq, dur, type = "sine", vol = 0.16, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, vol = 0.12, freq = 900, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = freq;
  const gain = ctx.createGain(); gain.gain.value = vol;
  src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, "triangle", 0.08); },
  step() { noise(0.05, 0.04, 500); },
  move() { tone(330, 0.12, "triangle", 0.07, 440); },
  swing() { noise(0.14, 0.1, 1600); },
  hit() { noise(0.12, 0.18, 700); tone(140, 0.16, "square", 0.08, 70); },
  crit() { tone(880, 0.2, "square", 0.1, 1320); noise(0.18, 0.16, 2200); },
  miss() { noise(0.16, 0.07, 2600); tone(520, 0.14, "sine", 0.05, 300); },
  shoot() { noise(0.1, 0.1, 3000); tone(990, 0.12, "triangle", 0.06, 660); },
  splash() { noise(0.35, 0.16, 600); tone(220, 0.3, "sine", 0.1, 90); },
  heal() { tone(523, 0.25, "sine", 0.1); tone(784, 0.35, "sine", 0.1, null, 0.09); },
  death() { tone(196, 0.5, "sawtooth", 0.08, 49); noise(0.4, 0.1, 300); },
  bell() { tone(392, 1.1, "sine", 0.16); tone(587, 0.9, "sine", 0.08, null, 0.02); tone(1175, 0.5, "sine", 0.04, null, 0.02); },
  turn() { tone(440, 0.12, "triangle", 0.09); tone(587, 0.16, "triangle", 0.09, null, 0.1); },
  enemyTurn() { tone(233, 0.18, "triangle", 0.1); tone(175, 0.24, "triangle", 0.1, null, 0.12); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, "triangle", 0.12, null, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.45, "triangle", 0.11, null, i * 0.16)); },
  denied() { tone(160, 0.12, "square", 0.06, 120); },
};
