/** Shared hold pose so client aim, server hitscan, and shot VFX use the same muzzle. */
export const MECH_AIM = {
  facingOffset: Math.PI / 2,
  handX: 16,
  handY: 0,
  weaponForward: 8,
  saberForward: 16,
  gripAnchor: 0.82,
  saberGripAnchor: 0.79,
} as const;

export function isRangedWeapon(weapon: string | undefined): boolean {
  return weapon === "automaticRifle" || weapon === "sniper" || weapon === "bazooka";
}

export function mechWeaponDisplayHeight(visualId: string | undefined): number {
  const id = visualId ?? "";
  if (id.includes("sniper")) {
    return 46;
  }
  if (id.includes("bazooka")) {
    return 38;
  }
  if (id.includes("beamSaber")) {
    return 40;
  }
  return 42;
}

export function weaponMuzzleWorld(
  x: number,
  y: number,
  aim: number,
  weapon: string | undefined,
): { x: number; y: number } {
  const visualId = weapon ?? "automaticRifle";
  const height = mechWeaponDisplayHeight(visualId);
  const grip = visualId.includes("beamSaber") ? MECH_AIM.saberGripAnchor : MECH_AIM.gripAnchor;
  const forward = visualId.includes("beamSaber") ? MECH_AIM.saberForward : MECH_AIM.weaponForward;
  const tipX = MECH_AIM.handX;
  const tipY = MECH_AIM.handY - forward - grip * height;
  const rotation = aim + MECH_AIM.facingOffset;
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  return {
    x: x + tipX * cos - tipY * sin,
    y: y + tipX * sin + tipY * cos,
  };
}

/** Aim so the ray leaves the weapon tip and passes through the target. */
export function aimFromWeaponMuzzle(
  x: number,
  y: number,
  weapon: string | undefined,
  targetX: number,
  targetY: number,
  guess = 0,
): number {
  const vx = targetX - x;
  const vy = targetY - y;
  const dist = Math.hypot(vx, vy);
  if (dist < 1e-4) {
    return guess;
  }
  const toTarget = Math.atan2(vy, vx);
  const side = MECH_AIM.handX;
  if (dist <= side) {
    return toTarget;
  }
  const delta = Math.asin(Math.min(1, side / dist));
  const first = toTarget - delta;
  const second = toTarget - (Math.PI - delta);
  return betterMuzzleAim(x, y, weapon, targetX, targetY, first, second, guess);
}

function betterMuzzleAim(
  x: number,
  y: number,
  weapon: string | undefined,
  targetX: number,
  targetY: number,
  first: number,
  second: number,
  guess: number,
): number {
  const firstScore = muzzleAimScore(x, y, weapon, targetX, targetY, first, guess);
  const secondScore = muzzleAimScore(x, y, weapon, targetX, targetY, second, guess);
  return firstScore <= secondScore ? first : second;
}

function muzzleAimScore(
  x: number,
  y: number,
  weapon: string | undefined,
  targetX: number,
  targetY: number,
  aim: number,
  guess: number,
): number {
  const muzzle = weaponMuzzleWorld(x, y, aim, weapon);
  const dirX = Math.cos(aim);
  const dirY = Math.sin(aim);
  const tx = targetX - muzzle.x;
  const ty = targetY - muzzle.y;
  const along = tx * dirX + ty * dirY;
  const cross = Math.abs(tx * dirY - ty * dirX);
  const turn = Math.abs(wrapAngle(aim - guess));
  return cross + (along < 0 ? 1000 : 0) + turn * 0.01;
}

function wrapAngle(radians: number): number {
  let value = radians;
  while (value > Math.PI) {
    value -= Math.PI * 2;
  }
  while (value < -Math.PI) {
    value += Math.PI * 2;
  }
  return value;
}
