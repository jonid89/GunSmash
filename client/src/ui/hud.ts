import { BuildingType, GAME_CONFIG, buildingDisplayName, isBossZombie, listZombieTypes, zombieDef, zombieStats } from "@zombs/shared";
import { PALETTE, toCss } from "../render/palette";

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

export function setKills(kills: number): void {
  const el = document.getElementById("kills");
  if (el) {
    el.textContent = String(Math.max(0, Math.round(kills)));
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

export function setZombieCounts(counts: Record<string, number>): void {
  const el = document.getElementById("zombie-counts");
  if (!el) {
    return;
  }
  el.textContent = listZombieTypes()
    .map((entry) => `${labelZombie(entry.id)}: ${counts[entry.id] ?? 0}`)
    .join(" | ");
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
    root.replaceChildren();
    root.hidden = true;
    return;
  }
  root.hidden = false;
  const seen = new Set<string>();
  for (const boss of living) {
    seen.add(boss.id);
    let row = root.querySelector<HTMLElement>(`[data-boss-id="${boss.id}"]`);
    if (!row) {
      row = document.createElement("div");
      row.className = "boss-bar";
      row.dataset.bossId = boss.id;
      const fill = document.createElement("div");
      fill.className = "boss-bar-fill";
      const name = document.createElement("div");
      name.className = "boss-bar-name";
      row.append(fill, name);
      root.append(row);
    }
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
  for (const row of [...root.querySelectorAll<HTMLElement>("[data-boss-id]")]) {
    if (!seen.has(row.dataset.bossId ?? "")) {
      row.remove();
    }
  }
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
}

export function startWaveHud(
  room: { state: { waveIndex?: number; wavePhase?: number; phaseEndTime?: number } },
  onPhase?: (wavePhase: number) => void,
): () => void {
  const paint = (): void => {
    const waveIndex = room.state.waveIndex ?? 1;
    const wavePhase = room.state.wavePhase ?? 0;
    const remaining = Math.max(0, (room.state.phaseEndTime ?? Date.now()) - Date.now());
    setWaveHud(waveIndex, wavePhase, remaining);
    onPhase?.(wavePhase);
  };
  paint();
  const timer = window.setInterval(paint, 100);
  return () => {
    window.clearInterval(timer);
  };
}
