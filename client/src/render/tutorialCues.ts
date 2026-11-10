import { Assets, Container, Graphics, Sprite, Text, Texture } from "pixi.js";
import { PLAYER_RADIUS, findPlayerView } from "./views/PlayerView";
import { PALETTE } from "./palette";

type CueKind = "move" | "gather" | "build" | "upgrade";

const CLICK_URL = "right_click.png";
const ARROW_OFFSET = PLAYER_RADIUS + 10;
const CLICK_OFFSET = PLAYER_RADIUS + 22;
const PULSE_MS = 900;

let cues: Container | undefined;
let clickTexture: Texture | undefined;
let loadPromise: Promise<Texture | undefined> | undefined;
let attachedTo: Container | undefined;
let localSessionId: string | undefined;

export function startTutorialCues(sessionId: string): void {
  localSessionId = sessionId;
}

export function showTutorialCue(kind: CueKind): void {
  hideTutorialCue();
  const view = localSessionId ? findPlayerView(localSessionId) : undefined;
  if (!view) {
    return;
  }
  const root = new Container();
  root.eventMode = "none";
  if (kind === "move") {
    root.addChild(
      makeArrow(0, -ARROW_OFFSET, 0),
      makeArrow(0, ARROW_OFFSET, Math.PI),
      makeArrow(-ARROW_OFFSET, 0, -Math.PI / 2),
      makeArrow(ARROW_OFFSET, 0, Math.PI / 2),
    );
  } else if (kind === "build") {
    root.addChild(makeKeyCap());
  } else if (kind === "upgrade") {
    void attachClickSprite(root, false);
  } else {
    void attachClickSprite(root, true);
  }
  view.root.addChild(root);
  cues = root;
  attachedTo = view.root;
}

export function hideTutorialCue(): void {
  if (cues && !cues.destroyed) {
    cues.destroy({ children: true });
  }
  cues = undefined;
  attachedTo = undefined;
}

export function tickTutorialCues(now: number): void {
  if (!cues || cues.destroyed) {
    return;
  }
  if (localSessionId) {
    const view = findPlayerView(localSessionId);
    if (view && attachedTo !== view.root) {
      view.root.addChild(cues);
      attachedTo = view.root;
    }
  }
  const pulse = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin((now / PULSE_MS) * Math.PI * 2));
  cues.alpha = pulse;
}

function makeKeyCap(): Container {
  const root = new Container();
  const size = 22;
  const box = new Graphics();
  box.roundRect(-size / 2, -size / 2, size, size, 3).stroke({ width: 2, color: 0xffffff, alpha: 1 });
  const label = new Text({
    text: "Q",
    style: {
      fontFamily: "Arial",
      fontSize: 13,
      fontWeight: "700",
      fill: 0xffffff,
      align: "center",
    },
  });
  label.anchor.set(0.5);
  root.addChild(box, label);
  root.position.set(CLICK_OFFSET, 0);
  return root;
}

function makeArrow(x: number, y: number, rotation: number): Graphics {
  const arrow = new Graphics();
  arrow.poly([0, -7, 5.5, 5, -5.5, 5]);
  arrow.fill(PALETTE.accent.gold);
  arrow.position.set(x, y);
  arrow.rotation = rotation;
  return arrow;
}

async function attachClickSprite(root: Container, flip: boolean): Promise<void> {
  const texture = await loadClickTexture();
  if (!texture || root.destroyed) {
    return;
  }
  const sprite = new Sprite(texture);
  sprite.anchor.set(0.5);
  const height = 28;
  const scale = height / Math.max(1, texture.height);
  sprite.scale.set(flip ? -scale : scale, scale);
  sprite.position.set(CLICK_OFFSET, 0);
  root.addChild(sprite);
}

async function loadClickTexture(): Promise<Texture | undefined> {
  if (clickTexture) {
    return clickTexture;
  }
  loadPromise ??= Assets.load<Texture>(CLICK_URL)
    .then((texture) => {
      clickTexture = texture;
      return texture;
    })
    .catch(() => undefined);
  return loadPromise;
}
