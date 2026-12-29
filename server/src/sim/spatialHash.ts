import { GAME_CONFIG, buildingAabb, playerExtent, resourceHashExtent, type Aabb } from "@gunsmash/shared";

export type SpatialKind = "building" | "zombie" | "player" | "resource" | "tank";

type HashRecord = {
  id: string;
  kind: SpatialKind;
  x: number;
  y: number;
  keys: number[];
  partyId: string;
};

/** Fits cells from about -512..3583 so radius queries past the map stay packed. */
const CELL_BIAS = 512;
const CELL_SHIFT = 12;

function cellKey(cx: number, cy: number): number {
  return ((cx + CELL_BIAS) << CELL_SHIFT) | (cy + CELL_BIAS);
}

export class SpatialHash {
  readonly cellSize: number;
  readonly buildingAabbs = new Map<string, Aabb>();

  private readonly cells = new Map<number, Set<string>>();
  private readonly records = new Map<string, HashRecord>();
  private readonly keyScratch: number[] = [];

  constructor(cellSize = GAME_CONFIG.WORLD.GRID_SIZE) {
    this.cellSize = cellSize;
  }

  insertBuilding(id: string, x: number, y: number, partyId = "", type = ""): void {
    const aabb = buildingAabb(type, x, y);
    this.buildingAabbs.set(id, aabb);
    this.upsert("building", id, x, y, this.keysForAabb(aabb), partyId);
  }

  insertResource(id: string, type: string, x: number, y: number): void {
    this.upsert("resource", id, x, y, this.keysForCircle(x, y, resourceHashExtent(type)), "");
  }

  upsertPlayer(id: string, x: number, y: number, radius: number = playerExtent(), partyId = ""): void {
    this.upsert("player", id, x, y, this.keysForCircle(x, y, radius), partyId);
  }

  upsertZombie(
    id: string,
    x: number,
    y: number,
    radius: number = GAME_CONFIG.ZOMBIES.RADIUS + GAME_CONFIG.ZOMBIES.HALF_LEN,
    partyId = "",
  ): void {
    const existing = this.records.get(id);
    if (
      existing &&
      existing.kind === "zombie" &&
      existing.partyId === partyId &&
      Math.floor(existing.x / this.cellSize) === Math.floor(x / this.cellSize) &&
      Math.floor(existing.y / this.cellSize) === Math.floor(y / this.cellSize)
    ) {
      existing.x = x;
      existing.y = y;
      return;
    }
    this.upsert("zombie", id, x, y, this.keysForCircle(x, y, radius), partyId);
  }

  remove(id: string): void {
    const record = this.records.get(id);
    if (!record) {
      this.buildingAabbs.delete(id);
      return;
    }
    for (const key of record.keys) {
      this.removeFromCell(key, id);
    }
    this.records.delete(id);
    this.buildingAabbs.delete(id);
  }

  nearbyIds(kind: SpatialKind, x: number, y: number, radius: number, partyId?: string): string[] {
    const ids: string[] = [];
    const seen = new Set<string>();
    this.fillKeysForCircle(x, y, radius, this.keyScratch);
    for (const key of this.keyScratch) {
      const cell = this.cells.get(key);
      if (!cell) {
        continue;
      }
      for (const id of cell) {
        if (seen.has(id)) {
          continue;
        }
        const record = this.records.get(id);
        if (!record || record.kind !== kind) {
          continue;
        }
        if (partyId && record.partyId !== partyId) {
          continue;
        }
        seen.add(id);
        ids.push(id);
      }
    }
    return ids;
  }

  nearbyBuildingAabbs(x: number, y: number, radius: number): Aabb[] {
    const boxes: Aabb[] = [];
    for (const id of this.nearbyIds("building", x, y, radius)) {
      const box = this.buildingAabbs.get(id);
      if (box) {
        boxes.push(box);
      }
    }
    return boxes;
  }

  nearbyBuildingIds(x: number, y: number, radius: number, partyId?: string): string[] {
    return this.nearbyIds("building", x, y, radius, partyId);
  }

  nearbyZombieIds(x: number, y: number, radius: number, partyId?: string): string[] {
    return this.nearbyIds("zombie", x, y, radius, partyId);
  }

  nearbyPlayerIds(x: number, y: number, radius: number, partyId?: string): string[] {
    return this.nearbyIds("player", x, y, radius, partyId);
  }

  nearbyResourceIds(x: number, y: number, radius: number): string[] {
    return this.nearbyIds("resource", x, y, radius);
  }

  upsertTank(id: string, x: number, y: number, radius: number): void {
    this.upsert("tank", id, x, y, this.keysForCircle(x, y, radius), "");
  }

  nearbyTankIds(x: number, y: number, radius: number): string[] {
    return this.nearbyIds("tank", x, y, radius);
  }

  private upsert(kind: SpatialKind, id: string, x: number, y: number, keys: number[], partyId: string): void {
    const existing = this.records.get(id);
    if (existing) {
      if (existing.kind !== kind) {
        this.remove(id);
        this.upsert(kind, id, x, y, keys, partyId);
        return;
      }
      if (!sameKeys(existing.keys, keys)) {
        for (const key of existing.keys) {
          this.removeFromCell(key, id);
        }
        copyKeys(existing.keys, keys);
        for (const key of existing.keys) {
          this.addToCell(key, id);
        }
      }
      existing.x = x;
      existing.y = y;
      existing.partyId = partyId;
      return;
    }
    this.records.set(id, { id, kind, x, y, keys: keys.slice(), partyId });
    for (const key of keys) {
      this.addToCell(key, id);
    }
  }

  private addToCell(key: number, id: string): void {
    let cell = this.cells.get(key);
    if (!cell) {
      cell = new Set();
      this.cells.set(key, cell);
    }
    cell.add(id);
  }

  private removeFromCell(key: number, id: string): void {
    const cell = this.cells.get(key);
    if (!cell) {
      return;
    }
    cell.delete(id);
    if (cell.size === 0) {
      this.cells.delete(key);
    }
  }

  private keysForCircle(x: number, y: number, radius: number): number[] {
    this.fillKeysForCircle(x, y, radius, this.keyScratch);
    return this.keyScratch;
  }

  private keysForAabb(box: Aabb): number[] {
    this.fillKeys(box.minX, box.minY, box.maxX, box.maxY, this.keyScratch);
    return this.keyScratch;
  }

  private fillKeysForCircle(x: number, y: number, radius: number, out: number[]): void {
    this.fillKeys(x - radius, y - radius, x + radius, y + radius, out);
  }

  private fillKeys(minX: number, minY: number, maxX: number, maxY: number, out: number[]): void {
    const x0 = Math.floor(minX / this.cellSize);
    const y0 = Math.floor(minY / this.cellSize);
    const x1 = Math.floor(maxX / this.cellSize);
    const y1 = Math.floor(maxY / this.cellSize);
    out.length = 0;
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cx = x0; cx <= x1; cx += 1) {
        out.push(cellKey(cx, cy));
      }
    }
  }
}

function sameKeys(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

function copyKeys(dest: number[], src: readonly number[]): void {
  dest.length = src.length;
  for (let i = 0; i < src.length; i += 1) {
    dest[i] = src[i] ?? 0;
  }
}
