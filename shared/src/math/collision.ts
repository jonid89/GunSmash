export type Circle = {
  x: number;
  y: number;
  radius: number;
};

/** Vertical stadium: circle of `radius` swept along a segment of length `2 * halfLen`. */
export type Capsule = {
  x: number;
  y: number;
  radius: number;
  halfLen: number;
};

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
  const testY = closestVerticalSegYToAabb(capsule.y, capsule.halfLen, box);
  const closest = closestPointOnAabb(capsule.x, testY, box);
  return Math.max(0, Math.hypot(closest.x - capsule.x, closest.y - testY) - capsule.radius);
}

export function resolveCapsuleAabb(capsule: Capsule, box: Aabb): { x: number; y: number } {
  const testY = closestVerticalSegYToAabb(capsule.y, capsule.halfLen, box);
  const resolved = resolveCircleAabb({ x: capsule.x, y: testY, radius: capsule.radius }, box);
  return {
    x: resolved.x,
    y: capsule.y + (resolved.y - testY),
  };
}

export function resolveCapsuleCapsule(moving: Capsule, solid: Capsule): { x: number; y: number } {
  const a0 = moving.y - moving.halfLen;
  const a1 = moving.y + moving.halfLen;
  const b0 = solid.y - solid.halfLen;
  const b1 = solid.y + solid.halfLen;
  const dx = moving.x - solid.x;
  let dy = 0;
  if (a1 < b0) {
    dy = a1 - b0;
  } else if (b1 < a0) {
    dy = a0 - b1;
  }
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

export function verticalCapsuleGap(a: Capsule, b: Capsule): number {
  const a0 = a.y - a.halfLen;
  const a1 = a.y + a.halfLen;
  const b0 = b.y - b.halfLen;
  const b1 = b.y + b.halfLen;
  const dx = a.x - b.x;
  let dy = 0;
  if (a1 < b0) {
    dy = a1 - b0;
  } else if (b1 < a0) {
    dy = a0 - b1;
  }
  return Math.max(0, Math.hypot(dx, dy) - a.radius - b.radius);
}

export function distSqPointToVerticalCapsule(px: number, py: number, capsule: Capsule): number {
  const qy = clampNum(py, capsule.y - capsule.halfLen, capsule.y + capsule.halfLen);
  const dx = px - capsule.x;
  const dy = py - qy;
  return dx * dx + dy * dy;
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
  const y0 = capsule.y - capsule.halfLen;
  const y1 = capsule.y + capsule.halfLen;
  const cx = capsule.x;
  const r2 = capsule.radius * capsule.radius;
  let bestT = 0;
  let bestDistSq = Infinity;

  const considerRayT = (t: number): void => {
    if (t < 0 || t > range) {
      return;
    }
    const py = originY + dirY * t;
    const qy = py < y0 ? y0 : py > y1 ? y1 : py;
    const dx = originX + dirX * t - cx;
    const dy = originY + dirY * t - qy;
    const distSq = dx * dx + dy * dy;
    if (distSq < bestDistSq - 1e-9 || (distSq <= bestDistSq + 1e-9 && t < bestT)) {
      bestDistSq = distSq;
      bestT = t;
    }
  };

  const considerSpineY = (qy: number): void => {
    const wx = cx - originX;
    const wy = qy - originY;
    let t = wx * dirX + wy * dirY;
    if (t < 0) {
      t = 0;
    } else if (t > range) {
      t = range;
    }
    considerRayT(t);
  };

  considerSpineY(y0);
  considerSpineY(y1);
  considerRayT(0);
  considerRayT(range);
  if (Math.abs(dirX) > 1e-8) {
    considerRayT((cx - originX) / dirX);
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

function clampNum(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
