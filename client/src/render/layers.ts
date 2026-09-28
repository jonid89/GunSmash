import { Container } from "pixi.js";
import { createMapFloor } from "./mapFloor";

export function createWorldLayers(): {
  world: Container;
  ui: Container;
  decorations: Container;
  resources: Container;
  buildings: Container;
  actors: Container;
  fx: Container;
} {
  const world = new Container();
  const ui = new Container();
  const floor = createMapFloor();
  const decorations = new Container();
  const resources = new Container();
  const buildings = new Container();
  const actors = new Container();
  const fx = new Container();
  world.addChild(floor);
  world.addChild(decorations);
  world.addChild(resources);
  world.addChild(buildings);
  world.addChild(actors);
  world.addChild(fx);
  return { world, ui, decorations, resources, buildings, actors, fx };
}
