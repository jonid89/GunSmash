export { GAME_CONFIG, type GameConfig } from "./GameConfig.js";
export {
  BuildingType,
  buildingDef,
  buildingDisplayName,
  buildingLimit,
  buildingLevelAt,
  buildingLevelStats,
  buildingWalkableForPlayers,
  buildingVisualId,
  isBuildingType,
  isCombatTower,
  nextBuildingLevel,
  towerCombatStats,
} from "./catalogs/buildings.js";
export { WeaponType, isWeaponType, weaponConeRad, weaponDef, weaponVisualId } from "./catalogs/weapons.js";
export { isShopItemId, type ShopItemId } from "./catalogs/shop.js";
export {
  ZombieType,
  defaultZombieType,
  isZombieType,
  listZombieTypes,
  parseZombieTypeToken,
  pickZombieType,
  zombieDef,
  zombieStats,
  zombieTypeById,
  zombieVisualId,
} from "./catalogs/zombies.js";
export { clampToMap, snapToGrid } from "./math/grid.js";
export {
  aabbFromCenter,
  aabbsOverlap,
  circleOverlapsAabb,
  closestPointOnAabb,
  resolveCircleAabb,
  resolveCircleAabbs,
  resolveCircleCircle,
  resolveCircleCircles,
  type Aabb,
  type Circle,
} from "./math/collision.js";
export {
  INPUT_BITS,
  MESSAGE,
  ROOM_NAME,
  ResourceType,
  type BuildIntent,
  type BuildingRemovedEvent,
  type AuthAdminPayload,
  type BuyItemPayload,
  type CheatPayload,
  type CollectVfxEvent,
  type MessageType,
  type PlayerDeadEvent,
  type PlayerInput,
  type SellIntent,
  type ShotEvent,
  type SwordSwingEvent,
  type TowerShotEvent,
  type UpgradeIntent,
} from "./protocol.js";
