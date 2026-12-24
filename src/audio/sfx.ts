// Lightweight synthesized Web Audio SFX — zero external audio files.

let ctx: AudioContext | null = null;
let muted = false;

function getCtx(): AudioContext | null {
  if (muted || typeof window === "undefined") return null;
  if (!ctx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  }
  if (ctx.state === "suspended") {
    void ctx.resume();
  }
  return ctx;
}

export function setMuted(m: boolean): void {
  muted = m;
}

export function isMuted(): boolean {
  return muted;
}

/** Crisp tactile click for rotate / tilt / rack switch / UI toggles. */
export function playClick(): void {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(620, now);
  osc.frequency.exponentialRampToValueAtTime(280, now + 0.045);
  gain.gain.setValueAtTime(0.09, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + 0.055);
}

/** Ceramic / metal clink on successful dish placement. */
export function playPlace(isMetal = false): void {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  const freqs = isMetal ? [540, 1180, 1890] : [880, 1760];
  freqs.forEach((f, idx) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = isMetal ? "sine" : "triangle";
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.14);
    const amp = idx === 0 ? 0.11 : 0.045;
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isMetal ? 0.18 : 0.12));
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  });
}

/** Subtle sparkling harmonic when a dish nests cleanly inside a cavity. */
export function playNest(): void {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  [587.33, 880, 1174.66].forEach((f, i) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(f, now + i * 0.04);
    gain.gain.setValueAtTime(0.08, now + i * 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.04 + 0.18);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now + i * 0.04);
    osc.stop(now + i * 0.04 + 0.2);
  });
}

/** Low dull thud for invalid placement or spray-wand jam. */
export function playThud(heavy = false): void {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "sawtooth";
  osc.frequency.setValueAtTime(heavy ? 135 : 175, now);
  osc.frequency.exponentialRampToValueAtTime(heavy ? 48 : 72, now + (heavy ? 0.24 : 0.12));
  gain.gain.setValueAtTime(heavy ? 0.16 : 0.1, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.26 : 0.14));
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + (heavy ? 0.28 : 0.15));
}

/** Bright celebratory triad for Dad-Approved (or gentle two-note chime for Passable). */
export function playWashSuccess(dadApproved: boolean): void {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  const notes = dadApproved ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
  notes.forEach((f, i) => {
    const t = now + i * 0.075;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(f, t);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.38);
  });
}

/** Short subtle double-tick when tapping a locked level button (§16). */
export function playLockedTick(): void {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  [0, 0.065].forEach((offset, idx) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(idx === 0 ? 220 : 170, now + offset);
    gain.gain.setValueAtTime(0.05, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.045);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.05);
  });
}

/** Mechanical door latch clack + soft swing creak at 640 ms (§16). */
export function playDoorCreak(): void {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(240, now);
  osc.frequency.exponentialRampToValueAtTime(110, now + 0.14);
  gain.gain.setValueAtTime(0.1, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + 0.18);
}

/** Airy whoosh for the 1,100 ms camera dive into the dishwasher (§16). */
export function playWhoosh(): void {
  const c = getCtx();
  if (!c) return;
  const now = c.currentTime;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(180, now);
  osc.frequency.exponentialRampToValueAtTime(520, now + 0.16);
  osc.frequency.exponentialRampToValueAtTime(220, now + 0.34);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.09, now + 0.12);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + 0.36);
}
