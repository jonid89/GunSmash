export type CostAmounts = {
  wood?: number;
  stone?: number;
  gold?: number;
  gems?: number;
};

const ICONS: Record<keyof CostAmounts, string> = {
  wood: "🪵",
  stone: "🪨",
  gold: "🪙",
  gems: "💎",
};

export function paintCostRow(parent: HTMLElement, costs: CostAmounts): void {
  parent.replaceChildren();
  appendCost(parent, costs.wood, "wood");
  appendCost(parent, costs.stone, "stone");
  appendCost(parent, costs.gold, "gold");
  appendCost(parent, costs.gems, "gems");
}

export function paintCostButton(
  button: HTMLButtonElement,
  label: string,
  costs: CostAmounts,
  options?: { stacked?: boolean },
): void {
  button.replaceChildren();
  button.classList.toggle("cost-stacked", Boolean(options?.stacked));
  const prefix = document.createElement("span");
  prefix.className = "cost-label";
  prefix.textContent = label;
  button.appendChild(prefix);
  const dest = options?.stacked ? document.createElement("span") : button;
  if (options?.stacked) {
    dest.className = "cost-row";
    button.appendChild(dest);
  }
  appendCost(dest, costs.wood, "wood");
  appendCost(dest, costs.stone, "stone");
  appendCost(dest, costs.gold, "gold");
  appendCost(dest, costs.gems, "gems");
}

function appendCost(parent: HTMLElement, amount: number | undefined, kind: keyof CostAmounts): void {
  if (!amount || amount <= 0) {
    return;
  }
  const wrap = document.createElement("span");
  wrap.className = "cost-chip";
  const icon = document.createElement("span");
  icon.className = "cost-icon";
  icon.textContent = ICONS[kind];
  const value = document.createElement("span");
  value.textContent = String(amount);
  wrap.append(icon, value);
  parent.appendChild(wrap);
}
