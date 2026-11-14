import { GAME_CONFIG, ResourceType } from "@nomadfort/shared";
import type { GameState } from "../state/GameState.js";
import { ResourceNode } from "../state/ResourceNode.js";
import type { SpatialHash } from "./spatialHash.js";

export function scatterResourceNodes(state: GameState, hash: SpatialHash): void {
  placeNodes(state, hash, ResourceType.WOOD, "tree", GAME_CONFIG.RESOURCES.TREE_COUNT);
  placeNodes(state, hash, ResourceType.STONE, "rock", GAME_CONFIG.RESOURCES.ROCK_COUNT);
}

function placeNodes(
  state: GameState,
  hash: SpatialHash,
  type: string,
  prefix: string,
  count: number,
): void {
  for (let i = 0; i < count; i += 1) {
    const id = `${prefix}_${i}`;
    const node = new ResourceNode();
    node.id = id;
    node.type = type;
    node.x = GAME_CONFIG.WORLD.MAP.minX + Math.random() * GAME_CONFIG.WORLD.MAP.width;
    node.y = GAME_CONFIG.WORLD.MAP.minY + Math.random() * GAME_CONFIG.WORLD.MAP.height;
    state.resources.set(id, node);
    hash.insertResource(id, type, node.x, node.y);
  }
}
