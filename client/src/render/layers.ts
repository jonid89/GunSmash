import { Container } from "pixi.js";

export function createWorldLayers(): {
  world: Container;
  resources: Container;
  actors: Container;
  fx: Container;
} {
  const world = new Container();
  const resources = new Container();
  const actors = new Container();
  const fx = new Container();
  world.addChild(resources);
  world.addChild(actors);
  world.addChild(fx);
  return { world, resources, actors, fx };
}
