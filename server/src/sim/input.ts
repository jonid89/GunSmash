import type { PlayerInput } from "@zombs/shared";
import type { StoredInput } from "../types/inputBuffer.js";

export function parsePlayerInput(message: unknown): StoredInput | undefined {
  if (typeof message !== "object" || message === null) {
    return undefined;
  }
  const raw = message as PlayerInput;
  if (typeof raw.seq !== "number" || !Number.isFinite(raw.seq) || raw.seq < 0) {
    return undefined;
  }
  if (typeof raw.moveX !== "number" || typeof raw.moveY !== "number") {
    return undefined;
  }
  if (!Number.isFinite(raw.moveX) || !Number.isFinite(raw.moveY)) {
    return undefined;
  }
  if (typeof raw.aim !== "number" || !Number.isFinite(raw.aim)) {
    return undefined;
  }

  const { x, y } = clampUnit(raw.moveX, raw.moveY);
  return {
    seq: raw.seq >>> 0,
    moveX: x,
    moveY: y,
    aim: raw.aim,
    isShooting: raw.isShooting === true,
    isHarvesting: raw.isHarvesting === true,
  };
}

function clampUnit(moveX: number, moveY: number): { x: number; y: number } {
  const length = Math.hypot(moveX, moveY);
  if (length <= 1) {
    return { x: moveX, y: moveY };
  }
  return { x: moveX / length, y: moveY / length };
}
