export type Circle = {
  x: number;
  y: number;
  radius: number;
};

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
