import { BuildingType, GAME_CONFIG } from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { playBuild, playDamage, playUpgrade } from "../audio";
import { countZombies, setInventory, setKills, setLocalHp, setZombieCounts } from "../ui/hud";
import { setBowUnlocked, setSwordUnlocked } from "../ui/buildHotbar";
import { addLog } from "../ui/eventLog";
import { forEachMap, type PlayerLike } from "./schemaMaps";

export function createWorldEvents(room: Room) {
  const refreshZombieCounts = (): void => {
    const list: { type?: number }[] = [];
    forEachMap(room.state.zombies, (zombie: { type?: number }) => {
      list.push(zombie);
    });
    setZombieCounts(countZombies(list));
  };

  return {
    refreshZombieCounts,
    onPlayerJoin(player: PlayerLike, sessionId: string): void {
      if (sessionId === room.sessionId) {
        setInventory(player.wood ?? 0, player.stone ?? 0, player.gold ?? 0);
        setKills(player.zombiesKilled ?? 0);
        setSwordUnlocked(Boolean(player.swordUnlocked));
        setBowUnlocked(Boolean(player.bowUnlocked));
        setLocalHp(player.hp ?? 0, player.maxHp ?? GAME_CONFIG.PLAYER.MAX_HP);
        addLog(`cheats, admin: ${Boolean(player.isAdmin)}`);
      }
      addLog(`join, PlayerId: ${sessionId}, Local: ${sessionId === room.sessionId}`);
    },
    onLocalPlayerDamaged(): void {
      playDamage();
    },
    onLocalPlayerHud(player: PlayerLike, hp: number): void {
      setInventory(player.wood ?? 0, player.stone ?? 0, player.gold ?? 0);
      setKills(player.zombiesKilled ?? 0);
      setSwordUnlocked(Boolean(player.swordUnlocked));
      setBowUnlocked(Boolean(player.bowUnlocked));
      setLocalHp(hp, player.maxHp ?? GAME_CONFIG.PLAYER.MAX_HP);
    },
    onShopBuy(item: string, sessionId: string): void {
      addLog(`shop_buy, Item: ${item}, PlayerId: ${sessionId}`);
    },
    onBuildingPlaced(building: { type?: string; ownerId?: string }): void {
      playBuild();
      if (building.type === BuildingType.STASH) {
        addLog(
          `stash_place, PlayerId: ${building.ownerId ?? ""}, Local: ${building.ownerId === room.sessionId}`,
        );
      }
    },
    onBuildingUpgraded(): void {
      playUpgrade();
    },
    onStashRemoved(building: { ownerId?: string }): void {
      addLog(
        `stash_destroy, PlayerId: ${building.ownerId ?? ""}, Local: ${building.ownerId === room.sessionId}`,
      );
    },
  };
}

export type WorldEvents = ReturnType<typeof createWorldEvents>;
