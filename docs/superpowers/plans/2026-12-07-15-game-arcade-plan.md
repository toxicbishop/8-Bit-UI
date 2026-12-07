# 15-Game 8-Bit Arcade & Codebase Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all unfinished/broken UI primitives, audio, and app shell code in `8-Bit-UI`, upgrade the 5 existing mini-games, and build the 10 remaining games into a modular, persistent 15-game retro arcade.

**Architecture:** Split the monolithic `GameHub.tsx` into a typed `src/games/registry.ts` and 15 self-contained game modules under `src/games/` rendered inside a shared `GameShell`. Real-time action and rhythm games use HTML5 `<canvas>` (`requestAnimationFrame`), while tactical, grid, card, and sim games use the fixed 8-bit React UI primitives, all backed by a versioned `localStorage` store (`arcadeStore`) and upgraded Web Audio chiptune engine (`retroAudio`).

**Tech Stack:** React 19, TypeScript 5.9, Vite 8, Tailwind CSS 3.4, `lucide-react`, Web Audio API, Node 24 native test runner (`node --test`).

**Spec:** [2026-12-07-15-game-arcade-design.md](file:///c:/Code/Repo/8-Bit-UI/docs/superpowers/specs/2026-12-07-15-game-arcade-design.md)

## Global Constraints

- Client-side static Vite SPA (`base: "/8-Bit-UI/"` in `vite.config.ts`); no backend server, no HTTP cookies for save payloads, persistence via `localStorage` key `"8bit_arcade_save_v1"`.
- Zero new runtime dependencies unless unavoidable; pure logic tests run via `node --test` on relative TypeScript imports.
- Every game supports both keyboard and pointer/touch controls, exposes a clean start/play/win-or-lose/restart loop, and has a concrete `cleared: boolean` trigger.
- Currency partitioning: `Tower Defense` uses an isolated per-run wave budget; `Pixel Farm Builder` uses `farm.coins` with free starter Turnip seeds at 0; global `save.gold` feeds `Fishing Frenzy` upgrades, `Monster Catcher` orbs/bait (free basic orb at 0 gold), and `Card Quest` packs.
- Remove free `+25 XP`, `HEAL`, and `TRAIN DEFENSE` clicker/HP-swap stub buttons from `App.tsx`; Hero `Level` and `Defense` provide bounded passive perks inside games without locking runs on low Hero HP.
- `pnpm run build` (`tsc -b && vite build`) and `pnpm run lint` (`eslint .`) must exit 0.

## Review Focus

- Corrupted or blocked `localStorage` (`"not-json"` or throwing `getItem`/`setItem`) falls back to clean default save state without crashing boot (pinned in Task 2).
- Typing `W/A/S/D` or `Space` inside an `<input>`, `<textarea>`, or `<select>` does not trigger active game movement/actions (pinned in Task 3).
- Toggling sound `off -> on` via `retroAudio.toggle()` restores gain and resumes music playback without requiring a game switch or reload (pinned in Task 3).
- Zero-currency soft-locks: `0` Hero Gold in *Monster Catcher* still grants a free Basic Orb, and `0` Farm Coins in *Pixel Farm Builder* still allows planting free Turnip seeds (pinned in Task 6 & Task 7).
- Every `GameId` in `registry.ts` maps to a valid `"primary" | "secondary" | "accent"` theme color and a valid `retroAudio` track, preventing `undefined` lookup crashes like the original Dragon Cave Run `"destructive"` bug (pinned in Task 8).

---

### Task 1: Fix 8-Bit UI Primitives & Tailwind Border Config

**Files:**
- Modify: `tailwind.config.js:22-90`
- Modify: `src/components/ui/8bit/styles/retro.css:1-16`
- Modify: `src/components/ui/8bit/card.tsx:17-110`
- Modify: `src/components/ui/8bit/input.tsx:17-43`
- Modify: `src/components/ui/8bit/button.tsx:10-122`
- Modify: `src/components/ui/8bit/button-variants.ts:1-28`
- Modify: `src/components/ui/8bit/badge.tsx:1-81`

**Interfaces:**
- Produces: Fixed `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `Button`, `Input`, `Badge` with real `6px` pixel borders and zero leaked custom props.

- [ ] **Step 1: Add `borderWidth: { 6: "6px" }` in `tailwind.config.js` and remove duplicate font `@import` from `retro.css`**
- [ ] **Step 2: Fix `card.tsx` and `input.tsx` class/prop separation**
  Split outer wrapper layout/shadow/background classes from inner `ShadcnCard` / `ShadcnInput` props (`font` destructured, `ref` forwarded cleanly, `border-y-6` / `border-x-6` preserved on outer pixel frame only).
- [ ] **Step 3: Fix `button.tsx`, `button-variants.ts`, and `badge.tsx`**
  Destructure `font` and `asChild` in `button.tsx`, make `default`, `secondary`, `destructive`, and `outline` variants visually distinct in `button-variants.ts`, import `retro.css` in `badge.tsx`, and parse `className.trim().split(/\s+/).filter(Boolean)`.
- [ ] **Step 4: Run build and lint to verify**
  Run: `pnpm run build; pnpm run lint`
  Expected: `BUILD:0`, `LINT:0`
- [ ] **Step 5: Commit**
  `git add tailwind.config.js src/components/ui/8bit/ && git commit -m "fix: repair 8-bit UI pixel borders, variants, and prop forwarding"`

---

### Task 2: Core Types, Persistent Save Store & Achievement Engine

**Files:**
- Create: `src/lib/arcadeTypes.ts`
- Create: `src/lib/arcadeStoreLogic.ts`
- Create: `src/lib/arcadeStore.tsx`
- Test: `tests/arcadeStoreLogic.test.ts`

**Interfaces:**
- Produces:
  - `GameId` union of all 15 game IDs (`"dungeon" | "arena" | "cave" | "monster" | "space" | "racer" | "tower" | "platform" | "mines" | "wizard" | "fishing" | "farm" | "card" | "rhythm" | "puzzle"`)
  - `Difficulty = "Easy" | "Medium" | "Hard"`
  - `ArcadeColor = "primary" | "secondary" | "accent"`
  - `SaveData`, `AchievementDef`, `RewardPayload`, `HeroPerks`, `GameProps` (`{ save: SaveData; perks: HeroPerks; audio: AudioApi; onReward: (payload: RewardPayload) => void; updateSave: (updater: (prev: SaveData) => SaveData) => void; spendGold: (amount: number) => boolean }`) in `arcadeTypes.ts`
  - Pure functions `createDefaultSave()`, `loadSave(storage)`, `persistSave(storage, save)`, `applyGameReward(save, payload)`, `getHeroPerks(save)`, `evaluateAchievements(save)`, `ACHIEVEMENTS` in `arcadeStoreLogic.ts`
  - `ArcadeProvider` and `useArcadeSave()` returning `{ save, perks, achievements, addReward, spendGold, updateSave, updateHeroName, toggleSound, toggleCrt, resetSave }` in `arcadeStore.tsx`

- [ ] **Step 1: Write failing unit tests in `tests/arcadeStoreLogic.test.ts`**
  Cover: `loadSave` fallback on malformed JSON and throwing storage; `applyGameReward` updating `xp`, `level`, `hp`, `defense`, `gold`, `highScore` (monotonic max), `plays`, and `cleared` (sticky `true`); `getHeroPerks(save)` scaling bounded bonuses (`bonusHp`, `damageReduction`, `startingBlock`); and `evaluateAchievements` unlocking `first_clear`, `five_cleared`, `all_cleared`, `level_5`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `node --test tests/arcadeStoreLogic.test.ts`
  Expected: FAIL (modules not found)
- [ ] **Step 3: Implement `arcadeTypes.ts`, `arcadeStoreLogic.ts`, and `arcadeStore.tsx`**
  Use relative imports inside `arcadeStoreLogic.ts` (`./arcadeTypes.ts` / type-only imports) so Node 24 runs it directly without path-alias loaders; define 18 achievements covering hero milestones, collections, and game clears.
- [ ] **Step 4: Run tests, build, and lint**
  Run: `node --test tests/arcadeStoreLogic.test.ts; pnpm run build; pnpm run lint`
  Expected: all tests PASS, `BUILD:0`, `LINT:0`
- [ ] **Step 5: Commit**
  `git add src/lib/arcadeTypes.ts src/lib/arcadeStoreLogic.ts src/lib/arcadeStore.tsx tests/arcadeStoreLogic.test.ts && git commit -m "feat: add persistent arcade save store, hero perks, and achievement engine"`

---

### Task 3: Upgrade Retro Audio Engine & Shared Game Shell / Input Hooks

**Files:**
- Modify: `src/lib/retroAudio.ts:1-107`
- Create: `src/lib/useGameKeys.ts`
- Create: `src/components/GameShell.tsx`
- Test: `tests/audioAndKeys.test.ts`

**Interfaces:**
- Consumes: `GameId`, `Difficulty`, `HeroPerks` from `arcadeTypes.ts`
- Produces:
  - `useRetroAudio(initialEnabled?: boolean)` with `MusicTrack = "hub" | GameId`, expanded `RetroSound`, `toggle()` resuming active track on unmute, `getAudioClock(): { now: number; beatInterval: number; startTime: number }`
  - `ALL_MUSIC_TRACKS` exported from `retroAudio.ts` for testability
  - `shouldIgnoreKeyEvent(target: EventTarget | null): boolean` and `useGameKeys(handler, deps)` in `useGameKeys.ts`
  - `GameShell` component accepting `{ title, difficulty, color, icon, controlsHint, perks, onBack, onRestart, children }`

- [ ] **Step 1: Write failing unit tests in `tests/audioAndKeys.test.ts`**
  Assert: `ALL_MUSIC_TRACKS` covers `"hub"` plus all 15 `GameId`s; `shouldIgnoreKeyEvent` returns `true` for `INPUT`/`TEXTAREA`/`SELECT` tags and `false` for `BODY`/`CANVAS`/`BUTTON`; and `nextMusicTrackAfterToggle(currentTrack, enabled)` returns `currentTrack` when re-enabled.
- [ ] **Step 2: Run test to verify it fails**
  Run: `node --test tests/audioAndKeys.test.ts`
  Expected: FAIL
- [ ] **Step 3: Implement `retroAudio.ts`, `useGameKeys.ts`, and `GameShell.tsx`**
  Add 16 distinct chiptune tracks, Web Audio clock tracking (`startTime`, `beatInterval`) for *Rhythm Dungeon*, track restart on `toggle()` when switching `false -> true`, and `GameShell` with Back/Restart/Difficulty badge/Controls hint/Hero Perk pill.
- [ ] **Step 4: Run tests, build, and lint**
  Run: `node --test tests/audioAndKeys.test.ts; pnpm run build; pnpm run lint`
  Expected: PASS, `BUILD:0`, `LINT:0`
- [ ] **Step 5: Commit**
  `git add src/lib/retroAudio.ts src/lib/useGameKeys.ts src/components/GameShell.tsx tests/audioAndKeys.test.ts && git commit -m "feat: upgrade 15-track retro audio engine and shared GameShell"`

---

### Task 4: Canvas Action Games Part 1 (#1 Dungeon Crawler, #2 Pixel Sword Arena, #3 Dragon Cave Run, #5 Space Defender, #6 Pixel Racer)

**Files:**
- Create: `src/games/DungeonCrawlerGame.tsx`
- Create: `src/games/PixelSwordArenaGame.tsx`
- Create: `src/games/DragonCaveRunGame.tsx`
- Create: `src/games/SpaceDefenderGame.tsx`
- Create: `src/games/PixelRacerGame.tsx`

**Interfaces:**
- Consumes: `GameProps` from `src/lib/arcadeTypes.ts`, `useGameKeys` from `src/lib/useGameKeys.ts`, `AudioApi` from `src/lib/retroAudio.ts`
- Produces: 5 default/named exported React components implementing `GameProps`:
  - `DungeonCrawlerGame`: 3 connected rooms/floors, walls, single-pickup gems, traps, patrolling enemies + sword slash (`Space`/Click), floor key, exit portal (`cleared: true` on Room 3 exit).
  - `PixelSwordArenaGame`: top-down arena (`WASD`/Arrows/D-pad), directional sword arc (`Space`/Click), dash (`Shift`/button), heart drops, escalating waves (`cleared: true` at Wave 5; continues endless).
  - `DragonCaveRunGame`: 3-lane cave runner (`A`/`D`/Arrows/tap lanes), falling stalactites & flame vents with real collision, gem pickups, speed ramp (`cleared: true` at Distance 500; continues endless).
  - `SpaceDefenderGame`: movable bottom ship, laser fire, marching/shooting alien waves, base shield HP (`cleared: true` at Wave 5; continues endless).
  - `PixelRacerGame`: 3-lane highway, obstacles/oil slicks, nitro boost pickups (`⚡`), rival overtaking, 3 shield hits (`cleared: true` at 1,500 score / 3 laps; continues endless).

- [ ] **Step 1: Implement `DungeonCrawlerGame.tsx` and `PixelSwordArenaGame.tsx`**
  Include `perks.bonusHp` & `perks.damageReduction` integration, crisp pixel canvas rendering, and full touch/button controls below the canvas.
- [ ] **Step 2: Implement `DragonCaveRunGame.tsx`, `SpaceDefenderGame.tsx`, and `PixelRacerGame.tsx`**
  Include `requestAnimationFrame` delta-time loops (paused on tab hidden or run end), touch controls, and single-submit `onFinishRun` guard so rewards can't double-fire.
- [ ] **Step 3: Run build and lint**
  Run: `pnpm run build; pnpm run lint`
  Expected: `BUILD:0`, `LINT:0`
- [ ] **Step 4: Commit**
  `git add src/games/DungeonCrawlerGame.tsx src/games/PixelSwordArenaGame.tsx src/games/DragonCaveRunGame.tsx src/games/SpaceDefenderGame.tsx src/games/PixelRacerGame.tsx && git commit -m "feat: implement dungeon crawler, sword arena, cave run, space defender, and pixel racer"`

---

### Task 5: Canvas Platformer & Beat-Synced Rhythm Games (#8 Platform Quest, #14 Rhythm Dungeon)

**Files:**
- Create: `src/games/PlatformQuestGame.tsx`
- Create: `src/games/RhythmDungeonGame.tsx`

**Interfaces:**
- Consumes: `GameProps`, `useGameKeys`, `audio.getAudioClock()`
- Produces:
  - `PlatformQuestGame`: 3 handcrafted side-scrolling stages with gravity, jumping (`Space`/`W`/`Up`), coins, stompable patrol enemies, hazards, and end-of-stage flags (`cleared: true` on clearing Stage 3).
  - `RhythmDungeonGame`: 4-lane note highway (`D`/`F`/`J`/`K` or `ArrowLeft`/`ArrowDown`/`ArrowUp`/`ArrowRight` + 4 touch pads) synced to `audio.getAudioClock()`, `PERFECT`/`GOOD`/`MISS` hit windows, attack notes vs dodge notes against 3 floor guardians (`cleared: true` on beating Floor 3).

- [ ] **Step 1: Implement `PlatformQuestGame.tsx`**
  AABB tile/platform collision, coyote time (100ms) for crisp jump feel, coin & stomp SFX, mobile left/right/jump buttons, 3 stages.
- [ ] **Step 2: Implement `RhythmDungeonGame.tsx`**
  Note chart generator across 3 BPM songs (95, 112, 128 BPM) using `audio.getAudioClock()` with `performance.now()` fallback when muted so gameplay works cleanly with sound off too.
- [ ] **Step 3: Run build and lint**
  Run: `pnpm run build; pnpm run lint`
  Expected: `BUILD:0`, `LINT:0`
- [ ] **Step 4: Commit**
  `git add src/games/PlatformQuestGame.tsx src/games/RhythmDungeonGame.tsx && git commit -m "feat: implement Platform Quest and beat-synced Rhythm Dungeon"`

---

### Task 6: Grid, Puzzle & Sim Games (#9 Cryptic Mines, #11 Fishing Frenzy, #12 Pixel Farm Builder, #15 Retro Puzzle Room)

**Files:**
- Create: `src/games/minesLogic.ts`
- Create: `src/games/CrypticMinesGame.tsx`
- Create: `src/games/FishingFrenzyGame.tsx`
- Create: `src/games/PixelFarmBuilderGame.tsx`
- Create: `src/games/puzzleLogic.ts`
- Create: `src/games/RetroPuzzleRoomGame.tsx`
- Test: `tests/gridAndPuzzleLogic.test.ts`

**Interfaces:**
- Consumes: `GameProps`, `save.gold`, `save.fish`, `save.fishingGear`, `save.farm`, `updateSave`, `spendGold`
- Produces:
  - `minesLogic.ts`: `createMineBoard(size, traps, treasures, firstSafeIndex)`, `revealTile(board, index)`, `toggleFlag(board, index)`, `isBoardCleared(board)`
  - `puzzleLogic.ts`: `toggleSwitchPuzzle(state, index)`, `isSwitchesSolved(state)`, `moveSokoban(grid, player, dx, dy)`, `isSokobanSolved(grid)`, `canPlantCrop(coins, cropId)` (returns `true` for free `"turnip"` even at `0` coins)
  - 4 UI components: `CrypticMinesGame`, `FishingFrenzyGame`, `PixelFarmBuilderGame`, `RetroPuzzleRoomGame`

- [ ] **Step 1: Write failing unit tests in `tests/gridAndPuzzleLogic.test.ts`**
  Test: `createMineBoard` guarantees `firstSafeIndex` is never a trap; `revealTile` flood-fills 0-adjacency regions and marks `cleared` when all safe tiles open; `toggleSwitchPuzzle` flips orthogonal neighbors; `moveSokoban` pushes crates onto plates without pushing through walls; `canPlantCrop(0, "turnip")` returns `true` while `canPlantCrop(0, "starfruit")` returns `false`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `node --test tests/gridAndPuzzleLogic.test.ts`
  Expected: FAIL
- [ ] **Step 3: Implement `minesLogic.ts`, `puzzleLogic.ts`, and all 4 game components**
  - `CrypticMinesGame`: 8×8 grid, first-click safety, Flag mode toggle + right-click support, hidden relic chest bonus.
  - `FishingFrenzyGame`: 60s round, cast/bite/moving sweet-spot tension bar, 8 species (Common to Legendary), Hero Gold Rod/Lure shop, `cleared: true` at 300+ round score, persists `save.fish` & `save.fishingGear`.
  - `PixelFarmBuilderGame`: isolated `save.farm.coins`, free Turnip seeds, 3 unlockable 3×3 areas (Meadow, Riverbed, Greenhouse), Sprinkler/Fertilizer/Golden Hoe upgrades, real-time crop growth interval, `cleared: true` when all 3 areas unlocked.
  - `RetroPuzzleRoomGame`: 4 sequential rooms (Pattern memory with hide phase, Coupled Switch grid, Sokoban Block puzzle, Key-and-Gate Maze).
- [ ] **Step 4: Run tests, build, and lint**
  Run: `node --test tests/gridAndPuzzleLogic.test.ts; pnpm run build; pnpm run lint`
  Expected: PASS, `BUILD:0`, `LINT:0`
- [ ] **Step 5: Commit**
  `git add src/games/minesLogic.ts src/games/CrypticMinesGame.tsx src/games/FishingFrenzyGame.tsx src/games/PixelFarmBuilderGame.tsx src/games/puzzleLogic.ts src/games/RetroPuzzleRoomGame.tsx tests/gridAndPuzzleLogic.test.ts && git commit -m "feat: implement Cryptic Mines, Fishing Frenzy, Pixel Farm Builder, and Retro Puzzle Room"`

---

### Task 7: Combat, Collection & Strategy Games (#4 Monster Catcher, #7 Tower Defense, #10 Wizard Spell Battle, #13 Card Quest)

**Files:**
- Create: `src/games/monsterData.ts`
- Create: `src/games/MonsterCatcherGame.tsx`
- Create: `src/games/TowerDefenseGame.tsx`
- Create: `src/games/WizardSpellBattleGame.tsx`
- Create: `src/games/cardQuestData.ts`
- Create: `src/games/CardQuestGame.tsx`
- Test: `tests/strategyLogic.test.ts`

**Interfaces:**
- Consumes: `GameProps`, `save.monsters`, `save.unlockedCards`, `save.deck`, `save.gold`, `perks`
- Produces:
  - `monsterData.ts`: `MONSTER_SPECIES`, `canUseBasicOrb()` (`true` even at `0` gold), `calculateCatchChance(hpRatio, orbBonus, baitBonus)`
  - `cardQuestData.ts`: `CARD_POOL`, `DEFAULT_DECK`, `isValidDeck(deck, unlockedCards)`, `resolveCardPlay(...)`
  - 4 UI components: `MonsterCatcherGame` (`cleared: true` at 4+ unique caught species), `TowerDefenseGame` (isolated per-run wave budget, 4 tower types, 8 waves, `cleared: true` on Wave 8 clear), `WizardSpellBattleGame` (4 cooldown spells + enemy cast bar interrupt/block across 4 foes ending with Dread Lich, `cleared: true` on boss defeat), `CardQuestGame` (12-card deckbuilder + 3-energy turn combat vs 3 opponents + Hero Gold booster packs, `cleared: true` on beating Opponent 3).

- [ ] **Step 1: Write failing unit tests in `tests/strategyLogic.test.ts`**
  Test: `Monster Catcher` orb availability at `0` Hero Gold (free Basic Orb always usable) & capture probability rises as target HP drops; `Card Quest` deck validation (exact 12 cards from unlocked pool) and `resolveCardPlay` energy/block/damage math.
- [ ] **Step 2: Run test to verify it fails**
  Run: `node --test tests/strategyLogic.test.ts`
  Expected: FAIL
- [ ] **Step 3: Implement `cardQuestData.ts` and the 4 game components**
  Ensure `TowerDefenseGame` uses strictly local `runGold` (never reads/spends `save.gold`), awards Hero XP + Hero Gold only on wave/run completion, and scales cleanly on narrow mobile screens.
- [ ] **Step 4: Run tests, build, and lint**
  Run: `node --test tests/strategyLogic.test.ts; pnpm run build; pnpm run lint`
  Expected: PASS, `BUILD:0`, `LINT:0`
- [ ] **Step 5: Commit**
  `git add src/games/MonsterCatcherGame.tsx src/games/TowerDefenseGame.tsx src/games/WizardSpellBattleGame.tsx src/games/cardQuestData.ts src/games/CardQuestGame.tsx tests/strategyLogic.test.ts && git commit -m "feat: implement Monster Catcher, Tower Defense, Wizard Spell Battle, and Card Quest"`

---

### Task 8: Wire 15-Game Registry, Arcade Hub, Offline Avatar, Modals & `App.tsx` Shell

**Files:**
- Create: `src/games/metadata.ts`
- Create: `src/games/registry.ts`
- Create: `src/components/PixelAvatar.tsx`
- Create: `src/components/ArcadeModals.tsx`
- Modify: `src/components/GameHub.tsx:1-257`
- Modify: `src/App.tsx:1-89`
- Test: `tests/registryIntegrity.test.ts`

**Interfaces:**
- Consumes: All 15 games from `src/games/*`, `ArcadeProvider`/`useArcadeSave`, `GameShell`, `useRetroAudio`, `ACHIEVEMENTS`
- Produces:
  - `GAME_METADATA` pure `.ts` array in `metadata.ts` (15 items numbered 1–15 matching the table, valid `"primary" | "secondary" | "accent"` colors, no JSX imports so Node tests run directly)
  - `GAMES` array in `registry.ts` (combines `GAME_METADATA` with icons and React components)
  - `PixelAvatar` deterministic offline SVG avatar
  - `InventoryModal` & `SettingsModal` in `ArcadeModals.tsx`
  - Complete `GameHub.tsx` (difficulty filter `ALL`/`EASY`/`MEDIUM`/`HARD`, cleared count, best scores, `GameShell` wrapper)
  - Complete `App.tsx` (no `+25 XP`/`HEAL`/`TRAIN DEFENSE` clicker stubs, live `15 GAME MODES // X CLEARED`, dynamic Achievements grid, real header buttons, CRT toggle, toast timer cleanup)

- [ ] **Step 1: Write failing integrity test in `tests/registryIntegrity.test.ts`**
  Assert: `GAME_METADATA` has 15 entries numbered `1..15`, all `GameId` values are unique and present in `ALL_MUSIC_TRACKS`, every `color` is in `["primary", "secondary", "accent"]`, and every `difficulty` is in `["Easy", "Medium", "Hard"]`.
- [ ] **Step 2: Run test to verify it fails**
  Run: `node --test tests/registryIntegrity.test.ts`
  Expected: FAIL
- [ ] **Step 3: Implement `metadata.ts`, `registry.ts`, `PixelAvatar.tsx`, `ArcadeModals.tsx`, `GameHub.tsx`, and `App.tsx`**
- [ ] **Step 4: Run full test suite, build, and lint**
  Run: `node --test tests/*.test.ts; pnpm run build; pnpm run lint`
  Expected: All unit tests PASS, `BUILD:0`, `LINT:0`
- [ ] **Step 5: Run live browser verification**
  Start `pnpm run dev`, inspect via browser subagent: verify all 15 games render, difficulty filters work, Dragon Cave Run opens without error, Inventory/Settings/Save persistence across reload work, and test representative games + mobile viewport layout.
- [ ] **Step 6: Commit**
  `git add src/games/registry.ts src/components/PixelAvatar.tsx src/components/ArcadeModals.tsx src/components/GameHub.tsx src/App.tsx tests/registryIntegrity.test.ts && git commit -m "feat: wire 15-game arcade hub, offline pixel avatar, inventory/settings modals, and persistent App shell"`
