import {
  GAME_CONFIG,
  ResourceType,
  aabbFromCenter,
  buildingAabb,
  buildingWalkableForPlayers,
  getHurtbox,
  playerHurtbox,
  zombieCapsule,
  playerHalfLen,
  playerRadius,
  type Aabb,
  type CapsuleAxis,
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
      buildingAabb(building.type ?? "", building.x, building.y),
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
    const hurt = playerHurtbox(player.x, player.y);
    drawCapsule(gfx, hurt.x, hurt.y, hurt.radius, hurt.halfLen, 0xfb923c, hurt.axis ?? "y");
    drawCapsule(gfx, player.x, player.y, playerRadius(), playerHalfLen(), 0xfde047);
  });

  forEachMap(room.state.zombies, (zombie: { x?: number; y?: number; type?: number }) => {
    if (typeof zombie.x !== "number" || typeof zombie.y !== "number") {
      return;
    }
    const cap = zombieCapsule(zombie.x, zombie.y, zombie.type ?? 0);
    const hurt = getHurtbox(cap.x, cap.y, zombie.type ?? 0);
    drawCapsule(gfx, hurt.x, hurt.y, hurt.radius, hurt.halfLen, 0xfb7185, hurt.axis ?? "y");
    drawCapsule(gfx, cap.x, cap.y, cap.radius, cap.halfLen, 0xef4444, cap.axis ?? "y");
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
  axis: CapsuleAxis = "y",
): void {
  const span = 2 * halfLen + 2 * radius;
  if (axis === "x") {
    gfx
      .roundRect(x - halfLen - radius, y - radius, span, radius * 2, radius)
      .fill({ color, alpha: FILL })
      .stroke({ width: 1, color, alpha: STROKE });
    return;
  }
  gfx
    .roundRect(x - radius, y - halfLen - radius, radius * 2, span, radius)
    .fill({ color, alpha: FILL })
    .stroke({ width: 1, color, alpha: STROKE });
}
