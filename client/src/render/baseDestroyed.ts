import { MESSAGE } from "@nomadfort/shared";
import type { Room } from "@colyseus/sdk";
import { Text, type Container } from "pixi.js";
import { PALETTE } from "./palette";

const BANNER_MS = 4000;

export function listenForBaseDestroyed(
  room: Room,
  ui: Container,
  getViewSize: () => { width: number; height: number },
): () => void {
  let hideTimer = 0;
  const banner = new Text({
    text: "BASE DESTROYED!",
    style: {
      fill: PALETTE.ui.danger,
      fontFamily: "ui-sans-serif, system-ui, sans-serif",
      fontSize: 72,
      fontWeight: "700",
      align: "center",
      stroke: { color: PALETTE.ui.dangerStroke, width: 6 },
    },
  });
  banner.anchor.set(0.5);
  banner.visible = false;
  ui.addChild(banner);

  const layout = (): void => {
    const { width, height } = getViewSize();
    banner.position.set(width / 2, height / 2);
  };
  layout();

  const unbind = room.onMessage(MESSAGE.BASE_DESTROYED, () => {
    layout();
    banner.visible = true;
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => {
      banner.visible = false;
    }, BANNER_MS);
  });

  return () => {
    unbind();
    window.clearTimeout(hideTimer);
    banner.destroy();
  };
}
