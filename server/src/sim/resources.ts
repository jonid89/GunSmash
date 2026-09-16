import { MAP_BOUNDS, ResourceType } from "@zombs/shared";
import type { GameState } from "../state/GameState.js";
import { ResourceNode } from "../state/ResourceNode.js";

const TREE_COUNT = 20;
const ROCK_COUNT = 20;

export function scatterResourceNodes(state: GameState): void {
  placeNodes(state, ResourceType.WOOD, "tree", TREE_COUNT);
  placeNodes(state, ResourceType.STONE, "rock", ROCK_COUNT);
}

function placeNodes(
  state: GameState,
  type: string,
  prefix: string,
  count: number,
): void {
  for (let i = 0; i < count; i += 1) {
    const id = `${prefix}_${i}`;
    const node = new ResourceNode();
    node.id = id;
    node.type = type;
    node.x = MAP_BOUNDS.minX + Math.random() * MAP_BOUNDS.width;
    node.y = MAP_BOUNDS.minY + Math.random() * MAP_BOUNDS.height;
    state.resources.set(id, node);
  }
}
