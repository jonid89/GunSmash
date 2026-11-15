# Architecture

**Product:** Nomad Fort — 2D multiplayer top-down survival / base-building.  
**Status:** This document describes the **live codebase**, not the original v1 sketch.

The game is **instance-based**, not a persistent MMO. One Colyseus `GameRoom` (`"game"`) is one match: players, a party Castle (stash), buildings, resource nodes, and day/night zombie waves. There is no account-bound world save; Clerk only gates cosmetics and a one-time signup gem bonus.

---

## Design principles (still true)

1. **The server is the only truth.** Clients send intents (move, aim, fire, harvest, build, shop). They never send positions, HP, wallets, or “I hit zombie X.”
2. **Colyseus Schema is the network model.** `@colyseus/schema` 5 deltas fields over WebSocket. There is no custom binary protocol, protobuf layer, or snapshot codec.
3. **No Box2D, no lag-comp rewind, no full ECS.** Collision is circles/capsules vs AABBs plus a server spatial hash. Combat is resolved on the 20 Hz tick from the latest intent.
4. **Shared code is data and pure helpers.** Balance lives in `shared/src/config`. Simulation that mutates the world lives only on the server.
5. **Full-room sync, with per-client private fields.** There is no area-of-interest filter. Privacy uses Schema `.view()` + `StateView` so other clients never receive wallet, admin, quest flags, or unlocks.

**Scale:** hard cap **16** players per room (`GAME_CONFIG.WORLD.MAX_PLAYERS`). Map is **4000×4000** world pixels, **48** px grid.

---

## 1. Tech stack and hosting

| Layer | Live stack |
|---|---|
| Monorepo | pnpm workspaces: `@nomadfort/client`, `@nomadfort/server`, `@nomadfort/shared` |
| Language | TypeScript 7, ESM |
| Server | Node, Express 5, Colyseus **0.18** (`@colyseus/core`, `@colyseus/ws-transport`), Schema **5** |
| Client | Vite 8, PixiJS **8**, `@colyseus/sdk` 0.18 |
| Auth | Clerk: `@clerk/clerk-js` (CDN UI) on the client, `@clerk/backend` `verifyToken` on the server |
| Sim clock | `setSimulationInterval` every **50 ms** (20 Hz). `dt` is always `1/20` |
| Transport | WebSocket (default `ws` + Express). Not uWebSockets |

### Hosting

| Piece | Where |
|---|---|
| Game server | Render Colyseus, `wss://nomad-defense.onrender.com` |
| Client | Vercel, production `https://www.nomadfort.com` (previews `nomad-defense-*.vercel.app`) |
| Local | `pnpm dev` → Vite `:5173` + Colyseus `:2567` (`VITE_SERVER_URL=ws://localhost:2567`) |
| Client vs remote server | `pnpm dev:client:remote` (Vite `--mode remote`) |

Shared config changes require `pnpm --filter @nomadfort/shared build` then a refresh. There is no JSON game-data loader; numbers are compiled TypeScript.

### Environment

**Server** (`server/.env`, gitignored; `server/.env.example` is the template):

| Variable | Role |
|---|---|
| `PORT` | Listen port (default 2567) |
| `ADMIN_SECRET` | Password for `AUTH_ADMIN` |
| `CLERK_SECRET_KEY` | Token verification + `privateMetadata` for signup bonus |
| `CORS_ORIGINS` | Optional extra production origins, comma-separated |
| `NODE_ENV` | `production` enables origin lock |

**Client** (Vite `VITE_*` only; never put Clerk secrets here):

| Variable | Role |
|---|---|
| `VITE_SERVER_URL` | Colyseus WebSocket URL |
| `VITE_CLERK_PUBLISHABLE_KEY` | Clerk CDN + `clerk.load` |

Local vs Render: local `.env` does **not** deploy. Render env vars are independent.

### Clerk integration

1. Client loads Clerk from the Clerk frontend CDN (`ui.browser.js`), then `clerk.load` with `{ ui, sign-in/up force redirect + afterSignOutUrl = current page, localization }`. Force redirects keep completed auth on the SPA. We do not set sign-in/sign-up URLs or a custom Clerk router: those made the in-game modal reload or close. Clerk’s hosted Account Portal (`*.accounts.dev`) has no Cancel control we can add.
2. Sign In / User Profile are Clerk prebuilt modals (`openSignIn`, `openUserProfile`). `openSignIn` uses `withSignUp: true` and **`oauthFlow: "popup"`** so Google (and other OAuth) opens in a popup. Canceling consent must close the popup and leave the game tab on the app — not the hosted Account Portal error (“You did not grant access to your account.”). Delete-account copy is set in `clerk.load` localization (`userProfile.deletePage`), not in `openUserProfile` options.
3. After `loadClerk()`, auto-resume always `reconnect()`s with the saved token. A Clerk callback query/hash (`__clerk`, `rotating_token_nonce`) must not skip resume or `joinOrCreate` would spawn a second body in the same room. Reconnect endpoints compare without default `:443`.
4. On session change the client sends `MESSAGE.AUTHENTICATE` with `{ token }` from `clerk.session.getToken()`, or `{ token: "" }` on sign-out. It does **not** send an empty token until a session has been sent at least once (avoids dropping auth while Clerk is still completing).
5. Server `applyAuthenticate` calls `verifyToken`. Empty token **unauthenticates** and strips premium looks. Missing `CLERK_SECRET_KEY` fails closed.
6. `player.isAuthenticated` is public schema (needed so other clients see premium tints as legitimate). Signup bonus readiness and claim flags are **private** `.view()` fields.
7. Claiming the Sign-Up quest writes `privateMetadata.claimedSignupBonus` via Clerk Backend so it cannot be farmed per session.

Premium skin/shirt IDs are rejected unless `isAuthenticated`. Server replies `NEEDS_LOGIN` if a guest tries them.

If a browser blocks the OAuth popup and Clerk falls back to a full-page redirect, set Clerk Dashboard **Paths → Sign-in URL** and **Sign-up URL** to the game origin (dev: `http://localhost:5173`, production: the live client origin) so error returns still hit the SPA instead of Account Portal.

---

## 2. Repository layout

```
nomad-fort/
  client/          Vite + PixiJS + Colyseus SDK + Clerk CDN loader
  server/          Colyseus GameRoom + sim + Clerk verify
  shared/          GAME_CONFIG, catalogs, protocol message names, math
  docs/            ARCHITECTURE.md, TESTING.md
  scripts/         atlas packer (build:atlas)
```

**Dependency rule:** `client` and `server` depend on `@nomadfort/shared`. `shared` has no Colyseus/Node runtime deps. Schema **classes** live on the server (`server/src/state`). The client treats `room.state` as untyped maps plus local `PlayerLike` shapes.

Balance: edit `shared/src/config/*.ts` (player, weapons, buildings, zombies/waves, economy, quests, appearance, chat, sfx). Engine wiring is `shared/src/protocol.ts` and server `sim/`.

Art: `client/public/atlas.png` + `atlas.json`, mapped by `visualId` in config. Link-preview / favicon: `client/public/logo.png`.  
SFX: `client/public/sfx/*.ogg`, loudness in `GAME_CONFIG.SFX`.

---

## 3. Network flow

```
Browser (Vite)
  → Clerk CDN (optional sign-in)
  → Colyseus SDK joinOrCreate("game") | joinById | reconnect
      HTTP matchmake (CORS) then WebSocket
Server GameRoom
  onAuth (IP cap) → onJoin (Player + StateView)
  20 Hz tick mutates Schema
  Colyseus patches state; broadcasts one-shot VFX messages
```

### Join / party / reconnect

- **Public Play:** `joinOrCreate("game", { name })`. `partyId` defaults to that client’s `sessionId` (a party of one).
- **Invite:** URL `?room=<roomId>&party=<partyId>`. Client `joinById`. Server accepts `partyId` only if that party already exists in the room; otherwise the joiner stays a solo party keyed by session id.
- **Reconnect:** `reconnectionToken` in `localStorage`, window **180 s**. Player entity is kept; movement idles. `onReconnect` / `allowReconnection` restore presence and re-attach `StateView`.
- **Leave after timeout:** player removed; if the party has no members, party buildings are wiped.

### Tick and input

| Clock | Rate | Owner |
|---|---|---|
| Simulation | 20 Hz (`TICK_MS = 50`) | `GameRoom.setSimulationInterval` |
| Schema patches | Colyseus default (tied to room encoder; sim mutates at 20 Hz) | Server |
| Input send | 20 Hz, **skipped if unchanged** | `client/src/input/sample.ts` |
| Render | Pixi ticker (~60 Hz) | Client |

Input payload: `seq`, clamped `moveX/moveY`, `aim`, fire/harvest/melee/potion flags, `weapon`, optional `buildIntent` / `sellIntent` / `upgradeIntent`. Server **overwrites** the latest intent per session (no 60 Hz queue). Build intents are merged so a held drag-place is not dropped by a later move-only packet.

The client **does not** predict physics. Camera follows `player.x/y` from Schema. Sprite walk cycles are cosmetic.

### Messages (not Schema)

Defined in `shared/src/protocol.ts` `MESSAGE`:

| Direction | Types |
|---|---|
| C→S | `input`, `buy_item`, `upgrade_weapon`, `set_looks`, `claim_quest`, `claim_party_quest`, `authenticate`, `auth_admin`, `cheat`, `cheat_heal`, `kick`, `emoji` |
| S→C | `shot`, `tower_shot`, `sword_swing`, `collect_vfx`, `puke_shot`, `zombie_attack`, `boomer_fuse`, `boomer_explode`, `base_destroyed`, `player_dead`, `building_removed`, `needs_login`, `auth_admin_ok`, `kicked`, `emoji` |

Hitscan, tower shots, melee, harvest, puke, zombie melee, and boomer FX are **events**. There is no `Projectile` Schema map. HP and existence always come from Schema; a lost VFX message only skips juice. Combat events carry `sessionId` and/or world `x/y` so the client can mix local vs nearby SFX.

---

## 4. State schema and privacy

Root `GameState` (`server/src/state/GameState.ts`):

| Field | Role |
|---|---|
| `mapSeed` | Room RNG seed; clients place cosmetic grass locally |
| `players` | `Map<sessionId, Player>` |
| `wavePhase` / `phaseEndTime` | Room-wide day/night clock |
| `parties` | `Map<partyId, Party>` quest counters plus that party’s `waveIndex` |
| `zombies` | Live enemies (`partyId` = which party they spawned for) |
| `resources` | Trees / rocks (type + position; depleted nodes are removed) |
| `buildings` | Castle, walls, doors, towers |

There is **no** room-wide `waveIndex`, no `tick`, `daytime`, projectile map, or decoration Schema map. Day/night is **room-wide** (`GameState.wavePhase` / `phaseEndTime`). Each party keeps its own `waveIndex`. Grass is `listGrassPatches(mapSeed)` on the client.

### `StateView` (how privacy works)

Colyseus 0.16+ replaced `@filter` with **`.view()` + `StateView`**.

On join/reconnect the room does:

```ts
const view = new StateView();
view.add(player);          // this client's Player instance only
client.view = view;
```

Fields tagged `.view()` are encoded **only** for clients whose view contains that Player. Other clients still see the Player entity (position, HP, …) but tagged fields stay unset (`undefined` / default).

`attachPrivateView` runs on first join, existing-session join, `onReconnect`, and successful `allowReconnection`.

### Player field split

**Public (everyone in the room):**

- Identity / pose: `id`, `name`, `partyId`, `x`, `y`, `aim`, `weapon`, `isDead`
- Combat vis: `hp`, `maxHp`, weapon **levels** (other clients can see equipped weapon stats)
- Looks: `skinColor`, `shirtColor`, `isAuthenticated`
- Kill / activity: `zombiesKilled`, all `lifetime*` counters, `maxWaveReached`, `playTimeSeconds`
- `potions` (active stack, shown on the hotbar / library)

**Private (own client only, `.view()`):**

- Wallet: `wood`, `stone`, `gold`, `gems`
- `isAdmin`
- Quest **claim flags**: `signupBonusReady`, all `quest*` and `partyQuest*` uint8 counters
- Inventory **unlocks**: `swordUnlocked`, `bowUnlocked`, `hammerUnlocked`, `fireballUnlocked`, `spearUnlocked`, `staffUnlocked`, `armorUnlocked`

Lifetime counters used as quest *progress* are still public (they are also kill/build stats). Claimed-tier flags are private.

### Other schemas

**Party:** `id`, `zombiesKilled`, `bossesKilled`, `towersUpgraded`, `maxWaveReached`, `waveIndex` — quest progress plus that party’s wave number. HUD day/night comes from `GameState`.

**Building:** `id`, `type`, `x`, `y`, `hp`, `level`, `ownerId`, `partyId`. Placement is world pixels snapped to the 48 px grid (not separate `cellX/cellY`). The outer **one grid cell** on every map edge is not buildable (`isInsideBuildableMap`).

**Zombie:** `id`, `x`, `y`, `hp`, `type` (numeric catalog key), `partyId`. AI target, cooldowns, and fuses are **room memory**, not Schema.

**ResourceNode:** id, type, x, y. Grass is not Schema.

### Server-only (never Schema)

Spatial hash (one room hash; records stamped with `partyId`; **AI** queries filter by party, **towers and collision do not**), last inputs, weapon/melee/harvest/potion/tower/zombie attack cooldowns, shop timestamps, packet timestamps, IP map, god/fast-move sets, gold accumulator, regen timers, death revive deadlines, Clerk userId map, reconnection set, boomer fuses, per-party spawn cooldown / night-total / boss-wave maps.

---

## 5. Server simulation

`stepSimulation` (`server/src/sim/tick.ts`) runs in this order every 50 ms:

1. Move players (intent + collision + map clamp)
2. Potions
3. Harvest
4. Building place / sell / upgrade
5. Castle gold income
6. Wave phase + zombie spawn
7. Zombie AI (melee, puke, boomer fuse, stash focus)
8. Player hitscan
9. Melee
10. Towers
11. Health regen
12. Death collect + respawn / solo wipe
13. God-mode HP clamp

### Movement and collision

- Speed **160** px/s (`PLAYER.SPEED`). Fast-move cheat uses 800.
- Move vector is clamped to unit length on receive.
- Dead players do not move or act (`playerCanAct`).
- Collision: `separatePlayer` vs buildings/resources/actors via spatial hash. **Doors** are walkable for players. No physics engine.

### Combat

Hitscan (bow, fireball, staff chain) and melee cones use shared weapon stats + **server cooldowns**. Fireball has AoE; staff chains. Hammer knockback. Players and towers can damage **any** zombie. Kill counters and party quests (gem claims) only increment if the zombie’s `partyId` matches the killer’s party. Zombie types include normal, skeleton, tank, dog, puker (ranged), boomer (fuse + explode), and bosses (big tank, warlock, big dog) via wave `bossBudget`.

Zombies **only** aggro players and buildings with the same `partyId` (spatial-hash filter + per-tick party buckets). Towers shoot the closest zombie in range regardless of party.

Towers: arrow, mage, cannon — range/damage/cooldown from building level. Hitscan/AoE, not Schema bullets.

### Buildings

- One **Castle** (`BuildingType.CASTLE = "castle"`) per party, limit 1. Art id is still `stash00`. Other buildings must sit in a **360** px castle radius (does not grow with level).
- Limits: walls/doors 50, each tower type 8. Max building level **10**. Sell refund **50%**.
- Place / sell / upgrade require Euclidean distance **≤ 300** from the player’s **server** position. Placement has **no** shop-style cooldown (drag-build must stay responsive).
- Cannot sell the Castle. Cannot place in another party’s castle area.
- Cannot place on the outermost map grid cell (all four edges).
- Join and respawn pick a random open grid cell **outside any castle radius** (`pickOpenPlayerSpawn`, 32 tries, then map center).

### Economy

- **Wood / stone:** harvest trees/rocks with pickaxe (amount scales with pickaxe level).
- **Gold:** Castle `goldPerSecond` (**2** at the catalog base, scaled by stash level helper) paid once per second to **connected** party members. Also shop bundles, sell refunds, some quests.
- **Gems:** quests (personal + party), shop sinks (weapons, upgrades, bundles, armor). **Not** generated passively. Death does **not** wipe gems.
- Shop buy + weapon upgrade share a **700 ms** server cooldown (and the same lock on shop buttons client-side). Building placement is excluded.
- Weapon shop order: pickaxe, sword, bow, hammer, spear, fireball, staff. Staff is **coming soon** (UI locked). Most shop weapons/armor need Castle **level ≥ 2**; weapon **upgrades** need Castle **level ≥ 3** (`WEAPON_UPGRADES.minStashLevel`). Max weapon level **5**. Bow unlock is **300 gold**.

### Day / night / waves

- **Clock is room-wide.** HUD night overlay, cycle bar, `/day`, and `/night` use `GameState.wavePhase` / `phaseEndTime`. Placing a Castle joins the current remaining day or night; that party’s `waveIndex` starts at 1.
- Phase 0 **day** 60 s, phase 1 **night** 60 s (`WAVES`). At dawn, parties that still have a Castle increment `waveIndex`.
- Night overlay alpha 0.4. Night spawns only if the party has a Castle, in an annulus **850–1050 px** around it (reroll if off-map).
- **Living cap** (on-screen at once): `SPAWN_CAP_BASE + waveIndex × SPAWN_CAP_PER_WAVE`, clamped by `SPAWN_CAP_MAX`.
- **Night total** (spawned this night, including bosses): `(NIGHT_SPAWN_TOTAL_BASE + waveIndex × NIGHT_SPAWN_TOTAL_PER_WAVE) × connected members × NIGHT_SPAWN_TOTAL_PER_MEMBER`, clamped by `NIGHT_SPAWN_TOTAL_MAX`. Counter resets each night. Kills free living slots until the night total is spent.
- Boss budget at waves 5, 10, 15, …
- If the Castle dies or the party is wiped, that party’s buildings **and** assigned zombies are removed, spawn maps cleared, `waveIndex` reset to 1. The **room** day/night clock does not reset.

### Death

1. HP hits 0 → `isDead`, wood/stone/gold **zeroed**, gems kept, `PLAYER_DEAD` for ghost VFX (**3 s**).
2. After 3 s, respawn at a random open cell outside castle areas, full HP.
3. If the party has **exactly one connected player**, the Castle is destroyed (solo wipe) as part of that respawn.

God-mode skips death.

### Parties and quests

- Solo `partyId === sessionId` is normal.
- Party quest **progress** only increments when `connectedPartySize >= 2`. Party tab is locked when alone.
- Personal quests use lifetime stats + claim flags. Signup bonus: 50 gems, persisted in Clerk `privateMetadata`.

### Chat

Emoji whitelist in `GAME_CONFIG.CHAT.EMOJIS`. Server rate limit **1200 ms** per session, then `broadcast` `{ sessionId, emoji }`.

---

## 6. Security and anti-cheat

| Control | Behavior |
|---|---|
| Authoritative sim | Positions, HP, wallets, builds, combat all server-side |
| Input clamp | Finite numbers, unit move vector, known weapon/building types |
| Attack CDs | Maps in room memory, not client timestamps |
| Build reach | 300 px Euclidean vs server pose |
| Shop debounce | 700 ms shared buy + weapon upgrade |
| Emoji debounce | 1200 ms |
| Packet flood | Rolling **30 messages / 1 s** per session; excess **dropped** (not kicked). 20 Hz input + extras fit; macros do not. `createPacketLimiter` in `bindMessage` |
| IP cap | `onAuth`: max **4** sockets per `context.ip` **in that room**; 5th → `ServerError(403)` |
| Origin lock | Production: HTTP CORS + WebSocket `beforeUpgrade`. Allow `https://www.nomadfort.com`, `https://nomadfort.com`, `nomad-defense*.vercel.app`, and `CORS_ORIGINS`. Reject missing/non-https origins. Dev: allow all |
| Admin | `isAdmin` always **false** on join. Only `AUTH_ADMIN` with timing-safe compare to `ADMIN_SECRET`. Cheats ignored otherwise |
| Clerk | Verify JWT; empty token signs out |
| Looks | Premium colors require `isAuthenticated` |
| Privacy | Wallet / admin / quest flags / unlocks not on other clients’ encodings |

Origin lock stops a random website from using the production API from a browser. A non-browser client can still spoof `Origin`; it is not a substitute for auth.

**Not in this architecture:** fog of war, per-entity AOI, hiding other players’ positions, or stripping cheat **code** from the production bundle. The cheat **panel** is hidden until handshake; the JS still exists.

---

## 7. Admin tooling

There is **no** corner hit-target and **no** password field in the DOM.

1. Cheat/debug UI (`#cheats`, `#debug`, `#logs-toggle`) start `display: none`.
2. In a live session, **F8** or **Backquote (`~`)** (ignored while typing in inputs) opens `window.prompt("Password")` and sends `AUTH_ADMIN { secret }`.
3. On success the server sets `player.isAdmin = true` (private field) and sends `AUTH_ADMIN_OK`. The client adds `body.admin-tools-open`, which reveals cheats + Debug.
4. Later presses of the same key **toggle** visibility if already admin. Rejoin as admin **does not** auto-open the UI.

Commands (`/resources`, `/gold`, `/gems`, `/god`, `/day`, `/night`, `/setwave`, `/addkills`, `/spawn*`, `/clearzombies`, `/speed`, `/wipebase`) and Heal require `isAdmin` on the server. `/day` and `/night` move the **room** clock. `/setwave` sets that party’s `waveIndex` and starts a global night. `/spawn*` `/clearzombies` `/wipebase` stay party-scoped. Collision overlay is client-only. Kick uses `MESSAGE.KICK` / `KICKED` and close code `4001`; short session tags show above names while the admin panel is open.

`ADMIN_SECRET` is local `server/.env` and/or Render env — they are not shared automatically.

---

## 8. Client architecture

Pixi is a **view**. HUD/shop/quests/settings are DOM (`index.html` + CSS modules).

| Area | Role |
|---|---|
| `net/colyseus.ts` | URL, join, invite query, reconnect token |
| `net/bindWorld.ts` | Schema `onAdd`/`onChange` → sprites + local HUD |
| `input/sample.ts` | WASD, pointer, 20 Hz input, right-click place, T sell, U upgrade |
| `render/` | Pixi app, layers, camera zoom **2.3**, night overlay, atlas, VFX, minimap (other players only if same party) |
| `ui/` | Start menu, dock (Looks, Quests, Shop, Library, Settings), hotbar, team HUD, tutorial |
| `audio.ts` | Web Audio: decode `/sfx/*.ogg`, local vs world buses, range cull |
| `auth/clerk.ts` | CDN load, popup OAuth (`oauthFlow`), stay-on-page redirects, localization |

Dock panels are mutually exclusive. Settings holds volume. Tutorial cues (WASD arrows, gather/build right-click icons) clear with their text prompts.

### Audio

No oscillator fallback in the mix; missing clips are skipped. Files live in `client/public/sfx/`.

Play level = **slider × `MASTER_GAIN` × bus × clip** (`shared/src/config/sfx.ts`). Local bus is 1; world bus is `WORLD_GAIN` (0.4). World SFX only play if the event is within `HEAR_RADIUS` (**900** px) of the local player (hard cutoff, no pan / rolloff). World voices are capped and debounced.

**Local (full bus):** your shots/swings/harvest/drink/heal/damage/death, your place/upgrade/sell, cannot-place, UI click/close, shop buy, quest claim. Pickaxe does **not** play `swing`; harvest uses wood/stone clips, and a successful **repair** plays `stone`.

**World (quiet, ranged):** other players’ combat, towers, zombie melee/puke/warlock fireball, zombie deaths, nearby building destroy.

Hotbar weapon/building select is silent. Close buttons use `UI_close`. There is **no** 3D / HRTF / PannerNode.

Staff slot is disabled in hotbar and shop (“Coming soon…”).

---

## 9. Explicit non-goals (still deferred)

| Item | Why it is out |
|---|---|
| Box2D / rigid physics | Circles + AABBs + hash |
| Lag-compensation rewind | Hitscan uses server pose at tick |
| Client movement prediction / input replay | Camera follows Schema |
| Custom protocol / protobuf | Schema patches |
| AOI / fog of war | Full-room sync except `.view()` fields |
| uWebSockets / Redis in the tick path | Single Node process per Render service |
| Persistent loadouts / inventory DB | Session Schema + Clerk metadata for one bonus flag |

When full-room zombie/building patches get expensive, the next step is AOI or streamed collections — not a new protocol.

---

## 10. Dev commands

```bash
pnpm --filter @nomadfort/shared build   # after shared config edits
pnpm dev                            # client :5173 + server :2567
pnpm dev:client:remote              # Vite → Render
pnpm typecheck
pnpm build
```

Typecheck after gameplay/protocol phases: `@nomadfort/client` and `@nomadfort/server` (and shared if its types changed).
