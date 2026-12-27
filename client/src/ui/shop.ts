import type { Room } from "@colyseus/sdk";
import {
  BuildingType,
  GAME_CONFIG,
  MESSAGE,
  isWeaponType,
  playerWeaponLevel,
  shopGemsCost,
  shopGoldCost,
  shopGrants,
  shopItemComingSoon,
  shopUnlockMinStash,
  weaponMaxLevel,
  weaponStats,
  weaponUpgradeGemCost,
  weaponUpgradeMinStash,
  type ShopItemId,
  type WeaponType,
} from "@gunsmash/shared";
import { fieldBind, getStateCallbacks } from "../net/colyseus";
import { listenFields, PLAYER_SHOP_FIELDS } from "../net/schemaMaps";
import { isLocalPartyBuilding } from "../net/party";
import { PALETTE } from "../render/palette";
import { drawAtlasFrame, drawFireballIcon, lookupWeaponVisual } from "../render/visualRegistry";
import { closeOtherDockPanels, syncDockButtons } from "./dock";
import { paintCostButton } from "./costIcons";
import { spawnFloatEmoji } from "./floatFx";

const SHOP_ACTION_COOLDOWN_MS = 700;

type ShopPlayer = {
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
  pickaxeLevel?: number;
  bowLevel?: number;
  swordLevel?: number;
  hammerLevel?: number;
  fireballLevel?: number;
  spearLevel?: number;
  staffLevel?: number;
};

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
  let shopBusyUntil = 0;
  let shopBusyTimer = 0;

  const isShopBusy = (): boolean => Date.now() < shopBusyUntil;

  const markShopBusy = (): void => {
    shopBusyUntil = Date.now() + SHOP_ACTION_COOLDOWN_MS;
    lastShopKey = "";
    render();
    window.clearTimeout(shopBusyTimer);
    shopBusyTimer = window.setTimeout(() => {
      lastShopKey = "";
      render();
    }, SHOP_ACTION_COOLDOWN_MS);
  };

  const render = (): void => {
    const player = room.state.players?.get(room.sessionId) as ShopPlayer | undefined;
    syncShopBadge(toggle, player, localCastleLevel(room));
    if (!panel.classList.contains("open")) {
      return;
    }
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
    const stashLevel = localCastleLevel(room);
    const levels = [
      playerWeaponLevel(player ?? {}, "pickaxe"),
      playerWeaponLevel(player ?? {}, "automaticRifle"),
      playerWeaponLevel(player ?? {}, "beamSaber"),
      playerWeaponLevel(player ?? {}, "hammer"),
      playerWeaponLevel(player ?? {}, "bazooka"),
      playerWeaponLevel(player ?? {}, "spear"),
      playerWeaponLevel(player ?? {}, "sniper"),
    ].join(",");
    const key = `${gold}|${gems}|${wood}|${stone}|${swordUnlocked}|${bowUnlocked}|${hammerUnlocked}|${fireballUnlocked}|${spearUnlocked}|${staffUnlocked}|${armorUnlocked}|${potions}|${stashLevel}|${levels}|${isShopBusy() ? 1 : 0}`;
    if (key === lastShopKey) {
      return;
    }
    lastShopKey = key;
    content.replaceChildren();
    addWeaponCard(content, {
      type: "pickaxe",
      name: "Pickaxe",
      owned: true,
      player,
      gold,
      gems,
      stashLevel,
      extra: (stats) => [`Harvest ${stats.amount ?? 0}`, `Repair ${stats.repair ?? 0}`],
      busy: isShopBusy(),
    });
    addWeaponCard(content, {
      type: "beamSaber",
      name: "Sword",
      owned: swordUnlocked,
      player,
      gold,
      gems,
      stashLevel,
      extra: (stats) => [`Cone ${stats.cone}°`],
      busy: isShopBusy(),
    });
    addWeaponCard(content, {
      type: "automaticRifle",
      name: "Bow",
      owned: bowUnlocked,
      player,
      gold,
      gems,
      stashLevel,
      busy: isShopBusy(),
    });
    addWeaponCard(content, {
      type: "hammer",
      name: "Hammer",
      owned: hammerUnlocked,
      player,
      gold,
      gems,
      stashLevel,
      extra: (stats) => [`Knockback ${stats.knockback ?? 0}`],
      busy: isShopBusy(),
    });
    addWeaponCard(content, {
      type: "spear",
      name: "Spear",
      owned: spearUnlocked,
      player,
      gold,
      gems,
      stashLevel,
      extra: (stats) => [`Cone ${stats.cone}°`],
      busy: isShopBusy(),
    });
    addWeaponCard(content, {
      type: "bazooka",
      name: "Fireball",
      owned: fireballUnlocked,
      player,
      gold,
      gems,
      stashLevel,
      extra: (stats) => [`AoE ${stats.aoeRadius ?? 0}`],
      busy: isShopBusy(),
    });
    addWeaponCard(content, {
      type: "sniper",
      name: "Staff",
      owned: staffUnlocked,
      player,
      gold,
      gems,
      stashLevel,
      extra: (stats) => [`Chain ${stats.chainCount ?? 0}`, `Chain range ${stats.chainRange ?? 0}`],
      busy: isShopBusy(),
    });
    addItem(content, {
      id: "armor",
      name: "Armor",
      lines: [`+${GAME_CONFIG.SHOP.armor.maxHp} max HP`, "Heals you by the same amount."],
      owned: armorUnlocked,
      gold,
      gems,
      iconFrame: "armor_leather_body.png",
      busy: isShopBusy(),
    });
    const potion = GAME_CONFIG.ITEMS.potion;
    addItem(content, {
      id: "potion",
      name: "Healing Potion",
      lines: [`Restores ${potion.heal} HP`, `Stack ${potions}/${potion.maxStack}`],
      owned: potions >= potion.maxStack,
      ownedLabel: "Full",
      gold,
      gems,
      visualId: potion.visualId,
      busy: isShopBusy(),
    });
    addItem(content, {
      id: "woodbundle",
      name: "Wood Bundle",
      lines: [`+${shopGrants("woodbundle").wood} wood`],
      owned: false,
      gold,
      gems,
      iconFrame: "tree.png",
      busy: isShopBusy(),
    });
    addItem(content, {
      id: "stonebundle",
      name: "Stone Bundle",
      lines: [`+${shopGrants("stonebundle").stone} stone`],
      owned: false,
      gold,
      gems,
      iconFrame: "rock.png",
      iconTint: PALETTE.resource.stone,
      busy: isShopBusy(),
    });
    addItem(content, {
      id: "goldbundle",
      name: "Gold Bundle",
      lines: [`+${shopGrants("goldbundle").gold} gold`],
      owned: false,
      gold,
      gems,
      iconUrl: "/gold_icon.png",
      busy: isShopBusy(),
    });
    fitShopActionButtons(content);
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
  const bind = fieldBind(callbacks);
  listenFields(bind, player, PLAYER_SHOP_FIELDS, render);
  const buildings = callbacks(room.state).buildings;
  const watchBuilding = (building: { type?: string; ownerId?: string; level?: number }): void => {
    listenFields(bind, building, ["level"], render);
  };
  buildings?.onAdd(watchBuilding);
  buildings?.onRemove(() => {
    lastShopKey = "";
    render();
  });
  room.state.buildings?.forEach(watchBuilding);
  render();

  const onBuy = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || isShopBusy()) {
      return;
    }
    const upgrade = target.closest(".shop-upgrade");
    if (upgrade instanceof HTMLButtonElement && !upgrade.disabled) {
      const weapon = upgrade.dataset.weapon;
      if (weapon) {
        room.send(MESSAGE.UPGRADE_WEAPON, { weapon });
        markShopBusy();
      }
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
    markShopBusy();
    if (item === "woodbundle") {
      spawnFloatEmoji(button, "🪵");
    } else if (item === "stonebundle") {
      spawnFloatEmoji(button, "🪨");
    } else if (item === "goldbundle") {
      spawnFloatEmoji(button, "💰");
    }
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
    window.clearTimeout(shopBusyTimer);
  };
}

function localCastleLevel(room: Room): number {
  let level = 0;
  room.state.buildings?.forEach((building: { type?: string; partyId?: string; ownerId?: string; level?: number }) => {
    if (building.type === BuildingType.CASTLE && isLocalPartyBuilding(room, building)) {
      level = Math.max(level, building.level ?? 1);
    }
  });
  return level;
}

function fitShopActionButtons(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>(".shop-buy, .shop-upgrade").forEach((button) => {
    button.style.fontSize = "";
    let size = parseFloat(getComputedStyle(button).fontSize);
    const minPx = size * 0.7;
    while (size > minPx && button.scrollWidth > button.clientWidth + 0.5) {
      size -= 0.25;
      button.style.fontSize = `${size}px`;
    }
  });
}

function weaponShopLines(
  type: WeaponType,
  level: number,
  extra: string[],
): string[] {
  const stats = weaponStats(type, level);
  const lines = [
    `Level ${level}/${weaponMaxLevel()}`,
    `Damage ${stats.damage}`,
    `Range ${stats.range}`,
    `Cooldown ${stats.cooldown} ms`,
    ...extra,
  ];
  return lines;
}

function addWeaponCard(
  content: HTMLElement,
  item: {
    type: WeaponType;
    name: string;
    owned: boolean;
    player: ShopPlayer | undefined;
    gold: number;
    gems: number;
    stashLevel: number;
    extra?: (stats: ReturnType<typeof weaponStats>) => string[];
    busy: boolean;
  },
): void {
  const level = playerWeaponLevel(item.player ?? {}, item.type);
  const stats = weaponStats(item.type, level);
  const extra = item.extra?.(stats) ?? [];
  const lines = weaponShopLines(item.type, item.owned ? level : 1, extra);
  const card = document.createElement("div");
  card.className = "shop-card shop-weapon";
  const title = document.createElement("div");
  title.className = "shop-name";
  title.textContent = item.owned ? `${item.name} · L${level}` : item.name;
  const statsEl = document.createElement("div");
  statsEl.className = "shop-stats";
  for (const line of lines) {
    const row = document.createElement("div");
    row.textContent = line;
    statsEl.appendChild(row);
  }
  const left = document.createElement("div");
  left.className = "shop-card-left";
  const lookWrap = document.createElement("div");
  lookWrap.className = "shop-look-wrap";
  lookWrap.dataset.weapon = item.type;
  const look = document.createElement("canvas");
  look.className = "shop-look";
  look.width = 72;
  look.height = 72;
  if (item.type === "bazooka") {
    drawFireballIcon(look, 72);
  } else {
    const visual = lookupWeaponVisual(GAME_CONFIG.WEAPONS[item.type].visualId);
    drawAtlasFrame(look, visual.frame, 72);
  }
  lookWrap.appendChild(look);
  if (item.owned) {
    const badge = document.createElement("span");
    badge.className = "shop-level";
    badge.textContent = String(level);
    lookWrap.appendChild(badge);
  }
  left.appendChild(lookWrap);
  if (shopItemComingSoon(item.type)) {
    const buy = document.createElement("button");
    buy.type = "button";
    buy.className = "shop-buy";
    buy.dataset.item = item.type;
    buy.textContent = "Coming soon...";
    buy.disabled = true;
    left.appendChild(buy);
  } else if (item.type !== "pickaxe") {
    const buy = document.createElement("button");
    buy.type = "button";
    buy.className = "shop-buy";
    buy.dataset.item = item.type;
    if (item.owned) {
      buy.textContent = "Owned";
      buy.disabled = true;
    } else {
      const goldCost = shopGoldCost(item.type as ShopItemId);
      const gemsCost = shopGemsCost(item.type as ShopItemId);
      const minStash = shopUnlockMinStash(item.type as ShopItemId);
      if (item.stashLevel < minStash) {
        buy.textContent = `Need Castle Lvl ${minStash}.`;
        buy.disabled = true;
      } else {
        paintCostButton(buy, "Buy", { gold: goldCost, gems: gemsCost });
        buy.disabled = item.busy || item.gold < goldCost || item.gems < gemsCost;
      }
    }
    left.appendChild(buy);
  }
  if (item.owned && !shopItemComingSoon(item.type)) {
    const upgrade = document.createElement("button");
    upgrade.type = "button";
    upgrade.className = "shop-upgrade";
    upgrade.dataset.weapon = item.type;
    const maxed = level >= weaponMaxLevel();
    const minStash = weaponUpgradeMinStash();
    const cost = weaponUpgradeGemCost(item.type, level);
    if (maxed) {
      upgrade.textContent = "Maxed";
      upgrade.disabled = true;
    } else if (item.stashLevel < minStash) {
      upgrade.textContent = `Need Castle Lvl ${minStash}.`;
      upgrade.disabled = true;
    } else {
      paintCostButton(upgrade, "Upgrade", { gems: cost });
      upgrade.disabled = item.busy || item.gems < cost;
    }
    left.appendChild(upgrade);
  }
  const right = document.createElement("div");
  right.className = "shop-card-right";
  right.append(title, statsEl);
  card.append(left, right);
  content.appendChild(card);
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
    visualId?: string;
    iconFrame?: string;
    iconUrl?: string;
    iconTint?: number;
    busy: boolean;
  },
): void {
  const goldCost = shopGoldCost(item.id);
  const gemsCost = shopGemsCost(item.id);
  const card = document.createElement("div");
  const iconFrame = item.iconFrame ?? (item.visualId ? lookupWeaponVisual(item.visualId).frame : undefined);
  const iconUrl = item.iconUrl;
  card.className = iconFrame || iconUrl || isWeaponType(item.id) ? "shop-card shop-weapon" : "shop-card";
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
    paintCostButton(buy, "Buy", { gold: goldCost, gems: gemsCost });
    buy.disabled = item.busy || item.gold < goldCost || item.gems < gemsCost;
  }
  if (iconFrame || iconUrl) {
    const left = document.createElement("div");
    left.className = "shop-card-left";
    const lookWrap = document.createElement("div");
    lookWrap.className = "shop-look-wrap";
    if (iconUrl) {
      const look = document.createElement("img");
      look.className = "shop-look";
      look.src = iconUrl;
      look.alt = "";
      lookWrap.appendChild(look);
    } else if (iconFrame) {
      const look = document.createElement("canvas");
      look.className = "shop-look";
      look.width = 72;
      look.height = 72;
      drawAtlasFrame(look, iconFrame, 72, item.iconTint);
      lookWrap.appendChild(look);
    }
    left.append(lookWrap, buy);
    const right = document.createElement("div");
    right.className = "shop-card-right";
    right.append(title, stats);
    card.append(left, right);
  } else {
    card.append(title, stats, buy);
  }
  content.appendChild(card);
}

const UNLOCK_SHOP_ITEMS: ShopItemId[] = ["beamSaber", "automaticRifle", "hammer", "spear", "bazooka", "sniper", "armor"];

function weaponOwned(player: ShopPlayer | undefined, item: ShopItemId): boolean {
  if (item === "automaticRifle") {
    return Boolean(player?.bowUnlocked);
  }
  if (item === "beamSaber") {
    return Boolean(player?.swordUnlocked);
  }
  if (item === "hammer") {
    return Boolean(player?.hammerUnlocked);
  }
  if (item === "bazooka") {
    return Boolean(player?.fireballUnlocked);
  }
  if (item === "spear") {
    return Boolean(player?.spearUnlocked);
  }
  if (item === "sniper") {
    return Boolean(player?.staffUnlocked);
  }
  if (item === "armor") {
    return Boolean(player?.armorUnlocked);
  }
  return false;
}

function canAffordWeapon(player: ShopPlayer | undefined, item: ShopItemId): boolean {
  return (player?.gold ?? 0) >= shopGoldCost(item) && (player?.gems ?? 0) >= shopGemsCost(item);
}

function hasAffordableUnlock(player: ShopPlayer | undefined, stashLevel: number): boolean {
  return UNLOCK_SHOP_ITEMS.some((item) => canBuyUnlock(player, stashLevel, item));
}

function canBuyUnlock(player: ShopPlayer | undefined, stashLevel: number, item: ShopItemId): boolean {
  if (shopItemComingSoon(item)) {
    return false;
  }
  if (weaponOwned(player, item)) {
    return false;
  }
  if (shopGoldCost(item) <= 0 && shopGemsCost(item) <= 0) {
    return false;
  }
  if (stashLevel < shopUnlockMinStash(item)) {
    return false;
  }
  return canAffordWeapon(player, item);
}

export function flashShopWeapon(type: string): void {
  const wrap = document.querySelector<HTMLElement>(`.shop-look-wrap[data-weapon="${type}"]`);
  if (!wrap) {
    return;
  }
  wrap.classList.remove("slot-flash");
  void wrap.offsetWidth;
  wrap.classList.add("slot-flash");
  window.setTimeout(() => {
    wrap.classList.remove("slot-flash");
  }, 1200);
}

function syncShopBadge(toggle: HTMLElement, player: ShopPlayer | undefined, stashLevel: number): void {
  toggle.classList.toggle("dock-notify", hasAffordableUnlock(player, stashLevel));
}
