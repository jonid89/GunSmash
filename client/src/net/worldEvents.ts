import { BuildingType, GAME_CONFIG, isWeaponType } from "@nomadfort/shared";
import type { Room } from "@colyseus/sdk";
import { playLocal, playOwned, SFX } from "../audio";
import { countZombies, setBossHud, setHpPortrait, setInventory, setKills, setLocalHp, setZombieCounts } from "../ui/hud";
import { setBowUnlocked, setFireballUnlocked, setHammerUnlocked, setPotionCount, setSpearUnlocked, setStaffUnlocked, setCastleOwned, setSwordUnlocked, setWeaponLevels } from "../ui/buildHotbar";
import { addLog } from "../ui/eventLog";
import { noteTutorialAction, showKeepUnlocksHint } from "../ui/tutorial";
import { isLocalPartyBuilding, localPartyId } from "./party";
import { forEachMap, type PlayerLike } from "./schemaMaps";

export function createWorldEvents(room: Room) {
  const refreshZombieCounts = (): void => {
    const list: { type?: number }[] = [];
    const bosses: { id: string; type: number; hp: number }[] = [];
    const partyId = localPartyId(room);
    forEachMap(room.state.zombies, (zombie: { type?: number; hp?: number; partyId?: string }, id) => {
      if (partyId && zombie.partyId && zombie.partyId !== partyId) {
        return;
      }
      list.push(zombie);
      bosses.push({ id, type: zombie.type ?? 0, hp: zombie.hp ?? 0 });
    });
    setZombieCounts(countZombies(list));
    setBossHud(bosses);
  };

  const localHasCastle = (): boolean => {
    let found = false;
    forEachMap(room.state.buildings, (building: { type?: string; partyId?: string; ownerId?: string }) => {
      if (building.type === BuildingType.CASTLE && isLocalPartyBuilding(room, building)) {
        found = true;
      }
    });
    return found;
  };

  return {
    refreshZombieCounts,
    onPlayerJoin(player: PlayerLike, sessionId: string): void {
      if (sessionId === room.sessionId) {
        setInventory(player.wood ?? 0, player.stone ?? 0, player.gold ?? 0, player.gems ?? 0);
        setKills(player.zombiesKilled ?? 0);
        setSwordUnlocked(Boolean(player.swordUnlocked));
        setBowUnlocked(Boolean(player.bowUnlocked));
        setHammerUnlocked(Boolean(player.hammerUnlocked));
        setFireballUnlocked(Boolean(player.fireballUnlocked));
        setSpearUnlocked(Boolean(player.spearUnlocked));
        setStaffUnlocked(Boolean(player.staffUnlocked));
        setWeaponLevels({
          pickaxe: player.pickaxeLevel ?? 1,
          bow: player.bowLevel ?? 1,
          sword: player.swordLevel ?? 1,
          hammer: player.hammerLevel ?? 1,
          fireball: player.fireballLevel ?? 1,
          spear: player.spearLevel ?? 1,
          staff: player.staffLevel ?? 1,
        });
        setPotionCount(player.potions ?? 0);
        setCastleOwned(localHasCastle());
        setLocalHp(player.hp ?? 0, player.maxHp ?? GAME_CONFIG.PLAYER.MAX_HP);
        setHpPortrait(player.skinColor, player.shirtColor, player.helmetArmor);
        addLog(`cheats, admin: ${Boolean(player.isAdmin)}`);
      }
      addLog(
        `join, Name: ${player.name ?? "Survivor"}, PlayerId: ${sessionId}, Local: ${sessionId === room.sessionId}, Room: ${room.roomId}, Party: ${player.partyId ?? "none"}`,
      );
    },
    onLocalPlayerDamaged(): void {
      playLocal(SFX.damageReceived);
    },
    onLocalPlayerHealed(): void {
      playLocal(SFX.heal);
    },
    onLocalPlayerHud(player: PlayerLike, hp: number): void {
      setInventory(player.wood ?? 0, player.stone ?? 0, player.gold ?? 0, player.gems ?? 0);
      setKills(player.zombiesKilled ?? 0);
      setSwordUnlocked(Boolean(player.swordUnlocked));
      setBowUnlocked(Boolean(player.bowUnlocked));
      setHammerUnlocked(Boolean(player.hammerUnlocked));
      setFireballUnlocked(Boolean(player.fireballUnlocked));
      setSpearUnlocked(Boolean(player.spearUnlocked));
      setStaffUnlocked(Boolean(player.staffUnlocked));
      setWeaponLevels({
        pickaxe: player.pickaxeLevel ?? 1,
        bow: player.bowLevel ?? 1,
        sword: player.swordLevel ?? 1,
        hammer: player.hammerLevel ?? 1,
        fireball: player.fireballLevel ?? 1,
        spear: player.spearLevel ?? 1,
        staff: player.staffLevel ?? 1,
      });
      setPotionCount(player.potions ?? 0);
      setLocalHp(hp, player.maxHp ?? GAME_CONFIG.PLAYER.MAX_HP);
      setHpPortrait(player.skinColor, player.shirtColor, player.helmetArmor);
    },
    onShopBuy(item: string, sessionId: string): void {
      addLog(`shop_buy, Item: ${item}, PlayerId: ${sessionId}`);
      if (sessionId !== room.sessionId) {
        return;
      }
      if (isWeaponType(item)) {
        playLocal(SFX.weaponUpgrade);
        const local = room.state.players.get(room.sessionId) as { isAuthenticated?: boolean } | undefined;
        if (!local?.isAuthenticated) {
          showKeepUnlocksHint();
        }
      }
    },
    onBuildingPlaced(building: { type?: string; ownerId?: string; partyId?: string; x?: number; y?: number }): void {
      if (isLocalPartyBuilding(room, building)) {
        noteTutorialAction("build");
      }
      playOwned(SFX.buildingPlace, building.ownerId, room.sessionId, building.x ?? 0, building.y ?? 0);
      if (building.type === BuildingType.CASTLE) {
        if (isLocalPartyBuilding(room, building)) {
          setCastleOwned(true);
        }
        addLog(
          `castle_place, PlayerId: ${building.ownerId ?? ""}, Party: ${building.partyId ?? "none"}, Local: ${isLocalPartyBuilding(room, building)}`,
        );
      }
    },
    onBuildingUpgraded(building: { ownerId?: string; x?: number; y?: number }): void {
      playOwned(SFX.buildingUpgrade, building.ownerId, room.sessionId, building.x ?? 0, building.y ?? 0);
    },
    onCastleRemoved(building: { ownerId?: string; partyId?: string }): void {
      if (isLocalPartyBuilding(room, building)) {
        setCastleOwned(false);
      }
      addLog(
        `castle_destroy, PlayerId: ${building.ownerId ?? ""}, Party: ${building.partyId ?? "none"}, Local: ${isLocalPartyBuilding(room, building)}`,
      );
    },
  };
}

export type WorldEvents = ReturnType<typeof createWorldEvents>;
