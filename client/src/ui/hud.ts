import { BuildingType, DEFAULT_MECH, GAME_CONFIG, buildingDisplayName, isBossZombie, listZombieTypes, sanitizeMechId, zombieDef, zombieStats } from "@gunsmash/shared";
import { PALETTE, toCss } from "../render/palette";
import { drawPilotPortrait } from "../render/visualRegistry";
import { playLocal, SFX } from "../audio";
import { showMatchBanner } from "./tips";

export function setStatus(text: string): void {
  const el = document.getElementById("status");
  if (el) {
    el.textContent = text;
  }
}

export function setInventory(wood: number, stone: number, gold = 0, gems = 0): void {
  const woodEl = document.getElementById("wood");
  const stoneEl = document.getElementById("stone");
  const goldEl = document.getElementById("gold");
  const gemsEl = document.getElementById("gems");
  if (woodEl) {
    woodEl.textContent = String(wood);
  }
  if (stoneEl) {
    stoneEl.textContent = String(stone);
  }
  if (goldEl) {
    goldEl.textContent = String(gold);
  }
  if (gemsEl) {
    gemsEl.textContent = String(gems);
  }
}

let lastShownKills = 0;

export function setKills(kills: number): void {
  const next = Math.max(0, Math.round(kills));
  const el = document.getElementById("kills");
  if (el) {
    el.textContent = String(next);
  }
  if (next > lastShownKills) {
    pulseKillsBox();
  }
  lastShownKills = next;
}

function pulseKillsBox(): void {
  const box = document.getElementById("kills-box");
  if (!(box instanceof HTMLElement)) {
    return;
  }
  box.classList.remove("kill-pulse");
  void box.offsetWidth;
  box.classList.add("kill-pulse");
}

export function setLocalShield(shield: number, maxShield: number = GAME_CONFIG.CONSUMABLES.SHIELD_AMOUNT): void {
  const bar = document.getElementById("shield-bar");
  const fill = document.getElementById("shield-fill");
  const amount = Math.max(0, shield);
  if (bar instanceof HTMLElement) {
    bar.hidden = amount <= 0;
  }
  if (fill) {
    const ratio = Math.min(100, Math.max(0, (amount / Math.max(1, maxShield)) * 100));
    fill.style.width = `${ratio}%`;
  }
}

export function setLocalHp(hp: number, maxHp: number = GAME_CONFIG.PLAYER.MAX_HP): void {
  const label = document.getElementById("hp-label");
  const fill = document.getElementById("hp-fill");
  const max = Math.max(1, maxHp, hp);
  if (label) {
    label.textContent = `${Math.max(0, Math.round(hp))}/${max}`;
  }
  if (fill) {
    const ratio = Math.min(100, Math.max(0, (hp / max) * 100));
    fill.style.width = `${ratio}%`;
    fill.style.background = toCss(ratio > 35 ? PALETTE.status.hpGood : PALETTE.status.hpBad);
  }
}

let lastPortraitKey = "";

export function setHpPortrait(mechId?: string): void {
  const mech = sanitizeMechId(mechId ?? DEFAULT_MECH);
  if (mech === lastPortraitKey) {
    return;
  }
  const portrait = document.getElementById("hp-portrait");
  if (!(portrait instanceof HTMLCanvasElement)) {
    return;
  }
  lastPortraitKey = mech;
  drawPilotPortrait(portrait, 36, mech);
}

export function setZombieCounts(counts: Record<string, number>): void {
  const el = document.getElementById("zombie-counts");
  if (!el) {
    return;
  }
  const labels = listZombieTypes().map(
    (entry) => `${labelZombie(entry.id)}: ${counts[entry.id] ?? 0}`,
  );
  const mid = Math.ceil(labels.length / 2);
  const top = document.createElement("div");
  const bottom = document.createElement("div");
  top.textContent = labels.slice(0, mid).join(" | ");
  bottom.textContent = labels.slice(mid).join(" | ");
  el.replaceChildren(top, bottom);
}

export function countZombies(
  zombies: Iterable<{ type?: number }>,
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const entry of listZombieTypes()) {
    counts[entry.id] = 0;
  }
  for (const zombie of zombies) {
    const id = zombieDef(zombie.type ?? 0).id;
    counts[id] = (counts[id] ?? 0) + 1;
  }
  return counts;
}

const BOSS_HUD_VISIBLE = 4;
const BOSS_HUD_SCROLL_MS = 380;

let bossHudOffset = 0;
let bossHudCount = 0;
let bossHudScrollDir = 0;
let bossHudScrollTimer = 0;

function labelZombie(id: string): string {
  if (!id) {
    return "Unknown";
  }
  const spaced = id.replace(/([a-z])([A-Z])/g, "$1 $2");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function setBossHud(bosses: { id: string; type: number; hp: number }[]): void {
  const root = document.getElementById("boss-hud");
  if (!root) {
    return;
  }
  const living = bosses.filter((boss) => isBossZombie(boss.type) && boss.hp > 0);
  living.sort((a, b) => a.id.localeCompare(b.id));
  if (living.length === 0) {
    stopBossHudScroll();
    bossHudOffset = 0;
    bossHudCount = 0;
    root.replaceChildren();
    root.hidden = true;
    return;
  }
  root.hidden = false;
  const { window: list, prev, next } = ensureBossHudChrome(root);
  const seen = new Set<string>();
  for (const boss of living) {
    seen.add(boss.id);
    let row = list.querySelector<HTMLElement>(`[data-boss-id="${boss.id}"]`);
    if (!row) {
      row = document.createElement("div");
      row.className = "boss-bar";
      row.dataset.bossId = boss.id;
      const fill = document.createElement("div");
      fill.className = "boss-bar-fill";
      const name = document.createElement("div");
      name.className = "boss-bar-name";
      row.append(fill, name);
    }
    list.append(row);
    const fill = row.querySelector<HTMLElement>(".boss-bar-fill");
    const name = row.querySelector<HTMLElement>(".boss-bar-name");
    const maxHp = Math.max(1, zombieStats(boss.type).maxHp);
    const ratio = Math.min(100, Math.max(0, (boss.hp / maxHp) * 100));
    if (fill) {
      fill.style.width = `${ratio}%`;
    }
    if (name) {
      name.textContent = labelZombie(zombieDef(boss.type).id);
    }
  }
  for (const row of [...list.querySelectorAll<HTMLElement>("[data-boss-id]")]) {
    if (!seen.has(row.dataset.bossId ?? "")) {
      row.remove();
    }
  }
  bossHudCount = living.length;
  applyBossHudWindow(list, prev, next);
}

function ensureBossHudChrome(root: HTMLElement): {
  window: HTMLElement;
  prev: HTMLButtonElement;
  next: HTMLButtonElement;
} {
  let list = root.querySelector<HTMLElement>(".boss-hud-window");
  let prev = root.querySelector<HTMLButtonElement>(".boss-hud-arrow[data-dir='-1']");
  let next = root.querySelector<HTMLButtonElement>(".boss-hud-arrow[data-dir='1']");
  if (list && prev && next) {
    return { window: list, prev, next };
  }
  root.replaceChildren();
  prev = document.createElement("button");
  prev.type = "button";
  prev.className = "boss-hud-arrow";
  prev.dataset.dir = "-1";
  prev.setAttribute("aria-label", "Previous bosses");
  prev.textContent = "▲";
  list = document.createElement("div");
  list.className = "boss-hud-window";
  next = document.createElement("button");
  next.type = "button";
  next.className = "boss-hud-arrow";
  next.dataset.dir = "1";
  next.setAttribute("aria-label", "Next bosses");
  next.textContent = "▼";
  bindBossHudArrow(prev, -1);
  bindBossHudArrow(next, 1);
  const arrows = document.createElement("div");
  arrows.className = "boss-hud-arrows";
  arrows.append(prev, next);
  root.append(list, arrows);
  return { window: list, prev, next };
}

function bindBossHudArrow(button: HTMLButtonElement, dir: -1 | 1): void {
  button.addEventListener("pointerenter", () => {
    if (button.disabled || button.hidden) {
      return;
    }
    startBossHudScroll(dir);
  });
  button.addEventListener("pointerleave", () => {
    stopBossHudScroll();
  });
}

function startBossHudScroll(dir: -1 | 1): void {
  bossHudScrollDir = dir;
  stepBossHudScroll();
  if (bossHudScrollTimer !== 0) {
    return;
  }
  bossHudScrollTimer = window.setInterval(stepBossHudScroll, BOSS_HUD_SCROLL_MS);
}

function stopBossHudScroll(): void {
  bossHudScrollDir = 0;
  if (bossHudScrollTimer === 0) {
    return;
  }
  window.clearInterval(bossHudScrollTimer);
  bossHudScrollTimer = 0;
}

function stepBossHudScroll(): void {
  if (bossHudScrollDir === 0) {
    return;
  }
  const maxOffset = Math.max(0, bossHudCount - BOSS_HUD_VISIBLE);
  const next = Math.min(maxOffset, Math.max(0, bossHudOffset + bossHudScrollDir));
  if (next === bossHudOffset) {
    return;
  }
  bossHudOffset = next;
  const root = document.getElementById("boss-hud");
  const list = root?.querySelector<HTMLElement>(".boss-hud-window");
  const prev = root?.querySelector<HTMLButtonElement>(".boss-hud-arrow[data-dir='-1']");
  const nextBtn = root?.querySelector<HTMLButtonElement>(".boss-hud-arrow[data-dir='1']");
  if (list && prev && nextBtn) {
    applyBossHudWindow(list, prev, nextBtn);
  }
}

function applyBossHudWindow(list: HTMLElement, prev: HTMLButtonElement, next: HTMLButtonElement): void {
  const overflow = bossHudCount > BOSS_HUD_VISIBLE;
  const maxOffset = Math.max(0, bossHudCount - BOSS_HUD_VISIBLE);
  bossHudOffset = Math.min(bossHudOffset, maxOffset);
  const rows = [...list.querySelectorAll<HTMLElement>("[data-boss-id]")];
  rows.forEach((row, index) => {
    row.hidden = index < bossHudOffset || index >= bossHudOffset + BOSS_HUD_VISIBLE;
  });
  prev.hidden = !overflow;
  next.hidden = !overflow;
  const arrows = prev.parentElement;
  if (arrows?.classList.contains("boss-hud-arrows")) {
    arrows.hidden = !overflow;
  }
  prev.disabled = !overflow || bossHudOffset <= 0;
  next.disabled = !overflow || bossHudOffset >= maxOffset;
}

export function setBuildSelection(name: string): void {
  const el = document.getElementById("build");
  if (el) {
    el.textContent = name;
  }
}

export function syncHotbar(selectedType: string): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>("#hotbar [data-build]");
  for (const button of buttons) {
    button.classList.toggle("selected", button.dataset.build === selectedType);
  }
}

export function selectBuildingType(
  type: (typeof BuildingType)[keyof typeof BuildingType],
): void {
  setBuildSelection(buildingDisplayName(type));
  syncHotbar(type);
}

export function paintCycleBar(wavePhase: number, phaseEndTime: number): void {
  const fill = document.getElementById("cycle-fill");
  if (!(fill instanceof HTMLElement)) {
    return;
  }
  const duration =
    wavePhase === GAME_CONFIG.WAVES.PHASE_NIGHT
      ? GAME_CONFIG.WAVES.NIGHT_DURATION_MS
      : GAME_CONFIG.WAVES.DAY_DURATION_MS;
  const remaining = Math.max(0, phaseEndTime - Date.now());
  const ratio = Math.min(1, remaining / Math.max(1, duration));
  fill.style.width = `${ratio * 100}%`;
  fill.style.background = toCss(
    wavePhase === GAME_CONFIG.WAVES.PHASE_NIGHT ? PALETTE.accent.nightHud : PALETTE.accent.day,
  );
}

export function setWaveHud(
  waveIndex: number,
  wavePhase: number,
  phaseTimeRemaining: number,
): void {
  const el = document.getElementById("wave");
  if (!el) {
    return;
  }
  const phaseName = wavePhase === GAME_CONFIG.WAVES.PHASE_NIGHT ? "Night" : "Day";
  const seconds = Math.max(0, Math.ceil(phaseTimeRemaining / 1000));
  el.textContent = `Wave ${waveIndex} - ${phaseName} - ${seconds}`;
  maybeShowInviteHint(waveIndex, wavePhase);
}

const INVITE_HINT_MS = 7000;
let inviteHintShown = false;

function maybeShowInviteHint(waveIndex: number, wavePhase: number): void {
  if (inviteHintShown || waveIndex !== 3 || wavePhase !== GAME_CONFIG.WAVES.PHASE_DAY) {
    return;
  }
  const el = document.getElementById("invite-friend-hint");
  if (!(el instanceof HTMLElement)) {
    return;
  }
  inviteHintShown = true;
  el.hidden = false;
  const invite = document.getElementById("invite-copy");
  if (invite instanceof HTMLElement) {
    invite.classList.remove("invite-flash");
    void invite.offsetWidth;
    invite.classList.add("invite-flash");
    window.setTimeout(() => {
      invite.classList.remove("invite-flash");
    }, 2200);
  }
  window.setTimeout(() => {
    el.hidden = true;
  }, INVITE_HINT_MS);
}

type WaveParty = { waveIndex?: number };

type WaveRoom = {
  sessionId: string;
  state: {
    wavePhase?: number;
    phaseEndTime?: number;
    players?: { get: (id: string) => { partyId?: string } | undefined };
    parties?: { get: (id: string) => WaveParty | undefined };
  };
};

export function startMatchHud(room: {
  sessionId: string;
  state: {
    matchPhase?: number;
    matchEndTime?: number;
    winnerSessionId?: string;
    players?: { get: (id: string) => { name?: string } | undefined };
  };
}): () => void {
  let lastPhase = 0;
  const paint = (): void => {
    const phase = room.state.matchPhase ?? GAME_CONFIG.MATCH.PHASE_FIGHTING;
    if (phase !== lastPhase) {
      announceMatchPhase(room, phase, lastPhase);
      lastPhase = phase;
    }
    paintMatchHud(room);
  };
  paint();
  const timer = window.setInterval(paint, 100);
  return () => {
    window.clearInterval(timer);
  };
}

function announceMatchPhase(
  room: {
    sessionId: string;
    state: {
      winnerSessionId?: string;
      players?: { get: (id: string) => { name?: string } | undefined };
    };
  },
  phase: number,
  previous: number,
): void {
  if (phase === GAME_CONFIG.MATCH.PHASE_FIGHTING) {
    if (previous === GAME_CONFIG.MATCH.PHASE_RESULTS) {
      showMatchBanner("FIGHT");
      playLocal(SFX.bossWaveStart);
    }
    return;
  }
  if (phase !== GAME_CONFIG.MATCH.PHASE_RESULTS || previous === 0) {
    return;
  }
  const winnerId = room.state.winnerSessionId?.trim() ?? "";
  if (!winnerId) {
    playLocal(SFX.nightStart);
    return;
  }
  playLocal(winnerId === room.sessionId ? SFX.gemsClaimed : SFX.playerDeath);
}

function paintMatchHud(room: {
  sessionId: string;
  state: {
    matchPhase?: number;
    matchEndTime?: number;
    winnerSessionId?: string;
    players?: { get: (id: string) => { name?: string } | undefined };
  };
}): void {
  const phase = room.state.matchPhase ?? GAME_CONFIG.MATCH.PHASE_FIGHTING;
  const remaining = Math.max(0, (room.state.matchEndTime ?? Date.now()) - Date.now());
  const fighting = phase === GAME_CONFIG.MATCH.PHASE_FIGHTING;
  const duration = fighting ? GAME_CONFIG.MATCH.DURATION_MS : GAME_CONFIG.MATCH.RESULTS_MS;
  const wave = document.getElementById("wave");
  if (wave) {
    wave.textContent = fighting ? formatMatchClock(remaining) : `Results ${Math.max(0, Math.ceil(remaining / 1000))}`;
  }
  const fill = document.getElementById("cycle-fill");
  if (fill instanceof HTMLElement) {
    const ratio = Math.min(1, remaining / Math.max(1, duration));
    fill.style.width = `${ratio * 100}%`;
    fill.style.background = toCss(fighting ? PALETTE.accent.nightHud : PALETTE.accent.gold);
  }
  const result = document.getElementById("match-result");
  const title = document.getElementById("match-result-title");
  const next = document.getElementById("match-next");
  if (!(result instanceof HTMLElement) || !(title instanceof HTMLElement) || !(next instanceof HTMLElement)) {
    return;
  }
  if (fighting) {
    result.hidden = true;
    title.textContent = "";
    next.textContent = "";
    return;
  }
  result.hidden = false;
  title.textContent = matchResultText(room);
  next.textContent = `Next Match starts in: ${Math.max(0, Math.ceil(remaining / 1000))}`;
}

function matchResultText(room: {
  sessionId: string;
  state: {
    winnerSessionId?: string;
    players?: { get: (id: string) => { name?: string } | undefined };
  };
}): string {
  const winnerId = room.state.winnerSessionId?.trim() ?? "";
  if (!winnerId) {
    return "DRAW";
  }
  if (winnerId === room.sessionId) {
    return "YOU WIN";
  }
  return "YOU LOSE";
}

function formatMatchClock(remainingMs: number): string {
  const total = Math.max(0, Math.ceil(remainingMs / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export function startWaveHud(
  room: WaveRoom,
  onPhase?: (wavePhase: number) => void,
): () => void {
  const paint = (): void => {
    const wave = localPartyWave(room);
    const remaining = Math.max(0, (wave.phaseEndTime ?? Date.now()) - Date.now());
    setWaveHud(wave.waveIndex, wave.wavePhase, remaining);
    onPhase?.(wave.wavePhase);
  };
  paint();
  const timer = window.setInterval(paint, 100);
  return () => {
    window.clearInterval(timer);
  };
}

export function localPartyWave(room: WaveRoom): {
  waveIndex: number;
  wavePhase: number;
  phaseEndTime: number;
} {
  const local = room.state.players?.get(room.sessionId);
  const partyId = local?.partyId || room.sessionId;
  const party = room.state.parties?.get(partyId);
  return {
    waveIndex: party?.waveIndex ?? 1,
    wavePhase: room.state.wavePhase ?? 0,
    phaseEndTime: room.state.phaseEndTime ?? Date.now(),
  };
}
