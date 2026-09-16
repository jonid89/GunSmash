import { MAP_BOUNDS } from "@zombs/shared";
import type { Application, Container } from "pixi.js";

export function fitWorldToView(app: Application, world: Container): void {
  const scale = Math.min(
    app.renderer.width / MAP_BOUNDS.width,
    app.renderer.height / MAP_BOUNDS.height,
  );
  world.scale.set(scale);
  world.position.set(
    (app.renderer.width - MAP_BOUNDS.width * scale) / 2,
    (app.renderer.height - MAP_BOUNDS.height * scale) / 2,
  );
}
