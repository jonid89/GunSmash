import { BuildingType, GAME_CONFIG } from "@zombs/shared";
import { Graphics, type Container } from "pixi.js";

const SIZE = 200;
const MARGIN = 12;
const DOT = 3;
const MINIMAP_MS = 125;

type Pos = { x: number; y: number };
type BuildingLike = { type: string; x: number; y: number; ownerId?: string };

export function startMinimapLoop(
  map: Graphics,
  getSnapshot: () => {
    localId: string;
    players: Iterable<[string, Pos]>;
    buildings: Iterable<[string, BuildingLike]>;
  },
): () => void {
  const paint = (): void => {
    const snapshot = getSnapshot();
    redrawMinimap(map, snapshot.localId, snapshot.players, snapshot.buildings);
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
  map.position.set(viewWidth - SIZE - MARGIN, viewHeight - SIZE - MARGIN);
}

export function redrawMinimap(
  map: Graphics,
  localId: string,
  players: Iterable<[string, Pos]>,
  buildings: Iterable<[string, BuildingLike]>,
): void {
  map.clear();
  map.rect(0, 0, SIZE, SIZE).fill({ color: 0x0c120c, alpha: 0.82 });
  map.rect(0, 0, SIZE, SIZE).stroke({ width: 2, color: 0x3f5a3f, alpha: 0.9 });

  for (const [, building] of buildings) {
    if (building.type !== BuildingType.STASH || building.ownerId !== localId) {
      continue;
    }
    drawDot(map, building.x, building.y, 0xfacc15, 4);
  }

  for (const [id, player] of players) {
    if (id === localId) {
      continue;
    }
    drawDot(map, player.x, player.y, 0x9ca3af, DOT);
  }

  for (const [id, player] of players) {
    if (id !== localId) {
      continue;
    }
    drawDot(map, player.x, player.y, 0xf8fafc, DOT);
  }
}

function drawDot(
  map: Graphics,
  worldX: number,
  worldY: number,
  color: number,
  radius: number,
): void {
  const x = ((worldX - GAME_CONFIG.WORLD.MAP.minX) / GAME_CONFIG.WORLD.MAP.width) * SIZE;
  const y = ((worldY - GAME_CONFIG.WORLD.MAP.minY) / GAME_CONFIG.WORLD.MAP.height) * SIZE;
  map.circle(x, y, radius).fill({ color });
}
