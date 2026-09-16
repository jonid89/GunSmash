# Architecture Design Document — v1 (approved)

**Product:** 2D multiplayer top-down survival / base-building (Zombs.io-class)  
**Stack:** Colyseus (authoritative rooms) · Vite + PixiJS · TypeScript both sides · pnpm workspaces  
**Priority:** Stability and easy iteration over clever netcode

This is an **instance-based room game**, not a persistent MMO. One Colyseus `GameRoom` is one match: a handful of players, a gold stash, buildings, waves of zombies. When the stash dies or the party leaves, the room dies.

---

## Design principles

1. **Server is the only truth.** Clients send *intents* (move, aim, fire, build). They never send positions, HP, gold, or “I hit zombie X.”
2. **Colyseus Schema is the network model.** Do not add a custom binary protocol, protobuf layer, or snapshot codec in v1. Colyseus already deltas Schema fields over WebSocket.
3. **Feel is simple.** Local player movement is applied immediately and corrected if the server disagrees. Everyone else (including zombies) is **interpolated** from recent patches. No lag-compensation rewind, no client combat replica, no GGPO-style rollback in v1.
4. **Systems over a full ECS.** Entity data lives in Schema `Map`s. Server “systems” are plain functions run in a fixed tick order. A real ECS and area-of-interest (AOI) filters wait until a full-room sync is actually too heavy.
5. **Shared code is data + pure helpers only.** Combat numbers, grid math, and input bit flags live in `/shared`. Simulation that mutates the world lives only on the server.

**Target scale for v1:** ~4–8 players per room (hard cap 16), ~80 zombies, buildings limited by a stash radius, patch + sim at **20 Hz**.

---

## 1. State schema

### Root: `GameState`

One Schema instance per room.

| Field | Role |
|---|---|
| `tick` | Monotonic sim tick (uint32). Clients use it to order interpolation samples. |
| `mapSeed` | Deterministic map / resource layout. |
| `waveIndex`, `wavePhase` | Wave director (idle / spawning / combat / rest). |
| `daytime` | Optional cycle; can start as a derived display of wave phase. |
| `players` | `MapSchema<Player>` keyed by **Colyseus `sessionId`** |
| `zombies` | `MapSchema<Zombie>` keyed by server-issued `z_{n}` |
| `buildings` | `MapSchema<Building>` keyed by `b_{n}` |
| `projectiles` | `MapSchema<Projectile>` keyed by `p_{n}` — **slow projectiles only** |

**Never put on Schema:** spatial hash, AI path scratch, attack cooldowns, last raw input, rate-limit counters. Those stay in `Room` memory. Syncing them wastes bandwidth and leaks internals.

Colyseus needs **flat, delta-friendly fields** (`@type("number")`, `@type("string")`, nested Schema objects in Maps). Avoid arrays of anonymous objects, `any`, and deep non-Schema trees.

### `Player`

| Synced field | Notes |
|---|---|
| `x`, `y` | World pixels, server-integrated |
| `aim` | Radians or 0–255 quantized angle (prefer quantized later; float is fine for v1) |
| `hp` | Integer |
| `gold`, `wood`, `stone` | Inventory; extend with more resources in shared constants, not ad-hoc client fields |
| `weapon` | Enum id from `/shared` |
| `lastProcessedSeq` | Last input sequence the server accepted — required for local correction |

Optional later: `name`, `partyId`, `alive`. Keep cosmetics out of the hot path if they rarely change (they still belong on Schema; they just patch rarely).

### `Zombie`

| Synced | Server-only (not Schema) |
|---|---|
| `type`, `x`, `y`, `hp`, `state` (idle / chase / attack / dead-pending) | `targetSessionId`, steer velocity, attack cooldown, path |

Do **not** sync velocity unless interpolation looks bad. Two position samples at 20 Hz are enough for lerp.

### `Building`

| Synced | Notes |
|---|---|
| `type`, `tier` | From shared catalog (wall, door, tower, stash, harvester, …) |
| `ownerId` | `sessionId` or party id |
| `cellX`, `cellY` | Integer grid cells, not pixels |
| `hp` | |

Gold **stash** is a building with a well-known type (and usually one per room). Win/lose is “stash hp > 0”, not a special snowflake entity outside the map.

Tower **fire cooldown** stays server-only. Clients only need to see the tower exist and, if you want juice, a one-shot “shot” event.

### `Projectile` vs hitscan

Zombs-like guns are mostly **hitscan** or very fast. Putting every bullet in Schema is the fastest way to melt bandwidth.

**v1 rule:**

- **Hitscan / instant tower shots:** not in Schema. Server ray/circle query → damage. Client gets a Colyseus **message** (`shot`) for VFX only.
- **Slow projectiles** (if you add them): Schema row with `kind`, `x`, `y`, `vx`, `vy`, `ownerId`, short TTL. Hard cap (~40).

You can add a `Projectile` Map on day one and leave it empty so the client already has `onAdd`/`onRemove` hooks.

### What Colyseus already does for you

You do **not** design opcodes, delta baselines, or keyframes. Colyseus:

- Maintains Schema
- Sends binary patches to clients
- Fires `onAdd` / `onRemove` / `onChange` on the client

Your job is to **mutate Schema only from the 20 Hz tick** (plus join/leave), not from random async handlers mid-frame.

### Caps (full-room sync, no AOI)

| Entity | Soft cap | Why |
|---|---|---|
| Players | 16 | Social + CPU |
| Zombies | ~80 | Full sync + AI |
| Buildings | stash radius × grid | Placement rules |
| Projectiles | ~40 | Optional Map |

When these break, add **AOI / `filterBy`** — do not start there.

---

## 2. Server logic

### Room lifecycle

`GameRoom` extends `Room<GameState>`.

| Hook | Responsibility |
|---|---|
| `onCreate` | `setState(new GameState)`, `setSimulationInterval(50)`, `setPatchRate(50)`, load map from `mapSeed`, spawn stash, register message handlers |
| `onJoin` | Create `Player` at spawn, grant starter resources, refuse if room full |
| `onLeave` | Remove player; orphan or transfer buildings per a single rule (v1: buildings remain, ownerId may go stale) |
| `onDispose` | Drop room-only memory (spatial hash, AI) |

Matchmaking: Colyseus **Lobby / `matchMaker.joinOrCreate("game", { … })`**. One room type `game` for v1. No sharding, no Redis in the tick path.

Transport: default Colyseus **`ws` + Express**. Skip uWebSockets until deploy is boring.

### Input protocol (client → server)

One message type, e.g. `"input"`, sent at **20 Hz** (sample from the 60 Hz render loop; do not send every frame).

Conceptual payload:

- `seq` — monotonically increasing
- `moveX`, `moveY` — desired stick, expected in `[-1, 1]`
- `aimX`, `aimY` or `aim` — look direction
- `bits` — fire, harvest, interact
- `build` — optional `{ type, cellX, cellY }` only when placing

The Room **stores the latest input per session** (overwrite). It does not queue 60 samples per second.

### Validation (drop, don’t argue)

On receive or at tick start:

- Clamp move vector length to 1
- Ignore NaN / non-finite
- Rate-limit fire using **server** weapon cooldown from `/shared`, not client timestamps
- Build: adjacent to player, cell empty, in stash radius, resources sufficient, type unlocked
- Harvest: in range of a node
- Never apply client-supplied `x` / `y` / `hp`

Invalid **build/fire** is dropped. Movement still applies from the clamped stick. Always advance `lastProcessedSeq` for that `seq` so the client can stop waiting.

### Movement

- Speed and collision radii live in `/shared`
- Each tick: `pos += clamp(move) * speed * dt`
- Collide players vs **building AABBs** and **map bounds**
- **No Box2D.** Circles for actors, AABB for buildings, occupancy grid for placement
- **One uniform spatial hash** on the server (cell ~64–128 px) for collision, AI queries, and tower targeting

Zombies never send input. AI writes their `x,y` the same way players do.

### Game loop (fixed order every 50 ms)

1. **Input** — copy last validated intent onto sim
2. **Move players**
3. **Zombie AI** — acquire target, steer, melee if in range and cooldown ready
4. **Towers** — nearest zombie in range; hitscan or spawn projectile
5. **Projectiles** — integrate, hit-test, delete
6. **Combat resolve** — apply queued damage, deaths, loot
7. **Waves / stash** — spawn, phase, lose condition
8. **Cleanup** — `map.delete` dead entities; `tick++`

Do not interleave damage inside movement. A single resolve step makes bugs obvious.

`dt` is **always 0.05**. Do not use wall-clock deltas inside combat.

### Events (unreliable juice, not truth)

Use Colyseus `client.send` / `broadcast` for one-shots: `shot`, `playerDied`, `waveStart`, `buildingDestroyed`. HP and existence still come from Schema. If an event is lost, the world is still correct; VFX just skips.

---

## 3. Client: PixiJS reading Colyseus state

### Responsibilities

| Module | Does |
|---|---|
| Net | `Client.joinOrCreate`, hold `room.state` |
| Input | Keyboard/pointer → 20 Hz `input` messages + local predict |
| Interp | Snapshot buffer of remote transforms keyed by entity id + `tick` |
| Render | Pixi world layers + camera |
| HUD | Gold, wave, inventory (DOM or Pixi; **not** for world sprites) |

Pixi is a **view**. It does not own HP or decide hits.

### Binding Schema → sprites

- `state.players.onAdd` / `onRemove` (same for zombies, buildings, projectiles)
- Create/destroy a view object keyed by Schema id
- **Do not** set `sprite.x = player.x` every `onChange` as the only motion model — that stutters at 20 Hz

### Interpolation (remotes)

Colyseus patches ~every 50 ms. Render at 60 Hz.

1. Each patch, record `{ tick, x, y }` (and `aim` if needed) per entity.
2. Render **~100 ms behind** the latest patch (about two sim ticks).
3. Lerp between the two samples that straddle `now - interpDelay`.
4. Buildings barely move; interp still works (they’ll sit still).

If a packet is late, hold the last pose; do not extrapolate zombies in v1 (extrapolation looks like rubber-banding when they turn).

### Local player (the only prediction)

Waiting 50–150 ms to move your own character feels bad.

- Apply stick to a **local pose** every render frame (same speed constant as server).
- Camera follows **local pose**.
- When a patch arrives, compare to `lastProcessedSeq`.
- If error **≤ ~16 px**, lerp toward server.
- If error is large (collision you didn’t see), **snap**.

Do **not** replay a buffer of inputs against a client physics clone in v1. That is the next upgrade if this still feels spongy.

Combat: local **muzzle flash** on click; actual damage only when Schema HP or a `shot` event arrives. You will miss visually sometimes. That is acceptable for v1.

### Pixi structure

- Stage → `world` container (camera) → layers: ground, buildings, actors, fx
- `ui` stays untransformed
- Camera: `world.position = screenCenter - localPose`
- Cull sprites outside an expanded viewport if counts grow; v1 can draw everything in-room

Asset pipeline can stay trivial (colored circles/rects) until netcode is stable. Do not block architecture on art.

### Clock summary

| Clock | Rate | Owner |
|---|---|---|
| Sim + Schema patch | 20 Hz | Server Room |
| Input send | 20 Hz | Client |
| Render | ~60 Hz rAF | PixiJS |
| Interp delay | ~100 ms | Client |

---

## 4. Monorepo structure (pnpm)

Three workspaces at the repo root — **not** `apps/` + extra protocol packages. Turbo is optional later; v1 is three `package.json`s and TypeScript project references.

```
zombs-clone/
  package.json                 # private root: pnpm scripts, dev concurrently
  pnpm-workspace.yaml          # packages: ['client', 'server', 'shared']
  tsconfig.base.json           # strict, shared compiler options
  .gitignore
  README.md

  shared/
    package.json               # name: @zombs/shared, no runtime server deps
    tsconfig.json              # composite; referenced by client + server
    src/
      index.ts                 # public barrel
      constants.ts             # tick rate, speeds, caps, grid size
      protocol.ts              # input message shape, event names (types only)
      math/
        vec2.ts
        grid.ts                # world ↔ cell
      catalogs/
        weapons.ts             # cooldown, damage, range (data)
        buildings.ts           # cost, hp, size, tower range
        zombies.ts             # hp, speed, melee
        waves.ts               # spawn tables

  server/
    package.json               # @zombs/server — colyseus, express, ws, @zombs/shared
    tsconfig.json
    src/
      index.ts                 # HTTP + Colyseus Server listen
      rooms/
        GameRoom.ts            # lifecycle, messages, simulationInterval
      state/
        GameState.ts
        Player.ts
        Zombie.ts
        Building.ts
        Projectile.ts
      sim/
        tick.ts                # ordered system list
        input.ts               # validate + store
        movement.ts
        ai.ts
        combat.ts
        towers.ts
        projectiles.ts
        waves.ts
        spatialHash.ts         # server-only
      types/
        inputBuffer.ts         # sessionId → last input (not Schema)

  client/
    package.json               # @zombs/client — vite, pixi.js, colyseus.js, @zombs/shared
    tsconfig.json
    index.html
    vite.config.ts
    src/
      main.ts                  # boot Pixi + join room
      net/
        colyseus.ts            # client, room, sendInput
      input/
        sample.ts              # 60 Hz sample, 20 Hz send
      interp/
        buffer.ts              # tick-indexed poses
        localPlayer.ts         # predict + snap/lerp
      render/
        app.ts                 # Pixi application
        camera.ts
        layers.ts
        views/
          PlayerView.ts
          ZombieView.ts
          BuildingView.ts
      ui/
        hud.ts                 # wave, resources, build bar
```

**Dependency rule:** `client` and `server` depend on `shared`. `shared` depends on neither. Schema **classes** live on the **server** (`@colyseus/schema`). `shared` holds the **field lists as types/constants** so the client does not import Node/Colyseus server packages. The client’s runtime types come from `colyseus.js` inferred state plus duplicated type shapes in `shared` if needed.

**Dev loop:** `pnpm --filter @zombs/server dev` and `pnpm --filter @zombs/client dev`. Root script can run both. Colyseus default port (e.g. 2567); Vite proxies `/colyseus` or the client uses `VITE_COLYSEUS_URL`.

**Out of v1 tree on purpose:** `packages/protocol`, `packages/sim`, Turbo, Docker, Redis. Add when a real pain appears.

---

## Explicitly deferred

| Item | Revisit when |
|---|---|
| AOI / Schema filters | Full-room patches get expensive |
| Lag compensation | Hitscan vs other players feels unfair |
| Full prediction + input replay | Snap/lerp local move still feels bad |
| Persistence | You want accounts / loadouts |
| uWebSockets | `ws` is the bottleneck (it won’t be first) |

---

## Phase 1 note

Workspace scaffolding creates the folder tree and installs Vite, PixiJS, Colyseus, and TypeScript. Gameplay simulation, PixiJS render loops, and Colyseus Schema classes are **out of Phase 1**.
