import { Container } from "pixi.js";

export function createWorldLayers(): {
  world: Container;
  actors: Container;
} {
  const world = new Container();
  const actors = new Container();
  world.addChild(actors);
  return { world, actors };
}
