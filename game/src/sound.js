// Sound: every effect is synthesised with the Web Audio API — no audio
// files, no network. A quiet engine hum follows thrust; M mutes it all.

let ctx = null;
let master = null;
let humOsc = null;
let humGain = null;
let muted = false;

export function initSound() {
  if (ctx) return;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    humOsc = ctx.createOscillator();
    humOsc.type = "sawtooth";
    humOsc.frequency.value = 52;
    const humFilter = ctx.createBiquadFilter();
    humFilter.type = "lowpass";
    humFilter.frequency.value = 220;
    humGain = ctx.createGain();
    humGain.gain.value = 0;
    humOsc.connect(humFilter).connect(humGain).connect(master);
    humOsc.start();
  } catch {
    ctx = null;
  }
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

export function isMuted() {
  return muted;
}

export function setEngineHum(level) {
  if (!ctx || !humGain) return;
  humGain.gain.setTargetAtTime(Math.min(0.08, level * 0.08), ctx.currentTime, 0.08);
  humOsc.frequency.setTargetAtTime(52 + level * 30, ctx.currentTime, 0.08);
}

function tone(freq, dur, type = "sine", gain = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function playScanPing(progress) {
  tone(620 + progress * 520, 0.14, "sine", 0.10);
}

export function playDiscovery() {
  tone(660, 0.16, "triangle", 0.16);
  tone(880, 0.2, "triangle", 0.16, null, 0.09);
  tone(1320, 0.3, "triangle", 0.13, null, 0.18);
}

export function playSample() {
  tone(980, 0.1, "square", 0.07, 1420);
}

export function playThud() {
  tone(90, 0.22, "sine", 0.3, 45);
  tone(160, 0.12, "triangle", 0.14, 70);
}

export function playClick() {
  tone(520, 0.06, "triangle", 0.08);
}

export function playLaunch() {
  tone(180, 0.5, "sawtooth", 0.08, 640);
}

export function playVictory() {
  [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.34, "triangle", 0.15, null, i * 0.13));
}

export function playAlarm() {
  tone(440, 0.16, "square", 0.09);
  tone(440, 0.16, "square", 0.09, null, 0.22);
}
