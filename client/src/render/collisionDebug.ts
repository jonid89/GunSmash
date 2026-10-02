import {
  GAME_CONFIG,
  ResourceType,
  aabbFromCenter,
  buildingWalkableForPlayers,
  zombieHalfLen,
  zombieRadius,
  type Aabb,
} from "@zombs/shared";
import type { Room } from "@colyseus/sdk";
import { Graphics } from "pixi.js";
import { forEachMap } from "../net/schemaMaps";

const FILL = 0.18;
const STROKE = 0.9;

let enabled = false;

export function collisionDebugEnabled(): boolean {
  return enabled;
}

export function setCollisionDebugEnabled(value: boolean): void {
  enabled = value;
}

export function toggleCollisionDebug(): boolean {
  enabled = !enabled;
  return enabled;
}

export function paintCollisionDebug(gfx: Graphics, room: Room): void {
  gfx.clear();
  if (!enabled) {
    return;
  }

  forEachMap(room.state.buildings, (building: { type?: string; x?: number; y?: number }) => {
    if (typeof building.x !== "number" || typeof building.y !== "number") {
      return;
    }
    const walkable = buildingWalkableForPlayers(building.type ?? "");
    drawBox(
      gfx,
      aabbFromCenter(building.x, building.y, GAME_CONFIG.WORLD.GRID_SIZE),
      walkable ? 0xa78bfa : 0x38bdf8,
    );
  });

  forEachMap(room.state.resources, (node: { type?: string; x?: number; y?: number }) => {
    if (typeof node.x !== "number" || typeof node.y !== "number") {
      return;
    }
    if (node.type === ResourceType.WOOD) {
      drawCircle(gfx, node.x, node.y, GAME_CONFIG.RESOURCES.TREE_RADIUS, 0x22c55e);
      return;
    }
    drawBox(gfx, aabbFromCenter(node.x, node.y, GAME_CONFIG.RESOURCES.ROCK_SIZE), 0xf472b6, 2);
  });

  forEachMap(room.state.players, (player: { x?: number; y?: number }) => {
    if (typeof player.x !== "number" || typeof player.y !== "number") {
      return;
    }
    drawCapsule(gfx, player.x, player.y, GAME_CONFIG.PLAYER.RADIUS, GAME_CONFIG.PLAYER.HALF_LEN, 0xfde047);
  });

  forEachMap(room.state.zombies, (zombie: { x?: number; y?: number; type?: number }) => {
    if (typeof zombie.x !== "number" || typeof zombie.y !== "number") {
      return;
    }
    const type = zombie.type ?? 0;
    drawCapsule(gfx, zombie.x, zombie.y, zombieRadius(type), zombieHalfLen(type), 0xef4444);
  });
}

function drawBox(gfx: Graphics, box: Aabb, color: number, strokeWidth = 1): void {
  gfx
    .rect(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY)
    .fill({ color, alpha: FILL })
    .stroke({ width: strokeWidth, color, alpha: STROKE });
}

function drawCircle(gfx: Graphics, x: number, y: number, radius: number, color: number): void {
  gfx.circle(x, y, radius).fill({ color, alpha: FILL }).stroke({ width: 1, color, alpha: STROKE });
}

function drawCapsule(
  gfx: Graphics,
  x: number,
  y: number,
  radius: number,
  halfLen: number,
  color: number,
): void {
  const height = 2 * halfLen + 2 * radius;
  gfx
    .roundRect(x - radius, y - halfLen - radius, radius * 2, height, radius)
    .fill({ color, alpha: FILL })
    .stroke({ width: 1, color, alpha: STROKE });
}
