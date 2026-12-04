// Synthesised sound: small WebAudio blips for scans, finds, thrust and
// warnings. No audio files, nothing loaded — every tone is made here.

let ctx = null;

export function ensureAudio() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.06, slide = 0) {
  const audio = ensureAudio();
  if (!audio) return;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audio.currentTime);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), audio.currentTime + dur);
  amp.gain.setValueAtTime(gain, audio.currentTime);
  amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
  osc.connect(amp).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + dur);
}

export function scanPing() {
  tone(880, 0.18, 'sine', 0.05, 320);
}

export function discoveryChime() {
  tone(523, 0.25, 'triangle', 0.07);
  setTimeout(() => tone(784, 0.3, 'triangle', 0.07), 110);
  setTimeout(() => tone(1046, 0.4, 'triangle', 0.06), 220);
}

export function thrustHum() {
  tone(90, 0.3, 'sawtooth', 0.03, 60);
}

export function warningBuzz() {
  tone(160, 0.22, 'square', 0.05, -40);
}

export function collectBlip() {
  tone(660, 0.12, 'sine', 0.06, 220);
}

export function arrivalChord() {
  tone(392, 0.35, 'triangle', 0.05);
  setTimeout(() => tone(587, 0.35, 'triangle', 0.05), 90);
}
