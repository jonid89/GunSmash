import { Container } from "pixi.js";
import { createBuildGrid, createMapFloor } from "./mapFloor";

export function createWorldLayers(): {
  world: Container;
  ui: Container;
  decorations: Container;
  resources: Container;
  buildings: Container;
  actors: Container;
  fx: Container;
  grid: ReturnType<typeof createBuildGrid>;
} {
  const world = new Container();
  const ui = new Container();
  const floor = createMapFloor();
  const grid = createBuildGrid();
  const decorations = new Container();
  const resources = new Container();
  const buildings = new Container();
  const actors = new Container();
  const fx = new Container();
  world.addChild(floor);
  world.addChild(grid);
  world.addChild(decorations);
  world.addChild(resources);
  world.addChild(buildings);
  world.addChild(actors);
  world.addChild(fx);
  return { world, ui, decorations, resources, buildings, actors, fx, grid };
}
