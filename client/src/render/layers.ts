import { Container } from "pixi.js";

export function createWorldLayers(): {
  world: Container;
  actors: Container;
  fx: Container;
} {
  const world = new Container();
  const actors = new Container();
  const fx = new Container();
  world.addChild(actors);
  world.addChild(fx);
  return { world, actors, fx };
}
