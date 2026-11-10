import { GAME_CONFIG } from "../GameConfig.js";
import { ResourceType } from "../protocol.js";
import type { Aabb, Capsule } from "../math/collision.js";
import { BIPED_RIG, bipedLocal, type LocalBox } from "./rig.js";
import {
  listZombieTypes,
  playerExtent,
  zombieCapsule,
  zombieExtent,
  zombieVisualScale,
  ZombieType,
} from "./zombies.js";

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
    return bipedLocal(BIPED_RIG.headSrcH, BIPED_RIG.boomerBodySrcW, BIPED_RIG.bodySrcH);
  }
  if (type === ZombieType.PUKER) {
    return bipedLocal(BIPED_RIG.pukerHeadSrcH);
  }
  return bipedLocal(BIPED_RIG.headSrcH);
}

export function playerHurtbox(x: number, y: number): Capsule {
  return capsuleInBox(
    plantBox(x, y, bipedLocal(BIPED_RIG.headSrcH), GAME_CONFIG.PLAYER.SPRITE_SCALE, playerExtent()),
  );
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
    ? GAME_CONFIG.RESOURCES.TREE_SIZE / 2
    : GAME_CONFIG.RESOURCES.ROCK_SIZE / 2;
}

export const MAX_RESOURCE_EXTENT = Math.max(
  GAME_CONFIG.RESOURCES.TREE_SIZE / 2,
  GAME_CONFIG.RESOURCES.ROCK_SIZE / 2,
);

export const MAX_HURTBOX_EXTENT = Math.max(
  playerHurtboxExtent(),
  ...listZombieTypes().map((entry) => hurtboxExtent(entry.type)),
);
