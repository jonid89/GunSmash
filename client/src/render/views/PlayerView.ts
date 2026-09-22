import { GAME_CONFIG } from "@zombs/shared";
import { Container, Graphics, Sprite } from "pixi.js";
import { atlasTexture, lookupPlayerVisual } from "../visualRegistry";

export const PLAYER_RADIUS = GAME_CONFIG.PLAYER.RADIUS;

const BAR_WIDTH = 36;
const BAR_HEIGHT = 5;
const BAR_Y = -PLAYER_RADIUS - 12;
const HIGHLIGHT_RADIUS = PLAYER_RADIUS + 6;

export type PlayerView = {
  root: Container;
  body: Sprite;
  hpFill: Graphics;
};

export function createPlayerView(sessionId: string): PlayerView {
  const root = new Container();
  const visual = lookupPlayerVisual();

  const highlight = new Graphics();
  highlight.circle(0, 0, HIGHLIGHT_RADIUS).fill({ color: colorFromId(sessionId), alpha: 0.4 });
  root.addChild(highlight);

  const body = new Sprite(atlasTexture(visual.frame));
  body.anchor.set(0.5, 0.5);
  body.width = visual.size;
  body.height = visual.size;
  root.addChild(body);

  const hpBg = new Graphics();
  hpBg.rect(-BAR_WIDTH / 2, BAR_Y, BAR_WIDTH, BAR_HEIGHT).fill(0x1f2937);
  root.addChild(hpBg);

  const hpFill = new Graphics();
  root.addChild(hpFill);
  setPlayerHealthBar(hpFill, GAME_CONFIG.PLAYER.MAX_HP, GAME_CONFIG.PLAYER.MAX_HP);

  return { root, body, hpFill };
}

export function setPlayerHealthBar(hpFill: Graphics, hp: number, maxHp: number = GAME_CONFIG.PLAYER.MAX_HP): void {
  const max = Math.max(1, maxHp);
  const ratio = Math.min(1, Math.max(0, hp / max));
  hpFill.clear();
  hpFill
    .rect(-BAR_WIDTH / 2, BAR_Y, BAR_WIDTH * ratio, BAR_HEIGHT)
    .fill(ratio > 0.35 ? 0x22c55e : 0xef4444);
}

function colorFromId(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) | 0;
  }
  const hue = Math.abs(hash) % 360;
  return hslToHex(hue, 0.65, 0.55);
}

function hslToHex(h: number, s: number, l: number): number {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = h / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  let r = 0;
  let g = 0;
  let b = 0;
  if (hp < 1) {
    r = c;
    g = x;
  } else if (hp < 2) {
    r = x;
    g = c;
  } else if (hp < 3) {
    g = c;
    b = x;
  } else if (hp < 4) {
    g = x;
    b = c;
  } else if (hp < 5) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }
  const m = l - c / 2;
  const toByte = (v: number) => Math.round((v + m) * 255);
  return (toByte(r) << 16) | (toByte(g) << 8) | toByte(b);
}
