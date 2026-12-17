// Synthetische Sounds (Web Audio) und Ansager-Stimme (Sprachausgabe).
// Keine Audiodateien nötig, alles funktioniert offline.

let ctx: AudioContext | null = null;
let soundOn = true;
let voiceOn = true;

export function configureAudio(sound: boolean, voice: boolean) {
  soundOn = sound;
  voiceOn = voice;
}

/** Muss bei einer Berührung aufgerufen werden (iOS erlaubt Audio erst danach). */
export function unlockAudio() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'square', vol = 0.12) {
  if (!ctx || !soundOn) return;
  const t = ctx.currentTime + start;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** Richtig: zwei Töne, die mit der Combo immer höher werden. */
export function sfxCorrect(combo: number) {
  const base = 440 * Math.pow(2, Math.min(combo, 24) / 12);
  tone(base, 0, 0.09);
  tone(base * 1.5, 0.07, 0.14);
}

export function sfxWrong() {
  tone(140, 0, 0.25, 'sawtooth', 0.15);
  tone(100, 0.12, 0.3, 'sawtooth', 0.15);
}

export function sfxFanfare() {
  [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.18, 'square', 0.1));
}

export function sfxBoom() {
  if (!ctx || !soundOn) return;
  const len = ctx.sampleRate * 0.6;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = ctx.createBufferSource();
  const g = ctx.createGain();
  g.gain.value = 0.35;
  src.buffer = buf;
  src.connect(g).connect(ctx.destination);
  src.start();
}

export function sfxLevelUp() {
  [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.07, 0.25, 'triangle', 0.14));
}

export function say(text: string) {
  if (!voiceOn || !('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'de-DE';
  u.rate = 1.15;
  u.pitch = 1.4;
  const v = speechSynthesis.getVoices().find((v) => v.lang.startsWith('de'));
  if (v) u.voice = v;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
