import { Application } from "pixi.js";

export async function createPixiApp(): Promise<Application> {
  const app = new Application();
  await app.init({
    background: "#141418",
    resizeTo: window,
    antialias: true,
  });
  document.body.appendChild(app.canvas);
  return app;
}
