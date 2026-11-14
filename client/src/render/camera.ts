import { GAME_CONFIG } from "@nomadfort/shared";
import type { Application, Container } from "pixi.js";

export function followWorldTarget(
  world: Container,
  x: number,
  y: number,
  viewWidth: number,
  viewHeight: number,
): void {
  const zoom = GAME_CONFIG.VIEW.ZOOM;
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
