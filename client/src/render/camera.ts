import type { Application, Container } from "pixi.js";

export function followWorldTarget(
  world: Container,
  x: number,
  y: number,
  viewWidth: number,
  viewHeight: number,
): void {
  world.scale.set(1);
  world.position.set(viewWidth / 2 - x, viewHeight / 2 - y);
}

export function followLocalPlayer(
  app: Application,
  world: Container,
  x: number,
  y: number,
): void {
  followWorldTarget(world, x, y, app.renderer.width, app.renderer.height);
}
