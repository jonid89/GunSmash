import {
  BuildingType,
  GAME_CONFIG,
  clampToMap,
  isCombatTower,
  buildingWalkableForZombies,
  zombieAttackCooldownSec,
  zombieAttackRange,
  zombieDef,
  playerExtent,
  zombieCapsule,
  zombieCapsuleAxis,
  zombieQueryExtent,
  zombieHalfLen,
  zombieRadius,
  zombieStats,
  buildingAabb,
  capsuleAabbGap,
  capsuleGap,
  playerHurtbox,
} from "@nomadfort/shared";
import type { Building } from "../state/Building.js";
import type { GameState } from "../state/GameState.js";
import type { Player } from "../state/Player.js";
import { separateFromBuildings, separatePlayer, zombieSpeedScaleAt } from "./collision.js";
import { destroyDeadBuilding, type BuildingContext } from "./buildings.js";
import { markPlayerDamaged, type RegenContext } from "./regen.js";
import type { SpatialHash } from "./spatialHash.js";
import {
  destroyZombie,
  tryPukeAt,
  type SpecialZombieEvents,
} from "./zombieSpecial.js";

const DT = 1 / GAME_CONFIG.WORLD.TICK_RATE;
const MELEE_CONTACT_EPS = 2;
/** Hash query for local aggro. Ranged/exploders keep the wide ring; melee uses a tighter one. */
const NEAR_TARGET_RADIUS = 720;
const MELEE_NEAR_RADIUS = 280;
const TARGET_HOLD_TICKS = 8;
const zombieStepIds: string[] = [];
const targetCache = new Map<string, { kind: "player" | "building"; id: string; hold: number }>();

type BuildingRef = { id: string; building: Building };

type SiegeTarget =
  | { kind: "player"; player: Player; dist: number; x: number; y: number }
  | { kind: "building"; id: string; building: Building; dist: number; x: number; y: number };

export function chaseNearestPlayer(
  state: GameState,
  attackCooldowns: Map<string, number>,
  godMode: Set<string>,
  regen: RegenContext,
  buildings: BuildingContext,
  hash: SpatialHash,
  special: SpecialZombieEvents,
  boomerFuses: Map<string, number>,
): string[] {
  pruneMissing(state, attackCooldowns, boomerFuses, targetCache);
  const stashOwners: string[] = [];

  const siegeBuildings = indexSiegeBuildings(state);
  const livingPlayers = indexLivingPlayers(state);
  collectZombieIds(state, zombieStepIds);
  for (const id of zombieStepIds) {
    const zombie = state.zombies.get(id);
    if (!zombie) {
      continue;
    }
    const remaining = attackCooldowns.get(id) ?? 0;
    attackCooldowns.set(id, Math.max(0, remaining - DT));

    const fuseLeft = boomerFuses.get(id);
    if (fuseLeft !== undefined) {
      const next = fuseLeft - DT;
      if (next > 0) {
        boomerFuses.set(id, next);
        continue;
      }
      boomerFuses.delete(id);
      destroyZombie(state, hash, id, special, buildings, godMode, regen);
      continue;
    }

    const partyId = zombie.partyId;
    const target = nextSiegeTarget(
      state,
      hash,
      siegeBuildings,
      livingPlayers,
      id,
      zombie.x,
      zombie.y,
      zombie.type,
      partyId,
    );
    if (!target) {
      continue;
    }

    const def = zombieDef(zombie.type);
    const range = zombieAttackRange(zombie.type);
    const inRange = def.ranged || def.explodes ? target.dist <= range : target.dist <= MELEE_CONTACT_EPS;

    if (def.explodes && inRange) {
      startBoomerFuse(id, zombie.x, zombie.y, def, boomerFuses, special);
      continue;
    }

    if (def.ranged && inRange) {
      tryRangedAttack(state, zombie.x, zombie.y, id, zombie.type, target, attackCooldowns, godMode, regen, buildings, special);
      continue;
    }

    tryAttackOverlappingPlayer(
      state,
      hash,
      zombie.x,
      zombie.y,
      id,
      zombie.type,
      def,
      attackCooldowns,
      godMode,
      regen,
      special,
      partyId,
    );

    if (target.kind === "player" && inRange) {
      tryAttackPlayer(state, hash, zombie.x, zombie.y, target.player, attackCooldowns, id, godMode, zombie.type, regen, special);
      continue;
    }

    if (target.kind === "building" && inRange) {
      const ownerId = tryAttackBuilding(
        state,
        target.id,
        target.building,
        attackCooldowns,
        id,
        zombie.type,
        buildings,
        special,
        zombie.x,
        zombie.y,
      );
      if (ownerId) {
        stashOwners.push(ownerId);
      }
      continue;
    }

    if (tryAttackContact(state, hash, zombie.x, zombie.y, id, zombie.type, def, attackCooldowns, buildings, boomerFuses, special, stashOwners, partyId)) {
      continue;
    }

    const dx = target.x - zombie.x;
    const dy = target.y - zombie.y;
    const length = Math.hypot(dx, dy);
    if (length === 0) {
      continue;
    }

    const slow =
      buildings.tarPitCount > 0 ? zombieSpeedScaleAt(state, hash, zombie.x, zombie.y, zombie.type) : 1;
    const step = zombieStats(zombie.type).speed * DT * slow;
    zombie.x += (dx / length) * step;
    zombie.y += (dy / length) * step;
    const separated = separateFromBuildings(
      state,
      hash,
      zombie.x,
      zombie.y,
      zombieRadius(zombie.type),
      zombieHalfLen(zombie.type),
      id,
      zombieCapsuleAxis(zombie.type),
    );
    zombie.x = clamp(separated.x, GAME_CONFIG.WORLD.MAP.minX, GAME_CONFIG.WORLD.MAP.maxX);
    zombie.y = clamp(separated.y, GAME_CONFIG.WORLD.MAP.minY, GAME_CONFIG.WORLD.MAP.maxY);
    hash.upsertZombie(id, zombie.x, zombie.y, zombieQueryExtent(zombie.type), partyId);
    tryAttackOverlappingPlayer(
      state,
      hash,
      zombie.x,
      zombie.y,
      id,
      zombie.type,
      def,
      attackCooldowns,
      godMode,
      regen,
      special,
      partyId,
    );
    tryAttackContact(state, hash, zombie.x, zombie.y, id, zombie.type, def, attackCooldowns, buildings, boomerFuses, special, stashOwners, partyId);
  }

  return stashOwners;
}

const GOD_HP = 9999;

export function applyGodMode(state: GameState, godMode: Set<string>): void {
  for (const sessionId of godMode) {
    const player = state.players.get(sessionId);
    if (player) {
      player.hp = GOD_HP;
    }
  }
}

function tryRangedAttack(
  state: GameState,
  zx: number,
  zy: number,
  zombieId: string,
  zombieType: number,
  target: SiegeTarget,
  attackCooldowns: Map<string, number>,
  godMode: Set<string>,
  regen: RegenContext,
  buildings: BuildingContext,
  special: SpecialZombieEvents,
): void {
  if ((attackCooldowns.get(zombieId) ?? 0) > 0) {
    return;
  }
  const damage = zombieStats(zombieType).damage;
  const fx = zombieDef(zombieType).projectile === "fireball" ? "fireball" : "puke";
  tryPukeAt(zombieId, zx, zy, target.x, target.y, special, fx);
  if (target.kind === "player") {
    if (!godMode.has(target.player.id)) {
      target.player.hp = Math.max(0, target.player.hp - damage);
      markPlayerDamaged(regen, target.player.id);
    }
  } else if (state.buildings.has(target.id)) {
    target.building.hp = Math.max(0, target.building.hp - damage);
    if (target.building.hp <= 0) {
      destroyDeadBuilding(state, target.id, buildings);
    }
  }
  attackCooldowns.set(zombieId, zombieAttackCooldownSec(zombieType));
}

function tryAttackPlayer(
  state: GameState,
  hash: SpatialHash,
  zx: number,
  zy: number,
  player: Player,
  attackCooldowns: Map<string, number>,
  zombieId: string,
  godMode: Set<string>,
  zombieType: number,
  regen: RegenContext,
  special: SpecialZombieEvents,
): void {
  if ((attackCooldowns.get(zombieId) ?? 0) > 0) {
    return;
  }
  noteMeleeAttack(special, zombieId, zx, zy, zombieType);
  if (!godMode.has(player.id)) {
    player.hp = Math.max(0, player.hp - zombieStats(zombieType).damage);
    markPlayerDamaged(regen, player.id);
    const knockback = zombieDef(zombieType).knockback ?? 0;
    if (knockback > 0) {
      knockbackPlayer(state, hash, zx, zy, player, knockback);
    }
  }
  attackCooldowns.set(zombieId, zombieAttackCooldownSec(zombieType));
}

function knockbackPlayer(
  state: GameState,
  hash: SpatialHash,
  fromX: number,
  fromY: number,
  player: Player,
  distance: number,
): void {
  const dx = player.x - fromX;
  const dy = player.y - fromY;
  const length = Math.hypot(dx, dy);
  const nx = length > 0 ? dx / length : 1;
  const ny = length > 0 ? dy / length : 0;
  const pushed = clampToMap(player.x + nx * distance, player.y + ny * distance);
  const separated = separatePlayer(state, hash, pushed.x, pushed.y, true);
  player.x = separated.x;
  player.y = separated.y;
  hash.upsertPlayer(player.id, player.x, player.y, playerExtent(), player.partyId || player.id);
}

function tryAttackBuilding(
  state: GameState,
  buildingId: string,
  building: Building,
  attackCooldowns: Map<string, number>,
  zombieId: string,
  zombieType: number,
  buildings: BuildingContext,
  special: SpecialZombieEvents,
  zx: number,
  zy: number,
): string | undefined {
  if (!state.buildings.has(buildingId)) {
    return undefined;
  }
  if ((attackCooldowns.get(zombieId) ?? 0) > 0) {
    return undefined;
  }
  noteMeleeAttack(special, zombieId, zx, zy, zombieType);
  building.hp = Math.max(0, building.hp - zombieStats(zombieType).damage);
  attackCooldowns.set(zombieId, zombieAttackCooldownSec(zombieType));
  if (building.hp > 0) {
    return undefined;
  }
  return destroyDeadBuilding(state, buildingId, buildings);
}

function noteMeleeAttack(
  special: SpecialZombieEvents,
  id: string,
  x: number,
  y: number,
  type: number,
): void {
  special.meleeAttacks.push({ id, x, y, type });
}

function startBoomerFuse(
  id: string,
  x: number,
  y: number,
  def: ReturnType<typeof zombieDef>,
  boomerFuses: Map<string, number>,
  special: SpecialZombieEvents,
): void {
  const fuseMs = def.fuseMs ?? 800;
  boomerFuses.set(id, fuseMs / 1000);
  special.boomerFuses.push({ id, x, y });
}

function tryAttackOverlappingPlayer(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  zombieId: string,
  zombieType: number,
  def: ReturnType<typeof zombieDef>,
  attackCooldowns: Map<string, number>,
  godMode: Set<string>,
  regen: RegenContext,
  special: SpecialZombieEvents,
  partyId: string,
): void {
  if (def.ranged || def.explodes) {
    return;
  }
  const player = contactingPlayer(state, hash, x, y, zombieType, partyId);
  if (!player) {
    return;
  }
  tryAttackPlayer(state, hash, x, y, player, attackCooldowns, zombieId, godMode, zombieType, regen, special);
}

function contactingPlayer(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  zombieType: number,
  partyId: string,
): Player | undefined {
  const reach = zombieQueryExtent(zombieType) + playerExtent();
  let best: Player | undefined;
  let bestDist = MELEE_CONTACT_EPS;
  for (const id of hash.nearbyPlayerIds(x, y, reach, partyId)) {
    const player = state.players.get(id);
    if (!player || !player.isConnected || player.hp <= 0) {
      continue;
    }
    const dist = playerCapsuleGap(x, y, zombieType, player.x, player.y);
    if (dist <= bestDist) {
      bestDist = dist;
      best = player;
    }
  }
  return best;
}

function tryAttackContact(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  zombieId: string,
  zombieType: number,
  def: ReturnType<typeof zombieDef>,
  attackCooldowns: Map<string, number>,
  buildings: BuildingContext,
  boomerFuses: Map<string, number>,
  special: SpecialZombieEvents,
  stashOwners: string[],
  partyId: string,
): boolean {
  if (def.ranged) {
    return false;
  }
  const hit = contactingBuilding(state, hash, x, y, zombieType, partyId);
  if (!hit) {
    return false;
  }
  if (def.explodes) {
    startBoomerFuse(zombieId, x, y, def, boomerFuses, special);
    return true;
  }
  const ownerId = tryAttackBuilding(
    state,
    hit.id,
    hit.building,
    attackCooldowns,
    zombieId,
    zombieType,
    buildings,
    special,
    x,
    y,
  );
  if (ownerId) {
    stashOwners.push(ownerId);
  }
  return true;
}

function nextSiegeTarget(
  state: GameState,
  hash: SpatialHash,
  siegeBuildings: Map<string, { stashes: BuildingRef[]; towers: BuildingRef[] }>,
  livingPlayers: Map<string, Player[]>,
  zombieId: string,
  x: number,
  y: number,
  zombieType: number,
  partyId: string,
): SiegeTarget | undefined {
  const cached = targetCache.get(zombieId);
  if (cached) {
    cached.hold -= 1;
    const skipHold = cached.kind === "player" && zombieDef(zombieType).focus === "castle";
    if (cached.hold > 0 && !skipHold) {
      const held = resolveCachedTarget(state, cached, x, y, zombieType);
      if (held) {
        return held;
      }
    }
    targetCache.delete(zombieId);
  }
  const target = nearestSiegeTarget(state, hash, siegeBuildings, livingPlayers, x, y, zombieType, partyId);
  if (target) {
    targetCache.set(zombieId, {
      kind: target.kind,
      id: target.kind === "player" ? target.player.id : target.id,
      hold: TARGET_HOLD_TICKS,
    });
  }
  return target;
}

function resolveCachedTarget(
  state: GameState,
  cached: { kind: "player" | "building"; id: string },
  x: number,
  y: number,
  zombieType: number,
): SiegeTarget | undefined {
  if (cached.kind === "player") {
    const player = state.players.get(cached.id);
    if (!player || !player.isConnected || player.hp <= 0) {
      return undefined;
    }
    const dist = playerCapsuleGap(x, y, zombieType, player.x, player.y);
    return { kind: "player", player, dist, x: player.x, y: player.y };
  }
  const building = state.buildings.get(cached.id);
  if (!building) {
    return undefined;
  }
  const dist = capsuleAabbGap(zombieCapsule(x, y, zombieType), buildingAabb(building.type, building.x, building.y));
  return { kind: "building", id: cached.id, building, dist, x: building.x, y: building.y };
}

function nearestSiegeTarget(
  state: GameState,
  hash: SpatialHash,
  siegeBuildings: Map<string, { stashes: BuildingRef[]; towers: BuildingRef[] }>,
  livingPlayers: Map<string, Player[]>,
  x: number,
  y: number,
  zombieType: number,
  partyId: string,
): SiegeTarget | undefined {
  if (!partyId) {
    return undefined;
  }
  const def = zombieDef(zombieType);
  const partySiege = siegeBuildings.get(partyId);
  if (def.focus === "castle") {
    return pickSiegeTarget(
      def,
      livingPlayerTargets(livingPlayers.get(partyId) ?? [], x, y, zombieType),
      buildingTargetsFromRefs(partySiege?.stashes ?? [], x, y, zombieType),
      [],
    );
  }
  const near = def.ranged || def.explodes ? NEAR_TARGET_RADIUS : MELEE_NEAR_RADIUS;
  const radius = Math.max(near, zombieAttackRange(zombieType) + 160);
  const nearbyBuildingIds = hash.nearbyBuildingIds(x, y, radius, partyId);
  const nearby = pickSiegeTarget(
    def,
    livingPlayerTargetsFromIds(state, hash.nearbyPlayerIds(x, y, radius, partyId), x, y, zombieType),
    buildingTargetsFromRefs(
      buildingRefsFromIds(state, nearbyBuildingIds, (building) => building.type === BuildingType.CASTLE),
      x,
      y,
      zombieType,
    ),
    def.ranged
      ? buildingTargetsFromRefs(
          buildingRefsFromIds(state, nearbyBuildingIds, (building) => isRangedSiegeBuilding(building.type)),
          x,
          y,
          zombieType,
        )
      : [],
  );
  if (nearby) {
    return nearby;
  }
  return pickSiegeTarget(
    def,
    livingPlayerTargets(livingPlayers.get(partyId) ?? [], x, y, zombieType),
    buildingTargetsFromRefs(partySiege?.stashes ?? [], x, y, zombieType),
    def.ranged ? buildingTargetsFromRefs(partySiege?.towers ?? [], x, y, zombieType) : [],
  );
}

function isRangedSiegeBuilding(type: string): boolean {
  return isCombatTower(type) || type === BuildingType.TAR_PIT;
}

function pickSiegeTarget(
  def: ReturnType<typeof zombieDef>,
  players: SiegeTarget[],
  stashes: SiegeTarget[],
  towers: SiegeTarget[],
): SiegeTarget | undefined {
  if (def.focus === "castle") {
    return nearestOf(stashes) ?? nearestOf(players);
  }
  if (def.focus === "player") {
    return nearestOf(players) ?? nearestOf(stashes);
  }
  return nearestOf([...players, ...stashes, ...towers]);
}

function collectZombieIds(state: GameState, ids: string[]): void {
  ids.length = 0;
  state.zombies.forEach((_zombie, id) => {
    ids.push(id);
  });
}

function indexSiegeBuildings(state: GameState): Map<string, { stashes: BuildingRef[]; towers: BuildingRef[] }> {
  const byParty = new Map<string, { stashes: BuildingRef[]; towers: BuildingRef[] }>();
  for (const [id, building] of state.buildings) {
    const partyId = building.partyId || building.ownerId;
    if (!partyId) {
      continue;
    }
    let bucket = byParty.get(partyId);
    if (!bucket) {
      bucket = { stashes: [], towers: [] };
      byParty.set(partyId, bucket);
    }
    if (building.type === BuildingType.CASTLE) {
      bucket.stashes.push({ id, building });
    } else if (isRangedSiegeBuilding(building.type)) {
      bucket.towers.push({ id, building });
    }
  }
  return byParty;
}

function indexLivingPlayers(state: GameState): Map<string, Player[]> {
  const byParty = new Map<string, Player[]>();
  for (const player of state.players.values()) {
    if (!player.isConnected || player.hp <= 0) {
      continue;
    }
    const partyId = player.partyId || player.id;
    const list = byParty.get(partyId);
    if (list) {
      list.push(player);
    } else {
      byParty.set(partyId, [player]);
    }
  }
  return byParty;
}

function buildingRefsFromIds(
  state: GameState,
  ids: readonly string[],
  include: (building: Building) => boolean,
): BuildingRef[] {
  const out: BuildingRef[] = [];
  for (const id of ids) {
    const building = state.buildings.get(id);
    if (!building || !include(building)) {
      continue;
    }
    out.push({ id, building });
  }
  return out;
}

function buildingTargetsFromRefs(
  refs: readonly BuildingRef[],
  x: number,
  y: number,
  zombieType: number,
): SiegeTarget[] {
  const out: SiegeTarget[] = [];
  const capsule = zombieCapsule(x, y, zombieType);
  for (const { id, building } of refs) {
    const box = buildingAabb(building.type, building.x, building.y);
    const dist = capsuleAabbGap(capsule, box);
    out.push({ kind: "building", id, building, dist, x: building.x, y: building.y });
  }
  return out;
}

function livingPlayerTargetsFromIds(
  state: GameState,
  ids: readonly string[],
  x: number,
  y: number,
  zombieType: number,
): SiegeTarget[] {
  const out: SiegeTarget[] = [];
  for (const id of ids) {
    const player = state.players.get(id);
    if (!player || !player.isConnected || player.hp <= 0) {
      continue;
    }
    const dist = playerCapsuleGap(x, y, zombieType, player.x, player.y);
    out.push({ kind: "player", player, dist, x: player.x, y: player.y });
  }
  return out;
}

function nearestOf(targets: SiegeTarget[]): SiegeTarget | undefined {
  let best: SiegeTarget | undefined;
  let bestDist = Infinity;
  for (const target of targets) {
    if (target.dist < bestDist) {
      bestDist = target.dist;
      best = target;
    }
  }
  return best;
}

function livingPlayerTargets(players: readonly Player[], x: number, y: number, zombieType: number): SiegeTarget[] {
  const out: SiegeTarget[] = [];
  for (const player of players) {
    const dist = playerCapsuleGap(x, y, zombieType, player.x, player.y);
    out.push({ kind: "player", player, dist, x: player.x, y: player.y });
  }
  return out;
}

function contactingBuilding(
  state: GameState,
  hash: SpatialHash,
  x: number,
  y: number,
  zombieType: number,
  partyId: string,
): { id: string; building: Building } | undefined {
  const capsule = zombieCapsule(x, y, zombieType);
  const reach = zombieQueryExtent(zombieType) + GAME_CONFIG.WORLD.GRID_SIZE;
  let best: { id: string; building: Building } | undefined;
  let bestDist = MELEE_CONTACT_EPS;
  for (const id of hash.nearbyBuildingIds(x, y, reach, partyId)) {
    const building = state.buildings.get(id);
    if (!building || buildingWalkableForZombies(building.type)) {
      continue;
    }
    const box = hash.buildingAabbs.get(id) ?? buildingAabb(building.type, building.x, building.y);
    const dist = capsuleAabbGap(capsule, box);
    if (dist <= bestDist) {
      bestDist = dist;
      best = { id, building };
    }
  }
  return best;
}

function pruneMissing(
  state: GameState,
  attackCooldowns: Map<string, number>,
  boomerFuses: Map<string, number>,
  targets: Map<string, unknown>,
): void {
  for (const cooldownId of attackCooldowns.keys()) {
    if (!state.zombies.has(cooldownId)) {
      attackCooldowns.delete(cooldownId);
    }
  }
  for (const fuseId of boomerFuses.keys()) {
    if (!state.zombies.has(fuseId)) {
      boomerFuses.delete(fuseId);
    }
  }
  for (const id of targets.keys()) {
    if (!state.zombies.has(id)) {
      targets.delete(id);
    }
  }
}

function playerCapsuleGap(zx: number, zy: number, zombieType: number, px: number, py: number): number {
  return capsuleGap(zombieCapsule(zx, zy, zombieType), playerHurtbox(px, py));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
