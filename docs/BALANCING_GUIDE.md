# Balancing Guide

Designer-facing map of how Nomad Defense is tuned. **You do not need to change simulation code.** Combat, economy, spawn, and quest numbers live under `shared/src/config/`.

After you edit a config file:

1. Rebuild shared: `pnpm --filter @nomadfort/shared build`
2. Let the server reload (or restart `pnpm dev`)
3. Refresh the browser

The running game reads the **built** `@nomadfort/shared` package, not the TypeScript source, until you rebuild.

Engine constants that are *not* in config (reach 300 px, shop 400 ms lock, death 3 s, packet/IP limits) are documented in `docs/ARCHITECTURE.md`. Do not put those in config unless you also wire them through `GAME_CONFIG`.

---

## How the loop fits together

Players survive **night waves**, farm **wood / stone**, and spend them on a **Castle (stash)** plus walls, doors, and towers. The Castle prints **gold** to every **connected** party member. Gold buys the **sword**, **potions**, and building **upgrades**. **Gems** come from **quests** (personal + party) and the Sign-Up bonus; they buy **shop weapons**, **armor**, **resource bundles**, and **weapon upgrades**.

```
Harvest wood/stone  →  Place Castle  →  Gold/sec (connected party)
Kill / build / gather / survive  →  Quest gems  →  Shop & weapon upgrades
Night waves  →  Pressure  →  Need better stash, towers, weapons
Stash level  →  Caps how high other buildings can go
Stash level 5+  →  Unlocks gem weapon *purchases* and *upgrades*
```

### Stash is the progression gate

| Rule | What it means |
| --- | --- |
| Other buildings cannot exceed stash level | A level 3 Castle can host walls/towers/doors up to level 3. Upgrade the Castle first. |
| The Castle itself is **not** gated by this rule | You can always upgrade the Castle if you can pay the next level’s wood/stone/gold. |
| Shop **weapon unlocks** and **weapon upgrades** both need stash ≥ **5** | `economy.ts` → `WEAPON_UPGRADES.minStashLevel`. Armor, potions, and bundles do **not** use this gate. |
| Gold income scales with Castle level | `gold/s = goldPerSecond × max(1, stash level)` → currently **2 × level** per connected member. |
| Destroying the Castle wipes that **party’s** other buildings | Walls, doors, and towers for that `partyId` are removed. |
| Building **limits are per party**, not per player | One Castle, 50 walls, 8 of each tower, etc. shared with teammates. |
| Build radius is **360** px around the Castle | Does **not** grow with Castle level (`stash.buildRadius`). |

Staff is priced in `SHOP` but the client shop/hotbar is locked (“Coming soon…”). Changing `SHOP.staff` does nothing until that lock is removed.

### Gems

1. **Personal quests** pay gems from lifetime stats (and the one-time Sign-Up bonus, 50 gems, stored on the Clerk account).
2. **Party quests** pay gems (and can list gold) from **party** counters. Progress only increments when **2+** players in that party are connected. The Party tab is locked when solo.
3. **Shop** spends gems on weapons (except sword), armor, and bundles. Sword and potions cost **gold**.
4. **Weapon upgrades** spend gems: cost from level **L → L+1** is `base × L`, up to max level **5**.

Death **zeros wood, stone, and gold**. **Gems are kept.** Solo death also destroys the Castle.

### Waves and bosses

- Time splits into **Day** and **Night** (**60 s** each). Wave number goes up after each night.
- Zombies **only spawn at night**. Leftovers stay into day until killed.
- Night spawn cap = `SPAWN_CAP_BASE + waveIndex × SPAWN_CAP_PER_WAVE`  
  With current numbers: wave 1 cap **5.5**, wave 5 cap **15.5**, wave 10 cap **28**.
- Regular types are picked by **spawn weight**, but only if `minWave` has been reached and `spawnWeight > 0`.
- **Bosses** use `bossBudget[wave]`. The sim spends that budget **exactly**:
  - If one boss’s `bossCost` equals the budget, that boss spawns.
  - If several match, one is chosen at random.
  - Otherwise it builds a mix that sums to the budget (e.g. 40 = 10+30, 20+20, four 10s, …).
  - If it cannot spend the budget exactly, **no bosses spawn**.

| Id | Cost | Role |
| --- | --- | --- |
| `bigTank` | 10 | Slow siege; focuses the **Castle** |
| `warlock` | 20 | Ranged fireball |
| `bigDog` | 30 | Fast; focuses the **player** |

| Wave | Budget | Typical spend |
| --- | --- | --- |
| 5 | 10 | one bigTank |
| 10 | 20 | one warlock (or two tanks) |
| 15 | 30 | one bigDog (or 10+20, three tanks, …) |
| 20–40 | 40–80 | mixes |

---

## Config files (what to edit)

All paths are under `shared/src/config/`. They are assembled in `index.ts` as `GAME_CONFIG`.

### `world.ts` — map, grid, camera, nodes

| Variable | What it controls |
| --- | --- |
| `WORLD.TICK_RATE` / `TICK_MS` | Sim rate (20 / 50 ms). Leave unless you intend to retune every per-second rate. |
| `WORLD.MAX_PLAYERS` | Room cap (16). |
| `WORLD.RECONNECT_SECONDS` | How long a dropped client may reconnect (180). |
| `WORLD.GRID_SIZE` | Build cell size (48 px). Buildings snap to this. |
| `WORLD.GRID_COLOR` | Placement-grid color (building mode only). |
| `WORLD.MAP.*` | Playable rectangle. Keep `width`/`height` in sync with `maxX`/`maxY` (4000). |
| `VIEW.ZOOM` | Client camera only (2.3). Does not change hitboxes or ranges. |
| `RESOURCES.TREE_COUNT` / `ROCK_COUNT` | Nodes scattered at room start (50 / 40). |
| `RESOURCES.TREE_RADIUS` | Tree **collision** circle (18). |
| `RESOURCES.ROCK_SIZE` | Rock **collision** box (35). |
| `DECORATIONS.GRASS_COUNT` / `GRASS_SIZE` | Cosmetic grass, generated on the client from `mapSeed`. No collision. |

Harvesting does **not** despawn nodes; they are infinite.

---

### `player.ts` — the hero

| Variable | What it controls |
| --- | --- |
| `SPEED` | Walk speed px/s (**260**). Cheat `/speed` uses 800. |
| `MAX_HP` | Starting / respawn health (**100**). Armor **adds** to max and current HP. |
| `RADIUS` / `HALF_LEN` | Collision capsule (16 / 12). |
| `SPRITE_SCALE` | Must match hero draw scale (0.65). Zombie collider height is compared against this vs each type’s `visualScale`. |
| `REGEN_PER_SECOND` | HP/s after the delay (**3**). |
| `REGEN_DELAY_MS` | Wait after last hit (**5000**). |
| `DEFAULT_NAME` / `NAME_MAX_LENGTH` | Join name fallback and cap (Survivor / 16). |

Looks are in `appearance.ts` (free vs premium palettes). **First free skin and shirt are the spawn default.** Premium colors require a signed-in Clerk session.

---

### `buildings.ts` — Castle, walls, towers, doors

Global:

| Variable | What it controls |
| --- | --- |
| `SELL_REFUND` | Fraction of **that level’s cost row** refunded (0.5). Not the sum of all previous levels. Castle cannot be sold. |
| `MAX_LEVEL` | Highest building level generated (**10**). |

Each building:

- `displayName` — UI name.
- `limit` — max pieces **per party**.
- `walkable` — doors: **players** walk through; zombies cannot.
- `goldPerSecond` — Castle only; times Castle **level**.
- `buildRadius` — Castle only; 360 px.
- `levels[N]` — stats **at** that level, and the **cost to place (L1) or upgrade into** that level.

Every level row: `wood` / `stone` / `gold` cost, `maxHp`, `damage`, `cooldown` (ms), `range` (px), `visualId`, optional `aoeRadius` (cannon).

**Current formulas** (`L` = 1–10). Edit the functions at the top of `buildings.ts` to retune all levels at once.

**Castle**

- Place is free (L1 costs 0).
- Upgrade: wood `20×L`, stone `20×L`, gold `30×L`.
- HP: `500 + 150×L`.
- Gold/s: `2 × level` to each connected party member.

**Wall**

- Wood `10×L` on odd levels, else 0; stone `10×L`; gold `10×L`.
- HP: `150 + 120×L`.
- Odd/even `visualId` swaps wood vs stone look.

**Arrow tower**

- Wood/stone `15×L`; gold `0` at L1–2, then `15×(L−2)`.
- HP: `120 + 60×L`. Damage: `4 + 4×L`.
- Cooldown: `max(200, 650 − 100×L)` ms.
- Range: `160`, plus `6` per level after 2.

**Mage tower** (same slot limit, different curve)

- Wood/stone `20 + 10×L`; gold `30 + 22×L`.
- HP: `100 + 50×L`. Damage: `14 + 8×L`.
- Cooldown: `max(400, 1000 − 100×L)` ms.
- Range: `130`, plus `3` per level after 2.

**Cannon tower**

- Wood `20 + 5×L`; stone `25×L`; gold `15×L`.
- HP: `140 + 70×L`. Damage: `10 + 6×L`.
- Cooldown: `max(500, 1500 − 150×L)` ms.
- Range: `140 + 4×max(0, L−2)`. Splash: `65 + L`.

**Door**

- L1: 10 wood, 80 HP.
- Later: wood `6×L`, stone `8×L`, gold `8×L`.
- HP: `80 + 60×(L−1)`.

---

### `weapons.ts` — tools, guns, potions

`WEAPON_PROGRESSION`

| Variable | What it controls |
| --- | --- |
| `maxLevel` | Cap for pickaxe and all weapons (**5**). |
| `minCooldown` | Floor after stacking negative `perLevel.cooldown` (**250** ms). |

Top-level numbers are **level 1**. `perLevel` is added **once per extra level** (level 5 = base + 4 × perLevel).

`cone` is a **half-angle in degrees**. Melee/harvest use a pie slice. Hitscan with `cone: 1` is a line.

Hotbar order: pickaxe, sword, bow, hammer, spear, fireball, staff.

| Weapon | Role | L1 dmg | L1 range | L1 CD | Notes |
| --- | --- | --- | --- | --- | --- |
| Pickaxe | Harvest + light melee + repair | 5 | 55 | 600 | `amount` 3, `repair` 5, cone 45°. `perLevel` +2 dmg, +1 amount/repair, −20 ms |
| Sword | Fast melee | 12 | 65 | 480 | 60° cone. Shop: **200 gold** |
| Bow | Long hitscan | 10 | 500 | 900 | 100 gems |
| Hammer | Slow melee | 15 | 65 | 850 | 80° cone, knockback 80 |
| Spear | Long poke | 11 | 125 | 520 | 30° cone |
| Fireball | Hitscan + splash | 14 | 360 | 1600 | `aoeRadius` 75 |
| Staff | Hitscan + chain | 8 | 360 | 1000 | `chainCount` 1, `chainRange` 100. **UI locked** |

`heldScale` / `idleAngleOffsetDeg` are **visual only**.

`ITEMS.potion`

| Variable | Live value |
| --- | --- |
| `heal` | **40** HP per drink |
| `maxStack` | **10** |
| `cooldown` | **5000** ms |

Potion **price** is in `economy.ts` (100 gold).

---

### `economy.ts` — shop and weapon upgrade prices

**SHOP**

| Item | Cost | Effect |
| --- | --- | --- |
| `sword` | 200 **gold** | Unlock (also needs Castle ≥ 5) |
| `bow` | 100 gems | Unlock (Castle ≥ 5) |
| `spear` | 300 gems | Unlock (Castle ≥ 5) |
| `hammer` | 500 gems | Unlock (Castle ≥ 5) |
| `fireball` / `staff` | 700 gems | Unlock (Castle ≥ 5; staff still UI-locked) |
| `armor` | 200 gems | +50 max HP and heal that amount, once |
| `potion` | 100 **gold** | +1 potion up to stack 10 |
| `woodbundle` | 50 gems | +500 wood |
| `stonebundle` | 50 gems | +500 stone |
| `goldbundle` | 50 gems | +400 gold |

Buy and upgrade share a **400 ms** lock (server + shop buttons). Building placement has no extra cooldown.

**WEAPON_UPGRADES**

| Variable | What it controls |
| --- | --- |
| `minStashLevel` | Castle level required for weapon **buy and upgrade** (**5**). |
| `gems.<weapon>` | Base. Cost **L → L+1** = `base × L`. |

| Weapon | Base gems | 1→2 | 4→5 (last) |
| --- | --- | --- | --- |
| pickaxe / bow / sword | 100 | 100 | 400 |
| spear | 150 | 150 | 600 |
| hammer | 200 | 200 | 800 |
| fireball / staff | 250 | 250 | 1000 |

Pickaxe is always owned and upgrades the same way.

---

### `zombies.ts` — types, waves, bosses

**Shared defaults** if a type omits a field: `RADIUS` 11, `HALF_LEN` 9, `ATTACK_RANGE` 40, `ATTACK_COOLDOWN_MS` 1000.

**Per type**

| Field | What it controls |
| --- | --- |
| `id` | Cheat spawn name (`/spawndog`, …). |
| `speed` | Chase px/s. |
| `maxHp` / `damage` | Health and hit/explosion/projectile damage. |
| `spawnWeight` | Night mix. **0 = boss-only**. |
| `minWave` | First wave in the regular mix. |
| `visualId` / `visualScale` | Art and size. |
| `radius` / `halfLen` / `capsuleAxis` | Collision. Dogs use `"x"` (horizontal). |
| `ranged` / `projectile` | Puker `"puke"`, warlock `"fireball"`. |
| `explodes` / `aoeRadius` / `fuseMs` | Boomer. |
| `bossCost` | Wave budget points. |
| `knockback` / `focus` | Shove; `"stash"` or `"player"`. |

| Type | minWave | weight | HP | dmg | speed | Special |
| --- | --- | --- | --- | --- | --- | --- |
| normal | 1 | 1 | 35 | 5 | 110 | |
| skeleton | 4 | 0.6 | 25 | 8 | 140 | |
| dog | 6 | 0.4 | 20 | 10 | 180 | Fast |
| tank | 8 | 0.3 | 120 | 15 | 70 | Focus stash |
| puker | 11 | 0.5 | 50 | 12 | 90 | Range 250 |
| boomer | 13 | 0.3 | 60 | 30 | 120 | Fuse 1.2 s, AoE 80 |
| bigTank | boss 10 | 0 | 650 | 35 | 60 | Knockback 200 |
| warlock | boss 20 | 0 | 400 | 25 | 80 | Fireball range 300 |
| bigDog | boss 30 | 0 | 450 | 30 | 210 | Focus player |

**WAVES**

| Variable | Live value |
| --- | --- |
| `DAY_DURATION_MS` / `NIGHT_DURATION_MS` | **60000** / **60000** |
| `SPAWN_CAP_BASE` / `SPAWN_CAP_PER_WAVE` | **3** / **2.5** |
| `SPAWN_COOLDOWN_MIN` / `SPAWN_COOLDOWN_RANDOM` | **1.5** + random×**1.5** seconds |
| `bossBudget` | 5:10, 10:20, 15:30, then +10 every 5 waves through 40:80 |

To add a regular type: new numeric key, `spawnWeight > 0`, `minWave`, matching `visualId`. To add a boss: `spawnWeight: 0`, `bossCost`, and a budget that can be spent exactly.

---

### `quests.ts` — personal gem income

Each quest: `title`, `description`, `stat` (lifetime field), `tiers: { requirement, gems }`. Claimed in order. `format: "duration"` shows play time; requirement is **seconds**.

| Quest id | Stat | First tier | Last tier |
| --- | --- | --- | --- |
| `signup_bonus` | Signed in (`signupBonusReady`) | 1 / **50 gems** (once per Clerk account) | — |
| `kill_zombies` | Lifetime kills | 10 / 20 | 2500 / 150 |
| `build_structures` | Towers **placed** | 5 / 20 | 24 / 80 |
| `gather_wood` | Lifetime wood | 200 / 20 | 200000 / 250 |
| `gather_stone` | Lifetime stone | 200 / 20 | 200000 / 250 |
| `upgrade_buildings` | Towers **upgraded** | 5 / 20 | 350 / 200 |
| `kill_bosses` | Boss kills | 1 / 100 | 40 / 1000 |
| `play_time` | Seconds in room | 10 min / 50 | 24 h / 600 |

There is **no** personal “reach wave” quest anymore. Wave milestones are the party quest **Night Watch**.

---

### `partyQuests.ts` — party gem income

Progress uses the **Party** schema counters, not personal lifetime stats. **Requires 2 connected party members** to increment. Claim still pays the claiming player.

| Quest id | UI title | Stat | First → last |
| --- | --- | --- | --- |
| `kill_zombies` | Pack Hunt | party kills | 100 / 40 → 3000 / 180 |
| `kill_bosses` | Boss Raid | party bosses | 2 / 100 → 50 / 400 |
| `upgrade_towers` | Forge Ahead | party tower upgrades | 10 / 40 → 240 / 180 |
| `reach_wave` | Night Watch | party max wave | wave 3 / 50 gems → wave 100 / 150 |

Night Watch tiers may include `gold` (currently **0** on every row). Add gold there if you want a gold payout with the gem reward.

---

### `appearance.ts` — colors

`skin.free` / `skin.premium`, `shirt.free` / `shirt.premium`. Hex like `0x7eb6d4`. First **free** entry is the default. Premium needs Clerk login (server-enforced).

### `chat.ts` — emoji picker

`CHAT.EMOJIS` is the whitelist (client picker + server). Server also rate-limits one emoji per **1200 ms** (engine, not this file).

---

## Quick “if I want X, edit Y”

| Goal | Where |
| --- | --- |
| Nights feel too short | `WAVES.NIGHT_DURATION_MS` (also day: `DAY_DURATION_MS`) |
| Too many zombies on screen | Lower `SPAWN_CAP_*` or raise spawn cooldowns |
| Skeletons too early | Raise skeleton `minWave` |
| Make tanks rarer | Lower tank `spawnWeight` |
| First boss later than wave 5 | Move or delete `bossBudget[5]` |
| Castle gold too slow | `stash.goldPerSecond` (remember it × level × connected members) |
| Soft-lock on weapons | Lower `WEAPON_UPGRADES.minStashLevel` (affects **buy and upgrade**) |
| Shop sword too expensive | `SHOP.sword.gold` |
| Shop bow too expensive | `SHOP.bow.gems` |
| Bundles too stingy | `SHOP.*bundle.gems` and `grants` |
| Weapon DPS | `WEAPONS.*.damage`, `cooldown`, `perLevel` |
| Harvest too slow | Pickaxe `amount`, `cooldown`, `range`, `cone` |
| Potions too strong | `ITEMS.potion.heal` / `cooldown` / `SHOP.potion.gold` |
| Players die too fast | `PLAYER.MAX_HP`, regen, or zombie `damage` |
| Solo wipe too harsh | Death logic is **not** in config (`server/src/sim/death.ts`) |
| 1-tile corridors feel tight | `GRID_SIZE` (also changes building footprint) |
| Trees too easy to walk through | `TREE_RADIUS` |
| Base too large | `stash.buildRadius` |
| Party quests while solo | Engine requires 2 players (`partyQuests.ts` sim), not a config flag |
| Emoji list | `chat.ts` |

---

## Testing and cheats

Cheats are **hidden** until the server accepts the admin password. In a session press **F8** or **`` ` ``** (tilde key), enter `ADMIN_SECRET` from `server/.env` (local) or the Render env (production). There is no automatic admin in `NODE_ENV !== production`. Wrong password does nothing. After a successful handshake, the same key toggles the panel.

Commands are the strings the buttons send. Spawn ids match zombie `id` in `zombies.ts`.

### Economy and player

| Command | Effect |
| --- | --- |
| `/resources` | Wood and stone → **10,000** |
| `/gold` | Gold → **10,000** |
| `/gems` | Gems → **10,000** |
| `/god` | HP 9999 and ignore damage |
| `/speed` | Toggle move speed **800** vs 260 |
| Heal button | Restore HP to max |

### Waves

| Command | Effect |
| --- | --- |
| `/day` | Jump to day |
| `/night` | Jump to night (does not by itself force bosses) |
| `/setwave [n]` | Set wave index to **n**, start **night**, refresh max-wave quests |

`/setwave 5` / `10` / `15` to hit the first three boss budgets.

### Spawning

| Command | Effect |
| --- | --- |
| `/spawnzombie` | Default type at **map center** |
| `/spawnzombie [id]` | Type name or number |
| `/spawn` + id | `/spawnskeleton`, `/spawndog`, `/spawnpuker`, `/spawnboomer`, `/spawntank`, `/spawnbigtank`, `/spawnwarlock`, `/spawnbigdog` |
| `/clearzombies` | Delete all zombies |
| `/addkills [n]` | Add **n** kills (slayer quest + party hunt if 2+ players) |

### Base and debug

| Control | Effect |
| --- | --- |
| `/wipebase` | Kill your Castle and wipe party buildings (same as stash death) |
| **Collisions** | Client hitbox overlay. No server command |
| **Debug** | FPS / XY / ping + event log |

Suggested balance pass:

1. F8 → auth → `/resources` `/gold` `/gems`.
2. Place a Castle, `/setwave 1`, feel night 1 density (60 s).
3. Upgrade Castle to 5, buy sword (gold) and a gem weapon, test Upgrade costs.
4. Invite a second client if you are tuning **party** quests (they will not move while you are solo).
5. `/setwave 5` / `10` / `15` for each boss, or `/spawnbigtank` etc. for isolated DPS.
6. Turn **Collisions** on when a gap or tree walk-through feels wrong.
7. Die once solo to confirm resource wipe + Castle destroy; die in a 2-player party to confirm the Castle **stays**.
