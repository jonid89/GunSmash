# Balancing Guide

A designer-facing map of how Nomad Defense (zombs-clone) is tuned. **You do not need to change code.** Almost every combat, economy, and spawn number lives under `shared/src/config/`.

After you edit a config file:

1. Rebuild shared: `pnpm --filter @zombs/shared build`
2. Let the server reload (or restart `pnpm dev`)
3. Refresh the browser

The running game reads the **built** shared package, not the TypeScript source, until you rebuild.

---

## How the loop fits together

Players survive **night waves**, farm **wood / stone**, and spend them on a **Castle (stash)** plus walls, doors, and towers. The Castle prints **gold**. Gold buys potions and building **upgrades**. **Gems** come from **quests** and buy **shop weapons**, **armor**, **resource bundles**, and **weapon upgrades**.

```
Harvest wood/stone  →  Place Castle  →  Gold/sec
Kill / build / gather / survive  →  Quest gems  →  Shop & weapon upgrades
Night waves  →  Pressure  →  Need better stash, towers, weapons
Stash level  →  Caps how high other buildings can go
Stash level 5+  →  Unlocks gem weapon upgrades
```

### Stash is the progression gate

| Rule | What it means |
| --- | --- |
| Other buildings cannot exceed stash level | A level 3 Castle can host walls/towers/doors up to level 3. Upgrade the Castle first. |
| The Castle itself is **not** gated by this rule | You can always upgrade the Castle if you can pay the wood/stone/gold on the next level row. |
| Weapon **upgrades** (not shop unlocks) need stash ≥ **5** | Set in `economy.ts` → `WEAPON_UPGRADES.minStashLevel`. |
| Gold income scales with Castle level | `gold per second = goldPerSecond × stash level` (currently **4 × level**). |
| Destroying the Castle wipes that player’s other buildings | Walls, doors, and towers owned by that player are removed. Resources in inventory stay. |

Shop **unlocks** (buying a sword, bow, etc.) do **not** require a stash level. Only the **Upgrade** button on an already-owned weapon does.

### Gems: quests → shop → weapons

Gems are the premium loop:

1. **Quests** pay gems when a lifetime stat crosses a tier (kills, wave reached, towers built/upgraded, wood, stone, bosses, play time).
2. **Shop** spends gems on weapons, armor, and bundles (or gold on potions).
3. **Weapon upgrades** spend gems using `base × currentLevel` (level 1→2 costs `1 × base`, 2→3 costs `2 × base`, …) up to max level **8**.

Potions are the odd one out: they cost **gold**, not gems.

### Waves and bosses

- Time splits into **Day** and **Night** (30s each by default). Wave number goes up after each night.
- Zombies **only spawn at night**. Leftovers stay into day until killed.
- Night spawn cap = `SPAWN_CAP_BASE + waveIndex × SPAWN_CAP_PER_WAVE`  
  Example with current numbers: wave 1 cap **5**, wave 5 cap **13**, wave 10 cap **23**.
- Regular types are picked by **spawn weight**, but only if `minWave` has been reached and `spawnWeight > 0`.
- **Bosses** use a separate budget table. On a listed wave, the game spends `bossBudget[wave]` exactly:
  - If one boss’s `bossCost` equals the budget, that boss spawns.
  - If several match, one of them is chosen at random.
  - Otherwise it builds a mix (for example budget **40** can be four cost-10 tanks, or 10+30, 20+20, etc.).
  - If it cannot spend the budget exactly, **no bosses spawn**.

Current bosses:

| Id | Cost | Role |
| --- | --- | --- |
| `bigTank` | 10 | Slow siege; focuses the **Castle** |
| `warlock` | 20 | Ranged fireball caster |
| `bigDog` | 30 | Fast; focuses the **player** |

Wave 10 / 20 / 30 currently match those costs 1:1. Later waves (40, 50, …) use mixes that sum to the budget.

---

## Config files (what to edit)

All paths are under `shared/src/config/`.

### `world.ts` — map, grid, camera, nodes

| Variable | What it controls |
| --- | --- |
| `WORLD.TICK_RATE` / `TICK_MS` | Simulation rate (20 ticks/sec). Leave unless you know you want a faster/slower sim. |
| `WORLD.MAX_PLAYERS` | Room player cap. |
| `WORLD.GRID_SIZE` | Size of one build cell (pixels). Buildings snap to this. Player/zombie height is also capped so they can squeeze through a **one-cell** gap. |
| `WORLD.GRID_COLOR` | Color of the placement grid (only visible in building mode). |
| `WORLD.MAP.*` | Playable rectangle. `width`/`height` should match `maxX`/`maxY`. |
| `VIEW.ZOOM` | Client camera zoom only. Does not change hitboxes or ranges. |
| `RESOURCES.TREE_COUNT` / `ROCK_COUNT` | How many trees and rocks scatter at room start. |
| `RESOURCES.TREE_RADIUS` | Tree **collision** circle. Larger = harder to walk through the canopy. |
| `RESOURCES.ROCK_SIZE` | Rock **collision** box (width and height). |
| `DECORATIONS.GRASS_COUNT` / `GRASS_SIZE` | Cosmetic grass only. No collision. |

Harvesting does not despawn nodes; they are infinite.

---

### `player.ts` — the hero

| Variable | What it controls |
| --- | --- |
| `SPEED` | Walk speed in pixels per second (cheat `/speed` temporarily uses 800). |
| `MAX_HP` | Starting and respawn health. Armor **adds** to this later. |
| `RADIUS` | Collision width of the player capsule (circle radius). |
| `HALF_LEN` | Extra capsule height. The game **caps total height to one grid cell** so you can walk a 1-tile corridor. |
| `SPRITE_SCALE` | Must stay in sync with how big the hero is drawn. Zombie hitbox height is scaled from this vs each zombie’s `visualScale`. |
| `REGEN_PER_SECOND` | HP restored per second after not taking damage. |
| `REGEN_DELAY_MS` | Wait after last hit before regen starts. |

Looks (skin / shirt tints) are in `appearance.ts`: lists of colors. **First entry is the default.** That file is visual only.

---

### `buildings.ts` — Castle, walls, towers, doors

Global:

| Variable | What it controls |
| --- | --- |
| `SELL_REFUND` | Fraction of **that level’s cost row** refunded on sell (0.5 = 50%). Not a sum of all previous levels. Stash cannot be sold. |
| `MAX_LEVEL` | Highest building level generated (currently 10). |

Each building has:

- `displayName` — UI name (Castle, Wall, …).
- `limit` — max pieces **per player** (Castle 1, walls/doors 50, each tower type 8).
- `walkable` — if true (doors), **players** can walk through; zombies cannot.
- `goldPerSecond` — Castle only; multiplied by Castle **level**.
- `levels[N]` — stats **for that level**, and the **cost to place (level 1) or upgrade into that level**.

Every level row:

| Field | Meaning |
| --- | --- |
| `wood` / `stone` / `gold` | Cost to reach this level. Level 1 is the **place** cost. |
| `maxHp` | Hit points at this level. |
| `damage` | Tower shot damage (0 for Castle/wall/door). |
| `cooldown` | Tower fire delay in **milliseconds**. Lower = faster. |
| `range` | Tower targeting range in pixels. |
| `visualId` | Which sprite family to draw. |
| `aoeRadius` | Cannon splash radius only. |

**Current formulas** (level `L` from 1–10). Change the functions at the top of `buildings.ts` to retune all levels at once.

**Castle**

- Place is free (level 1 wood/stone/gold = 0).
- Upgrade cost: wood `24×L`, stone `24×L`, gold `40×L`.
- HP: `400 + 100×L`.
- Gold/sec: `4 × level`.

**Wall**

- L1: 10 wood, 100 HP.
- Later: wood `8×L` on odd levels (else 0), stone `12×L`, gold `10×L`.
- HP after L1: `100 + 100×L`.
- Odd/even `visualId` swaps wood vs stone look.

**Arrow / mage tower** (same combat curve)

- L1: 20 wood, 10 stone.
- Later wood `30 + 10×L`, stone L2 = 20 then `16×L`, gold `15×L`.
- HP: `100 + 50×L`.
- Damage: `5 + 5×L`.
- Cooldown: `max(150, 600 − 100×L)` ms.
- Range: `150`, plus `25` per level after 2.

**Cannon tower**

- Same wood/gold as other towers; stone L1 = 10, later `12×L`.
- HP: `130 + 50×L`.
- Damage: `10 + 4×L` (slower, chunkier).
- Cooldown: `max(400, 1600 − 200×L)` ms.
- Splash: `60 + 10×L`.

**Door**

- Players walk through; zombies treat it as a wall.
- L1: 10 wood, 80 HP.
- Later: wood `6×L`, stone `8×L`, gold `8×L`.
- HP: `80 + 60×(L−1)`.

---

### `weapons.ts` — tools, guns, potions

`WEAPON_PROGRESSION`

| Variable | What it controls |
| --- | --- |
| `maxLevel` | Cap for pickaxe and all weapons (8). |
| `minCooldown` | Fastest a weapon can fire after stacking negative `perLevel.cooldown` (250 ms). |

Each weapon’s **top-level numbers are level 1**. `perLevel` is **added once per extra level** (level 5 = base + 4 × perLevel). Cooldown can go down (negative perLevel) but never below `minCooldown`.

`cone` is a **half-angle in degrees**. Harvest and melee use this as a pie slice in front of the player. Hitscan guns with `cone: 1` are essentially a line.

| Weapon | Role | L1 damage | L1 range | L1 cooldown | Notes |
| --- | --- | --- | --- | --- | --- |
| Pickaxe | Harvest + light melee + repair | 5 | 52 | 650 ms | `amount` = resources per tick; `repair` = HP restored to aimed buildings; `cone` 45° |
| Bow | Long hitscan | 14 | 480 | 1000 ms | |
| Sword | Fast melee | 12 | 58 | 520 ms | Wide 60° cone |
| Hammer | Slow melee | 14 | 58 | 920 ms | 80° cone, **knockback** |
| Fireball | Slow projectile + splash | 12 | 340 | 1700 ms | `aoeRadius` |
| Spear | Long poke | 12 | 110 | 560 ms | Narrow cone |
| Staff | Hitscan + chain | 8 | 340 | 1100 ms | `chainCount` extra bounces, `chainRange` between targets (`chainCount` 0.25 per level rounds as it grows) |

`heldScale` / `idleAngleOffsetDeg` are **visual only** (how big the weapon sits in hand).

`ITEMS.potion`

| Variable | What it controls |
| --- | --- |
| `heal` | HP restored per drink (100). |
| `maxStack` | Max potions carried (10). |
| `cooldown` | Delay between drinks (ms). |

Shop price for a potion is in `economy.ts`, not here.

---

### `economy.ts` — shop and weapon upgrade prices

**SHOP** — one-time unlocks or repeatable buys:

| Item | Cost | Effect |
| --- | --- | --- |
| `bow` / `sword` / `hammer` / `fireball` / `spear` / `staff` | gems | Unlocks that weapon on the hotbar |
| `armor` | 50 gems | +`maxHp` (50) to max and current HP, once |
| `potion` | 100 **gold** | +1 potion (up to stack cap) |
| `woodbundle` | 5 gems | +250 wood |
| `stonebundle` | 5 gems | +250 stone |
| `goldbundle` | 10 gems | +200 gold |

**WEAPON_UPGRADES**

| Variable | What it controls |
| --- | --- |
| `minStashLevel` | Castle must be this level before **any** weapon Upgrade button works (5). |
| `gems.<weapon>` | Base gem cost. Cost to go from level **L → L+1** is `base × L`. |

Example: sword base 35. 1→2 costs 35, 2→3 costs 70, 7→8 costs 245. Pickaxe is always owned and can be upgraded the same way.

---

### `zombies.ts` — types, waves, bosses

**Shared defaults** (used if a type omits a field):

| Variable | What it controls |
| --- | --- |
| `RADIUS` / `HALF_LEN` | Default collision size. Per-type values override. Biped hitbox **height** is about ¾ of the sprite (from the feet), scaled by `visualScale`. |
| `ATTACK_RANGE` | Default melee reach. |
| `ATTACK_COOLDOWN_MS` | Default time between attacks. |

**Per type**

| Field | What it controls |
| --- | --- |
| `id` | Name used in cheats: `/spawn` + id (`/spawndog`, `/spawnwarlock`, …). |
| `speed` | Chase speed (pixels/sec). |
| `maxHp` | Health. |
| `damage` | Damage per melee (or explosion / projectile). |
| `spawnWeight` | Relative chance at night. **0 = never in the regular mix** (bosses). Weights are relative (1 vs 0.3 means the first is picked much more often). |
| `minWave` | First wave this type can appear in the regular mix. |
| `visualId` / `visualScale` | Art and size. Scale also drives collider height vs the player. |
| `radius` / `halfLen` | Collision. Dogs use `capsuleAxis: "x"` (horizontal sausage). `halfLen` on dogs is extra **length**. |
| `attackRange` / `attackCooldownMs` | Overrides for ranged or special melee. |
| `ranged` | Stops to shoot instead of only melee. |
| `projectile` | `"fireball"` for warlock. Puker is a dedicated puke shot. |
| `explodes` / `aoeRadius` / `fuseMs` | Boomer fuse then splash. |
| `bossCost` | Points this boss spends from the wave budget. |
| `knockback` | How hard this type shoves the player. |
| `focus` | `"stash"` or `"player"` for boss targeting bias. |

**WAVES**

| Variable | What it controls |
| --- | --- |
| `DAY_DURATION_MS` / `NIGHT_DURATION_MS` | Length of each phase. |
| `SPAWN_CAP_BASE` / `SPAWN_CAP_PER_WAVE` | Max zombies alive (including bosses after they spawn). |
| `SPAWN_COOLDOWN_MIN` / `SPAWN_COOLDOWN_RANDOM` | Seconds between night spawns: `min + random×random`. |
| `bossBudget` | Wave number → points to spend on bosses. Missing or 0 = no boss night. |

To add a regular type: new numeric key under `types` with `spawnWeight > 0` and a `minWave`. To add a boss: `spawnWeight: 0`, set `bossCost`, and make sure some `bossBudget` entry can be spent exactly using that cost.

---

### `quests.ts` — gem income

Each quest:

- `title` / `description` — UI copy.
- `stat` — which lifetime counter it reads.
- `tiers` — list of `{ requirement, gems }`. Requirements are **lifetime totals**, not “this session only”.
- `format: "duration"` — play-time quest shows as time; requirement is **seconds**.

| Quest id | Stat | Current first → last tier |
| --- | --- | --- |
| `kill_zombies` | Lifetime kills | 10 kills / 5 gems → 400 / 80 |
| `reach_wave` | Highest wave reached | Wave 3 / 8 gems → wave 20 / 64 |
| `build_structures` | Towers **placed** | 1 / 5 → 15 / 50 |
| `gather_wood` | Lifetime wood | 50 / 5 → 1500 / 60 |
| `gather_stone` | Lifetime stone | 50 / 5 → 1500 / 60 |
| `upgrade_buildings` | Towers **upgraded** | 1 / 8 → 40 / 80 |
| `kill_bosses` | Boss kills | 20 sequential tiers, **20 gems** each (kill 1, 2, … 20 bosses) |
| `play_time` | Seconds in room | 10 min / 5 gems → 24 h / 60 |

Tiers are claimed in order from the Quests panel. Raising gem rewards here is the main way to make the shop cheaper in *effective* time.

---

### `appearance.ts` — player colors (visual)

Two arrays: `skin` (head tint) and `shirt` (body tint). Hex colors like `0xffdfba`. **Index 0 is what new players spawn with.** Add or reorder freely; no names required.

---

## Quick “if I want X, edit Y”

| Goal | Where |
| --- | --- |
| Nights feel too short | `WAVES.NIGHT_DURATION_MS` |
| Too many zombies on screen | Lower `SPAWN_CAP_*` or raise spawn cooldowns |
| Skeletons too early | Raise skeleton `minWave` |
| Make tanks rarer | Lower tank `spawnWeight` |
| Boss on wave 15 | Add `bossBudget: { 15: 10 }` (or 20 / 30 / a mix total) |
| Castle gold too slow | `stash.goldPerSecond` or Castle upgrade HP/cost curves |
| Soft-lock on weapon upgrades | Lower `WEAPON_UPGRADES.minStashLevel` |
| Shop sword too expensive | `SHOP.sword.gems` |
| Weapon DPS | `WEAPONS.*.damage` and `cooldown` / `perLevel` |
| Harvest too slow | Pickaxe `amount`, `cooldown`, `range`, `cone` |
| Players die too fast | `PLAYER.MAX_HP`, regen, or zombie `damage` |
| 1-tile corridors feel tight | `GRID_SIZE` (also changes building footprint) |
| Trees too easy to walk through | `TREE_RADIUS` |

---

## Testing and cheats

Open the **Cheats** panel on the left. Local `pnpm dev` treats you as admin automatically. On the production server you must enter the admin secret first (`Admin access granted` in the log).

Commands are the same strings the buttons send. Spawn ids match zombie `id` in `zombies.ts`.

### Economy and player

| Command | Effect |
| --- | --- |
| `/resources` | Set wood and stone to **10,000** |
| `/gold` | Set gold to **10,000** |
| `/gems` | Set gems to **10,000** |
| `/god` | HP 9999 and ignore damage |
| `/speed` | Toggle move speed **800** vs normal |
| Heal button | Restore HP to max (admin) |

### Waves

| Command | Effect |
| --- | --- |
| `/day` | Jump to day phase |
| `/night` | Jump to night (does not force a boss pack by itself) |
| `/setwave [n]` | Set wave index to **n**, start **night**, update “max wave” quests |

Use `/setwave 10` then survive (or spawn) to test the first boss budget.

### Spawning

| Command | Effect |
| --- | --- |
| `/spawnzombie` | Spawn default type at **map center** |
| `/spawnzombie [id]` | Same, with a type name or number (`normal`, `tank`, `0`, …) |
| `/spawn` + id | `/spawnskeleton`, `/spawndog`, `/spawnpuker`, `/spawnboomer`, `/spawntank`, `/spawnbigtank`, `/spawnwarlock`, `/spawnbigdog` |
| `/clearzombies` | Delete all zombies |
| `/addkills [n]` | Add **n** kills (also counts for the slayer quest) |

### Base and debug

| Command / control | Effect |
| --- | --- |
| `/wipebase` | Kill your Castle and wipe your buildings (same as a real stash death) |
| **Collisions** button | Toggle hitbox overlay (player/zombie capsules, buildings, trees, rocks). Client-only; no server command. |

Suggested balance pass:

1. `/resources` `/gold` `/gems` — skip the farm.
2. Place a Castle, `/setwave 1`, feel night 1 density.
3. Upgrade Castle to 5, buy a weapon, test Upgrade gem costs.
4. `/setwave 10` / `20` / `30` for each boss, or `/spawnbigtank` etc. for isolated DPS checks.
5. Turn **Collisions** on when a 1-tile gap or tree walk-through feels wrong.
