import type { Room } from "@colyseus/sdk";
import { GAME_CONFIG, BuildingType, buildingDisplayName, buildingLimit, buildingWalkableForPlayers, buildingZombieSpeedScale, isBuildingType, isCombatTower, isWeaponType, listZombieTypes, playerWeaponLevel, castleGoldPerSecond, weaponMaxLevel, weaponStats, zombieAttackRange } from "@zombs/shared";
import { Application, Container, Sprite } from "pixi.js";
import { fieldBind, getStateCallbacks } from "../net/colyseus";
import { listenFields } from "../net/schemaMaps";
import { isLocalPartyBuilding } from "../net/party";
import { PALETTE, toRgba } from "../render/palette";
import { atlasTexture, drawAtlasFrame, drawCastleIcon, drawFireballIcon, layoutTowerOverlay, layoutTowerRibbon, layoutTowerStack, layoutWallStack, lookupBuildingVisual, lookupWeaponVisual, towerOverlayKit, WALL_ARMOR_SLOTS, WALL_MID_MAX } from "../render/visualRegistry";
import { createZombieView } from "../render/views/ZombieView";
import { closeOtherDockPanels, syncDockButtons } from "./dock";

type LibraryLook = { kind: "building" | "zombie" | "weapon"; visualId: string; level?: number };
type LibraryTab = "buildings" | "weapons" | "enemies";

type BuildingLevelRow = {
  wood: number;
  stone: number;
  gold: number;
  maxHp: number;
  damage: number;
  cooldown: number;
  range: number;
  visualId: string;
  aoeRadius?: number;
};

const BUILDING_PREVIEW = 72;
const LOOK_RARITY_ALPHA = 0.18;
const LOOK_RARITY_TINTS = [
  PALETTE.buildings.ribbon.yellow,
  PALETTE.buildings.ribbon.orange,
  PALETTE.buildings.ribbon.green,
  PALETTE.buildings.ribbon.blue,
  PALETTE.buildings.ribbon.purple,
] as const;
const WEAPON_ORDER = ["pickaxe", "sword", "bow", "hammer", "spear", "fireball", "staff"] as const;
const discoveredLevels = new Map<string, number>();
const discoveredZombies = new Set<number>();
const expandedTypes = new Set<string>();

let tab: LibraryTab = "buildings";
let previewApp: Application | undefined;
let previewInit: Promise<Application> | undefined;
type PlayerUnlocks = {
  swordUnlocked?: boolean;
  bowUnlocked?: boolean;
  hammerUnlocked?: boolean;
  fireballUnlocked?: boolean;
  spearUnlocked?: boolean;
  staffUnlocked?: boolean;
  pickaxeLevel?: number;
  bowLevel?: number;
  swordLevel?: number;
  hammerLevel?: number;
  fireballLevel?: number;
  spearLevel?: number;
  staffLevel?: number;
};

let getSwordUnlocked = (): boolean => false;
let getBowUnlocked = (): boolean => false;
let getHammerUnlocked = (): boolean => false;
let getFireballUnlocked = (): boolean => false;
let getSpearUnlocked = (): boolean => false;
let getStaffUnlocked = (): boolean => false;
let libraryRoom: Room | undefined;

export function startLibrary(room: Room): () => void {
  const toggle = document.getElementById("library-toggle");
  const panel = document.getElementById("library");
  const close = document.getElementById("library-close");
  const tabs = document.getElementById("library-tabs");
  const content = document.getElementById("library-content");
  if (
    !(toggle instanceof HTMLButtonElement) ||
    !(panel instanceof HTMLElement) ||
    !(content instanceof HTMLElement) ||
    !(tabs instanceof HTMLElement)
  ) {
    return () => {};
  }

  discoveredLevels.clear();
  discoveredZombies.clear();
  libraryRoom = room;
  getSwordUnlocked = () => {
    const player = room.state.players?.get(room.sessionId) as PlayerUnlocks | undefined;
    return Boolean(player?.swordUnlocked);
  };
  getBowUnlocked = () => {
    const player = room.state.players?.get(room.sessionId) as PlayerUnlocks | undefined;
    return Boolean(player?.bowUnlocked);
  };
  getHammerUnlocked = () => {
    const player = room.state.players?.get(room.sessionId) as PlayerUnlocks | undefined;
    return Boolean(player?.hammerUnlocked);
  };
  getFireballUnlocked = () => {
    const player = room.state.players?.get(room.sessionId) as PlayerUnlocks | undefined;
    return Boolean(player?.fireballUnlocked);
  };
  getSpearUnlocked = () => {
    const player = room.state.players?.get(room.sessionId) as PlayerUnlocks | undefined;
    return Boolean(player?.spearUnlocked);
  };
  getStaffUnlocked = () => {
    const player = room.state.players?.get(room.sessionId) as PlayerUnlocks | undefined;
    return Boolean(player?.staffUnlocked);
  };

  const noteBuilding = (building: { type?: string; ownerId?: string; partyId?: string; level?: number }): void => {
    if (!isLocalPartyBuilding(room, building) || !building.type || !isBuildingType(building.type)) {
      return;
    }
    const level = building.level ?? 1;
    const prev = discoveredLevels.get(building.type) ?? 0;
    if (level > prev) {
      discoveredLevels.set(building.type, level);
    }
  };

  const watchBuilding = (building: { type?: string; ownerId?: string; level?: number }): void => {
    noteBuilding(building);
    listenFields(bind, building, ["level"], () => {
      noteBuilding(building);
    });
  };

  const callbacks = getStateCallbacks(room);
  const bind = fieldBind(callbacks);
  const buildings = callbacks(room.state).buildings;
  const zombies = callbacks(room.state).zombies;
  const refreshBuildings = (): void => {
    if (panel.classList.contains("open") && tab === "buildings") {
      renderTab(content, tab);
    }
  };
  const refreshEnemies = (): void => {
    if (panel.classList.contains("open") && tab === "enemies") {
      renderTab(content, tab);
    }
  };
  buildings?.onAdd((building: { type?: string; ownerId?: string; level?: number }) => {
    watchBuilding(building);
    refreshBuildings();
  });
  buildings?.onRemove(() => {
    refreshBuildings();
  });
  room.state.buildings?.forEach(watchBuilding);
  const noteZombie = (zombie: { type?: number }): void => {
    if (typeof zombie.type !== "number" || discoveredZombies.has(zombie.type)) {
      return;
    }
    discoveredZombies.add(zombie.type);
    refreshEnemies();
  };
  zombies?.onAdd(noteZombie);
  room.state.zombies?.forEach(noteZombie);

  const setOpen = (next: boolean): void => {
    if (next) {
      closeOtherDockPanels("library");
    }
    panel.classList.toggle("open", next);
    toggle.setAttribute("aria-expanded", String(next));
    syncDockButtons();
    if (next) {
      renderTab(content, tab);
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
  const onTab = (event: Event): void => {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) {
      return;
    }
    const next = target.dataset.libraryTab;
    if (next !== "buildings" && next !== "weapons" && next !== "enemies") {
      return;
    }
    tab = next;
    for (const button of tabs.querySelectorAll("button")) {
      button.classList.toggle("selected", button === target);
    }
    renderTab(content, tab);
  };

  toggle.addEventListener("click", onToggle);
  close?.addEventListener("click", onClose);
  tabs.addEventListener("click", onTab);
  window.addEventListener("keydown", onKey);

  return () => {
    toggle.removeEventListener("click", onToggle);
    close?.removeEventListener("click", onClose);
    tabs.removeEventListener("click", onTab);
    window.removeEventListener("keydown", onKey);
    previewApp?.destroy(true);
    previewApp = undefined;
  };
}

function renderTab(content: HTMLElement, current: LibraryTab): void {
  content.replaceChildren();
  if (current === "buildings") {
    renderBuildings(content);
    return;
  }
  if (current === "weapons") {
    renderWeapons(content);
    return;
  }
  renderEnemies(content);
}

function renderBuildings(content: HTMLElement): void {
  for (const [type, def] of Object.entries(GAME_CONFIG.BUILDINGS)) {
    if (!isBuildingType(type) || type === BuildingType.TAR_PIT || typeof def !== "object" || def === null || !("levels" in def)) {
      continue;
    }
    const extra: string[] = [];
    extra.push(`${buildingDisplayName(type)}: ${ownedCount(type)}/${buildingLimit(type)}`);
    if (buildingWalkableForPlayers(type)) {
      extra.push("Players walk through");
    }
    const zombieScale = buildingZombieSpeedScale(type);
    if (zombieScale < 1) {
      extra.push(`Zombies ${Math.round(zombieScale * 100)}% speed`);
    }
    const levels = def.levels as Record<string, BuildingLevelRow>;
    const discovered = discoveredLevels.get(type) ?? 1;
    const entries = Object.entries(levels).filter(([level]) => Number(level) <= discovered);
    if (entries.length === 0) {
      continue;
    }
    addBuildingGroup(content, type, extra, entries);
  }
}

function addBuildingGroup(
  content: HTMLElement,
  type: string,
  extra: string[],
  entries: [string, BuildingLevelRow][],
): void {
  const group = document.createElement("div");
  group.className = "library-group";
  if (expandedTypes.has(type)) {
    group.classList.add("expanded");
  }

  const header = document.createElement("button");
  header.type = "button";
  header.className = "library-group-header";

  const chevron = document.createElement("span");
  chevron.className = "library-chevron";
  chevron.textContent = "▸";

  const canvas = document.createElement("canvas");
  canvas.className = "library-look";
  canvas.width = BUILDING_PREVIEW;
  canvas.height = BUILDING_PREVIEW;

  const meta = document.createElement("div");
  meta.className = "library-meta";
  const title = document.createElement("div");
  title.className = "library-name";
  title.textContent = isBuildingType(type)
    ? `${buildingDisplayName(type)} (${ownedCount(type)}/${buildingLimit(type)})`
    : type;
  const hint = document.createElement("div");
  hint.className = "library-stats";
  hint.textContent = `${entries.length} level${entries.length === 1 ? "" : "s"}`;
  meta.append(title, hint);

  paintLookRarity(canvas, 1);
  header.append(chevron, canvas, meta);
  header.addEventListener("click", () => {
    const next = !group.classList.contains("expanded");
    group.classList.toggle("expanded", next);
    if (next) {
      expandedTypes.add(type);
    } else {
      expandedTypes.delete(type);
    }
  });

  const levels = document.createElement("div");
  levels.className = "library-group-levels";
  for (const [level, stats] of entries) {
    const lines = [
      `Cost ${stats.wood} wood / ${stats.stone} stone / ${stats.gold ?? 0} gold`,
      `HP ${stats.maxHp}`,
    ];
    if (type === BuildingType.CASTLE) {
      lines.push(`Gold/s ${castleGoldPerSecond(Number(level))}`);
    }
    if (stats.damage > 0) {
      lines.push(`Damage ${stats.damage}`);
      lines.push(`Cooldown ${stats.cooldown} ms`);
      lines.push(`Range ${stats.range}`);
    }
    if (stats.aoeRadius) {
      lines.push(`AoE ${stats.aoeRadius}`);
    }
    lines.push(...extra);
    addCard(
      levels,
      `${buildingDisplayName(type)} Level ${level}`,
      lines,
      {
        kind: "building",
        visualId: stats.visualId,
        level: Number(level),
      },
      BUILDING_PREVIEW,
    );
  }

  group.append(header, levels);
  content.appendChild(group);
  const baseVisual = entries[0]?.[1].visualId;
  if (baseVisual) {
    void paintLook(canvas, { kind: "building", visualId: baseVisual });
  }
}

function renderWeapons(content: HTMLElement): void {
  const weapons = GAME_CONFIG.WEAPONS;
  const ids = [
    ...WEAPON_ORDER.filter((id) => id in weapons),
    ...Object.keys(weapons).filter((id) => !WEAPON_ORDER.includes(id as (typeof WEAPON_ORDER)[number])),
  ];
  let shown = 0;
  for (const id of ids) {
    const def = weapons[id as keyof typeof weapons];
    if (!def) {
      continue;
    }
    if (id === "sword" && !getSwordUnlocked()) {
      continue;
    }
    if (id === "bow" && !getBowUnlocked()) {
      continue;
    }
    if (id === "hammer" && !getHammerUnlocked()) {
      continue;
    }
    if (id === "fireball" && !getFireballUnlocked()) {
      continue;
    }
    if (id === "spear" && !getSpearUnlocked()) {
      continue;
    }
    if (id === "staff" && !getStaffUnlocked()) {
      continue;
    }
    shown += 1;
    const player = libraryRoom?.state.players?.get(libraryRoom.sessionId) as PlayerUnlocks | undefined;
    const level = isWeaponType(id) ? playerWeaponLevel(player ?? {}, id) : 1;
    const stats = isWeaponType(id) ? weaponStats(id, level) : undefined;
    const lines: string[] = [];
    if (stats) {
      lines.push(`Level ${level}/${weaponMaxLevel()}`);
      lines.push(`Damage ${stats.damage}`);
      if (stats.repair !== undefined) {
        lines.push(`Repair ${stats.repair}`);
      }
      if (stats.amount !== undefined) {
        lines.push(`Harvest ${stats.amount}`);
      }
      lines.push(`Range ${stats.range}`);
      lines.push(`Cooldown ${stats.cooldown} ms`);
      lines.push(`Cone ${stats.cone}°`);
      if (stats.knockback !== undefined) {
        lines.push(`Knockback ${stats.knockback}`);
      }
      if (stats.aoeRadius !== undefined) {
        lines.push(`AoE ${stats.aoeRadius}`);
      }
      if (stats.chainCount !== undefined) {
        lines.push(`Chain ${stats.chainCount}`);
      }
      if (stats.chainRange !== undefined) {
        lines.push(`Chain range ${stats.chainRange}`);
      }
    }
    addCard(content, `${titleCase(id)}  L${level}`, lines, {
      kind: "weapon",
      visualId: def.visualId,
      level,
    });
  }
  const potion = GAME_CONFIG.ITEMS.potion;
  const potions =
    (libraryRoom?.state.players?.get(libraryRoom.sessionId) as { potions?: number } | undefined)?.potions ?? 0;
  shown += 1;
  addCard(
    content,
    "Healing Potion",
    [
      `Restores ${potion.heal} HP`,
      `Stack ${potions}/${potion.maxStack}`,
      `Cooldown ${potion.cooldown} ms`,
    ],
    { kind: "weapon", visualId: potion.visualId },
  );
  if (shown === 0) {
    addEmpty(content, "Unlock a weapon to see it here.");
  }
}

function renderEnemies(content: HTMLElement): void {
  let shown = 0;
  for (const entry of listZombieTypes()) {
    if (!discoveredZombies.has(entry.type)) {
      continue;
    }
    shown += 1;
    addCard(
      content,
      titleCase(entry.id),
      [
        `HP ${entry.maxHp}`,
        `Damage ${entry.damage}`,
        `Speed ${entry.speed}`,
        `Attack range ${zombieAttackRange(entry.type)}`,
        `Attack cooldown ${entry.attackCooldownMs ?? GAME_CONFIG.ZOMBIES.ATTACK_COOLDOWN_MS} ms`,
        `Spawn weight ${entry.spawnWeight}`,
        ...(entry.bossCost ? [`Boss cost ${entry.bossCost}`] : [`Min wave ${entry.minWave ?? 0}`]),
      ],
      {
        kind: "zombie",
        visualId: entry.visualId,
        level: zombieRarityLevel(entry.bossCost ?? entry.minWave ?? 0),
      },
    );
  }
  if (shown === 0) {
    addEmpty(content, "No enemies have appeared yet.");
  }
}

function addEmpty(content: HTMLElement, text: string): void {
  const el = document.createElement("div");
  el.className = "library-empty";
  el.textContent = text;
  content.appendChild(el);
}

function addCard(
  content: HTMLElement,
  name: string,
  lines: string[],
  look?: LibraryLook,
  preview = BUILDING_PREVIEW,
): void {
  const card = document.createElement("div");
  card.className = "library-card";

  const canvas = document.createElement("canvas");
  canvas.className = "library-look";
  canvas.width = preview;
  canvas.height = preview;
  paintLookRarity(canvas, look?.level ?? 1);
  card.appendChild(canvas);

  const meta = document.createElement("div");
  meta.className = "library-meta";
  const title = document.createElement("div");
  title.className = "library-name";
  title.textContent = name;
  const stats = document.createElement("div");
  stats.className = "library-stats";
  for (const line of lines) {
    const row = document.createElement("div");
    row.textContent = line;
    stats.appendChild(row);
  }
  meta.append(title, stats);
  card.appendChild(meta);
  content.appendChild(card);

  if (look) {
    void paintLook(canvas, look);
  }
}

async function paintLook(
  canvas: HTMLCanvasElement,
  look: LibraryLook,
): Promise<void> {
  const app = await getPreviewApp();
  clearStage(app);
  if (look.kind === "zombie") {
    const dest = canvas.width;
    const type = listZombieTypes().find((entry) => entry.visualId === look.visualId)?.type ?? 0;
    const view = createZombieView(type, false);
    const wrap = new Container();
    wrap.addChild(view.root);
    app.stage.addChild(wrap);
    framePreview(wrap, dest);
    app.render();
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, dest, dest);
      ctx.drawImage(app.canvas, 0, 0, dest, dest);
    }
    view.root.destroy();
    wrap.destroy();
    return;
  }
  const dest = canvas.width;
  if (look.kind === "building" && look.visualId === "stash00") {
    drawCastleIcon(canvas, dest, look.level ?? 1);
    return;
  }
  if (look.kind === "building" && look.visualId === "wallWood") {
    const base = new Sprite();
    const mids = Array.from({ length: WALL_MID_MAX }, () => new Sprite());
    const top = new Sprite();
    const armors = Array.from({ length: WALL_ARMOR_SLOTS }, () => new Sprite());
    const armor0 = armors[0];
    const wallRoot = new Container();
    app.stage.addChild(wallRoot);
    wallRoot.addChild(base);
    if (armor0) {
      wallRoot.addChild(armor0);
    }
    for (let i = 0; i < mids.length; i++) {
      const mid = mids[i];
      const armor = armors[i + 1];
      if (mid) {
        wallRoot.addChild(mid);
      }
      if (armor) {
        wallRoot.addChild(armor);
      }
    }
    wallRoot.addChild(top);
    layoutWallStack({ base, mids, top, armors }, look.level ?? 1, {
      width: dest,
      x: 0,
      plantY: 0,
    });
    framePreview(wallRoot, dest);
    app.render();
    const wallCtx = canvas.getContext("2d");
    if (wallCtx) {
      wallCtx.clearRect(0, 0, dest, dest);
      wallCtx.drawImage(app.canvas, 0, 0, dest, dest);
    }
    base.destroy();
    for (const mid of mids) {
      mid.destroy();
    }
    for (const armor of armors) {
      armor.destroy();
    }
    top.destroy();
    wallRoot.destroy();
    app.stage.removeChildren();
    return;
  }
  if (look.kind === "building" && isCombatTower(look.visualId)) {
    const body = new Sprite();
    const pedestal = new Sprite();
    const armor = new Sprite();
    const towerRoot = new Container();
    app.stage.addChild(towerRoot);
    towerRoot.addChild(pedestal);
    towerRoot.addChild(body);
    towerRoot.addChild(armor);
    layoutTowerStack({ body, pedestal, armor }, look.visualId, look.level ?? 1, {
      width: dest,
      x: 0,
      plantY: 0,
    });
    const extras: Sprite[] = [body, pedestal, armor];
    const kit = towerOverlayKit(look.visualId);
    if (kit?.shooter) {
      const shooter = new Sprite();
      layoutTowerOverlay(shooter, kit.shooter, body);
      towerRoot.addChild(shooter);
      extras.push(shooter);
    }
    if (kit?.base) {
      const overlay = new Sprite();
      layoutTowerOverlay(overlay, kit.base, body);
      towerRoot.addChild(overlay);
      extras.push(overlay);
    }
    const ribbon = new Sprite();
    layoutTowerRibbon(ribbon, body, look.level ?? 1);
    towerRoot.addChild(ribbon);
    extras.push(ribbon);
    framePreview(towerRoot, dest);
    app.render();
    const towerCtx = canvas.getContext("2d");
    if (towerCtx) {
      towerCtx.clearRect(0, 0, dest, dest);
      towerCtx.drawImage(app.canvas, 0, 0, dest, dest);
    }
    for (const extra of extras) {
      extra.destroy();
    }
    towerRoot.destroy();
    app.stage.removeChildren();
    return;
  }
  const sprite = new Sprite();
  sprite.anchor.set(0.5);
  if (look.kind === "building") {
    const visual = lookupBuildingVisual(look.visualId);
    const texture = atlasTexture(visual.frame);
    const max = Math.round(dest * 0.92);
    const frameW = Math.max(1, texture.frame.width);
    const frameH = Math.max(1, texture.frame.height);
    sprite.texture = texture;
    if (frameW >= frameH) {
      sprite.width = max;
      sprite.height = max * (frameH / frameW);
    } else {
      sprite.height = max;
      sprite.width = max * (frameW / frameH);
    }
    sprite.alpha = visual.alpha ?? 1;
    sprite.tint = visual.tint ?? 0xffffff;
  } else {
    sprite.destroy();
    if (look.visualId === "fireball00") {
      drawFireballIcon(canvas, dest);
      return;
    }
    const visual = lookupWeaponVisual(look.visualId);
    drawAtlasFrame(canvas, visual.frame, dest);
    return;
  }
  sprite.position.set(dest / 2, dest / 2);
  app.stage.addChild(sprite);
  const extras: Sprite[] = [];
  const kit = look.kind === "building" ? towerOverlayKit(look.visualId) : undefined;
  if (kit?.shooter) {
    const shooter = new Sprite();
    layoutTowerOverlay(shooter, kit.shooter, sprite);
    app.stage.addChild(shooter);
    extras.push(shooter);
  }
  if (kit?.base) {
    const base = new Sprite();
    layoutTowerOverlay(base, kit.base, sprite);
    app.stage.addChild(base);
    extras.push(base);
  }
  if (look.kind === "building" && isCombatTower(look.visualId)) {
    const ribbon = new Sprite();
    layoutTowerRibbon(ribbon, sprite, look.level ?? 1);
    app.stage.addChild(ribbon);
    extras.push(ribbon);
  }
  app.render();
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, dest, dest);
    ctx.drawImage(app.canvas, 0, 0, dest, dest);
  }
  sprite.destroy();
  for (const extra of extras) {
    extra.destroy();
  }
  app.stage.removeChildren();
}

function getPreviewApp(): Promise<Application> {
  if (previewInit) {
    return previewInit;
  }
  previewInit = (async () => {
    const app = new Application();
    await app.init({
      width: BUILDING_PREVIEW,
      height: BUILDING_PREVIEW,
      backgroundAlpha: 0,
      antialias: true,
      autoStart: false,
    });
    previewApp = app;
    return app;
  })();
  return previewInit;
}

function zombieRarityLevel(minWave: number): number {
  const band = Math.min(
    LOOK_RARITY_TINTS.length - 1,
    Math.max(0, Math.floor(minWave / 10)),
  );
  return band * 5 + 1;
}

function lookRarityTint(level = 1): number {
  const band = Math.min(
    LOOK_RARITY_TINTS.length - 1,
    Math.max(0, Math.floor((Math.max(1, Math.round(level)) - 1) / 5)),
  );
  return LOOK_RARITY_TINTS[band] ?? PALETTE.buildings.ribbon.yellow;
}

function paintLookRarity(canvas: HTMLCanvasElement, level = 1): void {
  canvas.style.background = toRgba(lookRarityTint(level), LOOK_RARITY_ALPHA);
}

function framePreview(root: Container, dest: number): void {
  const bounds = root.getLocalBounds();
  const pad = dest * 0.04;
  const fit = Math.min(
    (dest - pad * 2) / Math.max(1, bounds.width),
    (dest - pad * 2) / Math.max(1, bounds.height),
  );
  root.scale.set(fit);
  root.position.set(
    dest / 2 - (bounds.x + bounds.width / 2) * fit,
    dest / 2 - (bounds.y + bounds.height / 2) * fit,
  );
}

function clearStage(app: Application): void {
  for (const child of [...app.stage.children]) {
    child.destroy();
  }
  app.stage.removeChildren();
}

function titleCase(value: string): string {
  const spaced = value.replace(/([a-z])([A-Z])/g, "$1 $2");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function ownedCount(type: string): number {
  const room = libraryRoom;
  if (!room) {
    return 0;
  }
  let count = 0;
  room.state.buildings?.forEach((building: { type?: string; ownerId?: string; partyId?: string }) => {
    if (building.type === type && isLocalPartyBuilding(room, building)) {
      count += 1;
    }
  });
  return count;
}
