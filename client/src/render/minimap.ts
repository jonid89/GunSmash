import { BuildingType, GAME_CONFIG, buildingFootprintCenter } from "@gunsmash/shared";
import { Graphics, type Container } from "pixi.js";
import { PALETTE } from "./palette";
import { hudRootPx, syncUiScale } from "../ui/scale";

const DRAW_SIZE = 200;
const SIZE_REM = 8.333;
const MARGIN_REM = 0.5;
const DOT = 3;
const MINIMAP_MS = 125;

type Pos = { x: number; y: number; partyId?: string; isConnected?: boolean };
type BuildingLike = { type: string; x: number; y: number; ownerId?: string; partyId?: string };

export function startMinimapLoop(
  map: Graphics,
  getSnapshot: () => {
    localId: string;
    partyId?: string;
    players: Iterable<[string, Pos]>;
    buildings: Iterable<[string, BuildingLike]>;
  },
): () => void {
  const paint = (): void => {
    const snapshot = getSnapshot();
    redrawMinimap(map, snapshot.localId, snapshot.partyId, snapshot.players, snapshot.buildings);
  };
  paint();
  const timer = window.setInterval(paint, MINIMAP_MS);
  return () => {
    window.clearInterval(timer);
  };
}

export function createMinimap(ui: Container): Graphics {
  const map = new Graphics();
  map.eventMode = "none";
  ui.addChild(map);
  return map;
}

export function layoutMinimap(
  map: Graphics,
  viewWidth: number,
  viewHeight: number,
): void {
  syncUiScale();
  const root = hudRootPx();
  const size = SIZE_REM * root;
  const marginRem = document.body.classList.contains("mobile-ui") ? MARGIN_REM / 2 : MARGIN_REM;
  const margin = marginRem * root;
  map.scale.set(size / DRAW_SIZE);
  map.position.set(viewWidth - size - margin, viewHeight - size - margin);
}

export function redrawMinimap(
  map: Graphics,
  localId: string,
  partyId: string | undefined,
  players: Iterable<[string, Pos]>,
  buildings: Iterable<[string, BuildingLike]>,
): void {
  map.clear();
  map.rect(0, 0, DRAW_SIZE, DRAW_SIZE).fill({ color: PALETTE.minimap.fill, alpha: 0.82 });
  map.rect(0, 0, DRAW_SIZE, DRAW_SIZE).stroke({ width: 2, color: PALETTE.minimap.border, alpha: 0.9 });
  const arena = minimapArena();
  map.rect(arena.x, arena.y, arena.w, arena.h).stroke({ width: 1.5, color: PALETTE.minimap.border, alpha: 0.7 });

  for (const [, building] of buildings) {
    const partyMatch = partyId ? building.partyId === partyId : building.ownerId === localId;
    if (building.type !== BuildingType.CASTLE || !partyMatch) {
      continue;
    }
    const origin = buildingFootprintCenter(building.type, building.x, building.y);
    drawDot(map, origin.x, origin.y, PALETTE.minimap.castle, 4);
  }

  for (const [id, player] of players) {
    if (id === localId) {
      continue;
    }
    if (player.isConnected === false) {
      continue;
    }
    drawDot(map, player.x, player.y, PALETTE.minimap.other, DOT);
  }

  for (const [id, player] of players) {
    if (id !== localId) {
      continue;
    }
    drawDot(map, player.x, player.y, PALETTE.minimap.you, DOT);
  }
}

function drawDot(
  map: Graphics,
  worldX: number,
  worldY: number,
  color: number,
  radius: number,
): void {
  const arena = minimapArena();
  const x = arena.x + ((worldX - GAME_CONFIG.WORLD.MAP.minX) / GAME_CONFIG.WORLD.MAP.width) * arena.w;
  const y = arena.y + ((worldY - GAME_CONFIG.WORLD.MAP.minY) / GAME_CONFIG.WORLD.MAP.height) * arena.h;
  map.circle(x, y, radius).fill({ color });
}

function minimapArena(): { x: number; y: number; w: number; h: number } {
  const mapW = GAME_CONFIG.WORLD.MAP.width;
  const mapH = GAME_CONFIG.WORLD.MAP.height;
  const scale = Math.min(DRAW_SIZE / mapW, DRAW_SIZE / mapH);
  const w = mapW * scale;
  const h = mapH * scale;
  return {
    x: (DRAW_SIZE - w) / 2,
    y: (DRAW_SIZE - h) / 2,
    w,
    h,
  };
}
