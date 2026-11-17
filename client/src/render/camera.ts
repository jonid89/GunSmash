import { GAME_CONFIG } from "@nomadfort/shared";
import type { Application, Container } from "pixi.js";

export function viewZoom(): number {
  if (document.body.classList.contains("mobile-ui")) {
    return GAME_CONFIG.VIEW.mobileZoom;
  }
  return GAME_CONFIG.VIEW.ZOOM;
}

export function followWorldTarget(
  world: Container,
  x: number,
  y: number,
  viewWidth: number,
  viewHeight: number,
): void {
  const zoom = viewZoom();
  world.scale.set(zoom);
  world.position.set(viewWidth / 2 - x * zoom, viewHeight / 2 - y * zoom);
}

export function followLocalPlayer(
  app: Application,
  world: Container,
  x: number,
  y: number,
): void {
  followWorldTarget(world, x, y, app.renderer.width, app.renderer.height);
}
