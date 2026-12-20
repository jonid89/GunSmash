import {
  MAP_ASTEROID_RADIUS,
  MAP_ASTEROIDS,
  MAP_SHIP,
  MAP_STATION,
  type MapNormBox,
} from "../config/map.js";
import {
  rayHitsAabb,
  rayHitsCapsule,
  resolveCapsuleAabb,
  resolveCapsuleCapsule,
  type Aabb,
  type Capsule,
  type Circle,
} from "./collision.js";

function rotateNormBox(box: MapNormBox, rotation: number): MapNormBox {
  const turns = Math.round(rotation / (Math.PI / 2)) % 4;
  const normalized = ((turns % 4) + 4) % 4;
  if (normalized === 0) {
    return box;
  }
  if (normalized === 1) {
    return {
      minX: 1 - box.maxY,
      minY: box.minX,
      maxX: 1 - box.minY,
      maxY: box.maxX,
    };
  }
  if (normalized === 2) {
    return {
      minX: 1 - box.maxX,
      minY: 1 - box.maxY,
      maxX: 1 - box.minX,
      maxY: 1 - box.minY,
    };
  }
  return {
    minX: box.minY,
    minY: 1 - box.maxX,
    maxX: box.maxY,
    maxY: 1 - box.minX,
  };
}

function boxesFromSprite(
  cx: number,
  cy: number,
  width: number,
  height: number,
  boxes: readonly MapNormBox[],
  rotation = 0,
): Aabb[] {
  const left = cx - width / 2;
  const top = cy - height / 2;
  return boxes.map((box) => {
    const rotated = rotateNormBox(box, rotation);
    return {
      minX: left + rotated.minX * width,
      minY: top + rotated.minY * height,
      maxX: left + rotated.maxX * width,
      maxY: top + rotated.maxY * height,
    };
  });
}

export function mapObstacleAabbs(): Aabb[] {
  return [
    ...boxesFromSprite(
      MAP_STATION.x,
      MAP_STATION.y,
      MAP_STATION.size,
      MAP_STATION.size,
      MAP_STATION.boxes,
      MAP_STATION.rotation,
    ),
    ...boxesFromSprite(MAP_SHIP.x, MAP_SHIP.y, MAP_SHIP.width, MAP_SHIP.height, MAP_SHIP.boxes),
  ];
}

export function mapObstacleCircles(): Circle[] {
  return MAP_ASTEROIDS.map((asteroid) => ({
    x: asteroid.x,
    y: asteroid.y,
    radius: asteroid.size * MAP_ASTEROID_RADIUS,
  }));
}

export function mapObstacleBlocks(x: number, y: number, pad = 0): boolean {
  for (const box of mapObstacleAabbs()) {
    if (x >= box.minX - pad && x <= box.maxX + pad && y >= box.minY - pad && y <= box.maxY + pad) {
      return true;
    }
  }
  for (const circle of mapObstacleCircles()) {
    const dx = x - circle.x;
    const dy = y - circle.y;
    const reach = circle.radius + pad;
    if (dx * dx + dy * dy <= reach * reach) {
      return true;
    }
  }
  return false;
}

export function firstMapObstacleHit(
  originX: number,
  originY: number,
  dirX: number,
  dirY: number,
  range: number,
): number | undefined {
  let closest: number | undefined;
  for (const box of mapObstacleAabbs()) {
    const t = rayHitsAabb(originX, originY, dirX, dirY, range, box);
    if (t === undefined) {
      continue;
    }
    if (closest === undefined || t < closest) {
      closest = t;
    }
  }
  for (const circle of mapObstacleCircles()) {
    const t = rayHitsCapsule(originX, originY, dirX, dirY, range, {
      x: circle.x,
      y: circle.y,
      radius: circle.radius,
      halfLen: 0,
    });
    if (t === undefined) {
      continue;
    }
    if (closest === undefined || t < closest) {
      closest = t;
    }
  }
  return closest;
}

export function mapSegmentBlocked(fromX: number, fromY: number, toX: number, toY: number): boolean {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) {
    return mapObstacleBlocks(fromX, fromY);
  }
  const t = firstMapObstacleHit(fromX, fromY, dx / dist, dy / dist, dist);
  return t !== undefined && t < dist - 0.5;
}

export function separateCapsuleFromMap(capsule: Capsule): { x: number; y: number } {
  let x = capsule.x;
  let y = capsule.y;
  const boxes = mapObstacleAabbs();
  const circles = mapObstacleCircles();
  for (let pass = 0; pass < 3; pass += 1) {
    for (const box of boxes) {
      const resolved = resolveCapsuleAabb({ ...capsule, x, y }, box);
      x = resolved.x;
      y = resolved.y;
    }
    for (const circle of circles) {
      const resolved = resolveCapsuleCapsule(
        { ...capsule, x, y },
        { x: circle.x, y: circle.y, radius: circle.radius, halfLen: 0 },
      );
      x = resolved.x;
      y = resolved.y;
    }
  }
  return { x, y };
}
