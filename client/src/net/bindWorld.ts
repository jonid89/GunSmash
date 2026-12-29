import { Graphics, type Container } from "pixi.js";
import type { Room } from "@colyseus/sdk";
import { BuildingType, DEFAULT_SHIRT_COLOR, DEFAULT_SKIN_COLOR, GAME_CONFIG, buildingWalkableForPlayers, heldVisualId, listStars, nextBuildingLevel } from "@gunsmash/shared";
import { fieldBind, getStateCallbacks, type FieldBind } from "./colyseus";
import { addLog } from "../ui/eventLog";
import { isLocalPartyBuilding } from "./party";
import {
  BUILDING_POSE_FIELDS,
  BUILDING_STATS_FIELDS,
  PLAYER_APPEARANCE_FIELDS,
  PLAYER_HUD_FIELDS,
  PLAYER_POSE_FIELDS,
  PLAYER_VITALS_FIELDS,
  ZOMBIE_POSE_FIELDS,
  forEachMap,
  listenFields,
  type PlayerLike,
  type PosLike,
} from "./schemaMaps";
import { playLocal, playWorld, SFX, sfxForZombieDeath } from "../audio";
import { createWorldEvents, type WorldEvents } from "./worldEvents";
import { applyPlayerLooks, applyPlayerMech, createPlayerView, destroyPlayerView, playPlayerHeal, playPlayerHurt, setPlayerAway, setPlayerDead, setPlayerHealthBar, setPlayerHeldVisual, setPlayerMatchFighting, setPlayerNameTag, setPlayerServerPose, setPlayerShieldBar, setPlayerShieldSphere, suppressPlayerKnock, syncPlayerRig, type PlayerView } from "../render/views/PlayerView";
import {
  createConsumableView,
  destroyConsumableView,
  placeConsumableView,
  setConsumableAvailable,
  type ConsumableView,
} from "../render/consumableView";
import { plantMap } from "../render/mapView";
import { beginNearbyZombieAttacks, createZombieView, destroyZombieView, playBoomerDeath, playZombieDeath, playZombieHurt, setZombieViewId, syncZombieRig, type ZombieView } from "../render/views/ZombieView";
import { createTankView, destroyTankView, playTankDeath, playTankHurt, setTankHealthBar, syncTankRig, type TankView } from "../render/views/TankView";
import { createBuildingView, registerTowerShooter, setBuildingAppearance, setBuildingHealthBar, setCastleUpgradeDot, unregisterTowerShooter, type BuildingView } from "../render/views/BuildingView";
import { setPlantDepth } from "../render/depth";

type WorldLayers = {
  entities: Container;
  decorations: Container;
  fx: Container;
  stars: Container;
  earth: Container;
  obstacles: Container;
};

type SchemaCollection<T> = {
  onAdd: (cb: (item: T, key: string) => void) => void;
  onRemove: (cb: (item: T, key: string) => void) => void;
};

type WorldBind = {
  room: Room;
  layers: WorldLayers;
  callbacks: ReturnType<typeof getStateCallbacks>;
  bind: FieldBind;
  events: WorldEvents;
  playerViews: Map<string, PlayerView>;
  zombieViews: Map<string, ZombieView>;
  tankViews: Map<string, TankView>;
  buildingViews: Map<string, BuildingView>;
  consumableViews: Map<string, ConsumableView>;
  buildingsReady: { value: boolean };
};

type ConsumableLike = { kind?: string; x: number; y: number; available?: boolean };
type TankLike = { x: number; y: number; aim?: number; hp?: number };

let lastSeenMatchPhase = 0;
let suppressCombatFxUntil = 0;

function combatFxAllowed(room: Room): boolean {
  const phase = room.state.matchPhase ?? GAME_CONFIG.MATCH.PHASE_FIGHTING;
  if (
    lastSeenMatchPhase === GAME_CONFIG.MATCH.PHASE_RESULTS &&
    phase === GAME_CONFIG.MATCH.PHASE_FIGHTING
  ) {
    suppressCombatFxUntil = performance.now() + 700;
    suppressPlayerKnock(700);
  }
  lastSeenMatchPhase = phase;
  setPlayerMatchFighting(phase === GAME_CONFIG.MATCH.PHASE_FIGHTING);
  return phase === GAME_CONFIG.MATCH.PHASE_FIGHTING && performance.now() >= suppressCombatFxUntil;
}

export function bindWorld(room: Room, layers: WorldLayers): void {
  lastSeenMatchPhase = 0;
  suppressCombatFxUntil = 0;
  const callbacks = getStateCallbacks(room);
  const players = callbacks(room.state).players;
  const zombies = callbacks(room.state).zombies;
  const buildings = callbacks(room.state).buildings;
  const consumables = callbacks(room.state).consumables;
  const tanks = callbacks(room.state).tanks;
  if (!players || !zombies || !buildings || !consumables || !tanks) {
    throw new Error("GameState maps are missing");
  }

  const world: WorldBind = {
    room,
    layers,
    callbacks,
    bind: fieldBind(callbacks),
    events: createWorldEvents(room),
    playerViews: new Map(),
    zombieViews: new Map(),
    tankViews: new Map(),
    buildingViews: new Map(),
    consumableViews: new Map(),
    buildingsReady: { value: false },
  };

  listenFields(world.bind, room.state, ["matchPhase"], () => {
    combatFxAllowed(room);
  });
  combatFxAllowed(room);

  bindPlayers(world, players);
  bindZombies(world, zombies);
  bindTanks(world, tanks);
  bindBuildings(world, buildings);
  bindConsumables(world, consumables);
  plantStars(world);
  plantMap(world.layers.earth, world.layers.obstacles);

  forEachMap<PlayerLike>(room.state.players, (player, id) => {
    addPlayer(world, player, id);
  });
  forEachMap<PosLike & { type?: number; hp?: number }>(room.state.zombies, (zombie, id) => {
    addZombie(world, zombie, id);
  });
  forEachMap<TankLike>(room.state.tanks, (tank, id) => {
    addTank(world, tank, id);
  });
  forEachMap<{ type: string; x: number; y: number; hp?: number; level?: number; ownerId?: string }>(
    room.state.buildings,
    (building, id) => {
      addBuilding(world, building, id);
    },
  );
  forEachMap<ConsumableLike>(room.state.consumables, (node, id) => {
    addConsumable(world, node, id);
  });
  world.events.refreshZombieCounts();
  world.buildingsReady.value = true;
  syncCastleUpgradeDots(world);
}

function bindPlayers(world: WorldBind, players: SchemaCollection<PlayerLike>): void {
  const onAdd = (player: PlayerLike, sessionId: string): void => {
    addPlayer(world, player, sessionId);
  };
  players.onAdd(onAdd);
  const raw = world.room.state.players as SchemaCollection<PlayerLike> | undefined;
  if (raw && raw !== players) {
    raw.onAdd?.(onAdd);
  }
  players.onRemove((player, sessionId) => {
    addLog(
      `leave, Name: ${(player as PlayerLike).name ?? "Survivor"}, PlayerId: ${sessionId}, Local: ${sessionId === world.room.sessionId}, Room: ${world.room.roomId}`,
    );
    const view = world.playerViews.get(sessionId);
    if (!view) {
      return;
    }
    destroyPlayerView(view);
    world.playerViews.delete(sessionId);
  });
}

function addPlayer(world: WorldBind, player: PlayerLike, sessionId: string): void {
  if (world.playerViews.has(sessionId)) {
    return;
  }
  const { room, layers, bind, events } = world;
  const view = createPlayerView(sessionId, sessionId === room.sessionId);
  syncPlayerRig(view, player.x, player.y, player.aim ?? 0);
  if (view.local) {
    setPlayerServerPose(view, player.x, player.y);
  }
  applyPlayerLooks(view, player.skinColor, player.shirtColor, player.bodyArmor, player.helmetArmor);
  applyPlayerMech(view, player.mech);
  setPlayerHealthBar(view.hpFill, player.hp ?? 0, player.maxHp ?? GAME_CONFIG.PLAYER.MAX_HP);
  setPlayerShieldBar(view.shieldFill, player.shield ?? 0);
  setPlayerShieldSphere(view.shieldSphere, player.shield ?? 0);
  setPlayerNameTag(view, player.name);
  setPlayerHeldVisual(view, heldVisualId(player.weapon));
  setPlayerDead(view, Boolean(player.isDead));
  setPlayerAway(view, player.isConnected === false);
  let lastHp = player.hp ?? 0;
  let lastShield = player.shield ?? 0;
  let lastDead = Boolean(player.isDead);
  let lastWeapon = player.weapon ?? "pickaxe";
  let lastName = player.name ?? "";
  let lastSword = Boolean(player.swordUnlocked);
  let lastBow = Boolean(player.bowUnlocked);
  let lastHammer = Boolean(player.hammerUnlocked);
  let lastFireball = Boolean(player.fireballUnlocked);
  let lastSpear = Boolean(player.spearUnlocked);
  let lastStaff = Boolean(player.staffUnlocked);
  let lastArmor = Boolean(player.armorUnlocked);
  let lastPotions = player.potions ?? 0;
  let lastSkin = player.skinColor ?? DEFAULT_SKIN_COLOR;
  let lastShirt = player.shirtColor ?? DEFAULT_SHIRT_COLOR;
  let lastBodyArmor = player.bodyArmor ?? "";
  let lastHelmetArmor = player.helmetArmor ?? "";
  events.onPlayerJoin(player, sessionId);
  layers.entities.addChild(view.root);
  world.playerViews.set(sessionId, view);

  listenFields(bind, player, PLAYER_POSE_FIELDS, () => {
    combatFxAllowed(room);
    if (view.local) {
      setPlayerServerPose(view, player.x, player.y, world.layers.fx);
      return;
    }
    syncPlayerRig(view, player.x, player.y, player.aim ?? 0, true, world.layers.fx);
  });
  listenFields(bind, player, PLAYER_VITALS_FIELDS, () => {
    const hp = player.hp ?? 0;
    const shield = player.shield ?? 0;
    setPlayerHealthBar(view.hpFill, hp, player.maxHp ?? GAME_CONFIG.PLAYER.MAX_HP);
    setPlayerShieldBar(view.shieldFill, shield);
    setPlayerShieldSphere(view.shieldSphere, shield);
    const hpLost = Math.max(0, lastHp - hp);
    const shieldLost = Math.max(0, lastShield - shield);
    const revived = lastDead && !player.isDead;
    const showCombatFx = combatFxAllowed(room) && !revived;
    if (showCombatFx && (hpLost > 0 || shieldLost > 0)) {
      playPlayerHurt(view, hpLost + shieldLost);
    }
    if (showCombatFx && sessionId === room.sessionId && (hpLost > 0 || shieldLost > 0) && hp > 0) {
      events.onLocalPlayerDamaged();
      beginNearbyZombieAttacks(view.x, view.y);
    }
    if (sessionId === room.sessionId && shield > lastShield) {
      playLocal(SFX.gemsClaimed);
    }
    if (showCombatFx && hp > lastHp) {
      playPlayerHeal(view, hp - lastHp);
    }
    if (showCombatFx && sessionId === room.sessionId && hp - lastHp >= 10) {
      events.onLocalPlayerHealed();
    }
    lastHp = hp;
    lastShield = shield;
    lastDead = Boolean(player.isDead);
    setPlayerDead(view, Boolean(player.isDead));
    setPlayerAway(view, player.isConnected === false);
    if (view.local && (player.isDead || player.isConnected === false)) {
      syncPlayerRig(view, player.x, player.y, player.aim ?? 0);
      setPlayerServerPose(view, player.x, player.y);
    }
    if (sessionId === room.sessionId) {
      events.onLocalPlayerHud(player, hp);
    }
  });
  listenFields(bind, player, ["name"], () => {
    const nextName = player.name ?? "";
    if (nextName === lastName) {
      return;
    }
    lastName = nextName;
    setPlayerNameTag(view, nextName);
  });
  listenFields(bind, player, ["weapon"], () => {
    const nextWeapon = player.weapon ?? "pickaxe";
    if (nextWeapon === lastWeapon) {
      return;
    }
    lastWeapon = nextWeapon;
    setPlayerHeldVisual(view, heldVisualId(nextWeapon));
  });
  listenFields(bind, player, ["mech"], () => {
    applyPlayerMech(view, player.mech);
  });
  listenFields(bind, player, PLAYER_APPEARANCE_FIELDS, () => {
    const skin = player.skinColor ?? DEFAULT_SKIN_COLOR;
    const shirt = player.shirtColor ?? DEFAULT_SHIRT_COLOR;
    const bodyArmor = player.bodyArmor ?? "";
    const helmetArmor = player.helmetArmor ?? "";
    if (skin === lastSkin && shirt === lastShirt && bodyArmor === lastBodyArmor && helmetArmor === lastHelmetArmor) {
      return;
    }
    lastSkin = skin;
    lastShirt = shirt;
    lastBodyArmor = bodyArmor;
    lastHelmetArmor = helmetArmor;
    applyPlayerLooks(view, skin, shirt, bodyArmor, helmetArmor);
    if (sessionId === room.sessionId) {
      events.onLocalPlayerHud(player, player.hp ?? 0);
    }
  });
  if (sessionId !== room.sessionId) {
    return;
  }
  listenFields(bind, player, PLAYER_HUD_FIELDS, () => {
    events.onLocalPlayerHud(player, player.hp ?? 0);
    if (!lastSword && player.swordUnlocked) {
      events.onShopBuy("beamSaber", sessionId);
    }
    if (!lastBow && player.bowUnlocked) {
      events.onShopBuy("automaticRifle", sessionId);
    }
    if (!lastHammer && player.hammerUnlocked) {
      events.onShopBuy("hammer", sessionId);
    }
    if (!lastFireball && player.fireballUnlocked) {
      events.onShopBuy("bazooka", sessionId);
    }
    if (!lastSpear && player.spearUnlocked) {
      events.onShopBuy("spear", sessionId);
    }
    if (!lastStaff && player.staffUnlocked) {
      events.onShopBuy("sniper", sessionId);
    }
    if (!lastArmor && player.armorUnlocked) {
      events.onShopBuy("armor", sessionId);
    }
    if ((player.potions ?? 0) > lastPotions) {
      events.onShopBuy("potion", sessionId);
    }
    lastSword = Boolean(player.swordUnlocked);
    lastBow = Boolean(player.bowUnlocked);
    lastHammer = Boolean(player.hammerUnlocked);
    lastFireball = Boolean(player.fireballUnlocked);
    lastSpear = Boolean(player.spearUnlocked);
    lastStaff = Boolean(player.staffUnlocked);
    lastArmor = Boolean(player.armorUnlocked);
    lastPotions = player.potions ?? 0;
    syncCastleUpgradeDots(world);
  });
}

function bindZombies(
  world: WorldBind,
  zombies: SchemaCollection<PosLike & { type?: number; hp?: number }>,
): void {
  zombies.onAdd((zombie, id) => {
    addZombie(world, zombie, id);
  });
  zombies.onRemove((zombie, id) => {
    const view = world.zombieViews.get(id);
    if (!view) {
      return;
    }
    world.zombieViews.delete(id);
    world.events.refreshZombieCounts();
    const type = typeof zombie.type === "number" ? zombie.type : view.type;
    playWorld(sfxForZombieDeath(type), view.x, view.y);
    if (view.explodes) {
      if (view.fuseUntil === 0) {
        playBoomerDeath(view);
        return;
      }
      const remain = Math.max(0, view.fuseUntil - performance.now());
      window.setTimeout(() => {
        if (!view.root.destroyed) {
          destroyZombieView(view);
        }
      }, remain + 280);
      return;
    }
    playZombieDeath(view, world.layers.fx);
  });
}

function addZombie(world: WorldBind, zombie: PosLike & { type?: number; hp?: number }, id: string): void {
  if (world.zombieViews.has(id)) {
    return;
  }
  const view = createZombieView(zombie.type ?? 0);
  setZombieViewId(view, id);
  syncZombieRig(view, zombie.x, zombie.y);
  world.layers.entities.addChild(view.root);
  world.zombieViews.set(id, view);
  world.events.refreshZombieCounts();
  let lastHp = zombie.hp ?? 0;

  listenFields(world.bind, zombie, ZOMBIE_POSE_FIELDS, () => {
    syncZombieRig(view, zombie.x, zombie.y, world.layers.fx);
  });
  listenFields(world.bind, zombie, ["hp"], () => {
    const hp = zombie.hp ?? 0;
    if (hp < lastHp) {
      playZombieHurt(view);
    }
    lastHp = hp;
    world.events.refreshZombieCounts();
  });
}

function bindTanks(world: WorldBind, tanks: SchemaCollection<TankLike>): void {
  tanks.onAdd((tank, id) => {
    addTank(world, tank, id);
  });
  tanks.onRemove((_tank, id) => {
    const view = world.tankViews.get(id);
    if (!view) {
      return;
    }
    world.tankViews.delete(id);
    if (combatFxAllowed(world.room)) {
      playWorld(SFX.playerDeath, view.x, view.y);
      playTankDeath(world.layers.fx, view.x, view.y);
    }
    destroyTankView(view);
  });
}

function addTank(world: WorldBind, tank: TankLike, id: string): void {
  if (world.tankViews.has(id)) {
    return;
  }
  const view = createTankView(tank.x, tank.y, tank.aim ?? 0, tank.hp ?? GAME_CONFIG.TANKS.HP);
  world.layers.entities.addChild(view.root);
  world.tankViews.set(id, view);
  let lastHp = tank.hp ?? GAME_CONFIG.TANKS.HP;
  listenFields(world.bind, tank, ["x", "y", "aim"], () => {
    syncTankRig(view, tank.x, tank.y, tank.aim ?? view.aim);
  });
  listenFields(world.bind, tank, ["hp"], () => {
    const hp = tank.hp ?? 0;
    setTankHealthBar(view, hp);
    if (hp < lastHp) {
      playTankHurt(view);
    }
    lastHp = hp;
  });
}

function bindConsumables(world: WorldBind, consumables: SchemaCollection<ConsumableLike>): void {
  consumables.onAdd((node, id) => {
    addConsumable(world, node, id);
  });
  consumables.onRemove((_node, id) => {
    const view = world.consumableViews.get(id);
    if (!view) {
      return;
    }
    destroyConsumableView(view);
    world.consumableViews.delete(id);
  });
}

function addConsumable(world: WorldBind, node: ConsumableLike, id: string): void {
  if (world.consumableViews.has(id)) {
    return;
  }
  const view = createConsumableView(node.kind ?? "shield", node.x, node.y);
  placeConsumableView(view, node.x, node.y, world.layers.decorations);
  setConsumableAvailable(view, node.available !== false);
  world.consumableViews.set(id, view);
  listenFields(world.bind, node, ["available", "x", "y"], () => {
    placeConsumableView(view, node.x, node.y, world.layers.decorations);
    setConsumableAvailable(view, node.available !== false);
  });
}

function plantStars(world: WorldBind): void {
  const stars = new Graphics();
  stars.eventMode = "none";
  for (const star of listStars(world.room.state.mapSeed ?? 0)) {
    stars.circle(star.x, star.y, star.radius).fill({ color: 0xffffff, alpha: star.alpha });
  }
  world.layers.stars.addChild(stars);
}

function bindBuildings(
  world: WorldBind,
  buildings: SchemaCollection<{ type: string; x: number; y: number; hp?: number; level?: number; ownerId?: string }>,
): void {
  buildings.onAdd((building, id) => {
    addBuilding(world, building, id);
  });
  buildings.onRemove((building, id) => {
    if (world.buildingsReady.value && building.type === BuildingType.CASTLE) {
      world.events.onCastleRemoved(building);
    }
    unregisterTowerShooter(id);
    const view = world.buildingViews.get(id);
    if (!view) {
      return;
    }
    view.root.destroy();
    world.buildingViews.delete(id);
  });
}

function addBuilding(
  world: WorldBind,
  building: { type: string; x: number; y: number; hp?: number; level?: number; ownerId?: string },
  id: string,
): void {
  if (world.buildingViews.has(id)) {
    return;
  }
  const level = building.level ?? 1;
  const view = createBuildingView(building.type, building.hp ?? 0, level);
  view.root.position.set(building.x, building.y);
  setPlantDepth(view.root, building.y + GAME_CONFIG.WORLD.GRID_SIZE / 2);
  const layer = buildingWalkableForPlayers(building.type)
    ? world.layers.decorations
    : world.layers.entities;
  layer.addChild(view.root);
  world.buildingViews.set(id, view);
  registerTowerShooter(id, view.shooter, view.weaponBase);
  view.lastHp = building.hp ?? 0;
  view.lastLevel = level;
  if (building.type === BuildingType.CASTLE) {
    syncCastleUpgradeDots(world);
  }
  if (world.buildingsReady.value) {
    world.events.onBuildingPlaced(building);
  }

  listenFields(world.bind, building, BUILDING_POSE_FIELDS, () => {
    view.root.position.set(building.x, building.y);
    setPlantDepth(view.root, building.y + GAME_CONFIG.WORLD.GRID_SIZE / 2);
  });
  listenFields(world.bind, building, BUILDING_STATS_FIELDS, () => {
    const nextLevel = building.level ?? 1;
    setBuildingAppearance(view, building.type, nextLevel);
    setBuildingHealthBar(
      view.hpFill,
      building.type,
      building.hp ?? 0,
      view.barY,
      nextLevel,
    );
    if (world.buildingsReady.value && nextLevel > view.lastLevel) {
      world.events.onBuildingUpgraded(building);
    }
    view.lastHp = building.hp ?? 0;
    view.lastLevel = nextLevel;
    if (building.type === BuildingType.CASTLE) {
      syncCastleUpgradeDots(world);
    }
  });
}

function syncCastleUpgradeDots(world: WorldBind): void {
  const player = world.room.state.players.get(world.room.sessionId) as PlayerLike | undefined;
  forEachMap(
    world.room.state.buildings,
    (
      building: { type?: string; ownerId?: string; partyId?: string; level?: number },
      id: string,
    ) => {
      const view = world.buildingViews.get(id);
      if (!view || building.type !== BuildingType.CASTLE || !isLocalPartyBuilding(world.room, building)) {
        return;
      }
      const next = nextBuildingLevel(BuildingType.CASTLE, building.level ?? 1);
      const affordable = Boolean(
        next &&
          player &&
          (player.wood ?? 0) >= next.stats.wood &&
          (player.stone ?? 0) >= next.stats.stone &&
          (player.gold ?? 0) >= next.stats.gold,
      );
      setCastleUpgradeDot(view, affordable);
    },
  );
}
