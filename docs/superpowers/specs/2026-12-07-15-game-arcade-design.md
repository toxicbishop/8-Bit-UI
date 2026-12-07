# 15-Game 8-Bit Arcade & Codebase Polish Design

## Intent & Why

Transform `8-Bit-UI` from a 5-game proof of concept with several unfinished/broken parts into a polished, cohesive **15-game 8-bit arcade** with real player progression, working UI primitives, responsive desktop and touch controls, and persistent saves.

## Goals, Non-Goals, and Anti-Goals

- **Goals**
  - Fix all existing runtime bugs, unfinished UI stubs, styling defects, and audio gaps across the current codebase.
  - Implement all 15 games from the specification table (upgrading the 5 existing mini-games and building 10 new games), each matching its listed core gameplay loop and difficulty tier (`Easy`, `Medium`, `Hard`).
  - Persist hero stats, per-game high scores/clears, unlocked achievements, collections/inventory, and user settings in `localStorage`.
  - Provide both keyboard and pointer/touch controls so every game works smoothly on desktop and mobile viewports.
  - Keep `tsc -b && vite build` and `eslint .` passing with zero errors or warnings.

- **Non-Goals**
  - Backend servers, user accounts, multiplayer networking, or cloud synchronization (the app remains a static client-side Vite SPA).
  - Replacing Tailwind CSS, Radix/shadcn base primitives, or the existing retro NES/Gameboy color palette.

- **Anti-Goals**
  - Putting all 15 games into a single monolithic file like the current `GameHub.tsx`.
  - Leaving placeholder toast-only buttons, hardcoded achievements, or unwinnable/unlosable clicker loops.
  - Attaching global `window` keyboard listeners that steal keystrokes when typing in an `<input>` or leave stale listeners across renders.

---

## Constraints & Architecture Decisions

- **Static SPA Constraint:** Deployed as a static Vite build (`base: "/8-Bit-UI/"` in `vite.config.ts`). Persistence uses versioned `localStorage` (`8bit_arcade_save_v1`) rather than HTTP cookies (cookies have a ~4 KB limit, add header overhead with no server, and aren't suited for structured multi-game save state).
- **Chosen Approach — Hybrid Modular Arcade + Persistent Progression:**
  - **Why Hybrid Rendering:** Real-time action/timing games use HTML5 `<canvas>` driven by `requestAnimationFrame` (crisp pixel rendering, smooth 60fps movement/collision, no React DOM thrashing), while turn-based, grid, card, and sim games use the repo's 8-bit React/Tailwind UI primitives for accessible clicks, cards, and tooltips.
  - **Why Not Pure DOM:** Pure DOM/CSS intervals feel choppy for real-time action games like *Pixel Sword Arena*, *Platform Quest*, *Space Defender*, and *Rhythm Dungeon*.
  - **Why Not All-Canvas:** Canvas menus and card layouts are slower to build, harder to make responsive/accessible, and waste the existing 8-bit React component library.

---

## Codebase Fixes & Shared Systems

### 1. 8-Bit UI Primitives & Styling (`src/components/ui/8bit/*`, `tailwind.config.js`, `src/index.css`)
- **`tailwind.config.js`:** Add `borderWidth: { 6: "6px" }` so `border-y-6` and `border-x-6` in `card.tsx` and `input.tsx` actually render 6px pixel borders.
- **`card.tsx` & `input.tsx`:** Separate wrapper layout classes (`margin`, `width`, `height`, `shadow`, `bg-*`) from inner shadcn props instead of duplicating `className` and `...props` on both the outer wrapper and inner element.
- **`button.tsx` & `button-variants.ts`:** Destructure `font` and `asChild` so custom props do not leak onto DOM elements; give `default`, `secondary`, `destructive`, and `outline` variants distinct visual styling; clean up pixel border positioning.
- **`badge.tsx` & `retro.css`:** Import `retro.css` in `badge.tsx`, split classes with `.trim().split(/\s+/).filter(Boolean)`, and remove the duplicate Google Fonts `@import` in `retro.css` (keep font imports centralized in `src/index.css`).

### 2. Persistent Save Store (`src/lib/arcadeStore.ts`)
A typed React Context + `useArcadeSave()` hook backed by `localStorage` (`8bit_arcade_save_v1`) with schema versioning and safe fallback if `localStorage` is blocked or corrupted:
- **Hero Profile & In-Game Stat Perks:**
  - `name`, `level`, `xp`, `hp` (scales with level; restores on level-up or game clear), `defense` (scales with level and clears), `gold` (global Hero Gold earned across games).
  - **Passive In-Game Hero Scaling:** Hero `level` and `defense` apply bounded bonuses inside games (e.g., `+1` bonus starting HP/shield per 3 Hero Levels up to `+3`, and `defense` slightly reducing incoming enemy hits or raising starting block in combat games like *Dungeon Crawler*, *Pixel Sword Arena*, *Wizard Spell Battle*, and *Card Quest*, while keeping Level 1 balanced and never locking runs on low Hero HP).
- **Currency Partitioning:**
  - **Global Hero Gold (`save.gold`):** Earned from playing/clearing any game. Spent on **Fishing Frenzy** Rod & Lure upgrades, **Monster Catcher** Pixel Orbs & Bait (with free basic orbs at 0 Gold so players never soft-lock), and **Card Quest** booster packs.
  - **Tower Defense:** Uses an isolated per-run wave budget (resets each run so outside grinding cannot break Wave 1 balance).
  - **Pixel Farm Builder:** Uses an isolated `farm.coins` wallet with free starter Turnip seeds always available at 0 coins (no soft-locks).
- **Game Records:** `Record<GameId, { highScore: number; plays: number; cleared: boolean }>`.
- **Collections / Inventory:**
  - `monsters: string[]` (unique caught species IDs from *Monster Catcher*)
  - `fish: Record<string, number>` (caught species counts from *Fishing Frenzy*) + `fishingGear: { rodLevel: number; lureLevel: number }`
  - `unlockedCards: string[]` & `deck: string[]` (for *Card Quest*)
  - `farm`: persistent farm state (plot states, `coins`, unlocked areas, upgrades)
- **Achievements:** Dynamic achievement registry (~18 achievements) evaluated automatically on stats/collections updates (e.g., First Clear, 5/10/15 Games Cleared, Level 5 Hero, Caught 5 Monsters, Caught a Legendary Fish, Beat Tower Defense, Beat Card Quest, etc.).
- **Settings:** `soundEnabled: boolean`, `crtEnabled: boolean`.
- **Actions:** `addReward({ xp, gold?, gameId?, score?, cleared? })`, `spendGold(amount)`, `unlockAchievement(id)`, `updateHeroName(name)`, `toggleCrt()`, `resetSave()`.

### 3. Retro Audio Engine Upgrade (`src/lib/retroAudio.ts`)
- Expand `MusicTrack` from 6 tracks to `"hub"` + all 15 `GameId` tracks, each with a distinct chiptune pattern and tempo.
- Expand `RetroSound` with game-appropriate retro SFX (`sword`, `spell`, `splash`, `catch`, `plant`, `card`, `coin`, `tower`, `jump`, `beat`, `explosion`, `levelup`) while preserving existing sound keys (`move`, `collect`, `hit`, `shoot`, `boost`, `puzzle`, `success`, `error`, `click`).
- Fix `toggle()` so re-enabling audio resumes music cleanly.
- Expose `getAudioClock()` (returning `AudioContext.currentTime` and active BPM beat timestamps) for **Rhythm Dungeon** so note hit windows align tightly with scheduled audio beats rather than drifting `setInterval` timers.

### 4. App Shell & Real Navigation (`src/App.tsx` + new modals/panels)
- Replace external DiceBear avatar URL with a deterministic offline-capable `PixelAvatar` SVG component seeded by the hero's name (zero broken images offline).
- Remove the free `+25 XP`, `HEAL`, and `TRAIN DEFENSE` clicker/HP-swap stub buttons from the Hero Card and right column; Hero `Level`, `XP`, `HP`, and `Defense` grow organically by playing and clearing the 15 games.
- Wire header controls to real views/dialogs:
  - **Arcade:** Returns to the 15-game hub.
  - **Inventory:** Modal/drawer displaying Hero Gold, Cleared Games (`X / 15`), Caught Monsters, Fish Log, Card Collection, and Farm Progress.
  - **Profile:** Focuses/opens hero stats summary & name editor.
  - **Settings:** Modal with CRT Scanlines toggle, Sound toggle, and Reset Save (with confirmation).
- Replace hardcoded `"5 GAME MODES // 1 HERO"` and `"Dragon Cave season is live"` with live status (`15 GAME MODES // X CLEARED`) and dynamic featured quest text.
- Clean up toast `setTimeout` IDs on unmount.

### 5. Modular Arcade Hub (`src/components/GameHub.tsx`, `src/games/registry.ts`, `src/components/GameShell.tsx`)
- **`src/games/registry.ts`:** Metadata for all 15 games (`id`, `number`, `title`, `difficulty`: `"Easy" | "Medium" | "Hard"`, `genre`, `description`, `controlsHint`, `color`: `"primary" | "secondary" | "accent"`, `icon`, `component`). Fixes the `"destructive"` color crash permanently via TypeScript union typing.
- **`GameHub.tsx`:** Filter tabs (`ALL (15)`, `EASY`, `MEDIUM`, `HARD`), clear badges (`CLEARED`, `BEST: N`), difficulty pill on every card, and sound toggle.
- **`GameShell.tsx`:** Shared wrapper for active games with Back to Arcade, Restart button (`key`-based clean remount or callback), Difficulty badge, Controls hint, and a shared keyboard helper hook (`useGameKeys`) that ignores events when focus is inside `<input>`/`<textarea>`/`<select>`.

---

## The 15 Games (`src/games/`)

Each game exports a React component receiving `{ onFinishRun, onReward, audio, save, updateSave }` (or clean subset via `GameProps`), has a clear start/play/win-or-lose/restart loop, awards XP + Gold, and supports both keyboard and pointer/touch controls.

1. **Dungeon Crawler (`Medium`, Canvas):** Multi-room dungeon (3 connected rooms/floors). Navigate walls, avoid spike traps, fight patrolling slimes/skeletons (`Space`/Click sword slash), collect single-use gems and the floor key, and reach the final exit portal to clear. HP hitting 0 ends the run.
2. **Pixel Sword Arena (`Medium`, Canvas):** Real-time top-down arena wave survival. Move (WASD/Arrows or D-pad), slash sword (`Space`/Click) with swing arc & knockback, dash (`Shift`/Dash button) with cooldown. Fight escalating enemy waves with occasional heart drops. **Clear milestone:** Survive Wave 5 (endless waves continue afterward for high scores).
3. **Dragon Cave Run (`Easy`, Canvas):** Endless 3-lane cave runner. Dodge falling stalactites and flame vents (`Left/Right` or `A/D` or tap lanes), collect gems for bonus score/gold, survive as speed scales up. **Clear milestone:** Reach Distance 500 (endless run continues for high scores).
4. **Monster Catcher (`Medium`, React UI):** Explore 3 habitats to encounter 8 distinct pixel monsters with elemental types (Fire, Water, Grass, Volt, Stone). Turn-based combat: Strike, Element Move, Bait, and Throw Pixel Orb (catch odds rise as monster HP drops). Caught monsters persist in Inventory. **Clear milestone:** Catch 4 unique monster species.
5. **Space Defender (`Easy`, Canvas):** Move laser cannon along the bottom (`A/D` or `Arrows` + touch controls), fire (`Space`/button) at descending alien formations that shoot back. Protect base shields across escalating waves. **Clear milestone:** Clear Wave 5 (endless waves continue for high scores).
6. **Pixel Racer (`Easy`, Canvas):** 3-lane neon highway. Dodge traffic hazards and oil slicks, pick up nitro boosts (`⚡`) for burst speed + points, overtake rival cars, and chase a high score over 3 shield lives. **Clear milestone:** Reach 1,500 score / 3 laps (endless run continues for high scores).
7. **Tower Defense (`Hard`, React/SVG Grid + `requestAnimationFrame` loop):** Winding path from portal to Castle (Castle HP). Spend isolated wave Gold to place/upgrade 4 tower types (Arrow, Frost slow, Cannon splash, Arc chain) on buildable plots. Clear all 8 escalating enemy waves (Scouts, Brutes, Flyers, Boss) with Castle HP > 0 to clear.
8. **Platform Quest (`Medium`, Canvas):** 3-stage side-scrolling 2D platformer. Run, jump (`Space`/`W`/`Up`), collect coins, stomp patrolling enemies from above, avoid pits/spikes, and reach the end flag on all 3 stages to clear.
9. **Cryptic Mines (`Easy`, React Grid UI):** 8×8 Minesweeper-style tomb. Reveal safe tiles (flood-fill on 0s, adjacency counts), toggle Flag mode (or right-click) to mark traps, uncover hidden relic chests, and reveal all safe tiles without triggering a trap to clear.
10. **Wizard Spell Battle (`Medium`, React Combat UI):** Active-cooldown spell combat against 4 escalating foes culminating in the Dread Lich Boss. Cast 4 spells (Firebolt, Frost Nova interrupt/slow, Arcane Shield block, Meteor/Mend) while reading the enemy's cast bar to block or interrupt heavy attacks; defeat the Boss to clear.
11. **Fishing Frenzy (`Easy`, React Timing UI):** 60-second timed fishing round. Cast line, react to bite alert, play the moving tension-bar timing minigame to reel in 8 species (Common to Legendary). Spend Hero Gold on Rod & Lure upgrades between rounds; species log persists. **Clear milestone:** Score 300+ points in a 60s round.
12. **Pixel Farm Builder (`Medium`, React Grid UI):** Persistent cozy farm with 3 unlockable areas (Meadow, Riverbed, Greenhouse; 9 plots each). Buy seeds with `farm.coins` (Turnip seeds free at 0), plant, water (growth ticks smoothly while in-game), harvest for coins, buy Sprinkler/Fertilizer/Golden Hoe upgrades. **Clear milestone:** Unlock all 3 farm areas.
13. **Card Quest (`Hard`, React Deckbuilder UI):** Build/edit a 12-card deck from Heroes, Weapons, and Spells (starting pool + unlocks from wins/Hero Gold packs). Fight 3 escalating AI opponents with 3 Energy/turn, hand draw/discard pile, weapon buffs, block/shielding, and visible enemy intents; defeat Opponent 3 to clear.
14. **Rhythm Dungeon (`Medium`, Canvas + Web Audio clock):** 4-lane note highway (`D/F/J/K` or `Arrows` + tap pads) synced to `AudioContext.currentTime`. Strike notes on the beat (`PERFECT`/`GOOD`/`MISS`) to slash the dungeon boss and dodge incoming beat-telegraphed attacks across 3 songs/floors to clear.
15. **Retro Puzzle Room (`Easy`, React Multi-Stage UI):** 4 sequential rooms matching all 4 puzzle types (Pattern, Switch, Block, Maze); solve all 4 rooms to clear:
    - Room 1: **Pattern** (Simon flash sequence that hides before input)
    - Room 2: **Switch** (coupled rune switches puzzle)
    - Room 3: **Block** (Sokoban crate-pushing onto plates)
    - Room 4: **Maze** (key-and-locked-door mini-maze to the exit)

---

## Verification Plan

- Typecheck & production bundle: `pnpm run build` (`tsc -b && vite build`) must exit 0.
- Linting: `pnpm run lint` (`eslint .`) must exit 0.
- Live browser verification (via dev server + browser check): verify Arcade loads 15 games with difficulty filters, Dragon Cave Run opens without crashing, Inventory/Settings/Save persistence work across reload, and play-check representative canvas and React games plus mobile viewport layout.
