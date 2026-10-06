import type { Room } from "@colyseus/sdk";
import {
  GAME_CONFIG,
  MESSAGE,
  isWeaponType,
  shopGemsCost,
  shopGoldCost,
  shopGrants,
  type ShopItemId,
} from "@zombs/shared";
import { getStateCallbacks } from "../net/colyseus";
import { drawAtlasFrame, drawFireballIcon, lookupWeaponVisual } from "../render/visualRegistry";
import { closeOtherDockPanels, syncDockButtons } from "./dock";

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
          gems?: number;
          wood?: number;
          stone?: number;
          swordUnlocked?: boolean;
          bowUnlocked?: boolean;
          hammerUnlocked?: boolean;
          fireballUnlocked?: boolean;
          spearUnlocked?: boolean;
          staffUnlocked?: boolean;
          armorUnlocked?: boolean;
          potions?: number;
        }
      | undefined;
    const gold = player?.gold ?? 0;
    const gems = player?.gems ?? 0;
    const wood = player?.wood ?? 0;
    const stone = player?.stone ?? 0;
    const swordUnlocked = Boolean(player?.swordUnlocked);
    const bowUnlocked = Boolean(player?.bowUnlocked);
    const hammerUnlocked = Boolean(player?.hammerUnlocked);
    const fireballUnlocked = Boolean(player?.fireballUnlocked);
    const spearUnlocked = Boolean(player?.spearUnlocked);
    const staffUnlocked = Boolean(player?.staffUnlocked);
    const armorUnlocked = Boolean(player?.armorUnlocked);
    const potions = player?.potions ?? 0;
    const key = `${gold}|${gems}|${wood}|${stone}|${swordUnlocked}|${bowUnlocked}|${hammerUnlocked}|${fireballUnlocked}|${spearUnlocked}|${staffUnlocked}|${armorUnlocked}|${potions}`;
    if (key === lastShopKey) {
      return;
    }
    lastShopKey = key;
    content.replaceChildren();
    const bow = GAME_CONFIG.WEAPONS.bow;
    addItem(content, {
      id: "bow",
      name: "Bow",
      lines: weaponLines(bow, "bow"),
      owned: bowUnlocked,
      gold,
      gems,
    });
    const sword = GAME_CONFIG.WEAPONS.sword;
    addItem(content, {
      id: "sword",
      name: "Sword",
      lines: weaponLines(sword, "sword", [`Cone ${sword.cone}°`]),
      owned: swordUnlocked,
      gold,
      gems,
    });
    const hammer = GAME_CONFIG.WEAPONS.hammer;
    addItem(content, {
      id: "hammer",
      name: "Hammer",
      lines: weaponLines(hammer, "hammer", [`Knockback ${hammer.knockback}`]),
      owned: hammerUnlocked,
      gold,
      gems,
    });
    const fireball = GAME_CONFIG.WEAPONS.fireball;
    addItem(content, {
      id: "fireball",
      name: "Fireball",
      lines: weaponLines(fireball, "fireball", [`AoE ${fireball.aoeRadius}`]),
      owned: fireballUnlocked,
      gold,
      gems,
    });
    const spear = GAME_CONFIG.WEAPONS.spear;
    addItem(content, {
      id: "spear",
      name: "Spear",
      lines: weaponLines(spear, "spear", [`Cone ${spear.cone}°`]),
      owned: spearUnlocked,
      gold,
      gems,
    });
    const staff = GAME_CONFIG.WEAPONS.staff;
    addItem(content, {
      id: "staff",
      name: "Staff",
      lines: weaponLines(staff, "staff", [`Chain ${staff.chainCount}`, `Chain range ${staff.chainRange}`]),
      owned: staffUnlocked,
      gold,
      gems,
    });
    addItem(content, {
      id: "armor",
      name: "Armor",
      lines: [`+${GAME_CONFIG.SHOP.armor.maxHp} max HP`, "Heals you by the same amount.", costLine("armor")],
      owned: armorUnlocked,
      gold,
      gems,
    });
    const potion = GAME_CONFIG.ITEMS.potion;
    addItem(content, {
      id: "potion",
      name: "Healing Potion",
      lines: [`Restores ${potion.heal} HP`, `Stack ${potions}/${potion.maxStack}`, costLine("potion")],
      owned: potions >= potion.maxStack,
      ownedLabel: "Full",
      gold,
      gems,
    });
    addItem(content, {
      id: "woodbundle",
      name: "Wood Bundle",
      lines: [`+${shopGrants("woodbundle").wood} wood`, costLine("woodbundle")],
      owned: false,
      gold,
      gems,
    });
    addItem(content, {
      id: "stonebundle",
      name: "Stone Bundle",
      lines: [`+${shopGrants("stonebundle").stone} stone`, costLine("stonebundle")],
      owned: false,
      gold,
      gems,
    });
    addItem(content, {
      id: "goldbundle",
      name: "Gold Bundle",
      lines: [`+${shopGrants("goldbundle").gold} gold`, costLine("goldbundle")],
      owned: false,
      gold,
      gems,
    });
  };

  const setOpen = (next: boolean): void => {
    if (next) {
      closeOtherDockPanels("shop");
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

function weaponLines(
  weapon: { damage: number; range: number; cooldown: number },
  item: ShopItemId,
  extra: string[] = [],
): string[] {
  return [
    `Damage ${weapon.damage}`,
    `Range ${weapon.range}`,
    `Cooldown ${weapon.cooldown} ms`,
    ...extra,
    costLine(item),
  ];
}

function costLine(item: ShopItemId): string {
  const gems = shopGemsCost(item);
  if (gems > 0) {
    return `Cost ${gems} gems`;
  }
  return `Cost ${shopGoldCost(item)} gold`;
}

function addItem(
  content: HTMLElement,
  item: {
    id: ShopItemId;
    name: string;
    lines: string[];
    owned: boolean;
    ownedLabel?: string;
    gold: number;
    gems: number;
  },
): void {
  const goldCost = shopGoldCost(item.id);
  const gemsCost = shopGemsCost(item.id);
  const card = document.createElement("div");
  card.className = isWeaponType(item.id) ? "shop-card shop-weapon" : "shop-card";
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
    const currency = gemsCost > 0 ? "gems" : "gold";
    const cost = gemsCost > 0 ? gemsCost : goldCost;
    buy.textContent = `Buy (${cost} ${currency})`;
    buy.disabled = item.gold < goldCost || item.gems < gemsCost;
  }
  if (isWeaponType(item.id)) {
    const left = document.createElement("div");
    left.className = "shop-card-left";
    const look = document.createElement("canvas");
    look.className = "shop-look";
    look.width = 56;
    look.height = 56;
    if (item.id === "fireball") {
      drawFireballIcon(look, 56);
    } else {
      const visual = lookupWeaponVisual(GAME_CONFIG.WEAPONS[item.id].visualId);
      drawAtlasFrame(look, visual.frame, 56);
    }
    left.append(look, buy);
    const right = document.createElement("div");
    right.className = "shop-card-right";
    right.append(title, stats);
    card.append(left, right);
  } else {
    card.append(title, stats, buy);
  }
  content.appendChild(card);
}
