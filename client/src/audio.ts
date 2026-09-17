let context: AudioContext | undefined;
let master: GainNode | undefined;
let unlocked = false;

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

export function playShoot(): void {
  blip({
    type: "square",
    startFreq: 980,
    endFreq: 240,
    duration: 0.09,
    peak: 0.08,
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

export function playBuild(): void {
  blip({
    type: "sine",
    startFreq: 140,
    endFreq: 55,
    duration: 0.11,
    peak: 0.12,
  });
}

function blip(options: {
  type: OscillatorType;
  startFreq: number;
  endFreq: number;
  duration: number;
  peak: number;
}): void {
  const audio = getContext();
  if (!audio || !master) {
    return;
  }
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = options.type;
  osc.frequency.setValueAtTime(options.startFreq, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, options.endFreq), now + options.duration);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(options.peak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + options.duration);
  osc.connect(gain);
  gain.connect(master);
  osc.start(now);
  osc.stop(now + options.duration + 0.02);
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
    master.gain.value = 0.45;
    master.connect(context.destination);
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
