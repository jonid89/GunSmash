import { Assets, Spritesheet, Texture } from "pixi.js";
import { GAME_CONFIG, ResourceType } from "@zombs/shared";
import { PALETTE } from "./palette";

export const ATLAS_URL = "atlas.json";
export const ATLAS_IMAGE_URL = "atlas.png";

let atlasSheet: Spritesheet | undefined;

export type BuildingVisual = {
  sizeScale: number;
  frame: string;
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
  size: GAME_CONFIG.PLAYER.RADIUS * 3,
  frame: "hero_head.png",
};

const BUILDING_VISUALS: Record<string, BuildingVisual> = {
  stash00: { sizeScale: 1.5, frame: "stash.png" },
  wall00: { sizeScale: 1.2, frame: "wall00.png" },
  wall01: { sizeScale: 1.2, frame: "wall01.png" },
  tower00: { sizeScale: 1.3, frame: "tower00.png" },
  tower01: { sizeScale: 1.3, frame: "tower01.png" },
  tower02: { sizeScale: 1.3, frame: "tower01.png" },
};

const ZOMBIE_VISUALS: Record<string, ZombieVisual> = {
  zombie00: { size: 52, frame: "zombie00_body.png" },
  zombie01: { size: 40, frame: "zombie00_body.png" },
  zombie02: { size: 60, frame: "zombie00_body.png" },
};

const FALLBACK_BUILDING: BuildingVisual = { sizeScale: 1.2, frame: "wall00.png" };
const FALLBACK_ZOMBIE: ZombieVisual = { size: 27, frame: "zombie00_body.png" };
const FALLBACK_WEAPON: WeaponVisual = { size: 32, frame: "sword00.png" };

const WEAPON_VISUALS: Record<string, WeaponVisual> = {
  axe00: { size: 32, frame: "sword00.png" },
  bow00: { size: 32, frame: "tower00.png" },
  sword00: { size: 36, frame: "sword00.png" },
  mace00: { size: 32, frame: "stash.png" },
  fireball00: { size: 32, frame: "tower01.png" },
  spear00: { size: 40, frame: "wall01.png" },
  staff00: { size: 32, frame: "tower00.png" },
};

export async function loadAtlas(): Promise<void> {
  const texture = await Assets.load<Texture>(ATLAS_IMAGE_URL);
  const response = await fetch(ATLAS_URL);
  if (!response.ok) {
    throw new Error(`Failed to load ${ATLAS_URL} (${response.status})`);
  }
  const data = (await response.json()) as ConstructorParameters<typeof Spritesheet>[1];
  const sheet = new Spritesheet(texture, data);
  await sheet.parse();
  atlasSheet = sheet;
  Assets.cache.set(ATLAS_URL, sheet);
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

export function lookupZombieVisual(visualId: string): ZombieVisual {
  return ZOMBIE_VISUALS[visualId] ?? FALLBACK_ZOMBIE;
}

export function lookupWeaponVisual(visualId: string): WeaponVisual {
  return WEAPON_VISUALS[visualId] ?? FALLBACK_WEAPON;
}

export function lookupResourceVisual(type: string): ResourceVisual {
  if (type === ResourceType.WOOD) {
    return {
      width: GAME_CONFIG.RESOURCES.TREE_RADIUS * 2,
      height: GAME_CONFIG.RESOURCES.TREE_RADIUS * 2,
      tint: PALETTE.resource.wood,
    };
  }
  return {
    width: GAME_CONFIG.RESOURCES.ROCK_SIZE,
    height: GAME_CONFIG.RESOURCES.ROCK_SIZE,
      tint: PALETTE.resource.stone,
  };
}
