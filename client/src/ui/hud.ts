import { BuildingType, GAME_CONFIG, ZombieType } from "@zombs/shared";

export function setStatus(text: string): void {
  const el = document.getElementById("status");
  if (el) {
    el.textContent = text;
  }
}

export function setInventory(wood: number, stone: number, gold = 0): void {
  const woodEl = document.getElementById("wood");
  const stoneEl = document.getElementById("stone");
  const goldEl = document.getElementById("gold");
  if (woodEl) {
    woodEl.textContent = String(wood);
  }
  if (stoneEl) {
    stoneEl.textContent = String(stone);
  }
  if (goldEl) {
    goldEl.textContent = String(gold);
  }
}

export function setKills(kills: number): void {
  const el = document.getElementById("kills");
  if (el) {
    el.textContent = String(Math.max(0, Math.round(kills)));
  }
}

export function setLocalHp(hp: number): void {
  const label = document.getElementById("hp-label");
  const fill = document.getElementById("hp-fill");
  const max = Math.max(GAME_CONFIG.PLAYER.MAX_HP, hp);
  if (label) {
    label.textContent = `${Math.max(0, Math.round(hp))}/${max}`;
  }
  if (fill) {
    const ratio = Math.min(100, Math.max(0, (hp / max) * 100));
    fill.style.width = `${ratio}%`;
    fill.style.background = ratio > 35 ? "#22c55e" : "#ef4444";
  }
}

export function setZombieCounts(counts: {
  normal: number;
  fast: number;
  tank: number;
}): void {
  const el = document.getElementById("zombie-counts");
  if (!el) {
    return;
  }
  el.textContent = `Normal: ${counts.normal} | Fast: ${counts.fast} | Tank: ${counts.tank}`;
}

export function countZombies(
  zombies: Iterable<{ type?: number }>,
): { normal: number; fast: number; tank: number } {
  let normal = 0;
  let fast = 0;
  let tank = 0;
  for (const zombie of zombies) {
    if (zombie.type === ZombieType.FAST) {
      fast += 1;
    } else if (zombie.type === ZombieType.TANK) {
      tank += 1;
    } else {
      normal += 1;
    }
  }
  return { normal, fast, tank };
}

export function setBuildSelection(name: string): void {
  const el = document.getElementById("build");
  if (el) {
    el.textContent = name;
  }
  syncHotbar(name);
}

export function syncHotbar(selectedName: string): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>("#hotbar [data-build]");
  for (const button of buttons) {
    button.classList.toggle("selected", button.dataset.build === selectedName.toLowerCase());
  }
}

export function selectBuildingType(
  type: (typeof BuildingType)[keyof typeof BuildingType],
): void {
  const names: Record<string, string> = {
    [BuildingType.STASH]: "Stash",
    [BuildingType.WALL]: "Wall",
    [BuildingType.TOWER]: "Tower",
  };
  setBuildSelection(names[type] ?? "Wall");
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
