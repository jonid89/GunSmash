import { Assets, Rectangle, Sprite, Spritesheet, Texture } from "pixi.js";
import { armorTint, bodyArmorFrame, DEFAULT_MECH, GAME_CONFIG, helmetArmorFrame, isTunicArmor, MECH_IDS, ResourceType, sanitizeMechId, type MechId } from "@gunsmash/shared";
import { PALETTE, toCss } from "./palette";

export const ATLAS_URL = "atlas.json";
export const ATLAS_IMAGE_URL = "atlas.png";
export const MECH_TOP_URL = "mech_white.png";

/** Y so a local-space bottom, after scale, sits on the collision bottom. */
export function offsetToPlantBottom(localBottom: number, scale: number, collisionBottom: number): number {
  return collisionBottom - localBottom * scale;
}

let atlasSheet: Spritesheet | undefined;
const mechTextures = new Map<MechId, Texture>();
let tankTexture: Texture | undefined;
const mechPortraits = new Map<MechId, HTMLImageElement>();
const pilotPortraits = new Map<MechId, HTMLImageElement>();
const mechWeaponTextures = new Map<string, Texture>();
const mechWeaponImages = new Map<string, HTMLImageElement>();
const vfxTextures = new Map<string, Texture>();
const vfxImages = new Map<string, HTMLImageElement>();
const mapTextures = new Map<string, Texture>();

export const MAP_FILES = {
  earth: "map_earth.png",
  spaceship: "map_spaceship.png",
  space_station: "map_space_station.png",
  asteroid1: "map_asteroid1.png",
  asteroid2: "map_asteroid2.png",
  asteroid3: "map_asteroid3.png",
} as const;

export const VFX_FILES = {
  thruster: "vfx_thruster.png",
  explosion: "vfx_explosion.png",
  rifleRay: "vfx_rifle_ray.png",
  shield: "consumable_shield.png",
  health: "consumable_health.png",
  speed: "consumable_speed.png",
  radar: "consumable_radar.png",
  fireballFire: "fireball_fire.png",
  fireballBall: "fireball_ball.png",
} as const;

const PILOT_FILES: Record<MechId, string> = {
  white: "pilot_gabriel.png",
  slate: "pilot_batman.png",
  red: "pilot_einstein.png",
  green: "pilot_mafalda.png",
};

const MECH_WEAPON_FILES: Record<string, string> = {
  automaticRifle: "weapon_rifle.png",
  automaticRifle00: "weapon_rifle.png",
  beamSaber: "weapon_saber_equipped.png",
  beamSaber00: "weapon_saber_equipped.png",
  bazooka: "weapon_bazooka.png",
  bazooka00: "weapon_bazooka.png",
  sniper: "weapon_sniper.png",
  sniper00: "weapon_sniper.png",
};

const MECH_WEAPON_SIDE_FILES: Record<string, string> = {
  automaticRifle: "weapon_rifle_side.png",
  automaticRifle00: "weapon_rifle_side.png",
  beamSaber: "weapon_saber_side.png",
  beamSaber00: "weapon_saber_side.png",
  bazooka: "weapon_bazooka_side.png",
  bazooka00: "weapon_bazooka_side.png",
  sniper: "weapon_sniper_side.png",
  sniper00: "weapon_sniper_side.png",
};

export type BuildingVisual = {
  sizeScale: number;
  frame: string;
  alpha?: number;
  tint?: number;
};

export type ZombieVisual = {
  size: number;
  frame: string;
};

export type PlayerVisual = {
  size: number;
  frame: string;
};

export type ResourceVisual = {
  width: number;
  height: number;
  tint: number;
  frame?: string;
};

export type WeaponVisual = {
  size: number;
  frame: string;
};

export const HERO_AVATAR = {
  head: "hero_avatar_head.png",
  body: "hero_avatar_body.png",
  leg: "hero_avatar_leg.png",
} as const;

const PLAYER_VISUAL: PlayerVisual = {
  size: 54,
  frame: HERO_AVATAR.head,
};

const BUILDING_VISUALS: Record<string, BuildingVisual> = {
  castle: { sizeScale: 1, frame: "castle_body.png" },
  stash00: { sizeScale: 1, frame: "castle_body.png" },
  wallWood: { sizeScale: 1, frame: "wall_wood_base.png" },
  arrowTower: { sizeScale: 1, frame: "archerTower_tower_wood.png" },
  mageTower: { sizeScale: 1, frame: "mageTower_tower_wood.png" },
  cannonTower: { sizeScale: 1, frame: "cannonTower_tower_wood.png" },
  door00: { sizeScale: 1, frame: "door.png", alpha: 0.6 },
  tarPit: { sizeScale: 1, frame: "tarPit.png" },
};

const TOWER_RIBBON_FRAME = "buildings_ribbon.png";
const TOWER_RIBBON_CELL_HEIGHT = 0.42;

export type TowerOverlayKit = {
  shooter?: string;
  base?: string;
};

const TOWER_OVERLAYS: Record<string, TowerOverlayKit> = {
  arrowTower: { shooter: "archerTower_01_arch.png" },
  mageTower: { base: "mageTower_01_crystal.png" },
  cannonTower: { shooter: "cannonTower_01_cannon.png", base: "cannonTower_01_weaponBase.png" },
};

export const WALL_WOOD = {
  base: "wall_wood_base.png",
  mid: "wall_wood_level.png",
  top: "wall_wood_top.png",
} as const;
export const WALL_STONE = {
  base: "wall_stone_base.png",
  mid: "wall_stone_level.png",
  top: "wall_stone_top.png",
} as const;
export const WALL_ARMOR = "wall_armor.png";
export const WALL_MID_MAX = 3;
export const WALL_ARMOR_SLOTS = 4;

export const CASTLE_BODY = "castle_body.png";
export const CASTLE_TOWERS = "castle_towers.png";
export const CASTLE_TOWERS_TOPS = "castle_towersTops.png";
export const CASTLE_TOPS_LIFT = 139;
export const CASTLE_RIBBON_MAX = 3;

export const TOWER_PEDESTAL = "towers_base_y327.png";
export const TOWER_SHAFT_ARMOR = "towers_armor.png";
export const TOWER_PEDESTAL_ALIGN_Y = 327;

const TOWER_WOOD_FRAMES: Record<string, string> = {
  arrowTower: "archerTower_tower_wood.png",
  mageTower: "mageTower_tower_wood.png",
  cannonTower: "cannonTower_tower_wood.png",
};

const TOWER_STONE_FRAMES: Record<string, string> = {
  arrowTower: "archerTower_01_tower_stone.png",
  mageTower: "mageTower_01_tower_stone.png",
  cannonTower: "cannonTower_01_tower_stone.png",
};

const CASTLE_RIBBON_TINTS = [
  PALETTE.buildings.ribbon.yellow,
  PALETTE.buildings.ribbon.orange,
  PALETTE.buildings.ribbon.green,
  PALETTE.buildings.ribbon.blue,
  PALETTE.buildings.ribbon.purple,
] as const;

export type WallStackSprites = {
  base: Sprite;
  mids: Sprite[];
  top: Sprite;
  armors: Sprite[];
};

export type CastleStackSprites = {
  body: Sprite;
  towers?: Sprite | undefined;
  towersTops: Sprite;
  ribbons: Sprite[];
};

export type TowerStackSprites = {
  body: Sprite;
  pedestal?: Sprite | undefined;
  armor?: Sprite | undefined;
};

export function towerBodyFrame(type: string, level: number): string {
  const table = level >= 16 ? TOWER_STONE_FRAMES : TOWER_WOOD_FRAMES;
  return table[type] ?? lookupBuildingVisual(type).frame;
}

export function towerHasPedestal(level: number): boolean {
  return level >= 6;
}

export function towerHasShaftArmor(level: number): boolean {
  return (level >= 11 && level <= 15) || level >= 21;
}

export function castleSizeMul(level: number): number {
  return level <= 5 ? 0.8 : 1;
}

export function castleTopsLift(level: number): number {
  if (level >= 16) {
    return CASTLE_TOPS_LIFT * 2;
  }
  if (level >= 11) {
    return CASTLE_TOPS_LIFT;
  }
  return 0;
}

export function castleRibbonCount(level: number): number {
  return level >= 21 ? CASTLE_RIBBON_MAX : 1;
}

export function castleRibbonTint(level: number): number {
  const index = (Math.max(1, Math.round(level)) - 1) % CASTLE_RIBBON_TINTS.length;
  return CASTLE_RIBBON_TINTS[index] ?? PALETTE.buildings.ribbon.yellow;
}

export function wallMidCount(level: number): number {
  return Math.min(WALL_MID_MAX, Math.max(1, Math.round(level)));
}

function wallStoneSlots(level: number): number {
  if (level < 8) {
    return 0;
  }
  return Math.min(5, level - 7);
}

function wallSlotStone(level: number, slot: number): boolean {
  return slot < wallStoneSlots(level);
}

function wallArmorOnSlot(level: number, slot: number): boolean {
  if (slot < 0 || slot > 3) {
    return false;
  }
  if (slot >= 1 && slot > wallMidCount(level)) {
    return false;
  }
  if (wallSlotStone(level, slot)) {
    return level >= 13 + slot;
  }
  return level >= 4 + slot;
}

function wallSegmentFrame(level: number, slot: number): string {
  const stone = wallSlotStone(level, slot);
  if (slot === 0) {
    return stone ? WALL_STONE.base : WALL_WOOD.base;
  }
  if (slot === 4) {
    return stone ? WALL_STONE.top : WALL_WOOD.top;
  }
  return stone ? WALL_STONE.mid : WALL_WOOD.mid;
}

const ZOMBIE_VISUALS: Record<string, ZombieVisual> = {
  zombieNormal: { size: 52, frame: "zombieNormal_body.png" },
  zombieSkeleton: { size: 40, frame: "zombieSkeleton_body.png" },
  zombieTank: { size: 60, frame: "zombieTank_body.png" },
  zombieDog: { size: 48, frame: "zombieDog_body.png" },
  zombiePuker: { size: 44, frame: "zombiePuker_body.png" },
  zombieBoomer: { size: 58, frame: "zombieBoomer_body.png" },
  zombieWarlock: { size: 52, frame: "zombieWarlock_body.png" },
};

const FALLBACK_BUILDING: BuildingVisual = { sizeScale: 1, frame: "wall_wood_base.png" };
const FALLBACK_ZOMBIE: ZombieVisual = { size: 27, frame: "zombieNormal_body.png" };
const FALLBACK_WEAPON: WeaponVisual = { size: 32, frame: "sword.png" };

const WEAPON_VISUALS: Record<string, WeaponVisual> = {
  pickaxe00: { size: 24, frame: "pickaxe.png" },
  automaticRifle00: { size: 24, frame: "bow.png" },
  beamSaber00: { size: 36, frame: "sword.png" },
  hammer00: { size: 26, frame: "hammer.png" },
  bazooka00: { size: 32, frame: "fireball_weapon.png" },
  spear00: { size: 32, frame: "spear.png" },
  sniper00: { size: 26, frame: "lightning_staff.png" },
  potion00: { size: 22, frame: "health_potion.png" },
  arrow00: { size: 22, frame: "arrow.png" },
};

export async function loadMechTop(): Promise<void> {
  await Promise.all(
    MECH_IDS.map(async (id) => {
      const texture = await Assets.load<Texture>({
        src: `mech_${id}.png`,
        data: { autoGenerateMipmaps: false, scaleMode: "linear" },
      });
      texture.source.autoGenerateMipmaps = false;
      texture.source.scaleMode = "linear";
      mechTextures.set(id, texture);
      mechPortraits.set(id, await loadPortraitImage(`portrait_${id}.png`));
      pilotPortraits.set(id, await loadPortraitImage(PILOT_FILES[id]));
    }),
  );
  await Promise.all(
    [
      "weapon_rifle.png",
      "weapon_bazooka.png",
      "weapon_sniper.png",
      "weapon_saber_equipped.png",
      "weapon_rifle_side.png",
      "weapon_bazooka_side.png",
      "weapon_sniper_side.png",
      "weapon_saber_side.png",
    ].map(async (src) => {
      const texture = await Assets.load<Texture>({
        src,
        data: { autoGenerateMipmaps: false, scaleMode: "linear" },
      });
      texture.source.autoGenerateMipmaps = false;
      texture.source.scaleMode = "linear";
      mechWeaponTextures.set(src, texture);
      mechWeaponImages.set(src, await loadPortraitImage(src));
    }),
  );
  const tank = await Assets.load<Texture>({
    src: "tank.png",
    data: { autoGenerateMipmaps: false, scaleMode: "linear" },
  });
  tank.source.autoGenerateMipmaps = false;
  tank.source.scaleMode = "linear";
  tankTexture = tank;
  await loadVfx();
  await loadMapSprites();
}

export async function loadMapSprites(): Promise<void> {
  await Promise.all(
    Object.entries(MAP_FILES).map(async ([key, src]) => {
      const texture = await Assets.load<Texture>({
        src,
        data: { autoGenerateMipmaps: false, scaleMode: "linear" },
      });
      texture.source.autoGenerateMipmaps = false;
      texture.source.scaleMode = "linear";
      mapTextures.set(key, texture);
    }),
  );
}

export function mapTexture(key: keyof typeof MAP_FILES): Texture {
  return mapTextures.get(key) ?? Texture.EMPTY;
}

export async function loadVfx(): Promise<void> {
  await Promise.all(
    Object.values(VFX_FILES).map(async (src) => {
      const texture = await Assets.load<Texture>({
        src,
        data: { autoGenerateMipmaps: false, scaleMode: "linear" },
      });
      texture.source.autoGenerateMipmaps = false;
      texture.source.scaleMode = "linear";
      vfxTextures.set(src, texture);
      if (src === VFX_FILES.fireballFire || src === VFX_FILES.fireballBall) {
        vfxImages.set(src, await loadPortraitImage(src));
      }
    }),
  );
}

export function vfxTexture(file: string): Texture {
  return vfxTextures.get(file) ?? Texture.EMPTY;
}

export function mechWeaponTexture(held: string | undefined): Texture {
  const file = MECH_WEAPON_FILES[held ?? ""] ?? "weapon_rifle.png";
  return mechWeaponTextures.get(file) ?? Texture.EMPTY;
}

export function mechWeaponSideTexture(held: string | undefined): Texture {
  const file = MECH_WEAPON_SIDE_FILES[held ?? ""] ?? "weapon_rifle_side.png";
  return mechWeaponTextures.get(file) ?? Texture.EMPTY;
}

export function drawMechWeaponIcon(canvas: HTMLCanvasElement, held: string, size: number): void {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.clearRect(0, 0, size, size);
  const file = MECH_WEAPON_SIDE_FILES[held] ?? "weapon_rifle_side.png";
  const image = mechWeaponImages.get(file);
  if (!image || image.naturalWidth <= 0) {
    return;
  }
  const diagonal = Math.hypot(image.naturalWidth, image.naturalHeight);
  const scale = (size * 0.98) / Math.max(1, diagonal);
  const dw = image.naturalWidth * scale;
  const dh = image.naturalHeight * scale;
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-Math.PI / 4);
  ctx.drawImage(image, -dw / 2, -dh / 2, dw, dh);
}

export function mechTopSpriteTexture(mechId?: string): Texture {
  return mechTextures.get(sanitizeMechId(mechId)) ?? mechTextures.get(DEFAULT_MECH) ?? Texture.EMPTY;
}

export function tankSpriteTexture(): Texture {
  return tankTexture ?? Texture.EMPTY;
}

export function drawMechPortrait(canvas: HTMLCanvasElement, size: number, mechId?: string): void {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.clearRect(0, 0, size, size);
  const image = mechPortraits.get(sanitizeMechId(mechId)) ?? mechPortraits.get(DEFAULT_MECH);
  if (!image || image.naturalWidth <= 0) {
    return;
  }
  const pad = size * 0.06;
  const scale = Math.min((size - pad * 2) / image.naturalWidth, (size - pad * 2) / image.naturalHeight);
  const dw = image.naturalWidth * scale;
  const dh = image.naturalHeight * scale;
  ctx.drawImage(image, (size - dw) / 2, (size - dh) / 2, dw, dh);
}

export function drawPilotPortrait(canvas: HTMLCanvasElement, size: number, mechId?: string): void {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.clearRect(0, 0, size, size);
  const id = sanitizeMechId(mechId);
  const image = pilotPortraits.get(id) ?? pilotPortraits.get(DEFAULT_MECH);
  if (!image || image.naturalWidth <= 0) {
    return;
  }
  const crop = Math.min(image.naturalWidth, image.naturalHeight * 0.46);
  const sx = (image.naturalWidth - crop) / 2;
  const sy = image.naturalHeight * 0.01;
  ctx.drawImage(image, sx, sy, crop, crop, 0, 0, size, size);
}

function loadPortraitImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Failed to load ${src}`));
    image.src = src;
  });
}

export async function loadAtlas(): Promise<void> {
  try {
    const texture = await Assets.load<Texture>({
      src: ATLAS_IMAGE_URL,
      data: { autoGenerateMipmaps: false, scaleMode: "linear" },
    });
    texture.source.autoGenerateMipmaps = false;
    texture.source.scaleMode = "linear";
    const response = await fetch(ATLAS_URL);
    if (!response.ok) {
      return;
    }
    const data = (await response.json()) as ConstructorParameters<typeof Spritesheet>[1];
    const sheet = new Spritesheet(texture, data);
    await sheet.parse();
    insetSheetFrames(sheet, 1);
    atlasSheet = sheet;
    Assets.cache.set(ATLAS_URL, sheet);
  } catch {
    atlasSheet = undefined;
  }
}

function insetSheetFrames(sheet: Spritesheet, inset: number): void {
  for (const [name, texture] of Object.entries(sheet.textures)) {
    const frame = texture.frame;
    if (frame.width <= inset * 2 || frame.height <= inset * 2) {
      continue;
    }
    sheet.textures[name] = new Texture({
      source: texture.source,
      frame: new Rectangle(frame.x + inset, frame.y + inset, frame.width - inset * 2, frame.height - inset * 2),
    });
  }
}

export function atlasTexture(frame: string): Texture {
  return atlasSheet?.textures[frame] ?? Texture.EMPTY;
}

export function drawHeroFace(
  canvas: HTMLCanvasElement,
  size: number,
  skin: number,
  helmetId?: string,
): void {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.clearRect(0, 0, size, size);
  const head = atlasTexture(HERO_AVATAR.head).frame;
  if (head.width <= 0) {
    return;
  }
  const pad = size * 0.06;
  const scale = Math.min((size - pad * 2) / head.width, (size - pad * 2) / head.height);
  const dw = head.width * scale;
  const dh = head.height * scale;
  const dx = (size - dw) / 2;
  const dy = (size - dh) / 2;
  drawTintedAtlas(ctx, HERO_AVATAR.head, skin, dx, dy, dw, dh);
  drawHelmetOverlay(ctx, helmetId, dx, dy, dw, dh);
}

export function drawHeroAvatar(
  canvas: HTMLCanvasElement,
  size: number,
  skin: number,
  shirt: number,
  bodyArmorId?: string,
  helmetArmorId?: string,
): void {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.clearRect(0, 0, size, size);
  const head = atlasTexture(HERO_AVATAR.head).frame;
  const body = atlasTexture(HERO_AVATAR.body).frame;
  const leg = atlasTexture(HERO_AVATAR.leg).frame;
  if (head.width <= 0 || body.width <= 0 || leg.width <= 0) {
    return;
  }
  const bodyW = size * 0.52;
  const bodyH = bodyW * (body.height / body.width);
  const headW = size * 0.78;
  const headH = headW * (head.height / head.width);
  const legW = size * 0.16;
  const legH = legW * (leg.height / leg.width);
  const headOverlap = headH * 0.22;
  const legOverlap = bodyH * 0.12;
  const stacked = headH + bodyH + legH - headOverlap - legOverlap;
  const fit = (size * 0.92) / stacked;
  const bW = bodyW * fit;
  const bH = bodyH * fit;
  const hW = headW * fit;
  const hH = headH * fit;
  const lW = legW * fit;
  const lH = legH * fit;
  const total = hH + bH + lH - headOverlap * fit - legOverlap * fit;
  const top = (size - total) / 2;
  const headX = (size - hW) / 2;
  const bodyX = (size - bW) / 2;
  const bodyY = top + hH - headOverlap * fit;
  const headY = top;
  const legsY = bodyY + bH - legOverlap * fit;
  drawTintedAtlas(ctx, HERO_AVATAR.leg, PALETTE.player.legs, bodyX + bW * 0.18, legsY, lW, lH);
  drawTintedAtlas(ctx, HERO_AVATAR.leg, PALETTE.player.legs, bodyX + bW * 0.82 - lW, legsY, lW, lH);
  drawTintedAtlas(ctx, HERO_AVATAR.body, shirt, bodyX, bodyY, bW, bH);
  drawBodyArmorOverlay(ctx, bodyArmorId, bodyX, bodyY, bW, headX, hW);
  drawTintedAtlas(ctx, HERO_AVATAR.head, skin, headX, headY, hW, hH);
  drawHelmetOverlay(ctx, helmetArmorId, headX, headY, hW, hH);
}

/** Tower body plus weapon / crystal / weapon base. No ribbon. Fits in `size`. */
export function drawBuildingIcon(
  canvas: HTMLCanvasElement,
  visualId: string,
  size = 54,
  tint?: number,
): void {
  const visual = lookupBuildingVisual(visualId);
  if (visualId === "wallWood") {
    drawWallWoodIcon(canvas, size, 1);
    return;
  }
  if (visualId === "castle" || visualId === "stash00") {
    drawCastleIcon(canvas, size, 1);
    return;
  }
  const kit = towerOverlayKit(visualId);
  const body = atlasTexture(visual.frame);
  const bodyW = Math.max(1, body.frame.width);
  const bodyH = Math.max(1, body.frame.height);
  const layers: { frame: string; w: number; h: number }[] = [{ frame: visual.frame, w: bodyW, h: bodyH }];
  if (kit?.shooter) {
    const tex = atlasTexture(kit.shooter);
    layers.push({ frame: kit.shooter, w: tex.frame.width, h: tex.frame.height });
  }
  if (kit?.base) {
    const tex = atlasTexture(kit.base);
    layers.push({ frame: kit.base, w: tex.frame.width, h: tex.frame.height });
  }
  let minX = -bodyW / 2;
  let maxX = bodyW / 2;
  let maxY = bodyH;
  for (const layer of layers) {
    minX = Math.min(minX, -layer.w / 2);
    maxX = Math.max(maxX, layer.w / 2);
    maxY = Math.max(maxY, layer.h);
  }
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  const pad = size * 0.06;
  const boundW = Math.max(1, maxX - minX);
  const boundH = Math.max(1, maxY);
  const fit = Math.min((size - pad * 2) / boundW, (size - pad * 2) / boundH);
  const originX = size / 2;
  const originY = (size - boundH * fit) / 2;
  let first = true;
  for (const layer of layers) {
    const dw = layer.w * fit;
    const dh = layer.h * fit;
    const dx = originX - dw / 2;
    const dy = originY;
    if (first && tint !== undefined && tint !== 0xffffff) {
      drawTintedAtlas(ctx, layer.frame, tint, dx, dy, dw, dh);
    } else {
      blitAtlas(ctx, layer.frame, dx, dy, dw, dh);
    }
    first = false;
  }
}

export function drawCastleIcon(canvas: HTMLCanvasElement, size: number, level: number): void {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  const body = atlasTexture(CASTLE_BODY);
  const towers = atlasHasFrame(CASTLE_TOWERS) ? atlasTexture(CASTLE_TOWERS) : undefined;
  const w = Math.max(1, body.frame.width);
  const h = Math.max(1, body.frame.height);
  const lift = castleTopsLift(level);
  const ribbon = atlasTexture(TOWER_RIBBON_FRAME);
  const ribbonH = w * (TOWER_RIBBON_CELL_HEIGHT / 2);
  const ribbonW = ribbonH * (Math.max(1, ribbon.frame.width) / Math.max(1, ribbon.frame.height));
  const count = castleRibbonCount(level);
  const minX = 0;
  const maxX = w;
  const minY = Math.min(0, -lift);
  const maxY = Math.max(h, h - lift, h / 2 + ribbonH);
  const boundW = Math.max(1, maxX - minX);
  const boundH = Math.max(1, maxY - minY);
  const pad = size * 0.04;
  const fit = Math.min((size - pad * 2) / boundW, (size - pad * 2) / boundH);
  const originX = (size - boundW * fit) / 2 - minX * fit;
  const originY = (size - boundH * fit) / 2 - minY * fit;
  blitAtlas(ctx, CASTLE_BODY, originX, originY, w * fit, h * fit);
  if (towers && towers.frame.width > 1) {
    blitAtlas(ctx, CASTLE_TOWERS, originX, originY, w * fit, h * fit);
  }
  blitAtlas(ctx, CASTLE_TOWERS_TOPS, originX, originY - lift * fit, w * fit, h * fit);
  const tint = castleRibbonTint(level);
  const fifths = count === 1 ? [3] : [2, 3, 4];
  for (const fifth of fifths) {
    const cx = originX + ((fifth - 0.5) / 5) * w * fit;
    const cy = originY + (h / 2) * fit;
    drawTintedAtlas(ctx, TOWER_RIBBON_FRAME, tint, cx - (ribbonW * fit) / 2, cy, ribbonW * fit, ribbonH * fit);
  }
}

function atlasHasFrame(frame: string): boolean {
  return Boolean(atlasSheet?.textures[frame]);
}

function drawWallWoodIcon(canvas: HTMLCanvasElement, size: number, level: number): void {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.clearRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  const slots: number[] = [0];
  const mids = wallMidCount(level);
  for (let i = 1; i <= mids; i++) {
    slots.push(i);
  }
  slots.push(4);
  const frames = slots.map((slot) => wallSegmentFrame(level, slot));
  const first = atlasTexture(frames[0] ?? WALL_WOOD.base).frame;
  const boundW = Math.max(1, first.width);
  const heights = frames.map((frame) => {
    const rect = atlasTexture(frame).frame;
    return rect.height * (boundW / Math.max(1, rect.width));
  });
  let boundH = 0;
  for (const h of heights) {
    boundH += h;
  }
  const pad = size * 0.06;
  const fit = Math.min((size - pad * 2) / boundW, (size - pad * 2) / Math.max(1, boundH));
  const dx = (size - boundW * fit) / 2;
  let y = (size - boundH * fit) / 2 + boundH * fit;
  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];
    const h = heights[i] ?? 0;
    const slot = slots[i] ?? 0;
    if (!frame) {
      continue;
    }
    y -= h * fit;
    blitAtlas(ctx, frame, dx, y, boundW * fit, h * fit);
    if (wallArmorOnSlot(level, slot)) {
      const armor = atlasTexture(WALL_ARMOR).frame;
      const ah = armor.height * (boundW / Math.max(1, armor.width));
      blitAtlas(ctx, WALL_ARMOR, dx, y, boundW * fit, ah * fit);
    }
  }
}

function blitAtlas(
  ctx: CanvasRenderingContext2D,
  frame: string,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  const texture = atlasTexture(frame);
  const rect = texture.frame;
  const src = texture.source.resource;
  if (rect.width <= 0 || rect.height <= 0 || !isDrawSource(src)) {
    return;
  }
  ctx.drawImage(src, rect.x, rect.y, rect.width, rect.height, dx, dy, dw, dh);
}

export function drawAtlasFrame(canvas: HTMLCanvasElement, frame: string, size = 36, tint?: number): void {
  const texture = atlasTexture(frame);
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.clearRect(0, 0, size, size);
  const rect = texture.frame;
  const src = texture.source.resource;
  if (rect.width <= 0 || rect.height <= 0 || !isDrawSource(src)) {
    return;
  }
  const scale = Math.min(size / rect.width, size / rect.height);
  const dw = rect.width * scale;
  const dh = rect.height * scale;
  const dx = (size - dw) / 2;
  const dy = (size - dh) / 2;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(src, rect.x, rect.y, rect.width, rect.height, dx, dy, dw, dh);
  if (tint !== undefined && tint !== 0xffffff) {
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = `#${tint.toString(16).padStart(6, "0")}`;
    ctx.fillRect(dx, dy, dw, dh);
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(src, rect.x, rect.y, rect.width, rect.height, dx, dy, dw, dh);
    ctx.globalCompositeOperation = "source-over";
  }
}

export function drawFireballIcon(canvas: HTMLCanvasElement, size = 36): void {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.clearRect(0, 0, size, size);
  const fire = vfxImages.get(VFX_FILES.fireballFire);
  const ball = vfxImages.get(VFX_FILES.fireballBall);
  if (!fire || !ball || fire.naturalWidth <= 0 || ball.naturalWidth <= 0) {
    return;
  }
  const pad = size * 0.08;
  const scale = Math.min((size - pad * 2) / fire.naturalWidth, (size - pad * 2) / fire.naturalHeight);
  const fireW = fire.naturalWidth * scale;
  const fireH = fire.naturalHeight * scale;
  const ballW = ball.naturalWidth * scale;
  const ballH = ball.naturalHeight * scale;
  const originX = (size - fireW) / 2 + fireW;
  const originY = size / 2;
  drawTintedImage(ctx, fire, PALETTE.fx.fireballFire, originX - fireW, originY - fireH / 2, fireW, fireH);
  drawTintedImage(ctx, ball, PALETTE.fx.fireballBall, originX - ballW, originY - ballH / 2, ballW, ballH);
}

function drawTintedImage(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  tint: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  ctx.drawImage(image, dx, dy, dw, dh);
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = `#${tint.toString(16).padStart(6, "0")}`;
  ctx.fillRect(dx, dy, dw, dh);
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(image, dx, dy, dw, dh);
  ctx.globalCompositeOperation = "source-over";
}

function drawBodyArmorOverlay(
  ctx: CanvasRenderingContext2D,
  id: string | undefined,
  bodyX: number,
  bodyY: number,
  bodyW: number,
  headX: number,
  headW: number,
): void {
  const frame = bodyArmorFrame(id);
  if (!frame) {
    return;
  }
  const armor = atlasTexture(frame).frame;
  if (armor.width <= 0) {
    return;
  }
  const tunic = isTunicArmor(id);
  const width = tunic ? headW : bodyW;
  const x = tunic ? headX : bodyX;
  const ah = width * (armor.height / armor.width);
  drawTintedAtlas(ctx, frame, armorTint(id), x, bodyY, width, ah);
}

function drawHelmetOverlay(
  ctx: CanvasRenderingContext2D,
  id: string | undefined,
  headX: number,
  headY: number,
  headW: number,
  headH: number,
): void {
  const frame = helmetArmorFrame(id);
  if (!frame) {
    return;
  }
  const helmet = atlasTexture(frame).frame;
  if (helmet.width <= 0) {
    return;
  }
  const tint = armorTint(id);
  if (isTunicArmor(id)) {
    const hh = headW * (helmet.height / helmet.width);
    drawTintedAtlas(ctx, frame, tint, headX, headY, headW, hh);
    return;
  }
  const hh = headW * (helmet.height / helmet.width);
  drawTintedAtlas(ctx, frame, tint, headX, headY + headH - hh, headW, hh);
}

function drawAtlasRect(
  ctx: CanvasRenderingContext2D,
  frame: string,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  const texture = atlasTexture(frame);
  const rect = texture.frame;
  const src = texture.source.resource;
  if (rect.width <= 0 || rect.height <= 0 || !isDrawSource(src)) {
    return;
  }
  ctx.drawImage(src, rect.x, rect.y, rect.width, rect.height, dx, dy, dw, dh);
}

function drawTintedAtlas(
  ctx: CanvasRenderingContext2D,
  frame: string,
  color: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  const texture = atlasTexture(frame);
  const rect = texture.frame;
  const src = texture.source.resource;
  if (rect.width <= 0 || rect.height <= 0 || !isDrawSource(src)) {
    return;
  }
  const layer = document.createElement("canvas");
  layer.width = Math.max(1, Math.ceil(dw));
  layer.height = Math.max(1, Math.ceil(dh));
  const lx = layer.getContext("2d");
  if (!lx) {
    return;
  }
  lx.drawImage(src, rect.x, rect.y, rect.width, rect.height, 0, 0, dw, dh);
  lx.globalCompositeOperation = "multiply";
  lx.fillStyle = toCss(color);
  lx.fillRect(0, 0, dw, dh);
  lx.globalCompositeOperation = "destination-in";
  lx.drawImage(src, rect.x, rect.y, rect.width, rect.height, 0, 0, dw, dh);
  ctx.drawImage(layer, dx, dy);
}

function isDrawSource(value: unknown): value is CanvasImageSource {
  return (
    value instanceof HTMLImageElement ||
    value instanceof HTMLCanvasElement ||
    (typeof ImageBitmap !== "undefined" && value instanceof ImageBitmap)
  );
}

export function lookupPlayerVisual(): PlayerVisual {
  return PLAYER_VISUAL;
}

export function lookupBuildingVisual(visualId: string): BuildingVisual {
  return BUILDING_VISUALS[visualId] ?? FALLBACK_BUILDING;
}

export function towerOverlayKit(type: string): TowerOverlayKit | undefined {
  return TOWER_OVERLAYS[type];
}

/** Pedestal behind the shaft; armor in front. Base width fills one cell; tower bottom sits on Y=327 of the base art. */
export function layoutTowerStack(
  stack: TowerStackSprites,
  type: string,
  level: number,
  opts?: { width?: number; x?: number; plantY?: number; alpha?: number; tint?: number },
): void {
  const cell = GAME_CONFIG.WORLD.GRID_SIZE;
  const width = opts?.width ?? cell;
  const x = opts?.x ?? 0;
  const plantY = opts?.plantY ?? cell / 2;
  const alpha = opts?.alpha ?? 1;
  const tint = opts?.tint ?? 0xffffff;
  let towerPlantY = plantY;
  if (stack.pedestal) {
    if (towerHasPedestal(level)) {
      const texture = atlasTexture(TOWER_PEDESTAL);
      stack.pedestal.texture = texture;
      stack.pedestal.visible = true;
      stack.pedestal.anchor.set(0.5, 1);
      stack.pedestal.scale.set(width / Math.max(1, texture.width));
      stack.pedestal.alpha = alpha;
      stack.pedestal.tint = tint;
      stack.pedestal.position.set(x, plantY);
      towerPlantY = plantY - stack.pedestal.height + TOWER_PEDESTAL_ALIGN_Y * stack.pedestal.scale.y;
    } else {
      stack.pedestal.visible = false;
    }
  }
  const bodyTex = atlasTexture(towerBodyFrame(type, level));
  stack.body.texture = bodyTex;
  stack.body.anchor.set(0.5);
  stack.body.scale.set(width / Math.max(1, bodyTex.width));
  stack.body.alpha = alpha;
  stack.body.tint = tint;
  stack.body.position.set(x, offsetToPlantBottom(bodyTex.height / 2, stack.body.scale.y, towerPlantY));
  if (stack.armor) {
    if (towerHasShaftArmor(level)) {
      stack.armor.visible = true;
      stack.armor.texture = atlasTexture(TOWER_SHAFT_ARMOR);
      stack.armor.anchor.set(0.5);
      stack.armor.scale.set(stack.body.scale.x, stack.body.scale.y);
      stack.armor.alpha = alpha;
      stack.armor.tint = tint;
      stack.armor.position.set(stack.body.x, stack.body.y);
    } else {
      stack.armor.visible = false;
    }
  }
}

/** Same uniform scale as the tower body. Sprite top on tower top; rotates around center. */
export function layoutTowerOverlay(sprite: Sprite, frame: string, body: Sprite): void {
  sprite.texture = atlasTexture(frame);
  const scale = body.width / Math.max(1, body.texture.width);
  sprite.scale.set(scale);
  sprite.anchor.set(0.5);
  sprite.rotation = 0;
  sprite.position.set(body.x, body.y - body.height / 2 + sprite.height / 2);
}

/** 100% width is two grid cells (or `opts.width`). Uniform scale; bottom on the cell bottom. Returns visual top Y. */
export function layoutCastleStack(
  stack: CastleStackSprites,
  level: number,
  opts?: { width?: number; x?: number; plantY?: number; alpha?: number; tint?: number },
): number {
  const cell = GAME_CONFIG.WORLD.GRID_SIZE;
  const fullWidth = opts?.width ?? cell * 2;
  const width = fullWidth * castleSizeMul(level);
  const x = opts?.x ?? cell / 2;
  const plantY = opts?.plantY ?? cell / 2;
  const alpha = opts?.alpha ?? 1;
  const tint = opts?.tint ?? 0xffffff;
  placeCastleLayer(stack.body, CASTLE_BODY, width, x, plantY, alpha, tint);
  if (stack.towers) {
    if (atlasHasFrame(CASTLE_TOWERS)) {
      stack.towers.visible = true;
      copyCastleLayer(stack.towers, CASTLE_TOWERS, stack.body);
    } else {
      stack.towers.visible = false;
    }
  }
  copyCastleLayer(stack.towersTops, CASTLE_TOWERS_TOPS, stack.body);
  stack.towersTops.y -= castleTopsLift(level) * stack.body.scale.y;
  layoutCastleRibbons(stack.ribbons, stack.body, level);
  const topY = Math.min(stack.body.y - stack.body.height / 2, stack.towersTops.y - stack.towersTops.height / 2);
  return topY;
}

function placeCastleLayer(
  sprite: Sprite,
  frame: string,
  width: number,
  x: number,
  plantY: number,
  alpha: number,
  tint: number,
): void {
  const texture = atlasTexture(frame);
  sprite.texture = texture;
  sprite.visible = true;
  sprite.anchor.set(0.5);
  const texW = Math.max(1, texture.width);
  sprite.scale.set(width / texW);
  sprite.alpha = alpha;
  sprite.tint = tint;
  sprite.position.set(x, offsetToPlantBottom(texture.height / 2, sprite.scale.y, plantY));
}

function copyCastleLayer(sprite: Sprite, frame: string, body: Sprite): void {
  sprite.texture = atlasTexture(frame);
  sprite.visible = true;
  sprite.anchor.set(0.5);
  sprite.scale.set(body.scale.x, body.scale.y);
  sprite.alpha = body.alpha;
  sprite.tint = body.tint;
  sprite.position.set(body.x, body.y);
}

function layoutCastleRibbons(ribbons: Sprite[], body: Sprite, level: number): void {
  const count = castleRibbonCount(level);
  const texture = towerRibbonTexture();
  const height = GAME_CONFIG.WORLD.GRID_SIZE * TOWER_RIBBON_CELL_HEIGHT;
  const frameW = Math.max(1, texture.frame.width);
  const frameH = Math.max(1, texture.frame.height);
  const tint = castleRibbonTint(level);
  const width = body.width;
  for (let i = 0; i < ribbons.length; i++) {
    const sprite = ribbons[i];
    if (!sprite) {
      continue;
    }
    if (i >= count) {
      sprite.visible = false;
      continue;
    }
    sprite.visible = true;
    sprite.texture = texture;
    sprite.anchor.set(0.5, 0);
    sprite.height = height;
    sprite.width = height * (frameW / frameH);
    sprite.tint = tint;
    sprite.alpha = body.alpha;
    const fifth = count === 1 ? 3 : i + 2;
    sprite.position.set(body.x - width / 2 + (fifth - 0.5) * (width / 5), body.y);
  }
}

/** Width fills `cellsWide` grid cells; uniform scale keeps the art ratio. Sprite bottom sits on the cell bottom. */
export function layoutBuildingSprite(sprite: Sprite, visual: BuildingVisual, cellsWide = 1): void {
  const cell = GAME_CONFIG.WORLD.GRID_SIZE;
  const texture = atlasTexture(visual.frame);
  sprite.texture = texture;
  sprite.anchor.set(0.5);
  const width = cell * cellsWide * visual.sizeScale;
  const texW = Math.max(1, texture.width);
  sprite.scale.set(width / texW);
  sprite.alpha = visual.alpha ?? 1;
  sprite.tint = visual.tint ?? 0xffffff;
  sprite.position.set((cellsWide - 1) * (cell / 2), offsetToPlantBottom(texture.height / 2, sprite.scale.y, cell / 2));
}

/** Width matches a cell. Base sits on the cell bottom; mids stack up; top on the highest mid. Returns the stack's top Y. */
export function layoutWallStack(
  stack: WallStackSprites,
  level: number,
  opts?: { width?: number; x?: number; plantY?: number; alpha?: number; tint?: number },
): number {
  const cell = GAME_CONFIG.WORLD.GRID_SIZE;
  const width = opts?.width ?? cell;
  const x = opts?.x ?? 0;
  let y = opts?.plantY ?? cell / 2;
  const alpha = opts?.alpha ?? 1;
  const tint = opts?.tint ?? 0xffffff;
  placeWallSegment(stack.base, wallSegmentFrame(level, 0), width, x, y, alpha, tint);
  placeWallArmor(stack.armors[0], level, 0, stack.base, width, x, alpha, tint);
  y -= stack.base.height;
  const mids = wallMidCount(level);
  for (let i = 0; i < stack.mids.length; i++) {
    const sprite = stack.mids[i];
    const armor = stack.armors[i + 1];
    if (!sprite) {
      continue;
    }
    if (i < mids) {
      sprite.visible = true;
      placeWallSegment(sprite, wallSegmentFrame(level, i + 1), width, x, y, alpha, tint);
      placeWallArmor(armor, level, i + 1, sprite, width, x, alpha, tint);
      y -= sprite.height;
    } else {
      sprite.visible = false;
      if (armor) {
        armor.visible = false;
      }
    }
  }
  stack.top.visible = true;
  placeWallSegment(stack.top, wallSegmentFrame(level, 4), width, x, y, alpha, tint);
  return y - stack.top.height;
}

function placeWallArmor(
  sprite: Sprite | undefined,
  level: number,
  slot: number,
  host: Sprite,
  width: number,
  x: number,
  alpha: number,
  tint: number,
): void {
  if (!sprite) {
    return;
  }
  if (!wallArmorOnSlot(level, slot)) {
    sprite.visible = false;
    return;
  }
  sprite.visible = true;
  sprite.texture = atlasTexture(WALL_ARMOR);
  sprite.anchor.set(0.5, 0);
  const texW = Math.max(1, sprite.texture.width);
  sprite.scale.set(width / texW);
  sprite.alpha = alpha;
  sprite.tint = tint;
  sprite.position.set(x, host.y - host.height);
}

function placeWallSegment(
  sprite: Sprite,
  frame: string,
  width: number,
  x: number,
  bottomY: number,
  alpha: number,
  tint: number,
): void {
  sprite.texture = atlasTexture(frame);
  sprite.anchor.set(0.5, 1);
  const texW = Math.max(1, sprite.texture.width);
  sprite.scale.set(width / texW);
  sprite.alpha = alpha;
  sprite.tint = tint;
  sprite.position.set(x, bottomY);
}

export function towerRibbonTexture(): Texture {
  return atlasTexture(TOWER_RIBBON_FRAME);
}

export function towerRibbonTint(level: number): number {
  return castleRibbonTint(level);
}

/** Badge sized from its own art. Towers sit on the cell; Castle hangs from the sprite center. */
export function layoutTowerRibbon(
  ribbon: Sprite,
  body: Sprite,
  level: number,
  onSprite = false,
): void {
  const texture = towerRibbonTexture();
  ribbon.texture = texture;
  ribbon.anchor.set(0.5);
  const frameW = Math.max(1, texture.frame.width);
  const frameH = Math.max(1, texture.frame.height);
  const height = GAME_CONFIG.WORLD.GRID_SIZE * TOWER_RIBBON_CELL_HEIGHT;
  ribbon.height = height;
  ribbon.width = height * (frameW / frameH);
  if (onSprite) {
    ribbon.position.set(body.x, body.y + height / 2);
  } else {
    ribbon.position.set(body.x, body.y);
  }
  ribbon.tint = towerRibbonTint(level);
}

export function lookupZombieVisual(visualId: string): ZombieVisual {
  return ZOMBIE_VISUALS[visualId] ?? FALLBACK_ZOMBIE;
}

export function lookupWeaponVisual(visualId: string): WeaponVisual {
  return WEAPON_VISUALS[visualId] ?? FALLBACK_WEAPON;
}

export function lookupResourceVisual(type: string): ResourceVisual {
  if (type === ResourceType.WOOD) {
    return {
      width: GAME_CONFIG.WORLD.GRID_SIZE,
      height: GAME_CONFIG.WORLD.GRID_SIZE,
      tint: 0xffffff,
      frame: "tree.png",
    };
  }
  return {
    width: 44,
    height: 44,
    tint: PALETTE.resource.stone,
    frame: "rock.png",
  };
}

export function lookupDecorationVisual(visualId: string): ResourceVisual {
  return {
    width: 12,
    height: 12,
    tint: PALETTE.world.grass,
    frame: `${visualId}.png`,
  };
}
