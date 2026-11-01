import { Assets, Rectangle, Sprite, Spritesheet, Texture } from "pixi.js";
import { GAME_CONFIG, ResourceType } from "@zombs/shared";
import { PALETTE, toCss } from "./palette";

export const ATLAS_URL = "atlas.json";
export const ATLAS_IMAGE_URL = "atlas.png";

/** Y so a local-space bottom, after scale, sits on the collision bottom. */
export function offsetToPlantBottom(localBottom: number, scale: number, collisionBottom: number): number {
  return collisionBottom - localBottom * scale;
}

let atlasSheet: Spritesheet | undefined;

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
  stash00: { sizeScale: 1, frame: "castle.png" },
  wall00: { sizeScale: 1, frame: "wall00.png" },
  wall01: { sizeScale: 1, frame: "wall01.png" },
  arrowTower: { sizeScale: 1, frame: "archerTower_01_tower.png" },
  mageTower: { sizeScale: 1, frame: "mageTower_01_tower.png" },
  cannonTower: { sizeScale: 1, frame: "cannonTower_01_tower.png" },
  door00: { sizeScale: 1, frame: "wall00.png", alpha: 0.6 },
  tarPit: { sizeScale: 1, frame: "tar_pit.png" },
};

const TOWER_RIBBON_FRAME = "buildings_ribbon.png";

export type TowerOverlayKit = {
  shooter?: string;
  base?: string;
};

const TOWER_OVERLAYS: Record<string, TowerOverlayKit> = {
  arrowTower: { shooter: "archerTower_01_arch.png" },
  mageTower: { base: "mageTower_01_crystal.png" },
  cannonTower: { shooter: "cannonTower_01_cannon.png", base: "cannonTower_01_weaponBase.png" },
};
const TOWER_RIBBON_TINTS = [
  PALETTE.buildings.ribbon.yellow,
  PALETTE.buildings.ribbon.orange,
  PALETTE.buildings.ribbon.green,
  PALETTE.buildings.ribbon.blue,
  PALETTE.buildings.ribbon.brown,
  PALETTE.buildings.ribbon.black,
  PALETTE.buildings.ribbon.gold,
] as const;

const ZOMBIE_VISUALS: Record<string, ZombieVisual> = {
  zombieNormal: { size: 52, frame: "zombieNormal_body.png" },
  zombieSkeleton: { size: 40, frame: "zombieSkeleton_body.png" },
  zombieTank: { size: 60, frame: "zombieTank_body.png" },
  zombieDog: { size: 48, frame: "zombieDog_body.png" },
  zombiePuker: { size: 44, frame: "zombiePuker_body.png" },
  zombieBoomer: { size: 58, frame: "zombieBoomer_body.png" },
  zombieWarlock: { size: 52, frame: "zombieWarlock_body.png" },
};

const FALLBACK_BUILDING: BuildingVisual = { sizeScale: 1, frame: "wall00.png" };
const FALLBACK_ZOMBIE: ZombieVisual = { size: 27, frame: "zombieNormal_body.png" };
const FALLBACK_WEAPON: WeaponVisual = { size: 32, frame: "sword00.png" };

const WEAPON_VISUALS: Record<string, WeaponVisual> = {
  pickaxe00: { size: 24, frame: "pickaxe.png" },
  bow00: { size: 24, frame: "bow.png" },
  sword00: { size: 36, frame: "sword00.png" },
  hammer00: { size: 26, frame: "hammer.png" },
  fireball00: { size: 32, frame: "fireball_weapon.png" },
  spear00: { size: 32, frame: "spear.png" },
  staff00: { size: 26, frame: "staff.png" },
  potion00: { size: 22, frame: "health_potion.png" },
  arrow00: { size: 22, frame: "arrow.png" },
};

export async function loadAtlas(): Promise<void> {
  const texture = await Assets.load<Texture>({
    src: ATLAS_IMAGE_URL,
    data: { autoGenerateMipmaps: false, scaleMode: "linear" },
  });
  texture.source.autoGenerateMipmaps = false;
  texture.source.scaleMode = "linear";
  const response = await fetch(ATLAS_URL);
  if (!response.ok) {
    throw new Error(`Failed to load ${ATLAS_URL} (${response.status})`);
  }
  const data = (await response.json()) as ConstructorParameters<typeof Spritesheet>[1];
  const sheet = new Spritesheet(texture, data);
  await sheet.parse();
  insetSheetFrames(sheet, 1);
  atlasSheet = sheet;
  Assets.cache.set(ATLAS_URL, sheet);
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

export function drawHeroFace(canvas: HTMLCanvasElement, size: number, skin: number): void {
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
  drawTintedAtlas(ctx, HERO_AVATAR.head, skin, (size - dw) / 2, (size - dh) / 2, dw, dh);
}

export function drawHeroAvatar(
  canvas: HTMLCanvasElement,
  size: number,
  skin: number,
  shirt: number,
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
  drawTintedAtlas(ctx, HERO_AVATAR.head, skin, headX, headY, hW, hH);
}

/** Tower body plus weapon / crystal / weapon base. No ribbon. Fits in `size`. */
export function drawBuildingIcon(
  canvas: HTMLCanvasElement,
  visualId: string,
  size = 54,
  tint?: number,
): void {
  const visual = lookupBuildingVisual(visualId);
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
  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    const dw = layer.w * fit;
    const dh = layer.h * fit;
    const dx = originX - dw / 2;
    const dy = originY;
    if (i === 0 && tint !== undefined && tint !== 0xffffff) {
      drawTintedAtlas(ctx, layer.frame, tint, dx, dy, dw, dh);
    } else {
      blitAtlas(ctx, layer.frame, dx, dy, dw, dh);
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
  const fire = atlasTexture("fireball_fire.png").frame;
  const ball = atlasTexture("fireball_ball.png").frame;
  if (fire.width <= 0 || ball.width <= 0) {
    return;
  }
  const pad = size * 0.08;
  const scale = Math.min((size - pad * 2) / fire.width, (size - pad * 2) / fire.height);
  const fireW = fire.width * scale;
  const fireH = fire.height * scale;
  const ballW = ball.width * scale;
  const ballH = ball.height * scale;
  const originX = (size - fireW) / 2 + fireW;
  const originY = size / 2;
  drawTintedAtlas(ctx, "fireball_fire.png", PALETTE.fx.fireballFire, originX - fireW, originY - fireH / 2, fireW, fireH);
  drawTintedAtlas(ctx, "fireball_ball.png", PALETTE.fx.fireballBall, originX - ballW, originY - ballH / 2, ballW, ballH);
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

/** Same uniform scale as the tower body. Sprite top on tower top; rotates around center. */
export function layoutTowerOverlay(sprite: Sprite, frame: string, body: Sprite): void {
  sprite.texture = atlasTexture(frame);
  const scale = body.width / Math.max(1, body.texture.width);
  sprite.scale.set(scale);
  sprite.anchor.set(0.5);
  sprite.rotation = 0;
  sprite.position.set(body.x, body.y - body.height / 2 + sprite.height / 2);
}

/** Width fills `cellsWide` grid cells; height keeps the art ratio. Sprite bottom sits on the cell bottom. */
export function layoutBuildingSprite(sprite: Sprite, visual: BuildingVisual, cellsWide = 1): void {
  const cell = GAME_CONFIG.WORLD.GRID_SIZE;
  const texture = atlasTexture(visual.frame);
  sprite.texture = texture;
  sprite.anchor.set(0.5);
  const width = cell * cellsWide * visual.sizeScale;
  const frameW = Math.max(1, texture.frame.width);
  const frameH = Math.max(1, texture.frame.height);
  sprite.width = width;
  sprite.height = width * (frameH / frameW);
  sprite.alpha = visual.alpha ?? 1;
  sprite.tint = visual.tint ?? 0xffffff;
  sprite.position.set((cellsWide - 1) * (cell / 2), offsetToPlantBottom(sprite.height / 2, 1, cell / 2));
}

export function towerRibbonTexture(): Texture {
  return atlasTexture(TOWER_RIBBON_FRAME);
}

export function towerRibbonTint(level: number): number {
  const last = TOWER_RIBBON_TINTS.length - 1;
  const index = Math.min(last, Math.max(0, Math.round(level) - 1));
  return TOWER_RIBBON_TINTS[index] ?? PALETTE.buildings.ribbon.yellow;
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
  const height = GAME_CONFIG.WORLD.GRID_SIZE * (onSprite ? 0.55 : 0.42);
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
      width: 62,
      height: 62,
      tint: PALETTE.resource.wood,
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
    width: GAME_CONFIG.DECORATIONS.GRASS_SIZE,
    height: GAME_CONFIG.DECORATIONS.GRASS_SIZE,
    tint: PALETTE.world.grass,
    frame: `${visualId}.png`,
  };
}
