/** Client mixer. Final play level is slider × MASTER_GAIN × bus (local 1 / world WORLD_GAIN) × clip. */
export const SFX = {
  /** Starting slider position (0–1). 0.5 is the middle of the volume bar. */
  DEFAULT_VOLUME: 0.5,
  /** Ceiling for the in-game volume bar. 1 = bar at 100% is full output. */
  MASTER_GAIN: 0.35,
  HEAR_RADIUS: 650,
  WORLD_GAIN: 0.4,
  WORLD_VOICE_CAP: 12,
  WORLD_DEBOUNCE_MS: 70,
  volume: {
    //UI
    UI_click: 0.7,
    UI_close: 0.9,
    gems_claimed: 1,
    buy: 1,
    //Towers
    arrow_shot: 1, //bow shot
    cannonTower_shot: 1,
    mageTower_shot: 1,
    //Buildings
    building_cannotplace: 0.6,
    building_destroyed_sold: 1,
    building_place: 1,
    building_upgrade: 1,
    //Player
    damage_received: 0.2,
    heal: 1,
    drink: 1,
    player_death: 1,
    walk_on_door: 0.4,
    equip: 0.3,
    weapon_upgrade: 1,
    //Resources
    stone: 1,
    wood: 1.1,
    //Weapons
    hammer_swing: 0.7,
    staff_shot: 1,
    swing: 0.3,
    swing_pickaxe: 0.3,
    fireball_shot: 1, //warlock shot
    //Zombies
    dog_attack: 1,
    zombiePuker_puke: 0.7,
    zombieTank_attack: 0.8,
    zombie_attack: 1.2,
    zombie_died: 1,
    zombie_died2: 1,
    //Cycle
    bossWave_start: 0.8,
    day_start: 0.7,
    night_start: 0.7,
  },
} as const;
