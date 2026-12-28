/**
 * Gentle procedural lo-fi loop for the lobby / menus.
 * Original Web Audio synthesis — no third-party samples. Safe to ship with the game.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let enabled = true;
let unlocked = false;
let playing = false;
let timer: number | null = null;
let nextBarTime = 0;
let step = 0;

const BPM = 74;
const BEAT = 60 / BPM;
const BAR = BEAT * 4;

/** Cmaj7 – Am7 – Fmaj7 – G6, voiced softly. */
const CHORDS: readonly (readonly number[])[] = [
  [261.63, 329.63, 392.0, 493.88],
  [220.0, 261.63, 329.63, 392.0],
  [174.61, 220.0, 261.63, 329.63],
  [196.0, 246.94, 293.66, 329.63],
];
const BASS = [65.41, 55.0, 87.31, 98.0];

function AudioContextCtor(): typeof AudioContext | null {
  if (typeof window === "undefined") return null;
  return window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext || null;
}

function getCtx(): AudioContext | null {
  const Ctor = AudioContextCtor();
  if (!Ctor) return null;
  if (!ctx) {
    ctx = new Ctor();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
  }
  return ctx;
}

function tone(
  c: AudioContext,
  dest: AudioNode,
  freq: number,
  start: number,
  dur: number,
  type: OscillatorType,
  peak: number,
): void {
  const osc = c.createOscillator();
  const gain = c.createGain();
  const filter = c.createBiquadFilter();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(type === "sine" ? 420 : 1400, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peak, start + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

function hat(c: AudioContext, dest: AudioNode, start: number, peak: number): void {
  const buffer = c.createBuffer(1, Math.floor(c.sampleRate * 0.04), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = c.createBufferSource();
  const gain = c.createGain();
  const filter = c.createBiquadFilter();
  src.buffer = buffer;
  filter.type = "highpass";
  filter.frequency.value = 4000;
  gain.gain.setValueAtTime(peak, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.04);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  src.start(start);
}

function scheduleBar(c: AudioContext, dest: AudioNode, time: number, barIndex: number): void {
  const chord = CHORDS[barIndex % CHORDS.length];
  const bass = BASS[barIndex % BASS.length];
  tone(c, dest, bass, time, BAR * 0.92, "sine", 0.07);
  for (const freq of chord) {
    tone(c, dest, freq, time, BAR * 0.88, "triangle", 0.028);
    tone(c, dest, freq * 2, time + BEAT * 0.02, BAR * 0.7, "sine", 0.01);
  }
  // Soft off-beat hats, low-key.
  hat(c, dest, time + BEAT * 0.5, 0.018);
  hat(c, dest, time + BEAT * 1.5, 0.014);
  hat(c, dest, time + BEAT * 2.5, 0.018);
  hat(c, dest, time + BEAT * 3.5, 0.014);
  // Lazy pentatonic pluck.
  const pluck = chord[barIndex % chord.length] * 2;
  tone(c, dest, pluck, time + BEAT * 1.0, 0.45, "sine", 0.035);
  tone(c, dest, pluck * 0.75, time + BEAT * 2.75, 0.4, "sine", 0.028);
}

function tick(): void {
  const c = ctx;
  const dest = master;
  if (!c || !dest || !playing) return;
  const horizon = c.currentTime + 0.35;
  while (nextBarTime < horizon) {
    scheduleBar(c, dest, nextBarTime, step);
    nextBarTime += BAR;
    step += 1;
  }
}

function setMasterGain(target: number, seconds: number): void {
  if (!ctx || !master) return;
  const now = ctx.currentTime;
  master.gain.cancelScheduledValues(now);
  master.gain.setValueAtTime(master.gain.value, now);
  master.gain.linearRampToValueAtTime(target, now + seconds);
}

export function setMusicEnabled(on: boolean): void {
  enabled = on;
  if (!on) {
    setMasterGain(0, 0.18);
    return;
  }
  if (playing && unlocked) setMasterGain(0.55, 0.35);
}

export function isMusicEnabled(): boolean {
  return enabled;
}

/** iOS Safari requires this to run inside a user-gesture handler. */
export function unlockMusic(): void {
  const c = getCtx();
  if (!c) return;
  unlocked = true;
  if (c.state === "suspended") void c.resume().catch(() => undefined);
  if (playing && enabled) setMasterGain(0.55, 0.4);
}

export function startMusic(): void {
  const c = getCtx();
  if (!c || !master) return;
  if (playing) {
    if (enabled && unlocked) setMasterGain(0.55, 0.3);
    return;
  }
  playing = true;
  step = 0;
  nextBarTime = c.currentTime + 0.05;
  tick();
  if (timer !== null) window.clearInterval(timer);
  timer = window.setInterval(tick, 120);
  if (enabled && unlocked) setMasterGain(0.55, 0.5);
}

export function stopMusic(): void {
  playing = false;
  if (timer !== null) {
    window.clearInterval(timer);
    timer = null;
  }
  setMasterGain(0, 0.25);
}

export function isMusicPlaying(): boolean {
  return playing;
}
