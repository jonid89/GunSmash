import {
  GAME_CONFIG,
  MAX_RESOURCE_EXTENT,
  ResourceType,
  WeaponType,
  aabbFromCenter,
  buildingLevelStats,
  closestPointOnAabb,
  playerWeaponLevel,
  weaponConeRad,
  weaponStats,
  type CollectVfxEvent,
  type SwordSwingEvent,
} from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import type { StoredInput } from "../types/inputBuffer.js";
import { hitZombiesInCone } from "./combat.js";
import type { SpatialHash } from "./spatialHash.js";
import { playerCanAct } from "./death.js";
import type { ZombieKillCtx } from "./zombieSpecial.js";

const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;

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
    if (!playerCanAct(player) || !input?.isHarvesting || input.isShooting || input.isMelee || input.isUsingPotion) {
      continue;
    }
    if ((cooldowns.get(sessionId) ?? 0) > 0) {
      continue;
    }

    const pickaxe = weaponStats(WeaponType.PICKAXE, playerWeaponLevel(player, WeaponType.PICKAXE));
    const node = closestNodeInHarvestCone(state, hash, player.x, player.y, player.aim, pickaxe.range, pickaxe.cone);
    if (node) {
      if (node.type === ResourceType.WOOD) {
        player.wood += pickaxe.amount ?? 0;
        player.lifetimeWoodGathered = Math.min(0xffffffff, (player.lifetimeWoodGathered ?? 0) + (pickaxe.amount ?? 0));
      } else if (node.type === ResourceType.STONE) {
        player.stone += pickaxe.amount ?? 0;
        player.lifetimeStoneGathered = Math.min(0xffffffff, (player.lifetimeStoneGathered ?? 0) + (pickaxe.amount ?? 0));
      }
      collectVfx.push({
        sessionId,
        x: node.x,
        y: node.y,
        resource: node.type === ResourceType.STONE ? ResourceType.STONE : ResourceType.WOOD,
      });
    }

    const repaired = repairOwnedBuildingsInCone(
      state,
      player,
      pickaxe.range,
      weaponConeRad(pickaxe.cone),
      pickaxe.repair ?? 0,
    );
    hitZombiesInCone(state, player, pickaxe.range, weaponConeRad(pickaxe.cone), pickaxe.damage, hash, killCtx);
    cooldowns.set(sessionId, pickaxe.cooldown / 1000);
    const swing: SwordSwingEvent = {
      sessionId,
      x: player.x,
      y: player.y,
      aim: player.aim,
      weapon: WeaponType.PICKAXE,
    };
    if (repaired) {
      swing.repaired = true;
    }
    swings.push(swing);
  }
  return { collectVfx, swings };
}

function repairOwnedBuildingsInCone(
  state: GameState,
  player: Player,
  range: number,
  coneHalf: number,
  amount: number,
): boolean {
  let repaired = false;
  for (const building of state.buildings.values()) {
    if ((building.partyId || building.ownerId) !== (player.partyId || player.id)) {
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
    repaired = true;
  }
  return repaired;
}

function closestNodeInHarvestCone(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  aim: number,
  range: number,
  cone: number,
) {
  const coneHalf = weaponConeRad(cone);
  let closest: { type: string; x: number; y: number } | undefined;
  let closestDist: number = range;
  for (const id of hash.nearbyResourceIds(x, y, range + MAX_RESOURCE_EXTENT)) {
    const node = state.resources.get(id);
    if (!node) {
      continue;
    }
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
