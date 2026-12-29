import { BuildingType, GAME_CONFIG, buildingFootprintCenter } from "@gunsmash/shared";
import { Graphics, type Container } from "pixi.js";
import { PALETTE } from "./palette";
import { hudRootPx, syncUiScale } from "../ui/scale";

const DRAW_WIDTH = 200;
const SIZE_REM = 8.333;
const MARGIN_REM = 0.5;
const DOT = 3;
const MINIMAP_MS = 125;

type Pos = { x: number; y: number; partyId?: string; isConnected?: boolean; isDead?: boolean };
type BuildingLike = { type: string; x: number; y: number; ownerId?: string; partyId?: string };

export function startMinimapLoop(
  map: Graphics,
  getSnapshot: () => {
    localId: string;
    partyId?: string;
    players: Iterable<[string, Pos]>;
    buildings: Iterable<[string, BuildingLike]>;
    tanks?: Iterable<[string, { x: number; y: number; hp?: number }]>;
    revealOpponents?: boolean;
  },
): () => void {
  const paint = (): void => {
    const snapshot = getSnapshot();
    redrawMinimap(
      map,
      snapshot.localId,
      snapshot.partyId,
      snapshot.players,
      snapshot.buildings,
      snapshot.revealOpponents === true,
      snapshot.tanks,
    );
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
  const width = SIZE_REM * root;
  const height = width * (GAME_CONFIG.WORLD.MAP.height / GAME_CONFIG.WORLD.MAP.width);
  const marginRem = document.body.classList.contains("mobile-ui") ? MARGIN_REM / 2 : MARGIN_REM;
  const margin = marginRem * root;
  const rootStyle = document.documentElement.style;
  rootStyle.setProperty("--minimap-width", `${SIZE_REM}rem`);
  rootStyle.setProperty("--minimap-height", `${SIZE_REM * (GAME_CONFIG.WORLD.MAP.height / GAME_CONFIG.WORLD.MAP.width)}rem`);
  rootStyle.setProperty("--minimap-margin", `${marginRem}rem`);
  map.scale.set(width / DRAW_WIDTH);
  map.position.set(viewWidth - width - margin, viewHeight - height - margin);
}

export function redrawMinimap(
  map: Graphics,
  localId: string,
  partyId: string | undefined,
  players: Iterable<[string, Pos]>,
  buildings: Iterable<[string, BuildingLike]>,
  revealOpponents = false,
  tanks?: Iterable<[string, { x: number; y: number; hp?: number }]>,
): void {
  const drawHeight = minimapDrawHeight();
  map.clear();
  map.rect(0, 0, DRAW_WIDTH, drawHeight).fill({ color: PALETTE.minimap.fill, alpha: 0.82 });
  map.rect(0, 0, DRAW_WIDTH, drawHeight).stroke({ width: 2, color: PALETTE.minimap.border, alpha: 0.9 });

  for (const [, building] of buildings) {
    const partyMatch = partyId ? building.partyId === partyId : building.ownerId === localId;
    if (building.type !== BuildingType.CASTLE || !partyMatch) {
      continue;
    }
    const origin = buildingFootprintCenter(building.type, building.x, building.y);
    drawDot(map, origin.x, origin.y, PALETTE.minimap.castle, 4);
  }

  if (revealOpponents) {
    for (const [id, player] of players) {
      if (id === localId) {
        continue;
      }
      if (player.isConnected === false || player.isDead) {
        continue;
      }
      if (!Number.isFinite(player.x) || !Number.isFinite(player.y)) {
        continue;
      }
      drawDot(map, player.x, player.y, PALETTE.minimap.other, DOT);
    }
  }

  if (tanks) {
    for (const [, tank] of tanks) {
      if ((tank.hp ?? 1) <= 0) {
        continue;
      }
      if (!Number.isFinite(tank.x) || !Number.isFinite(tank.y)) {
        continue;
      }
      drawDot(map, tank.x, tank.y, PALETTE.minimap.tank, DOT + 1);
    }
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
  const drawHeight = minimapDrawHeight();
  const x = ((worldX - GAME_CONFIG.WORLD.MAP.minX) / GAME_CONFIG.WORLD.MAP.width) * DRAW_WIDTH;
  const y = ((worldY - GAME_CONFIG.WORLD.MAP.minY) / GAME_CONFIG.WORLD.MAP.height) * drawHeight;
  map.circle(x, y, radius).fill({ color });
}

function minimapDrawHeight(): number {
  return DRAW_WIDTH * (GAME_CONFIG.WORLD.MAP.height / GAME_CONFIG.WORLD.MAP.width);
}
