import { Graphics } from "pixi.js";

export type BuildingVisual = {
  sizeScale: number;
  draw: (body: Graphics, size: number) => void;
};

export type ZombieVisual = {
  size: number;
  fill: number;
  stroke: number;
};

const WALL_WOOD = 0x92400e;
const WALL_WOOD_STROKE = 0x451a03;
const WALL_STONE = 0x6b7280;
const WALL_STONE_STROKE = 0x374151;

const BUILDING_VISUALS: Record<string, BuildingVisual> = {
  stash00: {
    sizeScale: 1.4,
    draw: (body, size) => {
      body.rect(-size / 2, -size / 2, size, size).fill(0xeab308);
      body.stroke({ width: 2, color: 0xa16207 });
    },
  },
  wall00: {
    sizeScale: 1,
    draw: (body, size) => {
      body.rect(-size / 2, -size / 2, size, size).fill(WALL_WOOD);
      body.stroke({ width: 2, color: WALL_WOOD_STROKE });
    },
  },
  wall01: {
    sizeScale: 1,
    draw: (body, size) => {
      body.rect(-size / 2, -size / 2, size, size).fill(WALL_STONE);
      body.stroke({ width: 2, color: WALL_STONE_STROKE });
    },
  },
  tower00: {
    sizeScale: 1,
    draw: (body, size) => {
      body.rect(-size / 2, -size / 2, size, size).fill(0x6b7280);
      body.stroke({ width: 2, color: 0x374151 });
      body.circle(0, 0, size * 0.22).fill(0x3b82f6);
    },
  },
  tower01: {
    sizeScale: 1,
    draw: (body, size) => {
      body.rect(-size / 2, -size / 2, size, size).fill(0x6b7280);
      body.stroke({ width: 2, color: 0x0f172a });
      body.circle(0, 0, size * 0.28).fill(0x1e3a5f);
      body.circle(0, 0, size * 0.12).fill(0xfef3c7);
    },
  },
  tower02: {
    sizeScale: 1,
    draw: (body, size) => {
      body.rect(-size / 2, -size / 2, size, size).fill(0x6b7280);
      body.stroke({ width: 2, color: 0x0f172a });
      body.circle(0, 0, size * 0.28).fill(0x1e3a5f);
      body.circle(0, 0, size * 0.12).fill(0xf59e0b);
    },
  },
};

const ZOMBIE_VISUALS: Record<string, ZombieVisual> = {
  zombie00: { size: 22, fill: 0xdc2626, stroke: 0x7f1d1d },
  zombie01: { size: 16, fill: 0xf97316, stroke: 0x9a3412 },
  zombie02: { size: 32, fill: 0x7c3aed, stroke: 0x4c1d95 },
};

const FALLBACK_BUILDING: BuildingVisual = {
  sizeScale: 1,
  draw: (body, size) => {
    body.rect(-size / 2, -size / 2, size, size).fill(0x6b7280);
    body.stroke({ width: 2, color: 0x374151 });
  },
};

const FALLBACK_ZOMBIE: ZombieVisual = { size: 22, fill: 0xdc2626, stroke: 0x7f1d1d };

export function lookupBuildingVisual(visualId: string): BuildingVisual {
  return BUILDING_VISUALS[visualId] ?? FALLBACK_BUILDING;
}

export function lookupZombieVisual(visualId: string): ZombieVisual {
  return ZOMBIE_VISUALS[visualId] ?? FALLBACK_ZOMBIE;
}
