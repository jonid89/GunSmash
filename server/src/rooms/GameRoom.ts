import { timingSafeEqual } from "node:crypto";
import { Room, ServerError } from "@colyseus/core";
import type { Client } from "@colyseus/core";
import { StateView } from "@colyseus/schema";
import {
  DEFAULT_SHIRT_COLOR,
  DEFAULT_SKIN_COLOR,
  CLOSE_KICKED,
  GAME_CONFIG,
  MESSAGE,
  EMOJI_CHAT,
  isHeldWeapon,
  sanitizePartyId,
  sanitizePlayerName,
} from "@zombs/shared";
import { parsePlayerInput } from "../sim/input.js";
import { applyCheat } from "../sim/cheats.js";
import { applyShopPurchase, forgetShopCooldown } from "../sim/shop.js";
import { createPacketLimiter } from "../sim/packetRate.js";
import { applyWeaponUpgrade } from "../sim/weaponUpgrade.js";
import { applyAuthenticate, forgetClerkUser } from "../sim/auth.js";
import { applyLooks } from "../sim/looks.js";
import { applyPartyQuestClaim, ensureParty, forgetPartyIfEmpty } from "../sim/partyQuests.js";
import { applyQuestClaim, syncMaxWaveReached, syncPlayTimeSeconds } from "../sim/quests.js";
import { scatterDecorations } from "../sim/decorations.js";
import { scatterResourceNodes } from "../sim/resources.js";
import { partyHasMembers, removePartyBuildings } from "../sim/buildings.js";
import { SpatialHash } from "../sim/spatialHash.js";
import { stepSimulation } from "../sim/tick.js";
import { beginWavePhase } from "../sim/waves.js";
import { GameState } from "../state/GameState.js";
import { Player } from "../state/Player.js";
import type { StoredInput } from "../types/inputBuffer.js";

export class GameRoom extends Room<{ state: GameState }> {
  maxClients = GAME_CONFIG.WORLD.MAX_PLAYERS;
  private readonly joinedAt = new Map<string, number>();
  private readonly moveIntents = new Map<string, StoredInput>();
  private readonly spawn = { nextZombieId: 0, spawnCooldown: 0, bossesForWave: 0 };
  private readonly weaponCooldowns = new Map<string, number>();
  private readonly meleeCooldowns = new Map<string, number>();
  private readonly zombieAttackCooldowns = new Map<string, number>();
  private readonly harvestCooldowns = new Map<string, number>();
  private readonly potionCooldowns = new Map<string, number>();
  private readonly hash = new SpatialHash();
  private readonly buildings = {
    nextBuildingId: 0,
    removals: [] as { reason: "sold" | "destroyed" }[],
    hash: this.hash,
  };
  private readonly towerCooldowns = new Map<string, number>();
  private readonly godMode = new Set<string>();
  private readonly fastMove = new Set<string>();
  private readonly gold = { accumulator: 0, connectedIds: new Set<string>() };
  private readonly regen = { accumulator: 0, lastHitRemaining: new Map<string, number>() };
  private readonly boomerFuses = new Map<string, number>();
  private readonly lastEmojiAt = new Map<string, number>();
  private readonly reconnecting = new Set<string>();
  private readonly kicked = new Set<string>();
  private readonly clientIps = new Map<string, string>();
  private readonly packets = createPacketLimiter();

  onCreate(): void {
    this.maxClients = GAME_CONFIG.WORLD.MAX_PLAYERS;
    this.setState(new GameState());
    this.state.waveIndex = 1;
    beginWavePhase(this.state, GAME_CONFIG.WAVES.PHASE_DAY);
    scatterResourceNodes(this.state, this.hash);
    scatterDecorations(this.state);
    this.setSimulationInterval(() => {
      this.gold.connectedIds.clear();
      for (const client of this.clients) {
        this.gold.connectedIds.add(client.sessionId);
      }
      const events = stepSimulation(
        this.state,
        this.moveIntents,
        this.spawn,
        this.weaponCooldowns,
        this.meleeCooldowns,
        this.zombieAttackCooldowns,
        this.harvestCooldowns,
        this.potionCooldowns,
        this.buildings,
        this.towerCooldowns,
        this.godMode,
        this.fastMove,
        this.gold,
        this.regen,
        this.hash,
        this.boomerFuses,
      );
      syncPlayTimeSeconds(this.state, this.joinedAt);
      for (const shot of events.playerShots) {
        this.broadcast(MESSAGE.SHOT, shot);
      }
      for (const shot of events.towerShots) {
        this.broadcast(MESSAGE.TOWER_SHOT, shot);
      }
      for (const swing of events.swordSwings) {
        this.broadcast(MESSAGE.SWORD_SWING, swing);
      }
      for (const collect of events.collectVfx) {
        this.broadcast(MESSAGE.COLLECT_VFX, collect);
      }
      for (const puke of events.pukeShots) {
        this.broadcast(MESSAGE.PUKE_SHOT, puke);
      }
      for (const fuse of events.boomerFuses) {
        this.broadcast(MESSAGE.BOOMER_FUSE, fuse);
      }
      for (const boom of events.boomerExplosions) {
        this.broadcast(MESSAGE.BOOMER_EXPLODE, boom);
      }
      for (const partyId of events.baseDestroyed) {
        this.notifyPartyBaseDestroyed(partyId);
      }
      for (const death of events.playerDeaths) {
        this.broadcast(MESSAGE.PLAYER_DEAD, death);
      }
      for (const removal of events.buildingRemovals) {
        this.broadcast(MESSAGE.BUILDING_REMOVED, removal);
      }
    }, GAME_CONFIG.WORLD.TICK_MS);

    this.bindMessage(MESSAGE.INPUT, (client, message: unknown) => {
      if (!this.state.players.has(client.sessionId)) {
        return;
      }
      const input = parsePlayerInput(message);
      if (!input) {
        return;
      }
      const prev = this.moveIntents.get(client.sessionId);
      if (prev) {
        if (!input.buildIntent && prev.buildIntent) {
          input.buildIntent = prev.buildIntent;
        }
        if (!input.sellIntent && prev.sellIntent) {
          input.sellIntent = prev.sellIntent;
        }
        if (!input.upgradeIntent && prev.upgradeIntent) {
          input.upgradeIntent = prev.upgradeIntent;
        }
      }
      this.moveIntents.set(client.sessionId, input);
      const player = this.state.players.get(client.sessionId);
      if (player) {
        player.weapon = heldWeaponFromMessage(message, input.weapon);
      }
    });

    this.bindMessage(MESSAGE.BUY_ITEM, (client, message: unknown) => {
      applyShopPurchase(this.state, client.sessionId, message);
    });

    this.bindMessage(MESSAGE.UPGRADE_WEAPON, (client, message: unknown) => {
      applyWeaponUpgrade(this.state, client.sessionId, message);
    });

    this.bindMessage(MESSAGE.SET_LOOKS, (client, message: unknown) => {
      if (applyLooks(this.state, client.sessionId, message) === "needs_login") {
        client.send(MESSAGE.NEEDS_LOGIN);
      }
    });

    this.bindMessage(MESSAGE.AUTHENTICATE, (client, message: unknown) => {
      void applyAuthenticate(this.state, client.sessionId, message);
    });

    this.bindMessage(MESSAGE.CLAIM_QUEST, (client, message: unknown) => {
      void applyQuestClaim(this.state, client.sessionId, message);
    });

    this.bindMessage(MESSAGE.CLAIM_PARTY_QUEST, (client, message: unknown) => {
      applyPartyQuestClaim(this.state, client.sessionId, message);
    });

    this.bindMessage(MESSAGE.EMOJI, (client, message: unknown) => {
      if (!this.state.players.has(client.sessionId)) {
        return;
      }
      const emoji = parseEmoji(message);
      if (!emoji) {
        return;
      }
      const now = Date.now();
      if (now - (this.lastEmojiAt.get(client.sessionId) ?? 0) < 1200) {
        return;
      }
      this.lastEmojiAt.set(client.sessionId, now);
      this.broadcast(MESSAGE.EMOJI, { sessionId: client.sessionId, emoji });
    });

    this.bindMessage(MESSAGE.AUTH_ADMIN, (client, message: unknown) => {
      const player = this.state.players.get(client.sessionId);
      const secret = parseAuthSecret(message);
      const expected = process.env.ADMIN_SECRET;
      if (!player || !secret || !expected || !secretsEqual(secret, expected)) {
        return;
      }
      player.isAdmin = true;
      client.send(MESSAGE.AUTH_ADMIN_OK);
    });

    this.bindMessage(MESSAGE.KICK, (client, message: unknown) => {
      this.kickPlayer(client, message);
    });

    this.bindMessage(MESSAGE.CHEAT_HEAL, (client) => {
      const player = this.state.players.get(client.sessionId);
      if (!player?.isAdmin) {
        return;
      }
      player.hp = player.maxHp;
    });

    this.bindMessage(MESSAGE.CHEAT, (client, message: unknown) => {
      const wipedOwner = applyCheat(
        this.state,
        client.sessionId,
        message,
        this.spawn,
        this.godMode,
        this.fastMove,
        this.hash,
        this.buildings,
      );
      if (!wipedOwner) {
        return;
      }
      this.notifyPartyBaseDestroyed(wipedOwner);
    });
  }

  onAuth(client: Client, _options: unknown, context: { ip?: string | undefined; headers?: Headers }): boolean {
    const ip = typeof context.ip === "string" && context.ip.trim().length > 0 ? context.ip.trim() : "unknown";
    const origin = context.headers?.get("origin") ?? "";
    let count = 0;
    for (const other of this.clients) {
      if (other.sessionId === client.sessionId) {
        continue;
      }
      if (this.clientIps.get(other.sessionId) === ip) {
        count += 1;
      }
    }
    console.log("onAuth", {
      sessionId: client.sessionId,
      ip,
      origin: origin || "(none)",
      sameIpInRoom: count,
      clients: this.clients.length,
      nodeEnv: process.env.NODE_ENV ?? "(unset)",
    });
    if (count >= 4) {
      console.warn("onAuth reject, too many connections from this IP", ip, "count", count);
      throw new ServerError(403, "too many connections from this IP");
    }
    this.clientIps.set(client.sessionId, ip);
    return true;
  }

  onJoin(client: Client, options?: unknown): void {
    if (this.state.players.has(client.sessionId)) {
      this.restorePresence(client.sessionId);
      this.attachPrivateView(client);
      return;
    }
    const index = this.state.players.size;
    const player = new Player();
    player.id = client.sessionId;
    player.name = sanitizePlayerName(joinOption(options, "name"));
    player.partyId = resolvePartyId(this.state.players, client.sessionId, joinOption(options, "partyId"));
    player.weapon = "pickaxe";
    player.x = GAME_CONFIG.WORLD.MAP.width / 2 + (index % 8) * 48;
    player.y = GAME_CONFIG.WORLD.MAP.height / 2;
    player.aim = 0;
    player.hp = GAME_CONFIG.PLAYER.MAX_HP;
    player.maxHp = GAME_CONFIG.PLAYER.MAX_HP;
    player.wood = 0;
    player.stone = 0;
    player.gold = 0;
    player.gems = 0;
    player.zombiesKilled = 0;
    player.lifetimeZombiesKilled = 0;
    player.lifetimeWoodGathered = 0;
    player.lifetimeStoneGathered = 0;
    player.lifetimeTowersBuilt = 0;
    player.lifetimeTowersUpgraded = 0;
    player.lifetimeBossesKilled = 0;
    player.maxWaveReached = this.state.waveIndex || 1;
    player.playTimeSeconds = 0;
    player.signupBonusReady = 0;
    player.questSignupBonus = 0;
    player.questKillZombies = 0;
    player.questReachWave = 0;
    player.questBuildStructures = 0;
    player.questGatherWood = 0;
    player.questGatherStone = 0;
    player.questUpgradeBuildings = 0;
    player.questPlayTime = 0;
    player.questKillBosses = 0;
    player.partyQuestKillZombies = 0;
    player.partyQuestKillBosses = 0;
    player.partyQuestUpgradeTowers = 0;
    player.partyQuestReachWave = 0;
    player.swordUnlocked = false;
    player.bowUnlocked = false;
    player.hammerUnlocked = false;
    player.fireballUnlocked = false;
    player.spearUnlocked = false;
    player.staffUnlocked = false;
    player.armorUnlocked = false;
    player.potions = 0;
    player.pickaxeLevel = 1;
    player.bowLevel = 1;
    player.swordLevel = 1;
    player.hammerLevel = 1;
    player.fireballLevel = 1;
    player.spearLevel = 1;
    player.staffLevel = 1;
    player.skinColor = DEFAULT_SKIN_COLOR;
    player.shirtColor = DEFAULT_SHIRT_COLOR;
    player.isAuthenticated = false;
    player.isAdmin = false;
    player.isDead = false;
    this.state.players.set(client.sessionId, player);
    ensureParty(this.state, player.partyId);
    syncMaxWaveReached(this.state);
    this.joinedAt.set(client.sessionId, Date.now());
    this.hash.upsertPlayer(client.sessionId, player.x, player.y);
    this.moveIntents.set(client.sessionId, {
      seq: 0,
      moveX: 0,
      moveY: 0,
      aim: 0,
      isShooting: false,
      isHarvesting: false,
      isMelee: false,
      isUsingPotion: false,
      weapon: "pickaxe",
    });
    this.weaponCooldowns.set(client.sessionId, 0);
    this.meleeCooldowns.set(client.sessionId, 0);
    this.harvestCooldowns.set(client.sessionId, 0);
    this.potionCooldowns.set(client.sessionId, 0);
    this.attachPrivateView(client);
  }

  async onDrop(client: Client): Promise<void> {
    await this.waitForReconnect(client);
  }

  async onReconnect(client: Client): Promise<void> {
    this.restorePresence(client.sessionId);
    this.attachPrivateView(client);
  }

  async onLeave(client: Client): Promise<void> {
    if (this.reconnecting.has(client.sessionId)) {
      this.forgetPlayer(client.sessionId);
      return;
    }
    await this.waitForReconnect(client);
    if (!this.state.players.has(client.sessionId)) {
      return;
    }
    if (this.reconnecting.has(client.sessionId)) {
      this.forgetPlayer(client.sessionId);
    }
  }

  private kickPlayer(admin: Client, payload: unknown): void {
    const adminPlayer = this.state.players.get(admin.sessionId);
    if (!adminPlayer?.isAdmin) {
      return;
    }
    const targetId = parseKickSessionId(payload);
    if (!targetId || targetId === admin.sessionId) {
      return;
    }
    const targetPlayer = this.state.players.get(targetId);
    let target: Client | undefined;
    for (const entry of this.clients) {
      if (entry.sessionId === targetId) {
        target = entry;
        break;
      }
    }
    if (!targetPlayer || !target) {
      return;
    }
    console.log("kick", {
      by: admin.sessionId,
      byName: adminPlayer.name,
      target: targetId,
      name: targetPlayer.name,
    });
    this.kicked.add(targetId);
    target.send(MESSAGE.KICKED);
    target.leave(CLOSE_KICKED);
  }

  private async waitForReconnect(client: Client): Promise<void> {
    if (this.kicked.has(client.sessionId)) {
      this.forgetPlayer(client.sessionId);
      return;
    }
    if (!this.state.players.has(client.sessionId)) {
      return;
    }
    this.reconnecting.add(client.sessionId);
    this.idlePresence(client.sessionId);
    try {
      await this.allowReconnection(client, GAME_CONFIG.WORLD.RECONNECT_SECONDS);
      this.restorePresence(client.sessionId);
      this.attachPrivateView(client);
    } catch {
      // Window expired or room disposed. onLeave performs cleanup when this came from onDrop.
    }
  }

  private restorePresence(sessionId: string): void {
    this.reconnecting.delete(sessionId);
    const player = this.state.players.get(sessionId);
    if (!player) {
      return;
    }
    this.hash.upsertPlayer(sessionId, player.x, player.y);
    this.idlePresence(sessionId);
  }

  private bindMessage(type: string, handler: (client: Client, message: unknown) => void): void {
    this.onMessage(type, (client, message: unknown) => {
      if (!this.packets.allow(client.sessionId)) {
        return;
      }
      handler(client, message);
    });
  }

  private attachPrivateView(client: Client): void {
    const player = this.state.players.get(client.sessionId);
    if (!player) {
      return;
    }
    const view = new StateView();
    view.add(player);
    client.view = view;
  }

  private idlePresence(sessionId: string): void {
    const previous = this.moveIntents.get(sessionId);
    this.moveIntents.set(sessionId, {
      seq: previous?.seq ?? 0,
      moveX: 0,
      moveY: 0,
      aim: previous?.aim ?? 0,
      isShooting: false,
      isHarvesting: false,
      isMelee: false,
      isUsingPotion: false,
      weapon: previous?.weapon ?? "pickaxe",
    });
  }

  private forgetPlayer(sessionId: string): void {
    const partyId = this.state.players.get(sessionId)?.partyId || sessionId;
    this.kicked.delete(sessionId);
    this.reconnecting.delete(sessionId);
    this.state.players.delete(sessionId);
    this.hash.remove(sessionId);
    this.moveIntents.delete(sessionId);
    this.weaponCooldowns.delete(sessionId);
    this.meleeCooldowns.delete(sessionId);
    this.harvestCooldowns.delete(sessionId);
    this.potionCooldowns.delete(sessionId);
    this.godMode.delete(sessionId);
    this.fastMove.delete(sessionId);
    this.regen.lastHitRemaining.delete(sessionId);
    this.lastEmojiAt.delete(sessionId);
    this.joinedAt.delete(sessionId);
    this.clientIps.delete(sessionId);
    this.packets.forget(sessionId);
    forgetShopCooldown(sessionId);
    forgetClerkUser(sessionId);
    if (!partyHasMembers(this.state, partyId)) {
      removePartyBuildings(this.state, partyId, this.buildings);
    }
    forgetPartyIfEmpty(this.state, partyId);
  }

  private notifyPartyBaseDestroyed(partyId: string): void {
    for (const client of this.clients) {
      const member = this.state.players.get(client.sessionId);
      if ((member?.partyId || client.sessionId) === partyId) {
        client.send(MESSAGE.BASE_DESTROYED);
      }
    }
  }
}

function heldWeaponFromMessage(message: unknown, fallback: string): string {
  if (message === null || typeof message !== "object" || !("weapon" in message)) {
    return fallback;
  }
  const weapon = (message as { weapon: unknown }).weapon;
  return typeof weapon === "string" && isHeldWeapon(weapon) ? weapon : fallback;
}

function resolvePartyId(
  players: GameState["players"],
  sessionId: string,
  requested: unknown,
): string {
  const partyId = sanitizePartyId(requested);
  if (partyId && partyExists(players, partyId)) {
    return partyId;
  }
  return sessionId;
}

function partyExists(players: GameState["players"], partyId: string): boolean {
  let found = false;
  players.forEach((player) => {
    if (player.partyId === partyId) {
      found = true;
    }
  });
  return found;
}

function joinOption(options: unknown, key: string): unknown {
  if (options === null || typeof options !== "object" || !(key in options)) {
    return undefined;
  }
  return (options as Record<string, unknown>)[key];
}

function parseEmoji(message: unknown): string | undefined {
  let value = "";
  if (typeof message === "string") {
    value = message;
  } else if (message !== null && typeof message === "object" && "emoji" in message && typeof message.emoji === "string") {
    value = message.emoji;
  }
  const emoji = value.trim();
  return (EMOJI_CHAT as readonly string[]).includes(emoji) ? emoji : undefined;
}

function parseKickSessionId(message: unknown): string | undefined {
  if (message === null || typeof message !== "object" || !("sessionId" in message)) {
    return undefined;
  }
  const sessionId = (message as { sessionId: unknown }).sessionId;
  if (typeof sessionId !== "string") {
    return undefined;
  }
  const id = sessionId.trim();
  if (id.length < 2 || id.length > 64) {
    return undefined;
  }
  return id;
}

function parseAuthSecret(message: unknown): string | undefined {
  if (typeof message === "string" && message.length > 0) {
    return message;
  }
  if (
    message !== null &&
    typeof message === "object" &&
    "secret" in message &&
    typeof message.secret === "string" &&
    message.secret.length > 0
  ) {
    return message.secret;
  }
  return undefined;
}

function secretsEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    return false;
  }
  return timingSafeEqual(a, b);
}
