import type { Container, Sprite } from "pixi.js";
import type { Room } from "@colyseus/sdk";
import { BuildingType, DEFAULT_SHIRT_COLOR, DEFAULT_SKIN_COLOR, GAME_CONFIG, ResourceType, heldVisualId, nextBuildingLevel } from "@zombs/shared";
import { getStateCallbacks } from "./colyseus";
import { addLog } from "../ui/eventLog";
import { isLocalPartyBuilding } from "./party";
import { forEachMap, listenFields, type PlayerLike, type PosLike } from "./schemaMaps";
import { createWorldEvents } from "./worldEvents";
import { applyPlayerLooks, createPlayerView, destroyPlayerView, playPlayerHurt, setPlayerDead, setPlayerHealthBar, setPlayerHeldVisual, setPlayerNameTag, syncPlayerRig, type PlayerView } from "../render/views/PlayerView";
import { beginNearbyZombieAttacks, createZombieView, destroyZombieView, playBoomerDeath, playZombieDeath, playZombieHurt, setZombieViewId, syncZombieRig, type ZombieView } from "../render/views/ZombieView";
import { createBuildingView, setBuildingAppearance, setBuildingHealthBar, setCastleUpgradeDot, unregisterTowerShooter, type BuildingView } from "../render/views/BuildingView";
import { setPlantDepth } from "../render/depth";
import { createResourceView, createDecorationView } from "../render/views/ResourceView";

export function bindWorld(
  room: Room,
  layers: { entities: Container; decorations: Container; fx: Container },
): void {
  const events = createWorldEvents(room);
  const playerViews = new Map<string, PlayerView>();
  const zombieViews = new Map<string, ZombieView>();
  const resourceViews = new Map<string, Sprite>();
  const buildingViews = new Map<string, BuildingView>();
  const decorationViews = new Map<string, Sprite>();
  const callbacks = getStateCallbacks(room);
  const players = callbacks(room.state).players;
  const zombies = callbacks(room.state).zombies;
  const resources = callbacks(room.state).resources;
  const buildings = callbacks(room.state).buildings;
  const decorations = callbacks(room.state).decorations;
  if (!players || !zombies || !resources || !buildings || !decorations) {
    throw new Error("GameState maps are missing");
  }

  const addPlayer = (player: PlayerLike, sessionId: string): void => {
    if (playerViews.has(sessionId)) {
      return;
    }
    const view = createPlayerView(sessionId, sessionId === room.sessionId);
    syncPlayerRig(view, player.x, player.y, player.aim ?? 0);
    applyPlayerLooks(view, player.skinColor, player.shirtColor);
    setPlayerHealthBar(view.hpFill, player.hp ?? 0, player.maxHp ?? GAME_CONFIG.PLAYER.MAX_HP);
    setPlayerNameTag(view, player.name);
    setPlayerHeldVisual(view, heldVisualId(player.weapon));
    setPlayerDead(view, Boolean(player.isDead));
    let lastHp = player.hp ?? 0;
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
    events.onPlayerJoin(player, sessionId);
    layers.entities.addChild(view.root);
    playerViews.set(sessionId, view);

    listenFields(callbacks, player, ["x", "y", "aim"], () => {
      syncPlayerRig(view, player.x, player.y, player.aim ?? 0);
    });
    listenFields(callbacks, player, ["hp", "maxHp", "isDead"], () => {
      const hp = player.hp ?? 0;
      setPlayerHealthBar(view.hpFill, hp, player.maxHp ?? GAME_CONFIG.PLAYER.MAX_HP);
      if (hp < lastHp) {
        playPlayerHurt(view, lastHp - hp);
      }
      if (sessionId === room.sessionId && hp < lastHp && hp > 0) {
        events.onLocalPlayerDamaged();
        beginNearbyZombieAttacks(view.x, view.y);
      }
      lastHp = hp;
      setPlayerDead(view, Boolean(player.isDead));
      if (sessionId === room.sessionId) {
        events.onLocalPlayerHud(player, hp);
      }
    });
    listenFields(callbacks, player, ["name"], () => {
      const nextName = player.name ?? "";
      if (nextName === lastName) {
        return;
      }
      lastName = nextName;
      setPlayerNameTag(view, nextName);
    });
    listenFields(callbacks, player, ["weapon"], () => {
      const nextWeapon = player.weapon ?? "pickaxe";
      if (nextWeapon === lastWeapon) {
        return;
      }
      lastWeapon = nextWeapon;
      setPlayerHeldVisual(view, heldVisualId(nextWeapon));
    });
    listenFields(callbacks, player, ["skinColor", "shirtColor"], () => {
      const skin = player.skinColor ?? DEFAULT_SKIN_COLOR;
      const shirt = player.shirtColor ?? DEFAULT_SHIRT_COLOR;
      if (skin === lastSkin && shirt === lastShirt) {
        return;
      }
      lastSkin = skin;
      lastShirt = shirt;
      applyPlayerLooks(view, skin, shirt);
      if (sessionId === room.sessionId) {
        events.onLocalPlayerHud(player, player.hp ?? 0);
      }
    });
    if (sessionId === room.sessionId) {
      listenFields(
        callbacks,
        player,
        [
          "wood",
          "stone",
          "gold",
          "gems",
          "zombiesKilled",
          "potions",
          "swordUnlocked",
          "bowUnlocked",
          "hammerUnlocked",
          "fireballUnlocked",
          "spearUnlocked",
          "staffUnlocked",
          "armorUnlocked",
          "pickaxeLevel",
          "bowLevel",
          "swordLevel",
          "hammerLevel",
          "fireballLevel",
          "spearLevel",
          "staffLevel",
        ],
        () => {
          events.onLocalPlayerHud(player, player.hp ?? 0);
          if (!lastSword && player.swordUnlocked) {
            events.onShopBuy("sword", sessionId);
          }
          if (!lastBow && player.bowUnlocked) {
            events.onShopBuy("bow", sessionId);
          }
          if (!lastHammer && player.hammerUnlocked) {
            events.onShopBuy("hammer", sessionId);
          }
          if (!lastFireball && player.fireballUnlocked) {
            events.onShopBuy("fireball", sessionId);
          }
          if (!lastSpear && player.spearUnlocked) {
            events.onShopBuy("spear", sessionId);
          }
          if (!lastStaff && player.staffUnlocked) {
            events.onShopBuy("staff", sessionId);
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
          syncCastleUpgradeDots();
        },
      );
    }
  };

  const syncCastleUpgradeDots = (): void => {
    const player = room.state.players.get(room.sessionId) as PlayerLike | undefined;
    forEachMap(
      room.state.buildings,
      (
        building: { type?: string; ownerId?: string; partyId?: string; level?: number },
        id: string,
      ) => {
        const view = buildingViews.get(id);
        if (!view || building.type !== BuildingType.STASH || !isLocalPartyBuilding(room, building)) {
          return;
        }
        const next = nextBuildingLevel(BuildingType.STASH, building.level ?? 1);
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
  };

  players.onAdd(addPlayer);
  players.onRemove((player, sessionId) => {
    addLog(
      `leave, Name: ${(player as PlayerLike).name ?? "Survivor"}, PlayerId: ${sessionId}, Local: ${sessionId === room.sessionId}, Room: ${room.roomId}`,
    );
    const view = playerViews.get(sessionId);
    if (!view) {
      return;
    }
    destroyPlayerView(view);
    playerViews.delete(sessionId);
  });

  const addZombie = (zombie: PosLike & { type?: number; hp?: number }, id: string): void => {
    if (zombieViews.has(id)) {
      return;
    }
    const view = createZombieView(zombie.type ?? 0);
    setZombieViewId(view, id);
    syncZombieRig(view, zombie.x, zombie.y);
    layers.entities.addChild(view.root);
    zombieViews.set(id, view);
    events.refreshZombieCounts();
    let lastHp = zombie.hp ?? 0;

    listenFields(callbacks, zombie, ["x", "y"], () => {
      syncZombieRig(view, zombie.x, zombie.y);
    });
    listenFields(callbacks, zombie, ["hp"], () => {
      const hp = zombie.hp ?? 0;
      if (hp < lastHp) {
        playZombieHurt(view);
      }
      lastHp = hp;
      events.refreshZombieCounts();
    });
  };

  zombies.onAdd(addZombie);
  zombies.onRemove((_zombie, id) => {
    const view = zombieViews.get(id);
    if (!view) {
      return;
    }
    zombieViews.delete(id);
    events.refreshZombieCounts();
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
    playZombieDeath(view, layers.fx);
  });

  const addResource = (node: { type: string; x: number; y: number }, id: string): void => {
    if (resourceViews.has(id)) {
      return;
    }
    const view = createResourceView(node.type);
    if (node.type === ResourceType.WOOD) {
      view.position.set(node.x, node.y);
      setPlantDepth(view, node.y + view.height / 2);
    } else {
      const ground = GAME_CONFIG.RESOURCES.ROCK_SIZE / 2;
      view.position.set(node.x, node.y + ground - view.height / 2);
      setPlantDepth(view, node.y + ground);
    }
    layers.entities.addChild(view);
    resourceViews.set(id, view);
  };

  resources.onAdd(addResource);
  resources.onRemove((_node, id) => {
    const view = resourceViews.get(id);
    if (!view) {
      return;
    }
    view.destroy();
    resourceViews.delete(id);
  });

  const addDecoration = (deco: { visualId?: string; x: number; y: number }, id: string): void => {
    if (decorationViews.has(id)) {
      return;
    }
    const view = createDecorationView(deco.visualId ?? "grass_deco");
    view.position.set(deco.x, deco.y);
    layers.decorations.addChild(view);
    decorationViews.set(id, view);
  };

  decorations.onAdd(addDecoration);
  decorations.onRemove((_deco, id) => {
    const view = decorationViews.get(id);
    if (!view) {
      return;
    }
    view.destroy();
    decorationViews.delete(id);
  });

  let buildingsReady = false;
  const addBuilding = (
    building: { type: string; x: number; y: number; hp?: number; level?: number; ownerId?: string },
    id: string,
  ): void => {
    if (buildingViews.has(id)) {
      return;
    }
    const level = building.level ?? 1;
    const view = createBuildingView(building.type, building.hp ?? 0, level);
    view.root.position.set(building.x, building.y);
    setPlantDepth(view.root, building.y + GAME_CONFIG.WORLD.GRID_SIZE / 2);
    layers.entities.addChild(view.root);
    buildingViews.set(id, view);
    view.lastHp = building.hp ?? 0;
    view.lastLevel = level;
    if (building.type === BuildingType.STASH) {
      syncCastleUpgradeDots();
    }
    if (buildingsReady) {
      events.onBuildingPlaced(building);
    }

    listenFields(callbacks, building, ["x", "y"], () => {
      view.root.position.set(building.x, building.y);
      setPlantDepth(view.root, building.y + GAME_CONFIG.WORLD.GRID_SIZE / 2);
    });
    listenFields(callbacks, building, ["hp", "level"], () => {
      const nextLevel = building.level ?? 1;
      setBuildingAppearance(view, building.type, nextLevel);
      setBuildingHealthBar(
        view.hpFill,
        building.type,
        building.hp ?? 0,
        view.barY,
        nextLevel,
      );
      if (buildingsReady && nextLevel > view.lastLevel) {
        events.onBuildingUpgraded();
      }
      view.lastHp = building.hp ?? 0;
      view.lastLevel = nextLevel;
      if (building.type === BuildingType.STASH) {
        syncCastleUpgradeDots();
      }
    });
  };

  buildings.onAdd(addBuilding);
  buildings.onRemove((building: { type?: string; ownerId?: string }, id) => {
    if (buildingsReady && building.type === BuildingType.STASH) {
      events.onStashRemoved(building);
    }
    unregisterTowerShooter(id);
    const view = buildingViews.get(id);
    if (!view) {
      return;
    }
    view.root.destroy();
    buildingViews.delete(id);
  });

  forEachMap(room.state.players, addPlayer);
  forEachMap(room.state.zombies, addZombie);
  forEachMap(room.state.resources, addResource);
  forEachMap(room.state.decorations, addDecoration);
  forEachMap(room.state.buildings, addBuilding);
  events.refreshZombieCounts();
  buildingsReady = true;
  syncCastleUpgradeDots();
}
