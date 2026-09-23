import type { Room } from "@colyseus/sdk";
import { GAME_CONFIG, MESSAGE } from "@zombs/shared";
import { getStateCallbacks } from "../net/colyseus";
import { syncDockButtons } from "./dock";

export function startShop(room: Room): () => void {
  const toggle = document.getElementById("shop-toggle");
  const panel = document.getElementById("shop");
  const close = document.getElementById("shop-close");
  const content = document.getElementById("shop-content");
  if (
    !(toggle instanceof HTMLButtonElement) ||
    !(panel instanceof HTMLElement) ||
    !(content instanceof HTMLElement)
  ) {
    return () => {};
  }

  let lastShopKey = "";

  const render = (): void => {
    if (!panel.classList.contains("open")) {
      return;
    }
    const player = room.state.players?.get(room.sessionId) as
      | {
          gold?: number;
          swordUnlocked?: boolean;
          bowUnlocked?: boolean;
          maceUnlocked?: boolean;
          bombUnlocked?: boolean;
          armorUnlocked?: boolean;
        }
      | undefined;
    const gold = player?.gold ?? 0;
    const swordUnlocked = Boolean(player?.swordUnlocked);
    const bowUnlocked = Boolean(player?.bowUnlocked);
    const maceUnlocked = Boolean(player?.maceUnlocked);
    const bombUnlocked = Boolean(player?.bombUnlocked);
    const armorUnlocked = Boolean(player?.armorUnlocked);
    const key = `${gold}|${swordUnlocked}|${bowUnlocked}|${maceUnlocked}|${bombUnlocked}|${armorUnlocked}`;
    if (key === lastShopKey) {
      return;
    }
    lastShopKey = key;
    content.replaceChildren();
    const bow = GAME_CONFIG.WEAPONS.bow;
    addItem(content, {
      id: "bow",
      name: "Bow",
      lines: [
        `Damage ${bow.damage}`,
        `Range ${bow.range}`,
        `Cooldown ${bow.cooldown} ms`,
        `Cost ${GAME_CONFIG.SHOP.bow.gold} gold`,
      ],
      owned: bowUnlocked,
      gold,
      cost: GAME_CONFIG.SHOP.bow.gold,
    });
    const sword = GAME_CONFIG.WEAPONS.sword;
    addItem(content, {
      id: "sword",
      name: "Sword",
      lines: [
        `Damage ${sword.damage}`,
        `Range ${sword.range}`,
        `Cooldown ${sword.cooldown} ms`,
        `Cone ${(sword.cone * (2 * 180 / Math.PI)).toFixed(0)}°`,
        `Cost ${GAME_CONFIG.SHOP.sword.gold} gold`,
      ],
      owned: swordUnlocked,
      gold,
      cost: GAME_CONFIG.SHOP.sword.gold,
    });
    const mace = GAME_CONFIG.WEAPONS.mace;
    addItem(content, {
      id: "mace",
      name: "Mace",
      lines: [
        `Damage ${mace.damage}`,
        `Range ${mace.range}`,
        `Cooldown ${mace.cooldown} ms`,
        `Knockback ${mace.knockback}`,
        `Cost ${GAME_CONFIG.SHOP.mace.gold} gold`,
      ],
      owned: maceUnlocked,
      gold,
      cost: GAME_CONFIG.SHOP.mace.gold,
    });
    const bomb = GAME_CONFIG.WEAPONS.bomb;
    addItem(content, {
      id: "bomb",
      name: "Bomb",
      lines: [
        `Damage ${bomb.damage}`,
        `Range ${bomb.range}`,
        `Cooldown ${bomb.cooldown} ms`,
        `AoE ${bomb.aoeRadius}`,
        `Cost ${GAME_CONFIG.SHOP.bomb.gold} gold`,
      ],
      owned: bombUnlocked,
      gold,
      cost: GAME_CONFIG.SHOP.bomb.gold,
    });
    addItem(content, {
      id: "armor",
      name: "Armor",
      lines: [
        `+${GAME_CONFIG.SHOP.armor.maxHp} max HP`,
        "Heals you by the same amount.",
        `Cost ${GAME_CONFIG.SHOP.armor.gold} gold`,
      ],
      owned: armorUnlocked,
      gold,
      cost: GAME_CONFIG.SHOP.armor.gold,
    });
  };

  const setOpen = (next: boolean): void => {
    if (next) {
      document.getElementById("library")?.classList.remove("open");
    }
    panel.classList.toggle("open", next);
    toggle.setAttribute("aria-expanded", String(next));
    syncDockButtons();
    if (next) {
      lastShopKey = "";
      render();
    }
  };

  const onToggle = (): void => {
    setOpen(!panel.classList.contains("open"));
  };
  const onClose = (): void => {
    setOpen(false);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.code === "Escape" && panel.classList.contains("open")) {
      setOpen(false);
    }
  };

  const player = room.state.players?.get(room.sessionId);
  const callbacks = getStateCallbacks(room);
  if (player) {
    callbacks(player).onChange(render);
  }

  const onBuy = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) {
      return;
    }
    const button = target.closest(".shop-buy");
    if (!(button instanceof HTMLButtonElement) || button.disabled) {
      return;
    }
    const item = button.dataset.item;
    if (!item) {
      return;
    }
    room.send(MESSAGE.BUY_ITEM, { item });
  };

  toggle.addEventListener("click", onToggle);
  close?.addEventListener("click", onClose);
  content.addEventListener("click", onBuy);
  window.addEventListener("keydown", onKey);

  return () => {
    toggle.removeEventListener("click", onToggle);
    close?.removeEventListener("click", onClose);
    content.removeEventListener("click", onBuy);
    window.removeEventListener("keydown", onKey);
  };
}

function addItem(
  content: HTMLElement,
  item: {
    id: "bow" | "sword" | "mace" | "bomb" | "armor";
    name: string;
    lines: string[];
    owned: boolean;
    gold: number;
    cost: number;
  },
): void {
  const card = document.createElement("div");
  card.className = "shop-card";
  const title = document.createElement("div");
  title.className = "shop-name";
  title.textContent = item.name;
  const stats = document.createElement("div");
  stats.className = "shop-stats";
  for (const line of item.lines) {
    const row = document.createElement("div");
    row.textContent = line;
    stats.appendChild(row);
  }
  const buy = document.createElement("button");
  buy.type = "button";
  buy.className = "shop-buy";
  buy.dataset.item = item.id;
  if (item.owned) {
    buy.textContent = "Owned";
    buy.disabled = true;
  } else {
    buy.textContent = `Buy (${item.cost} gold)`;
    buy.disabled = item.gold < item.cost;
  }
  card.append(title, stats, buy);
  content.appendChild(card);
}
