import { Application } from "pixi.js";
import { PALETTE, toCss } from "./palette";

export async function createPixiApp(): Promise<Application> {
  const app = new Application();
  const shell = document.getElementById("app-shell");
  await app.init({
    background: toCss(PALETTE.world.canvas),
    resizeTo: shell ?? window,
    antialias: true,
    roundPixels: true,
  });
  app.canvas.style.touchAction = "none";
  (shell ?? document.body).appendChild(app.canvas);
  return app;
}
