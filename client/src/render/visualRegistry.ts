import { Assets, Rectangle, Spritesheet, Texture } from "pixi.js";
import { GAME_CONFIG, ResourceType } from "@zombs/shared";
import { PALETTE } from "./palette";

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

const PLAYER_VISUAL: PlayerVisual = {
  size: 54,
  frame: "hero_head.png",
};

const BUILDING_VISUALS: Record<string, BuildingVisual> = {
  stash00: { sizeScale: 1.5, frame: "castle_stash.png" },
  wall00: { sizeScale: 1.2, frame: "wall00.png" },
  wall01: { sizeScale: 1.2, frame: "wall01.png" },
  arrowTower: { sizeScale: 1.3, frame: "arrow_tower.png" },
  mageTower: { sizeScale: 1.3, frame: "mage_tower.png" },
  cannonTower: { sizeScale: 1.3, frame: "cannon_tower.png" },
  door00: { sizeScale: 1.2, frame: "wall00.png", alpha: 0.6 },
};

const TOWER_RIBBON_FRAME = "towers_ribbons.png";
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
  zombiePuker: { size: 44, frame: "zombieNormal_body.png" },
  zombieBoomer: { size: 58, frame: "zombieBoomer_body.png" },
  zombieWarlock: { size: 52, frame: "zombieNormal_body.png" },
};

const FALLBACK_BUILDING: BuildingVisual = { sizeScale: 1.2, frame: "wall00.png" };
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

export function lookupPlayerVisual(): PlayerVisual {
  return PLAYER_VISUAL;
}

export function lookupBuildingVisual(visualId: string): BuildingVisual {
  return BUILDING_VISUALS[visualId] ?? FALLBACK_BUILDING;
}

export function towerRibbonTexture(): Texture {
  return atlasTexture(TOWER_RIBBON_FRAME);
}

export function towerRibbonTint(level: number): number {
  const last = TOWER_RIBBON_TINTS.length - 1;
  const index = Math.min(last, Math.max(0, Math.round(level) - 1));
  return TOWER_RIBBON_TINTS[index] ?? PALETTE.buildings.ribbon.yellow;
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
      width: GAME_CONFIG.RESOURCES.TREE_RADIUS * 2.6 * 1.5,
      height: GAME_CONFIG.RESOURCES.TREE_RADIUS * 2.6 * 1.5,
      tint: PALETTE.resource.wood,
      frame: "tree.png",
    };
  }
  return {
    width: GAME_CONFIG.RESOURCES.ROCK_SIZE * 2,
    height: GAME_CONFIG.RESOURCES.ROCK_SIZE * 2,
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
