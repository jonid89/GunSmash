import { GAME_CONFIG, isBuildingType, listZombieTypes } from "@zombs/shared";
import { Application, Graphics } from "pixi.js";
import { lookupBuildingVisual, lookupZombieVisual } from "../render/visualRegistry";

type LibraryTab = "buildings" | "weapons" | "enemies";

const PREVIEW = 52;

let open = false;
let tab: LibraryTab = "buildings";
let previewApp: Application | undefined;
let previewInit: Promise<Application> | undefined;

export function startLibrary(): () => void {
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

  const setOpen = (next: boolean): void => {
    open = next;
    panel.classList.toggle("open", open);
    toggle.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    if (open) {
      renderTab(content, tab);
    }
  };

  const onToggle = (): void => {
    setOpen(!open);
  };
  const onClose = (): void => {
    setOpen(false);
  };
  const onKey = (event: KeyboardEvent): void => {
    if (event.code === "Escape" && open) {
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
    if (!isBuildingType(type) || typeof def !== "object" || def === null || !("levels" in def)) {
      continue;
    }
    const extra: string[] = [];
    if ("goldPerSecond" in def && typeof def.goldPerSecond === "number") {
      extra.push(`Gold/s ${def.goldPerSecond}`);
    }
    if ("maxPerPlayer" in def && Number.isFinite(def.maxPerPlayer)) {
      extra.push(`Max ${def.maxPerPlayer}`);
    }
    const levels = def.levels as Record<string, {
      wood: number;
      stone: number;
      maxHp: number;
      damage: number;
      cooldown: number;
      range: number;
      visualId: string;
    }>;
    for (const [level, stats] of Object.entries(levels)) {
      const lines = [
        `Cost ${stats.wood} wood / ${stats.stone} stone`,
        `HP ${stats.maxHp}`,
      ];
      if (stats.damage > 0) {
        lines.push(`Damage ${stats.damage}`);
        lines.push(`Cooldown ${stats.cooldown} ms`);
        lines.push(`Range ${stats.range}`);
      }
      lines.push(...extra);
      addCard(content, `${titleCase(type)} Level ${level}`, lines, {
        kind: "building",
        visualId: stats.visualId,
      });
    }
  }
}

function renderWeapons(content: HTMLElement): void {
  for (const [id, stats] of Object.entries(GAME_CONFIG.WEAPONS)) {
    const lines: string[] = [];
    if ("DAMAGE" in stats) {
      lines.push(`Damage ${stats.DAMAGE}`);
    }
    if ("AMOUNT" in stats) {
      lines.push(`Amount ${stats.AMOUNT}`);
    }
    if ("RANGE" in stats) {
      lines.push(`Range ${stats.RANGE}`);
    }
    if ("COOLDOWN_MS" in stats) {
      lines.push(`Cooldown ${stats.COOLDOWN_MS} ms`);
    }
    if ("CONE_HALF" in stats) {
      lines.push(`Cone ${(stats.CONE_HALF * (180 / Math.PI)).toFixed(0)}°`);
    }
    if ("UNLOCK_KILLS" in stats) {
      lines.push(`Unlock ${stats.UNLOCK_KILLS} kills`);
    }
    addCard(content, titleCase(id), lines);
  }
}

function renderEnemies(content: HTMLElement): void {
  for (const entry of listZombieTypes()) {
    addCard(
      content,
      titleCase(entry.id),
      [
        `HP ${entry.maxHp}`,
        `Damage ${entry.damage}`,
        `Speed ${entry.speed}`,
        `Attack range ${GAME_CONFIG.ZOMBIES.ATTACK_RANGE}`,
        `Attack cooldown ${GAME_CONFIG.ZOMBIES.ATTACK_COOLDOWN_MS} ms`,
        `Spawn weight ${entry.spawnWeight}`,
        `Min wave ${entry.minWave}`,
      ],
      { kind: "zombie", visualId: entry.visualId },
    );
  }
}

function addCard(
  content: HTMLElement,
  name: string,
  lines: string[],
  look?: { kind: "building" | "zombie"; visualId: string },
): void {
  const card = document.createElement("div");
  card.className = "library-card";

  const canvas = document.createElement("canvas");
  canvas.className = "library-look";
  canvas.width = PREVIEW;
  canvas.height = PREVIEW;
  card.appendChild(canvas);

  const meta = document.createElement("div");
  meta.className = "library-meta";
  const title = document.createElement("div");
  title.className = "library-name";
  title.textContent = name;
  const stats = document.createElement("div");
  stats.className = "library-stats";
  stats.textContent = lines.join(" · ");
  meta.append(title, stats);
  card.appendChild(meta);
  content.appendChild(card);

  if (look) {
    void paintLook(canvas, look);
  }
}

async function paintLook(
  canvas: HTMLCanvasElement,
  look: { kind: "building" | "zombie"; visualId: string },
): Promise<void> {
  const app = await getPreviewApp();
  clearStage(app);
  const graphic = new Graphics();
  if (look.kind === "building") {
    const visual = lookupBuildingVisual(look.visualId);
    visual.draw(graphic, 28 * visual.sizeScale);
  } else {
    const visual = lookupZombieVisual(look.visualId);
    const size = Math.min(36, visual.size);
    graphic.rect(-size / 2, -size / 2, size, size).fill(visual.fill);
    graphic.stroke({ width: 2, color: visual.stroke });
  }
  graphic.position.set(PREVIEW / 2, PREVIEW / 2);
  app.stage.addChild(graphic);
  app.render();
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    graphic.destroy();
    return;
  }
  ctx.clearRect(0, 0, PREVIEW, PREVIEW);
  ctx.drawImage(app.canvas, 0, 0, PREVIEW, PREVIEW);
  graphic.destroy();
  app.stage.removeChildren();
}

function getPreviewApp(): Promise<Application> {
  if (previewInit) {
    return previewInit;
  }
  previewInit = (async () => {
    const app = new Application();
    await app.init({
      width: PREVIEW,
      height: PREVIEW,
      background: "#18181b",
      antialias: true,
      autoStart: false,
    });
    previewApp = app;
    return app;
  })();
  return previewInit;
}

function clearStage(app: Application): void {
  for (const child of [...app.stage.children]) {
    child.destroy();
  }
  app.stage.removeChildren();
}

function titleCase(value: string): string {
  const lower = value.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}
