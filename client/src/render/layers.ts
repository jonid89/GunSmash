import { Container } from "pixi.js";
import { createBuildGrid, createMapFloor } from "./mapFloor";

export function createWorldLayers(): {
  world: Container;
  ui: Container;
  decorations: Container;
  entities: Container;
  fx: Container;
  grid: ReturnType<typeof createBuildGrid>;
} {
  const world = new Container();
  const ui = new Container();
  const floor = createMapFloor();
  const grid = createBuildGrid();
  const decorations = new Container();
  const entities = new Container();
  entities.sortableChildren = true;
  const fx = new Container();
  world.addChild(floor);
  world.addChild(grid);
  world.addChild(decorations);
  world.addChild(entities);
  world.addChild(fx);
  return { world, ui, decorations, entities, fx, grid };
}
