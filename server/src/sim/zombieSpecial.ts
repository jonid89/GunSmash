import {
  GAME_CONFIG,
  circleOverlapsCapsule,
  isBossZombie,
  playerHurtbox,
  playerHurtboxExtent,
  zombieAoeRadius,
  zombieDef,
  zombieStats,
  type BoomerExplodeEvent,
  type BoomerFuseEvent,
  type PukeShotEvent,
  type ZombieAttackEvent,
} from "@nomadfort/shared";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import { destroyDeadBuilding, type BuildingContext } from "./buildings.js";
import { addPartyQuestProgress } from "./partyQuests.js";
import type { RegenContext } from "./regen.js";
import { markPlayerDamaged } from "./regen.js";
import type { SpatialHash } from "./spatialHash.js";

export type SpecialZombieEvents = {
  pukeShots: PukeShotEvent[];
  meleeAttacks: ZombieAttackEvent[];
  boomerFuses: BoomerFuseEvent[];
  boomerExplosions: BoomerExplodeEvent[];
};

export type ZombieKillCtx = {
  special: SpecialZombieEvents;
  buildings: BuildingContext;
  godMode: Set<string>;
  regen: RegenContext;
};

export function emptySpecialZombieEvents(): SpecialZombieEvents {
  return { pukeShots: [], meleeAttacks: [], boomerFuses: [], boomerExplosions: [] };
}

export function destroyZombie(
  state: GameState,
  hash: SpatialHash,
  zombieId: string,
  events: SpecialZombieEvents,
  buildings: BuildingContext,
  godMode: Set<string>,
  regen: RegenContext,
  killer?: Player,
): void {
  const zombie = state.zombies.get(zombieId);
  if (!zombie) {
    return;
  }
  const x = zombie.x;
  const y = zombie.y;
  const type = zombie.type;
  const partyId = zombie.partyId;
  if (killer && creditsPartyKill(killer, partyId)) {
    killer.zombiesKilled = (killer.zombiesKilled ?? 0) + 1;
    killer.lifetimeZombiesKilled = Math.min(0xffffffff, (killer.lifetimeZombiesKilled ?? 0) + 1);
    addPartyQuestProgress(state, killer, "kill_zombies", 1);
    if (isBossZombie(type)) {
      killer.lifetimeBossesKilled = Math.min(0xffffffff, (killer.lifetimeBossesKilled ?? 0) + 1);
      addPartyQuestProgress(state, killer, "kill_bosses", 1);
    }
  }
  state.zombies.delete(zombieId);
  hash.remove(zombieId);
  if (zombieDef(type).explodes) {
    detonateBoomer(state, x, y, type, events, buildings, godMode, regen, partyId);
  }
}

export function detonateBoomer(
  state: GameState,
  x: number,
  y: number,
  type: number,
  events: SpecialZombieEvents,
  buildings: BuildingContext,
  godMode: Set<string>,
  regen: RegenContext,
  partyId = "",
): void {
  const radius = zombieAoeRadius(type);
  const damage = zombieStats(type).damage;
  events.boomerExplosions.push({ x, y, radius });
  if (radius <= 0 || damage <= 0) {
    return;
  }

  for (const id of buildings.hash.nearbyPlayerIds(x, y, radius + playerHurtboxExtent(), partyId || undefined)) {
    const player = state.players.get(id);
    if (!player || player.hp <= 0 || godMode.has(player.id)) {
      continue;
    }
    if (!circleOverlapsCapsule({ x, y, radius }, playerHurtbox(player.x, player.y))) {
      continue;
    }
    player.hp = Math.max(0, player.hp - damage);
    markPlayerDamaged(regen, player.id);
  }

  for (const id of buildings.hash.nearbyBuildingIds(x, y, radius + GAME_CONFIG.WORLD.GRID_SIZE / 2, partyId || undefined)) {
    const building = state.buildings.get(id);
    if (!building) {
      continue;
    }
    if (Math.hypot(building.x - x, building.y - y) > radius) {
      continue;
    }
    building.hp = Math.max(0, building.hp - damage);
    if (building.hp <= 0) {
      destroyDeadBuilding(state, id, buildings);
    }
  }
}

export function tryPukeAt(
  zombieId: string,
  originX: number,
  originY: number,
  endX: number,
  endY: number,
  events: SpecialZombieEvents,
  fx: PukeShotEvent["fx"] = "puke",
): void {
  const aim = Math.atan2(endY - originY, endX - originX);
  const shot: PukeShotEvent = {
    x: originX,
    y: originY,
    endX,
    endY,
    aim,
    zombieId,
  };
  if (fx && fx !== "puke") {
    shot.fx = fx;
  }
  events.pukeShots.push(shot);
}

function creditsPartyKill(killer: Player, zombiePartyId: string): boolean {
  if (!zombiePartyId) {
    return true;
  }
  return (killer.partyId || killer.id) === zombiePartyId;
}
