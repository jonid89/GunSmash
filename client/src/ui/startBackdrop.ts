import { GAME_CONFIG } from "@nomadfort/shared";
import { PALETTE, toCss } from "../render/palette";
import { ATLAS_IMAGE_URL, ATLAS_URL } from "../render/visualRegistry";

type Kind = "grass" | "tree" | "rock";

type Prop = {
  kind: Kind;
  x: number;
  y: number;
};

/** Fixed meadow around the name card (fractions of the viewport). */
const PROPS: Prop[] = [
  { kind: "grass", x: 0.08, y: 0.14 },
  { kind: "grass", x: 0.22, y: 0.11 },
  { kind: "grass", x: 0.41, y: 0.08 },
  { kind: "grass", x: 0.63, y: 0.12 },
  { kind: "grass", x: 0.82, y: 0.09 },
  { kind: "grass", x: 0.93, y: 0.18 },
  { kind: "grass", x: 0.11, y: 0.48 },
  { kind: "grass", x: 0.86, y: 0.42 },
  { kind: "grass", x: 0.06, y: 0.68 },
  { kind: "grass", x: 0.28, y: 0.86 },
  { kind: "grass", x: 0.52, y: 0.9 },
  { kind: "grass", x: 0.74, y: 0.84 },
  { kind: "grass", x: 0.91, y: 0.72 },
  { kind: "grass", x: 0.18, y: 0.28 },
  { kind: "grass", x: 0.78, y: 0.26 },
  { kind: "tree", x: 0.12, y: 0.32 },
  { kind: "tree", x: 0.88, y: 0.24 },
  { kind: "tree", x: 0.07, y: 0.78 },
  { kind: "tree", x: 0.84, y: 0.8 },
  { kind: "tree", x: 0.36, y: 0.16 },
  { kind: "tree", x: 0.68, y: 0.88 },
  { kind: "rock", x: 0.24, y: 0.7 },
  { kind: "rock", x: 0.78, y: 0.58 },
  { kind: "rock", x: 0.48, y: 0.12 },
  { kind: "rock", x: 0.92, y: 0.48 },
  { kind: "rock", x: 0.16, y: 0.92 },
];

type Atlas = {
  image: HTMLImageElement;
  frames: Record<string, { x: number; y: number; w: number; h: number }>;
};

let atlas: Atlas | undefined;
let resizeBound = false;

export function startMenuBackdrop(): void {
  void paint().catch(() => {
    /* Keep the solid grass CSS fallback if the atlas fails. */
  });
  if (resizeBound) {
    return;
  }
  resizeBound = true;
  window.addEventListener("resize", () => {
    void paint().catch(() => {
      /* ignore */
    });
  });
}

async function paint(): Promise<void> {
  const canvas = document.getElementById("start-menu-scene");
  if (!(canvas instanceof HTMLCanvasElement)) {
    return;
  }
  const sheet = atlas ?? (atlas = await loadSheet());
  const width = Math.max(1, Math.round(window.innerWidth));
  const height = Math.max(1, Math.round(window.innerHeight));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  ctx.imageSmoothingEnabled = true;
  ctx.fillStyle = toCss(PALETTE.world.grass);
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = toCss(PALETTE.world.grassEdge);
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, width - 8, height - 8);

  const zoom = GAME_CONFIG.VIEW.ZOOM;
  const grassSize = GAME_CONFIG.DECORATIONS.GRASS_SIZE * zoom;
  const treeSize = GAME_CONFIG.WORLD.GRID_SIZE * zoom;
  const rockSize = 44 * zoom;
  const ordered = [...PROPS].sort((a, b) => a.y - b.y);
  for (const prop of ordered) {
    const x = prop.x * width;
    const y = prop.y * height;
    if (prop.kind === "grass") {
      stamp(ctx, sheet, "grass_deco.png", x, y, grassSize, PALETTE.world.grass);
      continue;
    }
    if (prop.kind === "tree") {
      stamp(ctx, sheet, "tree.png", x, y, treeSize);
      continue;
    }
    stamp(ctx, sheet, "rock.png", x, y, rockSize, PALETTE.resource.stone);
  }
}

async function loadSheet(): Promise<Atlas> {
  const [image, data] = await Promise.all([loadImage(ATLAS_IMAGE_URL), fetch(ATLAS_URL).then((res) => res.json())]);
  const frames: Atlas["frames"] = {};
  const packed = data as {
    frames?: Record<string, { frame?: { x: number; y: number; w: number; h: number } }>;
  };
  for (const [name, entry] of Object.entries(packed.frames ?? {})) {
    const frame = entry.frame;
    if (!frame) {
      continue;
    }
    const inset = frame.w > 2 && frame.h > 2 ? 1 : 0;
    frames[name] = {
      x: frame.x + inset,
      y: frame.y + inset,
      w: frame.w - inset * 2,
      h: frame.h - inset * 2,
    };
  }
  return { image, frames };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Failed to load ${src}`));
    image.src = src;
  });
}

function stamp(
  ctx: CanvasRenderingContext2D,
  sheet: Atlas,
  frame: string,
  cx: number,
  cy: number,
  size: number,
  tint?: number,
): void {
  const rect = sheet.frames[frame];
  if (!rect || rect.w <= 0 || rect.h <= 0) {
    return;
  }
  const scale = size / Math.max(rect.w, rect.h);
  const dw = Math.max(1, Math.round(rect.w * scale));
  const dh = Math.max(1, Math.round(rect.h * scale));
  const tile = document.createElement("canvas");
  tile.width = dw;
  tile.height = dh;
  const tileCtx = tile.getContext("2d");
  if (!tileCtx) {
    return;
  }
  tileCtx.imageSmoothingEnabled = true;
  tileCtx.drawImage(sheet.image, rect.x, rect.y, rect.w, rect.h, 0, 0, dw, dh);
  if (tint !== undefined && tint !== 0xffffff) {
    tileCtx.globalCompositeOperation = "multiply";
    tileCtx.fillStyle = toCss(tint);
    tileCtx.fillRect(0, 0, dw, dh);
    tileCtx.globalCompositeOperation = "destination-in";
    tileCtx.drawImage(sheet.image, rect.x, rect.y, rect.w, rect.h, 0, 0, dw, dh);
    tileCtx.globalCompositeOperation = "source-over";
  }
  ctx.drawImage(tile, cx - dw / 2, cy - dh / 2);
}
