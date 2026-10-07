import { GAME_CONFIG } from "../GameConfig.js";
import { ResourceType } from "../protocol.js";
import type { Aabb, Capsule } from "../math/collision.js";
import {
  listZombieTypes,
  playerExtent,
  zombieCapsule,
  zombieExtent,
  zombieVisualScale,
  ZombieType,
} from "./zombies.js";

/** Must match `PlayerView` / `ZombieView` part layout (unscaled figure space). */
const RIG = {
  bodyW: 36,
  headW: 42,
  headSrcW: 164,
  headSrcH: 124,
  pukerHeadSrcH: 145,
  bodySrcW: 122,
  bodySrcH: 91,
  boomerBodySrcW: 139,
  headOverlap: 5,
  legInset: 6,
  legW: 10,
  legSrcW: 16,
  legSrcH: 24,
} as const;

type LocalBox = { minX: number; minY: number; maxX: number; maxY: number };

function bipedLocal(headSrcH: number, bodySrcW: number = RIG.bodySrcW, bodySrcH: number = RIG.bodySrcH): LocalBox {
  const bodyH = RIG.bodyW * (bodySrcH / bodySrcW);
  const headH = RIG.headW * (headSrcH / RIG.headSrcW);
  const legH = RIG.legW * (RIG.legSrcH / RIG.legSrcW);
  const bodyTop = -bodyH / 2;
  const bodyBottom = bodyH / 2;
  const halfW = RIG.headW / 2;
  return {
    minX: -halfW,
    minY: bodyTop + RIG.headOverlap - headH,
    maxX: halfW,
    maxY: bodyBottom - RIG.legInset + legH,
  };
}

function plantBox(x: number, y: number, local: LocalBox, scale: number, plant: number): Aabb {
  const figY = plant - local.maxY * scale;
  return {
    minX: x + local.minX * scale,
    minY: y + figY + local.minY * scale,
    maxX: x + local.maxX * scale,
    maxY: y + plant,
  };
}

/** Capsule inscribed in the sprite AABB so it never exceeds the art. */
function capsuleInBox(box: Aabb): Capsule {
  const width = box.maxX - box.minX;
  const height = box.maxY - box.minY;
  const x = (box.minX + box.maxX) / 2;
  const y = (box.minY + box.maxY) / 2;
  if (width > height) {
    const radius = height / 2;
    return { x, y, radius, halfLen: Math.max(0, width / 2 - radius), axis: "x" };
  }
  const radius = width / 2;
  return { x, y, radius, halfLen: Math.max(0, height / 2 - radius) };
}

function spriteLocalForType(type: number): LocalBox {
  if (type === ZombieType.BOOMER) {
    return bipedLocal(RIG.headSrcH, RIG.boomerBodySrcW, RIG.bodySrcH);
  }
  if (type === ZombieType.PUKER) {
    return bipedLocal(RIG.pukerHeadSrcH);
  }
  return bipedLocal(RIG.headSrcH);
}

export function playerHurtbox(x: number, y: number): Capsule {
  return capsuleInBox(plantBox(x, y, bipedLocal(RIG.headSrcH), GAME_CONFIG.PLAYER.SPRITE_SCALE, playerExtent()));
}

/** Combat capsule fitted inside the character sprite. Not stored in the spatial hash. */
export function getHurtbox(x: number, y: number, type: number): Capsule {
  if (type === ZombieType.DOG || type === ZombieType.BIGDOG) {
    return zombieCapsule(x, y, type);
  }
  return capsuleInBox(
    plantBox(x, y, spriteLocalForType(type), zombieVisualScale(type), zombieExtent(type)),
  );
}

function extentFromOrigin(capsule: Capsule): number {
  const along = capsule.radius + capsule.halfLen;
  if (capsule.axis === "x") {
    return Math.max(Math.abs(capsule.x) + along, Math.abs(capsule.y) + capsule.radius);
  }
  return Math.max(Math.abs(capsule.x) + capsule.radius, Math.abs(capsule.y) + along);
}

export function playerHurtboxExtent(): number {
  return extentFromOrigin(playerHurtbox(0, 0));
}

export function hurtboxExtent(type: number): number {
  return extentFromOrigin(getHurtbox(0, 0, type));
}

export function resourceHashExtent(type: string): number {
  return type === ResourceType.WOOD
    ? GAME_CONFIG.RESOURCES.TREE_RADIUS
    : GAME_CONFIG.RESOURCES.ROCK_SIZE / 2;
}

export const MAX_RESOURCE_EXTENT = Math.max(
  GAME_CONFIG.RESOURCES.TREE_RADIUS,
  GAME_CONFIG.RESOURCES.ROCK_SIZE / 2,
);

export const MAX_HURTBOX_EXTENT = Math.max(
  playerHurtboxExtent(),
  ...listZombieTypes().map((entry) => hurtboxExtent(entry.type)),
);
