import {
  GAME_CONFIG,
  ResourceType,
  WeaponType,
  aabbFromCenter,
  buildingLevelStats,
  closestPointOnAabb,
  weaponConeRad,
  type CollectVfxEvent,
  type SwordSwingEvent,
} from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import type { StoredInput } from "../types/inputBuffer.js";
import { hitZombiesInCone } from "./combat.js";
import type { SpatialHash } from "./spatialHash.js";
import type { ZombieKillCtx } from "./zombieSpecial.js";

const pickaxe = GAME_CONFIG.WEAPONS.pickaxe;
const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const COOLDOWN_SEC = pickaxe.cooldown / 1000;

export function applyHarvest(
  state: GameState,
  inputs: Map<string, StoredInput>,
  cooldowns: Map<string, number>,
  hash: SpatialHash,
  killCtx: ZombieKillCtx,
): { collectVfx: CollectVfxEvent[]; swings: SwordSwingEvent[] } {
  for (const sessionId of cooldowns.keys()) {
    const remaining = cooldowns.get(sessionId) ?? 0;
    cooldowns.set(sessionId, Math.max(0, remaining - DT));
  }

  const collectVfx: CollectVfxEvent[] = [];
  const swings: SwordSwingEvent[] = [];
  for (const [sessionId, player] of state.players) {
    const input = inputs.get(sessionId);
    if (!input?.isHarvesting || input.isShooting || input.isMelee || input.isUsingPotion) {
      continue;
    }
    if ((cooldowns.get(sessionId) ?? 0) > 0) {
      continue;
    }

    const node = closestNodeInHarvestCone(state, player.x, player.y, player.aim);
    if (node) {
      if (node.type === ResourceType.WOOD) {
        player.wood += pickaxe.amount;
        player.lifetimeWoodGathered = Math.min(0xffffffff, (player.lifetimeWoodGathered ?? 0) + pickaxe.amount);
      } else if (node.type === ResourceType.STONE) {
        player.stone += pickaxe.amount;
        player.lifetimeStoneGathered = Math.min(0xffffffff, (player.lifetimeStoneGathered ?? 0) + pickaxe.amount);
      }
      collectVfx.push({ x: node.x, y: node.y });
    }

    repairOwnedBuildingsInCone(state, player, pickaxe.range, weaponConeRad(pickaxe.cone), pickaxe.repair);
    hitZombiesInCone(state, player, pickaxe.range, weaponConeRad(pickaxe.cone), pickaxe.damage, hash, killCtx);
    cooldowns.set(sessionId, COOLDOWN_SEC);
    swings.push({
      x: player.x,
      y: player.y,
      aim: player.aim,
      weapon: WeaponType.PICKAXE,
    });
  }
  return { collectVfx, swings };
}

function repairOwnedBuildingsInCone(
  state: GameState,
  player: Player,
  range: number,
  coneHalf: number,
  amount: number,
): void {
  for (const building of state.buildings.values()) {
    if (building.ownerId !== player.id) {
      continue;
    }
    const box = aabbFromCenter(building.x, building.y, GAME_CONFIG.WORLD.GRID_SIZE);
    const point = closestPointOnAabb(player.x, player.y, box);
    const dx = point.x - player.x;
    const dy = point.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > range) {
      continue;
    }
    if (dist > 0.001) {
      const angleTo = Math.atan2(dy, dx);
      if (Math.abs(wrapAngle(angleTo - player.aim)) > coneHalf) {
        continue;
      }
    }
    const maxHp = buildingLevelStats(building.type, building.level).maxHp;
    if (building.hp >= maxHp) {
      continue;
    }
    building.hp = Math.min(maxHp, building.hp + amount);
  }
}

function closestNodeInHarvestCone(state: GameState, x: number, y: number, aim: number) {
  const coneHalf = weaponConeRad(pickaxe.cone);
  let closest: { type: string; x: number; y: number } | undefined;
  let closestDist: number = pickaxe.range;
  for (const node of state.resources.values()) {
    const dx = node.x - x;
    const dy = node.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > closestDist) {
      continue;
    }
    if (dist > 0.001) {
      const angleTo = Math.atan2(dy, dx);
      if (Math.abs(wrapAngle(angleTo - aim)) > coneHalf) {
        continue;
      }
    }
    closestDist = dist;
    closest = node;
  }
  return closest;
}

function wrapAngle(radians: number): number {
  let value = radians;
  while (value > Math.PI) {
    value -= Math.PI * 2;
  }
  while (value < -Math.PI) {
    value += Math.PI * 2;
  }
  return value;
}
