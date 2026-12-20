import { mulberry32 } from "@gunsmash/shared";
import { PALETTE, toCss } from "../render/palette";

const STAR_COUNT = 90;
const STAR_SEED = 0x51a7;

let resizeBound = false;

export function startMenuBackdrop(): void {
  paint();
  if (resizeBound) {
    return;
  }
  resizeBound = true;
  window.addEventListener("resize", () => {
    paint();
  });
}

function paint(): void {
  const canvas = document.getElementById("start-menu-scene");
  if (!(canvas instanceof HTMLCanvasElement)) {
    return;
  }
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
  ctx.fillStyle = toCss(PALETTE.world.grass);
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = toCss(PALETTE.world.grassEdge);
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, width - 8, height - 8);

  const rand = mulberry32(STAR_SEED);
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < STAR_COUNT; i += 1) {
    const x = rand() * width;
    const y = rand() * height;
    const radius = 0.6 + rand() * 1.3;
    ctx.globalAlpha = 0.4 + rand() * 0.6;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
