import { timingSafeEqual } from "node:crypto";
import { Room, ServerError } from "@colyseus/core";
import type { Client } from "@colyseus/core";
import { StateView } from "@colyseus/schema";
import {
  DEFAULT_BODY_ARMOR,
  DEFAULT_HELMET_ARMOR,
  DEFAULT_SHIRT_COLOR,
  DEFAULT_SKIN_COLOR,
  CLOSE_KICKED,
  GAME_CONFIG,
  MESSAGE,
  EMOJI_CHAT,
  isChatScope,
  isHeldWeapon,
  sanitizeChatText,
  sanitizeMechId,
  sanitizePartyId,
  sanitizePlayerName,
} from "@gunsmash/shared";
import { parsePlayerInput } from "../sim/input.js";
import { applyCheat } from "../sim/cheats.js";
import { applyShopPurchase, forgetShopCooldown } from "../sim/shop.js";
import { createPacketLimiter } from "../sim/packetRate.js";
import { applyWeaponUpgrade } from "../sim/weaponUpgrade.js";
import { applyAuthenticate, clerkUserIdFor, forgetClerkUser } from "../sim/auth.js";
import { applyLooks } from "../sim/looks.js";
import { applyPartyQuestClaim, ensureParty, forgetPartyIfEmpty } from "../sim/partyQuests.js";
import { rememberPartyQuestClaims } from "../sim/partyQuestRoster.js";
import { flushSaveAccountProgress } from "../sim/progressPersist.js";
import { applyQuestClaim, syncMaxWaveReached, syncPlayTimeSeconds } from "../sim/quests.js";
import { partyHasMembers, pickOpenPlayerSpawn, removePartyBuildings } from "../sim/buildings.js";
import { ensurePlayerBuff, spawnConsumables } from "../sim/consumables.js";
import { applyMechStats } from "../sim/mechStats.js";
import { beginMatch } from "../sim/match.js";
import { setTanksEnabled } from "../sim/tanks.js";
import { createSimContext, stepSimulation } from "../sim/tick.js";
import { beginWavePhase } from "../sim/waves.js";
import { GameState } from "../state/GameState.js";
import { Player } from "../state/Player.js";

export class GameRoom extends Room<{ state: GameState }> {
  maxClients = GAME_CONFIG.WORLD.MAX_PLAYERS;
  private readonly joinedAt = new Map<string, number>();
  private readonly sim = createSimContext();
  private readonly lastEmojiAt = new Map<string, number>();
  private readonly lastChatAt = new Map<string, number>();
  private readonly reconnecting = new Set<string>();
  private readonly reconnectWait = new Map<string, { reject: (reason?: unknown) => void }>();
  private readonly kicked = new Set<string>();
  private readonly left = new Set<string>();
  private readonly clientIps = new Map<string, string>();
  private readonly packets = createPacketLimiter();

  onCreate(): void {
    this.maxClients = GAME_CONFIG.WORLD.MAX_PLAYERS;
    this.setState(new GameState());
    this.state.tanksEnabled = true;
    this.state.mapSeed = (Math.random() * 0xffffffff) >>> 0;
    beginWavePhase(this.state, GAME_CONFIG.WAVES.PHASE_DAY);
    beginMatch(this.state);
    spawnConsumables(this.state);
    this.setSimulationInterval(() => {
      this.sim.gold.connectedIds.clear();
      for (const client of this.clients) {
        this.sim.gold.connectedIds.add(client.sessionId);
      }
      const events = stepSimulation(this.state, this.sim);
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
      for (const attack of events.zombieAttacks) {
        this.broadcast(MESSAGE.ZOMBIE_ATTACK, attack);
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
      const prev = this.sim.inputs.get(client.sessionId);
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
      this.sim.inputs.set(client.sessionId, input);
      if (input.isShooting) {
        this.sim.pendingShots.add(client.sessionId);
      }
      if (input.isMelee) {
        this.sim.pendingMelee.add(client.sessionId);
      }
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

    this.bindMessage(MESSAGE.TOGGLE_TANKS, (client) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) {
        return;
      }
      setTanksEnabled(this.state, this.sim.hash, this.sim.tanks, !this.state.tanksEnabled);
    });

    this.bindMessage(MESSAGE.SET_MECH, (client, message: unknown) => {
      const player = this.state.players.get(client.sessionId);
      if (!player) {
        return;
      }
      const mech =
        typeof message === "object" && message !== null && "mech" in message
          ? (message as { mech?: unknown }).mech
          : message;
      player.mech = sanitizeMechId(typeof mech === "string" ? mech : player.mech);
      applyMechStats(player, false);
    });

    this.bindMessage(MESSAGE.AUTHENTICATE, (client, message: unknown) => {
      void applyAuthenticate(this.state, client.sessionId, message);
    });

    this.bindMessage(MESSAGE.CLAIM_QUEST, (client, message: unknown) => {
      void applyQuestClaim(this.state, client.sessionId, message);
    });

    this.bindMessage(MESSAGE.CLAIM_PARTY_QUEST, (client, message: unknown) => {
      applyPartyQuestClaim(this.state, client.sessionId, message, clerkUserIdFor(client.sessionId));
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

    this.bindMessage(MESSAGE.CHAT, (client, message: unknown) => {
      this.sendChat(client, message);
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

    this.bindMessage(MESSAGE.LEAVE, (client) => {
      this.leavePlayer(client);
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
        this.sim.spawn,
        this.sim.godMode,
        this.sim.fastMove,
        this.sim.hash,
        this.sim.buildings,
        this.sim.tanks,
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
    const player = new Player();
    player.id = client.sessionId;
    player.name = sanitizePlayerName(joinOption(options, "name"));
    player.partyId = resolvePartyId(this.state.players, client.sessionId, joinOption(options, "partyId"));
    player.weapon = "automaticRifle";
    const spawn = pickOpenPlayerSpawn(this.state, this.sim.hash);
    player.x = spawn.x;
    player.y = spawn.y;
    player.aim = 0;
    player.hp = GAME_CONFIG.PLAYER.MAX_HP;
    player.maxHp = GAME_CONFIG.PLAYER.MAX_HP;
    player.wood = 0;
    player.stone = 0;
    player.gold = 0;
    player.gems = 0;
    player.zombiesKilled = 0;
    player.pvpKills = 0;
    player.shield = 0;
    player.lifetimeZombiesKilled = 0;
    player.lifetimeWoodGathered = 0;
    player.lifetimeStoneGathered = 0;
    player.lifetimeTowersBuilt = 0;
    player.lifetimeTowersUpgraded = 0;
    player.lifetimeBossesKilled = 0;
    player.maxWaveReached = 1;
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
    player.swordUnlocked = true;
    player.bowUnlocked = true;
    player.hammerUnlocked = false;
    player.fireballUnlocked = false;
    player.spearUnlocked = false;
    player.staffUnlocked = false;
    player.armorUnlocked = false;
    player.goldArmorUnlocked = false;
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
    player.bodyArmor = DEFAULT_BODY_ARMOR;
    player.helmetArmor = DEFAULT_HELMET_ARMOR;
    player.mech = sanitizeMechId(joinOption(options, "mech"));
    applyMechStats(player, true);
    player.isAuthenticated = false;
    player.isAdmin = false;
    player.isDead = false;
    player.isConnected = true;
    this.state.players.set(client.sessionId, player);
    ensurePlayerBuff(this.state, client.sessionId);
    ensureParty(this.state, player.partyId);
    syncMaxWaveReached(this.state);
    this.joinedAt.set(client.sessionId, Date.now());
    this.sim.hash.upsertPlayer(client.sessionId, player.x, player.y, undefined, player.partyId);
    this.sim.inputs.set(client.sessionId, {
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
    this.sim.weaponCooldowns.set(client.sessionId, 0);
    this.sim.meleeCooldowns.set(client.sessionId, 0);
    this.sim.harvestCooldowns.set(client.sessionId, 0);
    this.sim.potionCooldowns.set(client.sessionId, 0);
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
    if (this.left.has(client.sessionId) || this.kicked.has(client.sessionId)) {
      this.forgetPlayer(client.sessionId);
      return;
    }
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

  private sendChat(client: Client, payload: unknown): void {
    const player = this.state.players.get(client.sessionId);
    if (!player || !player.isConnected) {
      return;
    }
    if (!payload || typeof payload !== "object") {
      return;
    }
    const body = payload as { text?: unknown; scope?: unknown };
    if (!isChatScope(body.scope)) {
      return;
    }
    const text = sanitizeChatText(body.text);
    if (!text) {
      return;
    }
    const now = Date.now();
    if (now - (this.lastChatAt.get(client.sessionId) ?? 0) < GAME_CONFIG.CHAT.cooldownMs) {
      return;
    }
    this.lastChatAt.set(client.sessionId, now);
    const event = {
      sessionId: client.sessionId,
      name: player.name,
      text,
      scope: body.scope,
    };
    if (body.scope === "room") {
      this.broadcast(MESSAGE.CHAT, event);
      return;
    }
    const partyId = player.partyId;
    for (const other of this.clients) {
      const member = this.state.players.get(other.sessionId);
      if (member?.partyId === partyId) {
        other.send(MESSAGE.CHAT, event);
      }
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
    if (!targetPlayer) {
      return;
    }
    let target: Client | undefined;
    for (const entry of this.clients) {
      if (entry.sessionId === targetId) {
        target = entry;
        break;
      }
    }
    const reconnecting = this.reconnecting.has(targetId);
    if (!target && !reconnecting) {
      return;
    }
    console.log("kick", {
      by: admin.sessionId,
      byName: adminPlayer.name,
      target: targetId,
      name: targetPlayer.name,
      reconnecting,
    });
    this.kicked.add(targetId);
    this.reconnectWait.get(targetId)?.reject("kicked");
    if (target) {
      target.send(MESSAGE.KICKED);
      target.leave(CLOSE_KICKED);
      return;
    }
    this.forgetPlayer(targetId);
  }

  private leavePlayer(client: Client): void {
    const sessionId = client.sessionId;
    if (!this.state.players.has(sessionId)) {
      return;
    }
    this.left.add(sessionId);
    this.reconnectWait.get(sessionId)?.reject("left");
    client.leave();
  }

  private async waitForReconnect(client: Client): Promise<void> {
    if (this.kicked.has(client.sessionId) || this.left.has(client.sessionId)) {
      this.forgetPlayer(client.sessionId);
      return;
    }
    if (!this.state.players.has(client.sessionId)) {
      return;
    }
    this.reconnecting.add(client.sessionId);
    this.parkPresence(client.sessionId);
    const wait = this.allowReconnection(client, GAME_CONFIG.WORLD.RECONNECT_SECONDS);
    this.reconnectWait.set(client.sessionId, { reject: (reason?: unknown) => wait.reject(reason) });
    try {
      await wait;
      this.restorePresence(client.sessionId);
      this.attachPrivateView(client);
    } catch {
      // Window expired, kicked, or room disposed. onLeave performs cleanup when this came from onDrop.
    } finally {
      this.reconnectWait.delete(client.sessionId);
    }
  }

  private restorePresence(sessionId: string): void {
    this.reconnecting.delete(sessionId);
    const player = this.state.players.get(sessionId);
    if (!player) {
      return;
    }
    player.isConnected = true;
    ensurePlayerBuff(this.state, sessionId);
    this.sim.hash.upsertPlayer(sessionId, player.x, player.y, undefined, player.partyId);
    this.idlePresence(sessionId);
  }

  private parkPresence(sessionId: string): void {
    const player = this.state.players.get(sessionId);
    if (player) {
      player.isConnected = false;
    }
    this.sim.hash.remove(sessionId);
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
    const previous = this.sim.inputs.get(sessionId);
    this.sim.inputs.set(sessionId, {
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
    const player = this.state.players.get(sessionId);
    const userId = clerkUserIdFor(sessionId);
    rememberPartyQuestClaims(player, userId);
    flushSaveAccountProgress(player, userId);
    const partyId = player?.partyId || sessionId;
    this.kicked.delete(sessionId);
    this.left.delete(sessionId);
    this.reconnecting.delete(sessionId);
    this.reconnectWait.delete(sessionId);
    this.state.players.delete(sessionId);
    this.state.buffs.delete(sessionId);
    this.sim.hash.remove(sessionId);
    this.sim.inputs.delete(sessionId);
    this.sim.pendingShots.delete(sessionId);
    this.sim.pendingMelee.delete(sessionId);
    this.sim.lastHitBy.delete(sessionId);
    this.sim.lastHitWeapon.delete(sessionId);
    this.sim.weaponCooldowns.delete(sessionId);
    this.sim.meleeCooldowns.delete(sessionId);
    this.sim.harvestCooldowns.delete(sessionId);
    this.sim.potionCooldowns.delete(sessionId);
    this.sim.godMode.delete(sessionId);
    this.sim.fastMove.delete(sessionId);
    this.sim.regen.lastHitRemaining.delete(sessionId);
    this.lastEmojiAt.delete(sessionId);
    this.lastChatAt.delete(sessionId);
    this.joinedAt.delete(sessionId);
    this.clientIps.delete(sessionId);
    this.packets.forget(sessionId);
    forgetShopCooldown(sessionId);
    forgetClerkUser(sessionId);
    if (!partyHasMembers(this.state, partyId)) {
      removePartyBuildings(this.state, partyId, this.sim.buildings);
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
