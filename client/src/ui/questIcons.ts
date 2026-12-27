import type { PartyQuestId, QuestId } from "@gunsmash/shared";
import { PALETTE } from "../render/palette";
import { drawAtlasFrame, drawBuildingIcon, lookupWeaponVisual } from "../render/visualRegistry";
import { paintLook } from "./library";

const ICON_SIZE = 72;

type QuestVisual =
  | "slayer"
  | "builder"
  | "wood"
  | "stone"
  | "foreman"
  | "boss"
  | "clock"
  | "signup"
  | "moon";

export function appendQuestIcon(parent: HTMLElement, visual: QuestVisual): void {
  const wrap = document.createElement("div");
  wrap.className = "quest-icon";
  if (visual === "clock" || visual === "moon") {
    wrap.classList.add("quest-icon-emoji");
    wrap.textContent = visual === "clock" ? "🕐" : "🌙";
    parent.append(wrap);
    return;
  }
  if (visual === "signup") {
    wrap.classList.add("quest-icon-signup");
    const preview = document.createElement("button");
    preview.type = "button";
    preview.className = "quest-signup-preview";
    preview.textContent = "Sign Up";
    wrap.append(preview);
    parent.append(wrap);
    return;
  }
  const canvas = document.createElement("canvas");
  canvas.width = ICON_SIZE;
  canvas.height = ICON_SIZE;
  canvas.className = "quest-icon-canvas";
  wrap.append(canvas);
  paintQuestCanvas(canvas, visual);
  parent.append(wrap);
}

export function personalQuestVisual(id: QuestId): QuestVisual {
  switch (id) {
    case "signup_bonus":
      return "signup";
    case "kill_zombies":
      return "slayer";
    case "build_structures":
      return "builder";
    case "gather_wood":
      return "wood";
    case "gather_stone":
      return "stone";
    case "upgrade_buildings":
      return "foreman";
    case "kill_bosses":
      return "boss";
    case "play_time":
      return "clock";
    default:
      return "slayer";
  }
}

export function partyQuestVisual(id: PartyQuestId): QuestVisual {
  switch (id) {
    case "kill_zombies":
      return "slayer";
    case "kill_bosses":
      return "boss";
    case "upgrade_towers":
      return "foreman";
    case "reach_wave":
      return "moon";
    default:
      return "slayer";
  }
}

function paintQuestCanvas(canvas: HTMLCanvasElement, visual: Exclude<QuestVisual, "clock" | "signup" | "moon">): void {
  const size = ICON_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  canvas.width = size;
  canvas.height = size;
  ctx.clearRect(0, 0, size, size);
  if (visual === "builder") {
    drawBuildingIcon(canvas, "arrowTower", size);
    return;
  }
  if (visual === "foreman") {
    void paintLook(canvas, { kind: "building", visualId: "arrowTower", level: 5 });
    return;
  }
  if (visual === "boss") {
    stamp(ctx, "zombieWarlock_head.png", size * 0.5, size * 0.52, size * 0.92, PALETTE.zombie.warlockSkin);
    return;
  }
  if (visual === "wood") {
    stamp(ctx, "tree.png", size * 0.68, size * 0.7, size * 0.68);
    stamp(ctx, lookupWeaponVisual("pickaxe00").frame, size * 0.34, size * 0.34, size * 0.8, undefined, 0.45);
    return;
  }
  if (visual === "stone") {
    stamp(ctx, "rock.png", size * 0.68, size * 0.7, size * 0.64, PALETTE.resource.stone);
    stamp(ctx, lookupWeaponVisual("pickaxe00").frame, size * 0.34, size * 0.34, size * 0.8, undefined, 0.45);
    return;
  }
  stamp(ctx, "zombiePuker_puke.png", size * 0.5, size * 0.62, size * 0.7, PALETTE.fx.deathSplash);
  stamp(ctx, "zombieNormal_head.png", size * 0.5, size * 0.28, size * 0.55, PALETTE.zombie.skin);
  stamp(ctx, lookupWeaponVisual("beamSaber00").frame, size * 0.52, size * 0.5, size * 0.78, undefined, -0.7);
}

function stamp(
  ctx: CanvasRenderingContext2D,
  frame: string,
  cx: number,
  cy: number,
  size: number,
  tint?: number,
  rotation = 0,
): void {
  const tile = document.createElement("canvas");
  drawAtlasFrame(tile, frame, Math.max(8, Math.round(size)), tint);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.drawImage(tile, -tile.width / 2, -tile.height / 2);
  ctx.restore();
}
