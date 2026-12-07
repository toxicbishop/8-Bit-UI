# Architecture

This document illustrates how state, UI shells, audio, keyboard controls, and the 15 games fit together.

## High-Level System Architecture

```mermaid
flowchart TD
    Root["App.tsx (ArcadeProvider + CRT & Toast Shell)"] --> Header["Header Nav: Arcade / Inventory / Profile / Settings"]
    Root --> Sidebar["Hero Sidebar: PixelAvatar, Level, HP/XP, Active Perks, 18 Achievements"]
    Root --> Hub["GameHub.tsx (Difficulty Filters + 15-Game Grid)"]

    Header --> Modals["ArcadeModals.tsx (InventoryModal & SettingsModal)"]
    Hub --> Registry["games/registry.ts + games/metadata.ts"]
    Registry --> Shell["GameShell.tsx (Controls Hint, Restart Key, Audio Toggle)"]
    Shell --> ActiveGame["Active Game Component (1..15)"]

    Root <--> Store["arcadeStore.tsx + arcadeStoreLogic.ts"]
    Store <--> LS["localStorage ('8bit_arcade_save_v1')"]
    Root <--> Audio["retroAudio.ts + retroAudioTracks.ts (16 Tracks, 21 SFX)"]
    ActiveGame <--> Keys["useGameKeys.ts (Input-Focus Guard)"]
    ActiveGame --> Audio
    ActiveGame --> Store
```

## Progression, Rewards & Currency Partitioning

To prevent cross-game grinding from breaking balanced strategy modes while still rewarding global progression, currencies and stats follow strict boundaries:

```mermaid
flowchart LR
    GameEnd["Game Run Ends (onReward)"] --> Guard["Single-Submit rewardedRef Guard"]
    Guard --> Store["applyGameReward() in arcadeStoreLogic.ts"]

    Store --> Hero["Hero XP, Level, Defense & HP Restore"]
    Hero --> Perks["Bounded HeroPerks (+HP <= 3, -DMG <= 3, +BLK <= 6)"]
    Store --> Records["Per-Game Records (highScore, plays, sticky cleared)"]
    Store --> Ach["evaluateAchievements() (18 Dynamic Badges)"]

    subgraph Currencies ["Partitioned Currencies (Anti-Soft-Lock)"]
        HeroGold["Global Hero Gold (save.hero.gold)"] -->|"Rod/Lure Upgrades"| Fishing["Fishing Frenzy"]
        HeroGold -->|"Great/Ultra Orbs (Basic Orb free at 0g)"| Monster["Monster Catcher"]
        HeroGold -->|"Booster Packs"| Card["Card Quest"]
        TDGold["Isolated Per-Run runGold"] -->|"Resets each run"| TD["Tower Defense"]
        FarmCoins["Isolated farm.coins (Turnips free at 0)"] -->|"Seeds, Upgrades, 3 Areas"| Farm["Pixel Farm Builder"]
    end

    Store --> HeroGold
```

## Keyboard Guard & Rhythm Clock Synchronization

All keyboard-driven games share `useGameKeys`, while **Rhythm Dungeon** synchronizes note hit windows to Web Audio hardware time with an automatic monotonic fallback:

```mermaid
sequenceDiagram
    participant User as Player Keyboard
    participant Guard as useGameKeys (shouldIgnoreKeyEvent)
    participant Game as Active Game / RhythmDungeon
    participant Audio as retroAudio (getAudioClock)

    User->>Guard: keydown (W/A/S/D, Space, D/F/J/K)
    alt Focus in INPUT / TEXTAREA / SELECT / contentEditable
        Guard-->>User: Ignored (typing Hero Name stays safe)
    else Focus in game viewport
        Guard->>Game: Forward key event
        Game->>Audio: getAudioClock() -> { now, beatInterval, startTime }
        alt AudioContext running & advancing
            Audio-->>Game: Hardware AudioContext.currentTime
        else Muted or AudioContext stalled > 60ms
            Game->>Game: Latch monotonic performance.now() fallback
        end
    end
```

## Directory Layout

```text
src/
├── App.tsx                       # App shell, Hero sidebar, Achievements, header nav, CRT toggle
├── main.tsx                      # Entry point
├── index.css                     # Tailwind CSS + NES/Gameboy variables + CRT scanline utility
├── components/
│   ├── ArcadeModals.tsx          # InventoryModal (5 tabs) & SettingsModal (CRT, Sound, Reset)
│   ├── GameHub.tsx               # Difficulty filter tabs, 15-game grid, active GameShell host
│   ├── GameShell.tsx             # Unified active-game header, perks pill, controls hint, restart
│   ├── PixelAvatar.tsx           # Deterministic offline 16x16 SVG hero sprite
│   └── ui/
│       ├── base/                 # Radix / shadcn base primitives
│       └── 8bit/                 # 8bitcn pixel-art components (Card, Button, Dialog, Tabs, Progress, Bars)
├── games/
│   ├── metadata.ts               # Pure TS metadata for all 15 games (Node-testable)
│   ├── registry.ts               # Maps GAME_METADATA to icons & React components
│   ├── minesLogic.ts             # Pure Minesweeper board, flood-fill & win logic
│   ├── puzzleLogic.ts            # Pure Switch, Sokoban & Farm crop helpers
│   ├── monsterData.ts            # 8+ Monster species, elements & capture math
│   ├── cardQuestData.ts          # Card pool, 12-card deck validation & battle resolver
│   └── *Game.tsx                 # 15 self-contained game modules
└── lib/
    ├── arcadeTypes.ts            # Shared interfaces (GameId, SaveData, HeroPerks, GameProps, AudioApi)
    ├── arcadeStoreLogic.ts       # Pure save schema, load/persist fallbacks, rewards, perks, achievements
    ├── arcadeStore.tsx           # ArcadeProvider context + synchronous saveRef commits
    ├── retroAudioTracks.ts       # Pure TS definitions for 16 tracks & 21 sound presets
    ├── retroAudio.ts             # Web Audio synthesizer hook + getAudioClock()
    └── useGameKeys.ts            # Input-safe window keydown hook
```
