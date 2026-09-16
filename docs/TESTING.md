# Zombs Clone - Manual Test Plan

## 1. Networking & Movement
- [ ] Multiple tabs can connect; each spawns a unique player circle.
- [ ] Refreshing a tab correctly removes the old player and spawns a new one without leaving ghost entities.
- [ ] Player moves with WASD; movement is smoothly and immediately synced to other clients.
- [ ] Map boundaries restrict movement, forming a 3000x3000 square.
- [ ] Camera smoothly follows the local player. Other players have their own local camera tracking.
- [ ] Initial load accurately renders the map, overlay, resources, and all entities instantly (no hydration race condition).

## 2. Combat & Zombies
- [ ] Aiming direction (white line) updates accurately with mouse movement.
- [ ] Left-click shoots (short yellow line), gated by a proper cooldown.
- [ ] Zombies (red squares) chase the closest player and update their direction dynamically as players move or join.
- [ ] Zombies take 3 hits to die, then disappear.
- [ ] Zombies only attack when in melee range (they stop moving).
- [ ] Player HP bar (above circle) shrinks from green to red when attacked.
- [ ] When Player HP is depleted, the player respawns in the center of the map with full HP.

## 3. Resources & Harvesting
- [ ] Map spawns with green circles (Wood) and grey squares (Stone).
- [ ] Holding Spacebar near a resource collects it (+5 per tick).
- [ ] Resources are infinite (they do not deplete or disappear).
- [ ] Only one resource can be harvested at a time.
- [ ] Each player tracks their own Wood and Stone inventory separately, starting from 0.

## 4. Base Building & Collisions
- [ ] UI displays "Build: Stash (1) / Wall (2) / Tower (3)". Keys 1, 2, and 3 toggle selection.
- [ ] Right-click or 'B' builds the selected structure perfectly snapped to the grid.
- [ ] Building a Wall deducts 10 Wood (only from the builder's inventory). Cannot build without enough Wood.
- [ ] Stash (yellow) is visually larger than a Wall (brown) and intentionally overlaps adjacent walls.
- [ ] Buildings cannot be placed on top of each other.
- [ ] Each player can place their own Stash.
- [ ] Buildings are solid obstacles; players and zombies cannot walk through them.
- [ ] Zombies attack the nearest Player OR Stash. If blocked by a wall in melee range, they attack the wall.
- [ ] Buildings have HP bars and are destroyed when depleted. 

## 5. Automated Towers
- [ ] Tower visually renders as a grey square with a blue center.
- [ ] Costs 20 Wood and 10 Stone to build.
- [ ] Tower automatically targets and shoots at zombies in range, dealing damage.
- [ ] Tower is a solid obstacle, takes damage from zombies, and can be destroyed.

## 6. Day/Night Cycle & Waves
- [ ] UI shows current Wave, Day/Night phase, and a 15-second counter.
- [ ] Wave counter increases after every Night phase.
- [ ] Night phase applies a dark visual overlay to the screen.
- [ ] Zombies only spawn/respawn during the Night. Leftover zombies persist into the Day until killed.
- [ ] Players and Towers can shoot zombies through buildings (line of sight is intentionally ignored for hitscan).

## 7. Base Wipe & Game Over
- [ ] When a player's Stash is destroyed, a large red "BASE DESTROYED" text appears temporarily on their screen only.
- [ ] A destroyed Stash immediately wipes all walls and towers owned by that specific player.
- [ ] The player keeps their gathered resources after a base wipe.
- [ ] The player can build a new Stash after their previous one is destroyed.
- [ ] The game world persists for everyone else (Wave and Day/Night cycle continue uninterrupted).