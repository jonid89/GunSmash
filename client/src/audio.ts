import { BuildingType, GAME_CONFIG, zombieDef } from "@gunsmash/shared";

const SFX_PREFIX = "/sfx/";
const HEAR_RADIUS_SQ = GAME_CONFIG.SFX.HEAR_RADIUS * GAME_CONFIG.SFX.HEAR_RADIUS;

export const SFX = {
  uiClick: "UI_click",
  uiClose: "UI_close",
  gemsClaimed: "gems_claimed",
  buy: "buy",
  arrowShot: "arrow_shot",
  cannonTowerShot: "cannonTower_shot",
  mageTowerShot: "mageTower_shot",
  buildingCannotPlace: "building_cannotplace",
  buildingDestroyedSold: "building_destroyed_sold",
  buildingPlace: "building_place",
  buildingUpgrade: "building_upgrade",
  damageReceived: "damage_received",
  heal: "heal",
  drink: "drink",
  playerDeath: "player_death",
  walkOnDoor: "walk_on_door",
  equip: "equip",
  weaponUpgrade: "weapon_upgrade",
  stone: "stone",
  wood: "wood",
  hammerSwing: "hammer_swing",
  staffShot: "staff_shot",
  swing: "swing",
  swingPickaxe: "swing_pickaxe",
  fireballShot: "fireball_shot",
  bossWaveStart: "bossWave_start",
  dayStart: "day_start",
  nightStart: "night_start",
  dogAttack: "dog_attack",
  zombiePukerPuke: "zombiePuker_puke",
  zombieTankAttack: "zombieTank_attack",
  zombieAttack: "zombie_attack",
  zombieDied: "zombie_died",
  zombieDied2: "zombie_died2",
} as const;

export type SfxId = keyof typeof GAME_CONFIG.SFX.volume;

const ALL_SFX: SfxId[] = Object.keys(GAME_CONFIG.SFX.volume) as SfxId[];

let context: AudioContext | undefined;
let master: GainNode | undefined;
let localBus: GainNode | undefined;
let worldBus: GainNode | undefined;
let unlocked = false;
let volume: number = GAME_CONFIG.SFX.DEFAULT_VOLUME;
let muted = false;
let listenerX = 0;
let listenerY = 0;
let worldVoices = 0;
let loadStarted = false;

const buffers = new Map<SfxId, AudioBuffer>();
const clipLocal = new Map<SfxId, GainNode>();
const clipWorld = new Map<SfxId, GainNode>();
const lastWorldAt = new Map<SfxId, number>();

export function startAudio(): () => void {
  const unlock = (): void => {
    unlocked = true;
    void resumeContext();
    void loadBuffers();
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

export function setListenerPosition(x: number, y: number): void {
  listenerX = x;
  listenerY = y;
}

export function playLocal(id: SfxId): boolean {
  return playBuffer(id, "local");
}

export function playWorld(id: SfxId, x: number, y: number): void {
  const dx = x - listenerX;
  const dy = y - listenerY;
  if (dx * dx + dy * dy > HEAR_RADIUS_SQ) {
    return;
  }
  const now = performance.now();
  if (now - (lastWorldAt.get(id) ?? 0) < GAME_CONFIG.SFX.WORLD_DEBOUNCE_MS) {
    return;
  }
  if (worldVoices >= GAME_CONFIG.SFX.WORLD_VOICE_CAP) {
    return;
  }
  lastWorldAt.set(id, now);
  playBuffer(id, "world");
}

export function playOwned(id: SfxId, sessionId: string | undefined, localId: string, x: number, y: number): void {
  if (sessionId && sessionId === localId) {
    playLocal(id);
    return;
  }
  playWorld(id, x, y);
}

export function sfxForShot(weapon: string): SfxId {
  if (weapon === "bazooka") {
    return SFX.fireballShot;
  }
  if (weapon === "sniper") {
    return SFX.staffShot;
  }
  if (weapon === "tank") {
    return SFX.cannonTowerShot;
  }
  return SFX.arrowShot;
}

export function sfxForSwing(weapon: string): SfxId | undefined {
  if (weapon === "pickaxe") {
    return SFX.swingPickaxe;
  }
  if (weapon === "hammer") {
    return SFX.hammerSwing;
  }
  if (weapon === "potion") {
    return SFX.drink;
  }
  return SFX.swing;
}

export function sfxForTower(type: string): SfxId {
  if (type === BuildingType.CANNON_TOWER) {
    return SFX.cannonTowerShot;
  }
  if (type === BuildingType.MAGE_TOWER) {
    return SFX.mageTowerShot;
  }
  return SFX.arrowShot;
}

export function sfxForZombieAttack(type: number): SfxId {
  const id = zombieDef(type).id;
  if (id === "dog" || id === "bigDog") {
    return SFX.dogAttack;
  }
  if (id === "tank" || id === "bigTank") {
    return SFX.zombieTankAttack;
  }
  return SFX.zombieAttack;
}

export function sfxForZombieDeath(type: number): SfxId {
  const id = zombieDef(type).id;
  if (id === "skeleton" || id === "dog" || id === "bigDog") {
    return SFX.zombieDied2;
  }
  return SFX.zombieDied;
}

export function sfxForHarvest(resource: string): SfxId {
  return resource === "stone" ? SFX.stone : SFX.wood;
}

function playBuffer(id: SfxId, bus: "local" | "world"): boolean {
  if (clipVolume(id) <= 0) {
    return false;
  }
  const audio = getContext();
  const buffer = buffers.get(id);
  const dest = bus === "local" ? clipLocal.get(id) : clipWorld.get(id);
  if (!audio || !dest || !buffer) {
    return false;
  }
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.connect(dest);
  if (bus === "world") {
    worldVoices += 1;
    source.onended = () => {
      worldVoices = Math.max(0, worldVoices - 1);
    };
  }
  source.start();
  return true;
}

function clipVolume(id: SfxId): number {
  return GAME_CONFIG.SFX.volume[id] ?? 1;
}

function applyMasterGain(): void {
  if (!master || !context) {
    return;
  }
  const target = muted ? 0 : volume * GAME_CONFIG.SFX.MASTER_GAIN;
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
    localBus = context.createGain();
    worldBus = context.createGain();
    localBus.gain.value = 1;
    worldBus.gain.value = GAME_CONFIG.SFX.WORLD_GAIN;
    localBus.connect(master);
    worldBus.connect(master);
    master.connect(context.destination);
    for (const id of ALL_SFX) {
      const vol = clipVolume(id);
      const localClip = context.createGain();
      const worldClip = context.createGain();
      localClip.gain.value = vol;
      worldClip.gain.value = vol;
      localClip.connect(localBus);
      worldClip.connect(worldBus);
      clipLocal.set(id, localClip);
      clipWorld.set(id, worldClip);
    }
    applyMasterGain();
    void loadBuffers();
  }
  void resumeContext();
  return context;
}

async function loadBuffers(): Promise<void> {
  if (loadStarted) {
    return;
  }
  const audio = getContext();
  if (!audio) {
    return;
  }
  loadStarted = true;
  await Promise.all(
    ALL_SFX.map(async (id) => {
      try {
        const response = await fetch(`${SFX_PREFIX}${id}.ogg`);
        if (!response.ok) {
          return;
        }
        const raw = await response.arrayBuffer();
        const buffer = await audio.decodeAudioData(raw.slice(0));
        buffers.set(id, buffer);
      } catch {
        // Missing or unsupported clip: skip.
      }
    }),
  );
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
