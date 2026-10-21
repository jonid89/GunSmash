export type Circle = {
  x: number;
  y: number;
  radius: number;
};

/** Stadium: circle of `radius` swept along a segment of length `2 * halfLen`. Default axis is vertical (Y). */
export type CapsuleAxis = "x" | "y";

export type Capsule = {
  x: number;
  y: number;
  radius: number;
  halfLen: number;
  axis?: CapsuleAxis;
};

export function capsuleAxisOf(capsule: Capsule): CapsuleAxis {
  return capsule.axis === "x" ? "x" : "y";
}

export function capsuleExtent(radius: number, halfLen: number): number {
  return radius + halfLen;
}

export type Aabb = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

export function aabbFromCenter(x: number, y: number, size: number): Aabb {
  const half = size / 2;
  return {
    minX: x - half,
    minY: y - half,
    maxX: x + half,
    maxY: y + half,
  };
}

export function aabbsOverlap(a: Aabb, b: Aabb): boolean {
  return a.minX < b.maxX && a.maxX > b.minX && a.minY < b.maxY && a.maxY > b.minY;
}

export function closestPointOnAabb(
  x: number,
  y: number,
  box: Aabb,
): { x: number; y: number } {
  const insideX = x > box.minX && x < box.maxX;
  const insideY = y > box.minY && y < box.maxY;
  if (insideX && insideY) {
    const toMinX = x - box.minX;
    const toMaxX = box.maxX - x;
    const toMinY = y - box.minY;
    const toMaxY = box.maxY - y;
    const minPen = Math.min(toMinX, toMaxX, toMinY, toMaxY);
    if (minPen === toMinX) {
      return { x: box.minX, y };
    }
    if (minPen === toMaxX) {
      return { x: box.maxX, y };
    }
    if (minPen === toMinY) {
      return { x, y: box.minY };
    }
    return { x, y: box.maxY };
  }
  return {
    x: Math.min(box.maxX, Math.max(box.minX, x)),
    y: Math.min(box.maxY, Math.max(box.minY, y)),
  };
}

export function circleOverlapsAabb(circle: Circle, box: Aabb): boolean {
  const closestX = Math.min(box.maxX, Math.max(box.minX, circle.x));
  const closestY = Math.min(box.maxY, Math.max(box.minY, circle.y));
  const dx = circle.x - closestX;
  const dy = circle.y - closestY;
  return dx * dx + dy * dy <= circle.radius * circle.radius;
}

/** Parametric t along a ray of length `range`, or undefined if the slab is a miss. */
export function rayHitsAabb(
  originX: number,
  originY: number,
  dirX: number,
  dirY: number,
  range: number,
  box: Aabb,
): number | undefined {
  if (originX > box.minX && originX < box.maxX && originY > box.minY && originY < box.maxY) {
    return 0;
  }
  let tMin = 0;
  let tMax = range;
  if (!slab(originX, dirX, box.minX, box.maxX)) {
    return undefined;
  }
  if (!slab(originY, dirY, box.minY, box.maxY)) {
    return undefined;
  }
  if (tMin > tMax) {
    return undefined;
  }
  return tMin;

  function slab(origin: number, dir: number, min: number, max: number): boolean {
    if (Math.abs(dir) < 1e-8) {
      return origin >= min && origin <= max;
    }
    let t0 = (min - origin) / dir;
    let t1 = (max - origin) / dir;
    if (t0 > t1) {
      const swap = t0;
      t0 = t1;
      t1 = swap;
    }
    tMin = Math.max(tMin, t0);
    tMax = Math.min(tMax, t1);
    return tMin <= tMax;
  }
}

export function resolveCircleAabb(circle: Circle, box: Aabb): { x: number; y: number } {
  const closest = closestPointOnAabb(circle.x, circle.y, box);
  let dx = circle.x - closest.x;
  let dy = circle.y - closest.y;
  let dist = Math.hypot(dx, dy);

  if (dist === 0) {
    dx = 0;
    dy = -1;
    dist = 1;
  }

  const inside =
    circle.x > box.minX &&
    circle.x < box.maxX &&
    circle.y > box.minY &&
    circle.y < box.maxY;

  if (!inside && dist >= circle.radius) {
    return { x: circle.x, y: circle.y };
  }

  const push = inside ? dist + circle.radius : circle.radius - dist;
  const nx = dx / dist;
  const ny = dy / dist;
  return {
    x: circle.x + nx * push,
    y: circle.y + ny * push,
  };
}

export function resolveCircleAabbs(
  circle: Circle,
  boxes: readonly Aabb[],
): { x: number; y: number } {
  let x = circle.x;
  let y = circle.y;
  for (let pass = 0; pass < 3; pass += 1) {
    for (const box of boxes) {
      const resolved = resolveCircleAabb({ x, y, radius: circle.radius }, box);
      x = resolved.x;
      y = resolved.y;
    }
  }
  return { x, y };
}

export function resolveCircleCircle(moving: Circle, solid: Circle): { x: number; y: number } {
  const dx = moving.x - solid.x;
  const dy = moving.y - solid.y;
  const minDist = moving.radius + solid.radius;
  const distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist && distSq > 0) {
    return { x: moving.x, y: moving.y };
  }
  if (distSq === 0) {
    return { x: moving.x, y: moving.y - minDist };
  }
  const dist = Math.sqrt(distSq);
  const push = minDist - dist;
  return {
    x: moving.x + (dx / dist) * push,
    y: moving.y + (dy / dist) * push,
  };
}

export function resolveCircleCircles(
  circle: Circle,
  solids: readonly Circle[],
): { x: number; y: number } {
  let x = circle.x;
  let y = circle.y;
  for (let pass = 0; pass < 3; pass += 1) {
    for (const solid of solids) {
      const resolved = resolveCircleCircle({ x, y, radius: circle.radius }, solid);
      x = resolved.x;
      y = resolved.y;
    }
  }
  return { x, y };
}

export function capsuleOverlapsAabb(capsule: Capsule, box: Aabb): boolean {
  return capsuleAabbGap(capsule, box) <= 0;
}

export function capsuleAabbGap(capsule: Capsule, box: Aabb): number {
  const sample = closestSpineToAabb(capsule, box);
  const clampedX = Math.min(box.maxX, Math.max(box.minX, sample.x));
  const clampedY = Math.min(box.maxY, Math.max(box.minY, sample.y));
  return Math.max(0, Math.hypot(sample.x - clampedX, sample.y - clampedY) - capsule.radius);
}

export function resolveCapsuleAabb(capsule: Capsule, box: Aabb): { x: number; y: number } {
  const sample = closestSpineToAabb(capsule, box);
  const resolved = resolveCircleAabb({ x: sample.x, y: sample.y, radius: capsule.radius }, box);
  return {
    x: capsule.x + (resolved.x - sample.x),
    y: capsule.y + (resolved.y - sample.y),
  };
}

export function resolveCapsuleCapsule(moving: Capsule, solid: Capsule): { x: number; y: number } {
  const delta = spineDelta(moving, solid);
  const minDist = moving.radius + solid.radius;
  const distSq = delta.dx * delta.dx + delta.dy * delta.dy;
  if (distSq >= minDist * minDist && distSq > 0) {
    return { x: moving.x, y: moving.y };
  }
  if (distSq === 0) {
    return { x: moving.x, y: moving.y - minDist };
  }
  const dist = Math.sqrt(distSq);
  const push = minDist - dist;
  return {
    x: moving.x + (delta.dx / dist) * push,
    y: moving.y + (delta.dy / dist) * push,
  };
}

export function verticalCapsuleGap(a: Capsule, b: Capsule): number {
  return capsuleGap(a, b);
}

export function capsuleGap(a: Capsule, b: Capsule): number {
  const delta = spineDelta(a, b);
  return Math.max(0, Math.hypot(delta.dx, delta.dy) - a.radius - b.radius);
}

export function distSqPointToVerticalCapsule(px: number, py: number, capsule: Capsule): number {
  return distSqPointToCapsule(px, py, capsule);
}

export function distSqPointToCapsule(px: number, py: number, capsule: Capsule): number {
  const closest = closestOnSpine(capsule, { x: px, y: py });
  const dx = px - closest.x;
  const dy = py - closest.y;
  return dx * dx + dy * dy;
}

export function circleOverlapsCapsule(circle: Circle, capsule: Capsule): boolean {
  const reach = circle.radius + capsule.radius;
  return distSqPointToCapsule(circle.x, circle.y, capsule) <= reach * reach;
}

export function pointCapsuleGap(px: number, py: number, capsule: Capsule): number {
  return Math.max(0, Math.sqrt(distSqPointToCapsule(px, py, capsule)) - capsule.radius);
}

/** Distance along a unit-dir ray to the closest point on the capsule, or undefined. */
export function rayHitsVerticalCapsule(
  originX: number,
  originY: number,
  dirX: number,
  dirY: number,
  range: number,
  capsule: Capsule,
): number | undefined {
  return rayHitsCapsule(originX, originY, dirX, dirY, range, capsule);
}

export function rayHitsCapsule(
  originX: number,
  originY: number,
  dirX: number,
  dirY: number,
  range: number,
  capsule: Capsule,
): number | undefined {
  const horizontal = capsuleAxisOf(capsule) === "x";
  const x0 = horizontal ? capsule.x - capsule.halfLen : capsule.x;
  const x1 = horizontal ? capsule.x + capsule.halfLen : capsule.x;
  const y0 = horizontal ? capsule.y : capsule.y - capsule.halfLen;
  const y1 = horizontal ? capsule.y : capsule.y + capsule.halfLen;
  const r2 = capsule.radius * capsule.radius;
  let bestT = 0;
  let bestDistSq = Infinity;

  const considerRayT = (t: number): void => {
    if (t < 0 || t > range) {
      return;
    }
    const px = originX + dirX * t;
    const py = originY + dirY * t;
    const qx = horizontal ? clampNum(px, x0, x1) : capsule.x;
    const qy = horizontal ? capsule.y : clampNum(py, y0, y1);
    const dx = px - qx;
    const dy = py - qy;
    const distSq = dx * dx + dy * dy;
    if (distSq < bestDistSq - 1e-9 || (distSq <= bestDistSq + 1e-9 && t < bestT)) {
      bestDistSq = distSq;
      bestT = t;
    }
  };

  const considerSpine = (qx: number, qy: number): void => {
    const wx = qx - originX;
    const wy = qy - originY;
    let t = wx * dirX + wy * dirY;
    if (t < 0) {
      t = 0;
    } else if (t > range) {
      t = range;
    }
    considerRayT(t);
  };

  considerSpine(x0, y0);
  considerSpine(x1, y1);
  considerRayT(0);
  considerRayT(range);
  if (Math.abs(dirX) > 1e-8) {
    considerRayT((x0 - originX) / dirX);
    considerRayT((x1 - originX) / dirX);
  }
  if (Math.abs(dirY) > 1e-8) {
    considerRayT((y0 - originY) / dirY);
    considerRayT((y1 - originY) / dirY);
  }

  if (bestDistSq > r2) {
    return undefined;
  }
  return bestT;
}

function closestSpineToAabb(capsule: Capsule, box: Aabb): { x: number; y: number } {
  if (capsuleAxisOf(capsule) === "x") {
    return { x: closestHorizontalSegXToAabb(capsule.x, capsule.halfLen, box), y: capsule.y };
  }
  return { x: capsule.x, y: closestVerticalSegYToAabb(capsule.y, capsule.halfLen, box) };
}

export function closestPointOnCapsuleSpine(capsule: Capsule, px: number, py: number): { x: number; y: number } {
  return closestOnSpine(capsule, { x: px, y: py });
}

function closestOnSpine(capsule: Capsule, point: { x: number; y: number }): { x: number; y: number } {
  if (capsuleAxisOf(capsule) === "x") {
    return { x: clampNum(point.x, capsule.x - capsule.halfLen, capsule.x + capsule.halfLen), y: capsule.y };
  }
  return { x: capsule.x, y: clampNum(point.y, capsule.y - capsule.halfLen, capsule.y + capsule.halfLen) };
}

function spineDelta(a: Capsule, b: Capsule): { dx: number; dy: number } {
  const aH = capsuleAxisOf(a) === "x";
  const bH = capsuleAxisOf(b) === "x";
  if (!aH && !bH) {
    return { dx: a.x - b.x, dy: intervalDelta(a.y, a.halfLen, b.y, b.halfLen) };
  }
  if (aH && bH) {
    return { dx: intervalDelta(a.x, a.halfLen, b.x, b.halfLen), dy: a.y - b.y };
  }
  if (!aH && bH) {
    const ay = clampNum(b.y, a.y - a.halfLen, a.y + a.halfLen);
    const bx = clampNum(a.x, b.x - b.halfLen, b.x + b.halfLen);
    return { dx: a.x - bx, dy: ay - b.y };
  }
  const ax = clampNum(b.x, a.x - a.halfLen, a.x + a.halfLen);
  const by = clampNum(a.y, b.y - b.halfLen, b.y + b.halfLen);
  return { dx: ax - b.x, dy: a.y - by };
}

function intervalDelta(aCenter: number, aHalf: number, bCenter: number, bHalf: number): number {
  const a0 = aCenter - aHalf;
  const a1 = aCenter + aHalf;
  const b0 = bCenter - bHalf;
  const b1 = bCenter + bHalf;
  if (a1 < b0) {
    return a1 - b0;
  }
  if (b1 < a0) {
    return a0 - b1;
  }
  return 0;
}

function closestVerticalSegYToAabb(cy: number, halfLen: number, box: Aabb): number {
  const y0 = cy - halfLen;
  const y1 = cy + halfLen;
  if (y1 < box.minY) {
    return y1;
  }
  if (y0 > box.maxY) {
    return y0;
  }
  const lo = Math.max(y0, box.minY);
  const hi = Math.min(y1, box.maxY);
  return clampNum(cy, lo, hi);
}

function closestHorizontalSegXToAabb(cx: number, halfLen: number, box: Aabb): number {
  const x0 = cx - halfLen;
  const x1 = cx + halfLen;
  if (x1 < box.minX) {
    return x1;
  }
  if (x0 > box.maxX) {
    return x0;
  }
  const lo = Math.max(x0, box.minX);
  const hi = Math.min(x1, box.maxX);
  return clampNum(cx, lo, hi);
}

function clampNum(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
