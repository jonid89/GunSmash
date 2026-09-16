export function setStatus(text: string): void {
  const el = document.getElementById("status");
  if (el) {
    el.textContent = text;
  }
}

export function setInventory(wood: number, stone: number): void {
  const woodEl = document.getElementById("wood");
  const stoneEl = document.getElementById("stone");
  if (woodEl) {
    woodEl.textContent = String(wood);
  }
  if (stoneEl) {
    stoneEl.textContent = String(stone);
  }
}

export function setBuildSelection(name: string): void {
  const el = document.getElementById("build");
  if (el) {
    el.textContent = name;
  }
}
