let context: AudioContext | undefined;
let master: GainNode | undefined;
let unlocked = false;
let volume = 0.7;
let muted = false;

export function startAudio(): () => void {
  const unlock = (): void => {
    unlocked = true;
    void resumeContext();
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
  return () => {
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
}

export function getVolume(): number {
  return volume;
}

export function isMuted(): boolean {
  return muted;
}

export function setVolume(next: number): void {
  volume = Math.min(1, Math.max(0, next));
  applyMasterGain();
}

export function setMuted(next: boolean): void {
  muted = next;
  applyMasterGain();
}

export function playShoot(): void {
  blip({
    type: "square",
    startFreq: 980,
    endFreq: 240,
    duration: 0.09,
    peak: 0.08,
  });
}

export function playTowerShoot(): void {
  blip({
    type: "square",
    startFreq: 720,
    endFreq: 260,
    duration: 0.06,
    peak: 0.018,
  });
}

export function playSwing(): void {
  blip({
    type: "sawtooth",
    startFreq: 220,
    endFreq: 70,
    duration: 0.14,
    peak: 0.07,
  });
}

export function playHarvest(): void {
  blip({
    type: "triangle",
    startFreq: 1400,
    endFreq: 900,
    duration: 0.05,
    peak: 0.09,
  });
}

export function playDamage(): void {
  blip({
    type: "square",
    startFreq: 180,
    endFreq: 90,
    duration: 0.12,
    peak: 0.1,
  });
  noiseBurst(0.08, 0.06);
}

export function playPlayerDead(): void {
  blip({
    type: "square",
    startFreq: 880,
    endFreq: 330,
    duration: 0.18,
    peak: 0.18,
  });
  blip({
    type: "sawtooth",
    startFreq: 440,
    endFreq: 110,
    duration: 0.32,
    peak: 0.12,
    delay: 0.12,
  });
  noiseBurst(0.18, 0.08);
}

export function playBuild(): void {
  blip({
    type: "square",
    startFreq: 280,
    endFreq: 140,
    duration: 0.12,
    peak: 0.07,
  });
}

export function playSell(): void {
  blip({
    type: "square",
    startFreq: 620,
    endFreq: 380,
    duration: 0.2,
    peak: 0.025,
  });
  blip({
    type: "square",
    startFreq: 1920,
    endFreq: 1890,
    duration: 0.4,
    peak: 0.025,
    delay: 0.055,
  });
}

export function playUpgrade(): void {
  blip({
    type: "square",
    startFreq: 440,
    endFreq: 880,
    duration: 0.16,
    peak: 0.1,
  });
}

export function playBuildingDestroyed(): void {
  crumble(0.42, 0.14);
}

function blip(options: {
  type: OscillatorType;
  startFreq: number;
  endFreq: number;
  duration: number;
  peak: number;
  delay?: number;
}): void {
  const audio = getContext();
  if (!audio || !master) {
    return;
  }
  const now = audio.currentTime + (options.delay ?? 0);
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = options.type;
  osc.frequency.setValueAtTime(options.startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, options.endFreq), now + options.duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(options.peak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + options.duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + options.duration + 0.02);
}

function crumble(duration: number, peak: number): void {
  const audio = getContext();
  if (!audio || !master) {
    return;
  }
  const now = audio.currentTime;
  const length = Math.max(1, Math.floor(audio.sampleRate * duration));
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    const t = i / length;
    const envelope = (1 - t) * (0.35 + 0.65 * (1 - Math.cos(t * 18) ** 2));
    const gravel = Math.random() * 2 - 1;
    const crack = Math.random() > 0.97 ? (Math.random() * 2 - 1) * 1.8 : 0;
    data[i] = (gravel * 0.7 + crack) * envelope;
  }
  const source = audio.createBufferSource();
  const highpass = audio.createBiquadFilter();
  const lowpass = audio.createBiquadFilter();
  const gain = audio.createGain();
  source.buffer = buffer;
  highpass.type = "highpass";
  highpass.frequency.value = 180;
  lowpass.type = "lowpass";
  lowpass.frequency.setValueAtTime(2400, now);
  lowpass.frequency.exponentialRampToValueAtTime(420, now + duration);
  gain.gain.setValueAtTime(peak, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  source.connect(highpass);
  highpass.connect(lowpass);
  lowpass.connect(gain);
  gain.connect(master);
  source.start(now);
}

function noiseBurst(duration: number, peak: number): void {
  const audio = getContext();
  if (!audio || !master) {
    return;
  }
  const length = Math.max(1, Math.floor(audio.sampleRate * duration));
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const now = audio.currentTime;
  const source = audio.createBufferSource();
  const gain = audio.createGain();
  source.buffer = buffer;
  gain.gain.setValueAtTime(peak, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  source.connect(gain);
  gain.connect(master);
  source.start(now);
}

function applyMasterGain(): void {
  if (!master || !context) {
    return;
  }
  const target = muted ? 0 : volume;
  master.gain.setTargetAtTime(target, context.currentTime, 0.02);
}

function getContext(): AudioContext | undefined {
  if (!unlocked) {
    return undefined;
  }
  if (!context) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) {
      return undefined;
    }
    context = new Ctor();
    master = context.createGain();
    master.connect(context.destination);
    applyMasterGain();
  }
  void resumeContext();
  return context;
}

async function resumeContext(): Promise<void> {
  if (context?.state === "suspended") {
    try {
      await context.resume();
    } catch {
      // Autoplay lock; next gesture retries.
    }
  }
}
