# GunSmash - Manual Test Plan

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
- [ ] Tower automatically targets and shoots at zombies in range, dealing damage (including other parties’ zombies).
- [ ] Tower is a solid obstacle, takes damage from zombies, and can be destroyed.

## 6. Day/Night Cycle & Waves
- [ ] UI shows current Wave, Day/Night phase, and a countdown on the shared room clock.
- [ ] A party’s wave number increases at dawn only if that party still has a Castle.
- [ ] Night phase applies a dark visual overlay to the screen.
- [ ] Zombies only spawn/respawn during the Night. Leftover zombies persist into the Day until killed.
- [ ] Players and Towers can shoot zombies through buildings (line of sight is intentionally ignored for hitscan).

## 7. Base Wipe & Game Over
- [ ] When a player's Stash is destroyed, a large red "BASE DESTROYED" text appears temporarily on their screen only.
- [ ] A destroyed Stash immediately wipes all walls and towers owned by that specific player.
- [ ] The player keeps their gathered resources after a base wipe.
- [ ] The player can build a new Stash after their previous one is destroyed.
- [ ] The game world persists for everyone else (Wave and Day/Night cycle continue uninterrupted).

## 8. Developer Tools & Cheats
- [ ] UI cheat/debug panel is hidden until F8 / `~` (closed by default, even for an already-admin session).
- [ ] `/resources` grants 10,000 Wood and Stone to the current player.
- [ ] `/god` sets HP to 9999 and prevents damage.
- [ ] `/day` and `/night` instantly change the **room** day/night clock and sync to all players.
- [ ] `/spawnzombie` spawns a zombie exactly at the center of the map.
- [ ] `/clearzombies` instantly removes all zombies from the map.
- [ ] `/speed` toggles movement speed to 800 and back for the current player only.
- [ ] `/wipebase` instantly destroys the player's own Castle and triggers the base wipe sequence.

## 9. Minimap & Selling Buildings
- [ ] Minimap (200x200) renders in the bottom-right corner.
- [ ] Minimap shows the local player (white), same-party players (grey), and that party’s Castle. Other parties’ players are hidden.
- [ ] Pressing 'E' while aiming at an owned Wall or Tower sells it and makes it disappear for all players.
- [ ] Selling refunds exactly 50% of the building's resource cost.
- [ ] Pressing 'E' on empty coordinates, other players' buildings, or the Stash does nothing.

## 10. Gold Generation & Upgrades
- [ ] HUD displays a Gold counter starting at 0.
- [ ] Placing a Stash generates +10 Gold per second exclusively for the owner.
- [ ] Pressing 'U' while aiming at an owned Level 1 Wall upgrades it to a Level 2 Stone Wall (turns grey).
- [ ] Upgrading deducts 20 Stone and increases the wall's HP to 300.
- [ ] Selling a Level 2 Stone Wall refunds exactly 10 Stone.
- [ ] Pressing 'U' on empty coordinates or other players' buildings does nothing.

## 11. Advanced Zombie Types
- [ ] Wave 1+ spawns NORMAL zombies (red, average stats).
- [ ] Wave 3+ introduces FAST zombies (orange, smaller, very fast, low HP/damage).
- [ ] Wave 5+ introduces TANK zombies (purple, larger, very slow, high HP/damage).
- [ ] Cheat `/spawnfast` spawns an orange zombie at the map center.
- [ ] Cheat `/spawntank` spawns a purple zombie at the map center.
- [ ] Cheat `/waveup` increments the wave index by 1 and immediately triggers Night.

## 12. UI Polish
- [ ] Top-left UI displays Player HP as a bar and numerical value (e.g., 100/100).
- [ ] Top-left UI displays the real-time count of each zombie type on the map.
- [ ] Bottom-center UI has clickable buttons for Stash, Wall, and Tower selection.
- [ ] `/gold` cheat grants 10,000 Gold to the local player.
- [ ] `/setwave` cheat successfully changes the wave number and instantly starts the Night phase.

## 13. Advanced Building Controls
- [ ] Left-clicking or left-dragging never triggers building placement.
- [ ] Right-clicking and dragging paints a continuous line of buildings without skipping grid cells.
- [ ] Holding 'E' while dragging the mouse continuously sells buildings along the cursor path.
- [ ] Holding 'U' while dragging the mouse continuously upgrades valid buildings along the cursor path.

## 14. Tool Selection & Hotbar Modes
- [ ] Pressing 'Q' toggles the hotbar mode between BUILDINGS and WEAPONS, with clear UI feedback.
- [ ] In WEAPONS mode, pressing 1 selects 'Collect' and 2 selects 'Shoot'.
- [ ] In BUILDINGS mode, number keys select buildings (Stash, Wall, Tower).
- [ ] Left-click performs the active tool's action (harvesting or shooting).
- [ ] Spacebar performs the active tool's action (harvesting or shooting).
- [ ] UI correctly highlights the currently selected tool and dims/hides inactive hotbars.

## 15. Sword Weapon & VFX
- [ ] UI displays "Kills: X" below the Gold counter, starting at 0.
- [ ] Kills increment correctly and only for the player who dealt the final blow.
- [ ] `/addkills [amount]` cheat instantly adds the specified number of kills.
- [ ] "3: Sword" is locked and unselectable in WEAPONS mode until the player has 10 kills.
- [ ] Sword unlocks independently per player.
- [ ] Using the Sword (Space/Left-click) deals 20 damage to all enemies within an 80-range, 90-degree forward cone.
- [ ] Sword attack respects a cooldown and does not deal friendly fire damage.
- [ ] Harvesting plays a fading/expanding shape VFX at the resource.
- [ ] Sword attack plays a sweeping arc VFX in the aim direction.

## 16. Auto-Healing & Resource Collision
- [ ] Players passively regenerate 3 HP per second up to max HP.
- [ ] Dead players (0 HP) do not regenerate health.
- [ ] Buildings cannot be placed on top of resources (trees, rocks).

## 17. Regen Cooldown, Entity Collision & Tower Upgrades
- [ ] Health regeneration only triggers if the player has not taken damage in the last 5 seconds.
- [ ] Buildings cannot be placed on cells occupied by players or zombies.
- [ ] Level 1 Towers can be upgraded to Level 2 with the 'U' key.
- [ ] Level 2 Tower correctly deducts 10 Wood and 25 Stone.
- [ ] Level 2 Tower reflects increased stats (HP, damage, fire rate) and distinct visual changes.

## 18. Movement Collision
- [ ] Players cannot walk through trees, rocks, or buildings.
- [ ] Players cannot walk through zombies.
- [ ] Walking into obstacles results in a smooth sliding motion along the edge rather than getting completely stuck.
- [ ] Cannot build on same grid cell where enemies/players are.

## 19. Audio System (Base)
- [ ] Procedural Web Audio unlocks on first user interaction.
- [ ] Shooting plays a high-pitched drop sound.
- [ ] Sword swinging plays a low-frequency sweep.
- [ ] Harvesting plays a percussive pop.
- [ ] Taking damage plays a noise burst.
- [ ] Build sound triggers successfully (Currently Bugged - fixing in Phase 24).

## 20. Audio Controls & Expanded Sounds
- [ ] Top-right UI has a Volume slider (0-100) and a Mute button that control master volume.
- [ ] Towers shooting plays at a distinctly lower volume than player shooting.
- [ ] Upgrade sound plays successfully on tower level-up.

## 21. Audio Polish
- [ ] Player death sound plays audibly when HP reaches 0.
- [ ] Sell sound plays a two-tone "cha-ching".
- [ ] Building destroyed sound mimics crumbling rocks.
- [ ] Build sound is lower in pitch and volume.

## 22. Centralized Game Balance Config
- [ ] `GameConfig.ts` exists and contains all balance variables grouped by category.
- [ ] Changes on the file update successfully on the game without errors.

## 23. Data-Driven Game Entities
- [ ] New tower levels or zombie types added to `GameConfig.ts` are automatically functional.
- [ ] Zombie spawns roll against configured weights.
- [ ] Spawn cheats correctly interpret dynamic IDs or names from the config.
- [ ] Upgrades check the config for the next level's existence and stats.
- [ ] Client maps `visualId` to the visual registry for rendering without errors.

## 24. In-Game Library Menu
- [ ] Right-side UI button toggles the Library menu open and closed.
- [ ] Library contains tabs for Buildings, Weapons, and Enemies.
- [ ] Tabs dynamically populate from `GAME_CONFIG`.
- [ ] Entries display their name, stats, and a visual preview (`visualId`).

## 25. Library Filtering & Accordions
- [ ] Buildings tab groups levels by type and collapses/expands on click.
- [ ] Buildings tab only shows structures placed during the current session.
- [ ] Weapons tab only shows unlocked weapons.
- [ ] Enemies tab only shows zombies with a `minWave` less than or equal to the current wave.
- [ ] Library refreshes its filtered content when a tab is opened.

## 26. Shop & Player Upgrades
- [ ] Shop button on the right opens the shop panel.
- [ ] Sword and Armor display correct info, stats, and gold cost.
- [ ] Buy button is disabled if the player lacks sufficient gold.
- [ ] Purchasing deducts gold and correctly applies the item to the local player only.
- [ ] Armor permanently increases Max HP by 50 and heals for that amount.

## 27. Event Logs UI
- [ ] Logs button in bottom-left toggles a DOM-based scrollable panel.
- [ ] Panel allows native text selection and copying.
- [ ] Closed panel does not block clicks to the canvas.
- [ ] Logs track joins, deaths (with stats), purchases, and Stash placement/destruction.

## 28. Spritesheet Integration
- [ ] `atlas.json` and `atlas.png` are preloaded successfully on boot.
- [ ] Game entities (Players, Zombies, Buildings, Resources, Library previews) render using their designated atlas frame as `PIXI.Sprite` objects.
- [ ] Client runs efficiently with no visual glitches or missing textures.

## 29. Player Highlight & Sprite Orientation
- [ ] Player sprite is no longer tinted.
- [ ] Player is wrapped in a container with a colored highlight circle below the sprite.
- [ ] Player and zombie sprites naturally face their movement or aim direction (using center anchors).

## 30. Minimap & Input Optimization
- [ ] Minimap updates smoothly without redrawing on every frame.
- [ ] Minimap player dot position accurately reflects movement.
- [ ] Minimap boundaries correctly map to the server map boundaries.

## 31. Client Codebase Modularity
- [ ] Game boots and loads the sprite atlas correctly.
- [ ] World rendering (players, zombies, buildings) functions as before.
- [ ] UI (HUD, Shop, Library, Cheats, Logs) functions as before.
- [ ] Input handling (movement, aim, hotbar, building placement) functions as before.
- [ ] The minimap still redraws correctly.
- [ ] HTML styling remains correct (CSS successfully extracted and imported).

## 32. Server connection and admin status logs
- [ ] Game boots and loads correctly.
- [ ] Top left UI shows backend server connection to Render.
- [ ] Logs show player local status.
- [ ] Logs show admin status false.
- [ ] Logs show server connection.

## 33. Building Rules & Player Spawning
- [ ] Stash is required before placing other buildings.
- [ ] Building type limits are enforced per player based on config.
- [ ] Players spawn with the default gathering tool equipped.
- [ ] Heal cheat successfully restores HP to max.

## 34. Weapons & Melee VFX
- [ ] Weapons are neatly formatted in the config.
- [ ] Player spawns with Axe; Bow is locked and purchasable in the shop.
- [ ] Axe functions as both a gathering tool and a low-damage melee weapon.
- [ ] Axe and Sword trigger a swinging visual effect.
- [ ] Bow triggers a fast-moving arrow visual effect instead of a ray.

## 35. Advanced Towers & Building Constraints
- [ ] Buildings in the library are greyed out until a Stash is placed.
- [ ] Towers feature a small, rotating shooter sprite facing the target.
- [ ] Arrow and Mage towers fire projectile VFX.
- [ ] Cannon tower fires a projectile and triggers an AoE explosion VFX on impact.

## 36. New Weapons & Build Previews
- [ ] Mace weapon purchased and used (slower attack, knocks back enemies).
- [ ] Bomb weapon purchased and used (slower projectile, AoE splash damage).
- [ ] Day/Night progress bar correctly drains above the minimap.
- [ ] Build mode shows a transparent ghost sprite at the cursor with a range circle.

## 37. Weapon Arsenal & UI Limits
- [ ] Hotbar defaults to Axe on spawn.
- [ ] Fireball renamed correctly.
- [ ] Library and shop display accurate owned/limit counts (e.g., 2/4).
- [ ] Spear weapon functions with narrow thrust VFX.
- [ ] Staff weapon hits and bounces to nearby zombies with lightning VFX.

## 38. Modular 3/4 Hero Rig
- [ ] Hero renders using separate head, body, leg, and weapon sprites.
- [ ] Character flips horizontally based on aim direction (no 360-degree rotation).
- [ ] Legs animate procedurally only when the character is moving.
- [ ] Weapon rotates from a shoulder pivot during attacks without breaking VFX.

## 39. Modular 3/4 Zombie Rig
- [ ] Zombies render using separate head, body, shirt, hand, and leg sprites.
- [ ] Zombie flips horizontally based on movement direction.
- [ ] Zombie scale is visibly smaller than the hero.
- [ ] Zombie legs animate procedurally (slower than hero, back leg tilted).

## 40. Centralized Color Palette
- [ ] Sprites tint correctly using colors from `palette.ts`.
- [ ] UI elements successfully read CSS variables derived from the palette.

## 41. Resource Collisions, Repair, and Potions
- [ ] Zombies collide with trees and rocks.
- [ ] Pickaxe properly repairs owned buildings on hit (stone clip; no swing SFX).
- [ ] Healing potion can be purchased, stacks to 10, and restores 100 HP.

## 42. Decorations and Door Mechanics
- [ ] Pickaxe gathering correctly respects the aim cone and range.
- [ ] Building names render dynamically via `displayName` config.
- [ ] Map decorations render on the background layer without collision.
- [ ] Doors allow player passage but block zombies.

## 43. Zombie Variations and New Sprites
- [ ] Normal and Tank zombies render with updated sprite names.
- [ ] Fast zombie is now Skeleton with specific modular art.
- [ ] Dog zombie functions correctly with high speed, low HP, and four animated legs.

## 44. Puker and Boomer Zombies
- [ ] Puker attacks from a distance with visual projectile effect.
- [ ] Boomer inflates, blinks red, and deals AoE damage to players and buildings on explosion.
- [ ] Boomer explodes both on reaching a target and upon death.
- [ ] Spawn cheats `/spawnpuker` and `/spawnboomer` function correctly.

## 45. Projectile and Resource Sprites
- [ ] Fireball weapon renders with layered, tinted sprites.
- [ ] Cannon tower shots use the new composite sprites.
- [ ] Map rocks render using the new rock sprite.

## 46. Building Upgrades and Debugging
- [ ] All buildings can upgrade to level 10.
- [ ] Buildings cannot be upgraded past the current Stash level.
- [ ] Collision cheat toggle displays hitboxes for all entities.
- [ ] Fireball projectile speed is reduced.

## 47. Boss Waves and UI
- [ ] Bosses (Big Tank, Warlock, Big Dog) spawn correctly on milestone waves (10, 20, etc.).
- [ ] Warlock renders with new tunic/hood art and purple fireballs.
- [ ] Big Tank melee calculates hits using player collision edges.
- [ ] Active boss displays an HP bar and name at the top center of the HUD.
- [ ] Boss spawn cheats function properly.

## 48. Zombie AI and Collision Fixes
- [ ] Zombie melee uses accurate capsule-to-capsule contact distances.
- [ ] Warlock fireball originates from the hand and hood attaches to the head.
- [ ] Ranged zombies actively target arrow, mage, and cannon towers.
- [ ] Big Tank prioritizes the Stash and applies knockback on hit.
- [ ] Big Dog strictly prioritizes chasing players over buildings.

## 49. Gems Economy
- [ ] Gems display on the HUD alongside other resources.
- [ ] Weapons are purchased with Gems instead of Gold.
- [ ] Shop allows exchanging Gems for Wood, Stone, and Gold.
- [ ] Admin cheat `/gems` grants 10,000 gems.

## 50. Quests System
- [ ] Lifetime player stats track correctly in the background.
- [ ] Quests panel displays only the currently active tier for each chain.
- [ ] Claiming a completed quest grants Gems and reveals the next tier.
- [ ] Server successfully validates claims against lifetime stats.

## 51. Weapon Art and Mechanics
- [ ] Held weapon sprites swap correctly when changing hotbar slots.
- [ ] Weapon scaling and rotation apply properly on the 3/4 rig.
- [ ] Bows and arrow towers render using the new arrow sprite.
- [ ] Library previews accurately reflect the new item sprites.

## 52. Building Art and Level Indicators
- [ ] Towers and stash render with new unique sprites.
- [ ] Corner ribbons display on combat towers and tint correctly based on level.
- [ ] Old rotating hero-head is removed from towers.

## 53. UI Overhaul
- [ ] Hotbars display sprite icons instead of text labels.
- [ ] Shop layout splits weapon sprites and buy buttons to the left, stats to the right.
- [ ] Controls hint box requires manual closing to disappear.
- [ ] Fade-out spawn message appears correctly at the center of the screen.
- [ ] Layout matches the new top, bottom, and side corner definitions.

## 54. Weapon Upgrades
- [ ] Level 1 weapons start with weaker base stats.
- [ ] Weapon upgrades cost Gems and require a Level 5 Stash.
- [ ] Weapon stats scale correctly based on the player's weapon level.
- [ ] Hotbar weapon icons display the current weapon level.
- [ ] Shop UI displays the upgrade button, gem cost, and stash requirements.

## 55. Animations and VFX
- [ ] Zombie heads and hands animate correctly during movement and attacks.
- [ ] Zombie deaths spawn a bright green splash effect.
- [ ] Player death spawns a rising, fading white ghost sprite.
- [ ] UI flashes when buying weapons and floats emojis for quests/resources.
- [ ] Healing potion triggers a green flash and floating plus signs.

## 56. Player Avatar Looks
- [ ] Player can access the Avatar Looks panel from the UI above the Quests button.
- [ ] Player can select skin color and shirt color from different color options.
- [ ] Selected colors save to the player schema and sync across all clients.

## 57. UI, Animation, and Collision Tweaks
- [ ] HP-bar head icon correctly inherits the selected skin tint.
- [ ] Zombie walk head bob only moves forward from rest and Dog bob is slower.
- [ ] Build grid only displays during building mode and aligns on cell edges.
- [ ] Towers and stash are exactly one cell wide with bottom-aligned sprites.
- [ ] Player and biped zombies can successfully navigate 1-tile corridors.
- [ ] Dog and Big Dog zombies utilize a horizontal capsule collider.

## 58. Collision Optimization and Hurtboxes
- [ ] Movement correctly uses only the small feet capsule in the spatial hash.
- [ ] Combat hurtboxes (capsules) dynamically calculate on strikes and do not stick out past the sprite.
- [ ] Melee, hitscan, and projectile attacks accurately hit the new dynamic hurtboxes.
- [ ] Trees and rocks are properly registered in the spatial hash and block movement.
- [ ] Zombie and player spatial queries correctly use their own specific radius extents.

## 59. Y-Sorting (Depth Sorting)
- [ ] Players and zombies render behind trees, rocks, and buildings when standing north of them.
- [ ] Players and zombies render in front of trees, rocks, and buildings when standing south of them.
- [ ] FX (projectiles, splashes, floating emojis) always render on top of entities without sorting behind them.
- [ ] Frame rate remains smooth with 500+ dynamic entities on screen.

## 60. Game Balancing (Waves 1-20)
- [ ] Weapon stats, cooldowns, and upgrade costs match the designer's progression curve.
- [ ] Building upgrade costs and HP/damage scaling correctly reflect the new balance.
- [ ] Zombie stats and wave spawn budgets scale properly through Wave 20.
- [ ] Economy and quest gem rewards align with the early to mid-game progression loop.

## 61. Bug Fixes (UI, Placement, Hitboxes)
- [ ] Control UI appears immediately when opening the game.
- [ ] Castle successfully builds on right-click after selection.
- [ ] Big Dog zombie no longer applies a pushback effect to players.
- [ ] Player and biped zombie hurtbox capsules perfectly fit the sprite height.
- [ ] Player and biped zombie collision (movement) capsules sit at exactly 3/4 of the sprite height.

## 62. UI Overhaul and Context Menu
- [ ] Weapon buy button shows "Need Castle Lvl 5." then "Buy [price]".
- [ ] Shop button shows a red notification dot when a weapon is affordable.
- [ ] HP, wave, and resource UI elements are enclosed in panels.
- [ ] Building hotbar hotkeys start at 1 for the first building after the Castle.
- [ ] Right-clicking an owned building opens the context menu with Upgrade/Sell options.

## 63. UI Polish and Onboarding
- [ ] Emoji chat picker works and displays a speech bubble over the player.
- [ ] Onboarding hints display sequentially and dismiss upon player action.
- [ ] Building panel shows correct layout, hotkeys (U/T), range overlay, and resource icons.
- [ ] Castle displays a red upgrade dot when an upgrade is affordable.
- [ ] Hotbar shows locked weapons with 🔒, potion counts, and the updated building order.
- [ ] Shop and hotbar flash upon weapon unlock or upgrade.

## 64. Combat Feedback and Hotbar Defaults
- [ ] Players and zombies flash a lightened red (38%) upon taking damage.
- [ ] Floating 9px damage numbers (-N) appear over players when hit.
- [ ] Floating heal numbers (+heal) appear over players when using a potion.
- [ ] The game correctly defaults to Weapons mode instead of Buildings mode on startup.

## 65. Start Menu and Matchmaking
- [ ] Game waits on the Start Menu and does not auto-connect on load.
- [ ] Name input persists in `localStorage` and defaults to "Survivor" if empty.
- [ ] Player name renders correctly above the HP bar in-game.
- [ ] Game successfully connects via `joinOrCreate` and boots PixiJS upon clicking Play.
- [ ] Max players correctly capped at 16 per room.

## 66. Party Invites
- [ ] In-game "Copy Invite Link" button copies the correct URL (with `?party=ROOM_ID`) to the clipboard.
- [ ] Opening the invite link correctly sets the Start Menu to join the specific room.
- [ ] Clicking Play with a valid party link connects the player to the exact same room as the host.
- [ ] Clicking Play with an invalid/expired party link shows an error and allows the player to join a normal game.
- [ ] Logs show correct entries for Party connectivity.


## 67. Player Reconnections
- [ ] Reconnection token and room ID are successfully saved to `localStorage`.
- [ ] Dropping connection or refreshing the tab within 3 minutes seamlessly restores the exact avatar, inventory, HP, and buildings.
- [ ] Waiting longer than 3 minutes after disconnect correctly triggers cleanup (deleting the player and unclaiming/destroying their buildings).
- [ ] Attempting to join with an expired or invalid token gracefully falls back to the normal matchmaking flow without errors.

## 68. Party System and Team HUD
- [ ] "Copy Invite Link" generates a URL with both room and party parameters.
- [ ] Joining via the invite link correctly places the player in the host's party.
- [ ] Joining normally without a link assigns a new, unique party ID.
- [ ] Team HUD (bottom-left) dynamically lists party members.
- [ ] Team HUD correctly updates teammates' live HP, face icon, and name.

## 69. Shared Party Bases and Limits
- [ ] Buildings track `partyId` and remain active as long as at least one teammate is online or reconnecting.
- [ ] Party shares building limits (e.g., only 1 Castle allowed per team, once placed the icon locks for all).
- [ ] Any party member can upgrade or sell a team building, with the refund going to the seller.
- [ ] Castle passive gold is distributed to all currently connected party members.
- [ ] Players cannot place buildings inside the radius of a Castle owned by a different party (building ghost turns red).
- [ ] Base only wipes if the Castle is destroyed or the last party member's reconnection timer expires.

## 70. Shared Party Quests
- [ ] Party quests load correctly from the separate configuration file.
- [ ] Any teammate's actions (gathering, kills, upgrades) correctly advance the shared party quest progress.
- [ ] Completing a party quest grants rewards to all currently connected teammates.
- [ ] The Quest panel UI correctly separates Personal and Party tabs.
- [ ] The HUD correctly displays the active Party quest progress in real-time.

## 71. Mid-Game Authentication & Cosmetics
- [ ] Customization panel clearly distinguishes between Free and Premium colors.
- [ ] Premium colors are visually locked or disabled for guest players.
- [ ] Clicking "Log In" opens a modal or popup without redirecting the page or dropping the game connection.
- [ ] Successfully logging in sets the player state to authenticated and visually unlocks the premium colors in the UI.
- [ ] Authenticated players can equip premium colors and the changes sync to other players.
- [ ] Server successfully blocks unauthorized attempts to equip premium colors (forcing a fallback or ignoring the request).

## 72. Real Clerk Authentication
- [ ] In-game "Log In" button opens Clerk's prebuilt authentication modal without redirecting the page.
- [ ] **OAuth popup:** "Continue with Google" opens Google in a **popup**. The game tab URL stays on the app (`localhost` / production origin), not `*.accounts.dev`.
- [ ] **OAuth cancel:** Closing or canceling Google consent closes the popup (or returns to the in-game modal). The player must **not** land on Clerk Account Portal with "You did not grant access to your account."
- [ ] Completing Google (or email) sign-in/sign-up authenticates without dropping the Colyseus room.
- [ ] Client correctly fetches the session token and sends it via the `authenticate` room message.
- [ ] Server successfully verifies the token using the Clerk secret key before setting the `isAuthenticated` flag.
- [ ] The auth UI updates to show a "Manage Account" button that opens the Clerk user profile.
- [ ] Premium colors unlock for authenticated users and correctly sync across the network.

## 73. Clerk CDN Integration
- [ ] Clerk script and UI bundle load successfully from the CDN on startup.
- [ ] Clicking "Sign Up" / "Log In" renders Clerk's prebuilt modal over the canvas without console errors.
- [ ] Auth state persists across reloads and syncs cleanly with Colyseus.
- [ ] Reloading while signed in does not briefly unauthenticate (no empty `authenticate` before Clerk restores the session).
- [ ] Signing in (email/OAuth redirect) reconnects to the **same** player. The kick list must not show a second body with the same name.

## 76. UI Polish & Party Mechanics
- [ ] **Sign-Up Bonus:** Claiming the Sign-Up quest grants 50 Gems and correctly saves the flag to the user's Clerk `privateMetadata`.
- [ ] **Clerk Warning:** Clicking "Delete account" in the Manage Account modal displays the custom warning about losing all game data and Gems.
- [ ] **Party Restrictions:** The Party Quests tab is disabled/locked when alone, and passive Party Gems only generate when 2 or more players are connected.
- [ ] **UI Layout:** The bottom-left quest tracker is removed. Settings is positioned under Library. The Log In button on the Appearance panel is under the Close button. All tab/close buttons match the new consistent styling.
- [ ] **Weapons:** Order is updated (pickaxe, sword, bow, hammer, spear, fireball, staff). The Staff is locked in the selection UI, and its Shop button is disabled with "Coming soon...".
- [ ] **Rendering:** Emojis and speech bubbles render sharply at the correct, slightly smaller scale.
- [ ] **Controls:** Placing a building requires only a single right-click on a valid empty grid cell.

## 77. Death Mechanics & Tutorial UI
- [ ] **Death Penalty:** Dying correctly resets wood, rock, and gold to 0, while keeping Gems intact.
- [ ] **Ghost Phase & Respawn:** Player remains dead for exactly 3 seconds, displays a ghost VFX, and cannot move/act before respawning at the map center.
- [ ] **Solo Wipe:** If a solo player dies, their Castle is automatically destroyed, triggering the full base wipe.
- [ ] **Tutorial VFX:** Moving (WASD) shows pulsing directional arrows. Gathering shows a flipped right-click icon. Building shows a normal right-click icon. All VFX disappear exactly when their text prompt does.

## 78. Server Hardening & Exploit Protection
- [ ] **Admin Security:** `player.isAdmin` is strictly false on join; cheats only activate via `AUTH_ADMIN` with the correct password.
- [ ] **Admin UI:** Cheats and Debug buttons start completely hidden. Clicking the 24x24px invisible top-left corner toggles visibility.
- [ ] **Reach Validation:** Attempting to build, sell, or upgrade further than 200 units from the player's server position is rejected. Rapid wall dragging within 200 units still works seamlessly.
- [ ] **Shop Rate Limiting:** Purchasing items or upgrading weapons enforces a 400ms server debounce.
- [ ] **Connection Throttling:** Attempting to open 5 or more concurrent socket connections from the same IP address in a room is blocked with 403.

## 78. Server Hardening & Exploit Protection
- [ ] **Admin Security:** `player.isAdmin` is strictly false on join; cheats only activate via `AUTH_ADMIN` with the correct password.
- [ ] **Admin UI:** Cheats and Debug buttons start completely hidden. Clicking the 24x24px invisible top-left corner three times toggles visibility.
- [ ] **Reach Validation:** Attempting to build, sell, or upgrade further than 300 units from the player's server position is rejected. Rapid building placement dragging within 300 units still works seamlessly.
- [ ] **Shop Rate Limiting:** Purchasing items or upgrading weapons enforces a 400ms server debounce.
- [ ] **Connection Throttling:** Attempting to open 5 or more concurrent socket connections from the same IP address in a room is blocked with 403.

## 79. Security & Anti-Cheat (Network Layer)
- [ ] **State Privacy:** Using a secondary browser/client, verify that inspecting the game state (or another player's UI if visible) shows their wood, stone, gold, gems, and `isAdmin` fields as `undefined` or default.
- [ ] **Packet Flood Guard:** Spamming inputs or Shop clicks at an extreme rate (macro) does not disconnect the client but correctly drops inputs exceeding 30/sec without crashing the server.
- [ ] **Origin Lock:** The server successfully connects from `localhost` in development and from origins listed in `CORS_ORIGINS` in production.

## 80. Admin Handshake & Final Privacy
- [ ] **Admin Hotkey:** In a live session, pressing `F8` or `~` opens a password prompt. Entering the correct `ADMIN_SECRET` reveals the Cheats/Debug UI. Incorrect passwords do nothing.
- [ ] **UI Toggle:** Once authenticated, pressing the hotkey toggles the UI visibility on and off. Rejoining as admin leaves Debug/cheats **closed** until the hotkey is pressed again.
- [ ] **StateView Expansion:** Quest flags and unlocks are successfully hidden from other clients' network payloads.

81. Per-Party Waves & Map Boundaries
- [ ] Outer Map Margin: Walk to the absolute edge of the map (coordinates near 0 or 4000) and verify that building placement is blocked on the outermost grid cell, and the UI preview reflects this restriction.

- [ ] No Castle, No Waves: Reach the night phase without placing a Castle and confirm that zero wave zombies spawn.

- [ ] Ring Spawning: Place a Castle, trigger the night phase, and verify zombies spawn in an off-screen ring (850–1050px away) and path directly toward your defenses.

- [ ] AI Party Targeting: With two separate parties in the same room, trigger a wave for Party A and confirm those zombies completely ignore Party B's players and walls.

- [ ] Global Hitscan: Walk Player B to Party A's base and confirm Player B can successfully shoot and damage Party A's zombies. Those kills must **not** raise Player B’s kill counter or gem quests.

- [ ] Base Wipe Cleanup: Destroy Party A's Castle (or use the admin wipe command) and verify that all active Party A zombies instantly vanish and Party A’s wave number resets to 1. The room day/night clock keeps running.

## 82. Sampled SFX mixer

- [ ] **Decode:** After the first click, shooting/harvesting/placing plays the matching `.ogg` from `/sfx/` (not the old oscillator blips). Mute still silences everything.
- [ ] **Local vs world:** A second player fighting far across the map is silent. Standing next to them, you hear their swing/shot quieter than your own.
- [ ] **Towers:** Your Castle’s arrow/cannon/mage shots are audible when you are near the base; walking ~900+ px away they stop. They use the tower-specific clips.
- [ ] **UI:** Dock/settings/Play clicks use `UI_click`. Panel ✖️ uses `UI_close`. Hotbar weapon/building slots make no click. Shop buy uses `buy`; claiming a quest uses `gems_claimed`.
- [ ] **Cannot place:** Right-click an invalid edge/occupied/out-of-stash cell plays `building_cannotplace` and does not enqueue a placement.
- [ ] **Zombie cues:** Melee uses `zombie_attack` (tank/dog variants where listed). Puker/warlock use puke/fireball clips. Skeleton/dog deaths use `zombie_died2`; others `zombie_died`.
- [ ] **Master:** Changing `GAME_CONFIG.SFX.MASTER_GAIN` (rebuild shared) scales the whole mix; the in-game volume bar still works as 0–100% of that ceiling.

## 83. Castle, global cycle, night budget

- [ ] **Castle wire type:** Place a Castle from the hotbar (`castle`). Art is still the stash sprite. Gold income, build radius, and wipe still key off that building.
- [ ] **Random spawn:** Join and die/respawn land on a free cell outside any Castle radius, not always map center. Occupied / castle-area rolls are skipped.
- [ ] **Shared day/night:** Two parties in one room see the same Day/Night overlay and timer. Building a Castle mid-cycle starts spawning from whatever time is left (no private clock).
- [ ] **Wave index:** A new Castle starts at Wave 1. After surviving a night, dawn increments only parties that still have a Castle.
- [ ] **Living vs night total:** With living cap 5, at most 5 zombies are alive, but more keep spawning as they die until that party’s night total is reached. A 2-player party’s night total is twice a solo party’s (then clamped by `NIGHT_SPAWN_TOTAL_MAX`).
- [ ] **Towers vs AI:** Your towers shoot another party’s zombies. Those zombies still ignore you and your walls.
- [ ] **Minimap:** A second party’s players do not appear. Teammates and your Castle do.
- [ ] **Pickaxe audio:** Swinging at air or zombies is silent. Trees/rocks still play wood/stone. Repairing a damaged wall plays stone.

