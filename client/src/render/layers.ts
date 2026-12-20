import { Container } from "pixi.js";
import { createBuildGrid, createMapCover, createMapFloor } from "./mapFloor";

export function createWorldLayers(): {
  world: Container;
  ui: Container;
  stars: Container;
  earth: Container;
  obstacles: Container;
  decorations: Container;
  entities: Container;
  fx: Container;
  grid: ReturnType<typeof createBuildGrid>;
} {
  const world = new Container();
  const ui = new Container();
  const floor = createMapFloor();
  const grid = createBuildGrid();
  const stars = new Container();
  const earth = new Container();
  const obstacles = new Container();
  const decorations = new Container();
  const entities = new Container();
  entities.sortableChildren = true;
  const fx = new Container();
  const cover = createMapCover();
  world.addChild(floor);
  world.addChild(stars);
  world.addChild(earth);
  world.addChild(grid);
  world.addChild(obstacles);
  world.addChild(decorations);
  world.addChild(entities);
  world.addChild(fx);
  world.addChild(cover);
  return { world, ui, stars, earth, obstacles, decorations, entities, fx, grid };
}
