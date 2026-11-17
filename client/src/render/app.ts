import { Application } from "pixi.js";
import { PALETTE, toCss } from "./palette";

export async function createPixiApp(): Promise<Application> {
  const app = new Application();
  await app.init({
    background: toCss(PALETTE.world.canvas),
    resizeTo: window,
    antialias: true,
    roundPixels: true,
  });
  app.canvas.style.touchAction = "none";
  document.body.appendChild(app.canvas);
  return app;
}
