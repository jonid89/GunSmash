import { GAME_CONFIG } from "../GameConfig.js";

/** Must match `PlayerView` / `ZombieView` part layout (unscaled figure space). */
export const BIPED_RIG = {
  bodyW: 36,
  headW: 42,
  headSrcW: 164,
  headSrcH: 124,
  pukerHeadSrcH: 145,
  bodySrcW: 122,
  bodySrcH: 91,
  boomerBodySrcW: 139,
  headOverlap: 5,
  legInset: 6,
  legW: 10,
  legSrcW: 16,
  legSrcH: 24,
} as const;

export type LocalBox = { minX: number; minY: number; maxX: number; maxY: number };

export function bipedLocal(
  headSrcH: number,
  bodySrcW: number = BIPED_RIG.bodySrcW,
  bodySrcH: number = BIPED_RIG.bodySrcH,
): LocalBox {
  const bodyH = BIPED_RIG.bodyW * (bodySrcH / bodySrcW);
  const headH = BIPED_RIG.headW * (headSrcH / BIPED_RIG.headSrcW);
  const legH = BIPED_RIG.legW * (BIPED_RIG.legSrcH / BIPED_RIG.legSrcW);
  const bodyTop = -bodyH / 2;
  const bodyBottom = bodyH / 2;
  const halfW = BIPED_RIG.headW / 2;
  return {
    minX: -halfW,
    minY: bodyTop + BIPED_RIG.headOverlap - headH,
    maxX: halfW,
    maxY: bodyBottom - BIPED_RIG.legInset + legH,
  };
}

export function localBoxHeight(box: LocalBox): number {
  return box.maxY - box.minY;
}

export function bipedSpriteWorldHeight(
  scale: number,
  headSrcH: number,
  bodySrcW: number = BIPED_RIG.bodySrcW,
  bodySrcH: number = BIPED_RIG.bodySrcH,
): number {
  return localBoxHeight(bipedLocal(headSrcH, bodySrcW, bodySrcH)) * scale;
}

export function playerSpriteWorldHeight(): number {
  return bipedSpriteWorldHeight(GAME_CONFIG.PLAYER.SPRITE_SCALE, BIPED_RIG.headSrcH);
}

export const COLLISION_TO_SPRITE = 0.75;
