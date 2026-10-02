import type { Room } from "@colyseus/sdk";
import { GAME_CONFIG, MESSAGE, buildingDisplayName, buildingLevelStats, buildingWalkableForPlayers, isBuildingType } from "@zombs/shared";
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
          fireballUnlocked?: boolean;
          spearUnlocked?: boolean;
          staffUnlocked?: boolean;
          armorUnlocked?: boolean;
          potions?: number;
        }
      | undefined;
    const gold = player?.gold ?? 0;
    const swordUnlocked = Boolean(player?.swordUnlocked);
    const bowUnlocked = Boolean(player?.bowUnlocked);
    const maceUnlocked = Boolean(player?.maceUnlocked);
    const fireballUnlocked = Boolean(player?.fireballUnlocked);
    const spearUnlocked = Boolean(player?.spearUnlocked);
    const staffUnlocked = Boolean(player?.staffUnlocked);
    const armorUnlocked = Boolean(player?.armorUnlocked);
    const potions = player?.potions ?? 0;
    const key = `${gold}|${swordUnlocked}|${bowUnlocked}|${maceUnlocked}|${fireballUnlocked}|${spearUnlocked}|${staffUnlocked}|${armorUnlocked}|${potions}`;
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
        `Cone ${sword.cone}°`,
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
    const fireball = GAME_CONFIG.WEAPONS.fireball;
    addItem(content, {
      id: "fireball",
      name: "Fireball",
      lines: [
        `Damage ${fireball.damage}`,
        `Range ${fireball.range}`,
        `Cooldown ${fireball.cooldown} ms`,
        `AoE ${fireball.aoeRadius}`,
        `Cost ${GAME_CONFIG.SHOP.fireball.gold} gold`,
      ],
      owned: fireballUnlocked,
      gold,
      cost: GAME_CONFIG.SHOP.fireball.gold,
    });
    const spear = GAME_CONFIG.WEAPONS.spear;
    addItem(content, {
      id: "spear",
      name: "Spear",
      lines: [
        `Damage ${spear.damage}`,
        `Range ${spear.range}`,
        `Cooldown ${spear.cooldown} ms`,
        `Cone ${spear.cone}°`,
        `Cost ${GAME_CONFIG.SHOP.spear.gold} gold`,
      ],
      owned: spearUnlocked,
      gold,
      cost: GAME_CONFIG.SHOP.spear.gold,
    });
    const staff = GAME_CONFIG.WEAPONS.staff;
    addItem(content, {
      id: "staff",
      name: "Staff",
      lines: [
        `Damage ${staff.damage}`,
        `Range ${staff.range}`,
        `Cooldown ${staff.cooldown} ms`,
        `Chain ${staff.chainCount}`,
        `Chain range ${staff.chainRange}`,
        `Cost ${GAME_CONFIG.SHOP.staff.gold} gold`,
      ],
      owned: staffUnlocked,
      gold,
      cost: GAME_CONFIG.SHOP.staff.gold,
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
    const potion = GAME_CONFIG.ITEMS.potion;
    addItem(content, {
      id: "potion",
      name: "Healing Potion",
      lines: [
        `Restores ${potion.heal} HP`,
        `Stack ${potions}/${potion.maxStack}`,
        `Cost ${GAME_CONFIG.SHOP.potion.gold} gold`,
      ],
      owned: potions >= potion.maxStack,
      ownedLabel: "Full",
      gold,
      cost: GAME_CONFIG.SHOP.potion.gold,
    });
    for (const [type, def] of Object.entries(GAME_CONFIG.BUILDINGS)) {
      if (!isBuildingType(type) || typeof def !== "object" || def === null || !("levels" in def)) {
        continue;
      }
      const stats = buildingLevelStats(type, 1);
      const lines = [
        `Cost ${stats.wood} wood / ${stats.stone} stone / ${stats.gold} gold`,
        `HP ${stats.maxHp}`,
        `Limit ${def.limit}`,
        "Place from the building hotbar",
      ];
      if (buildingWalkableForPlayers(type)) {
        lines.push("Players walk through; zombies cannot");
      }
      addBuildingInfo(content, buildingDisplayName(type), lines);
    }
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
    id: "bow" | "sword" | "mace" | "fireball" | "spear" | "staff" | "armor" | "potion";
    name: string;
    lines: string[];
    owned: boolean;
    ownedLabel?: string;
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
    buy.textContent = item.ownedLabel ?? "Owned";
    buy.disabled = true;
  } else {
    buy.textContent = `Buy (${item.cost} gold)`;
    buy.disabled = item.gold < item.cost;
  }
  card.append(title, stats, buy);
  content.appendChild(card);
}

function addBuildingInfo(content: HTMLElement, name: string, lines: string[]): void {
  const card = document.createElement("div");
  card.className = "shop-card";
  const title = document.createElement("div");
  title.className = "shop-name";
  title.textContent = name;
  const stats = document.createElement("div");
  stats.className = "shop-stats";
  for (const line of lines) {
    const row = document.createElement("div");
    row.textContent = line;
    stats.appendChild(row);
  }
  card.append(title, stats);
  content.appendChild(card);
}
