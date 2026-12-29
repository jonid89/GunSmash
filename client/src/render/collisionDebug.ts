import {
  GAME_CONFIG,
  ResourceType,
  aabbFromCenter,
  buildingAabb,
  buildingWalkableForPlayers,
  getHurtbox,
  zombieCapsule,
  playerHalfLen,
  playerRadius,
  mapObstacleAabbs,
  mapObstacleCircles,
  type Aabb,
  type CapsuleAxis,
} from "@gunsmash/shared";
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

  for (const box of mapObstacleAabbs()) {
    drawBox(gfx, box, 0x94a3b8, 2);
  }
  for (const circle of mapObstacleCircles()) {
    gfx
      .circle(circle.x, circle.y, circle.radius)
      .fill({ color: 0x94a3b8, alpha: FILL })
      .stroke({ width: 2, color: 0x94a3b8, alpha: STROKE });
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
    const size =
      node.type === ResourceType.WOOD
        ? GAME_CONFIG.RESOURCES.TREE_SIZE
        : GAME_CONFIG.RESOURCES.ROCK_SIZE;
    drawBox(gfx, aabbFromCenter(node.x, node.y, size), node.type === ResourceType.WOOD ? 0x22c55e : 0xf472b6, 2);
  });

  forEachMap(room.state.players, (player: { x?: number; y?: number }) => {
    if (typeof player.x !== "number" || typeof player.y !== "number") {
      return;
    }
    gfx
      .circle(player.x, player.y, GAME_CONFIG.PLAYER.HIT_RADIUS)
      .fill({ color: 0xfb923c, alpha: FILL })
      .stroke({ width: 1, color: 0xfb923c, alpha: STROKE });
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

  forEachMap(room.state.tanks, (tank: { x?: number; y?: number; hp?: number }) => {
    if (typeof tank.x !== "number" || typeof tank.y !== "number" || (tank.hp ?? 1) <= 0) {
      return;
    }
    gfx
      .circle(tank.x, tank.y, GAME_CONFIG.TANKS.HIT_RADIUS)
      .fill({ color: 0xf59e0b, alpha: FILL })
      .stroke({ width: 1, color: 0xf59e0b, alpha: STROKE });
    drawCapsule(gfx, tank.x, tank.y, GAME_CONFIG.TANKS.RADIUS, 0, 0xfbbf24);
  });
}

function drawBox(gfx: Graphics, box: Aabb, color: number, strokeWidth = 1): void {
  gfx
    .rect(box.minX, box.minY, box.maxX - box.minX, box.maxY - box.minY)
    .fill({ color, alpha: FILL })
    .stroke({ width: strokeWidth, color, alpha: STROKE });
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
