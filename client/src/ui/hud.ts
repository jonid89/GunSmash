import { PHASE_NIGHT } from "@zombs/shared";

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

export function setBuildSelection(name: string): void {
  const el = document.getElementById("build");
  if (el) {
    el.textContent = name;
  }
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
  const phaseName = wavePhase === PHASE_NIGHT ? "Night" : "Day";
  const seconds = Math.max(0, Math.ceil(phaseTimeRemaining / 1000));
  el.textContent = `Wave ${waveIndex} - ${phaseName} - ${seconds}`;
}
