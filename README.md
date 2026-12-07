# 8-Bit UI — 8-Bit Adventure Arcade

A retro-styled RPG dashboard and **15-game browser arcade** built with **React 19**, **TypeScript**, **Vite 8**, **Tailwind CSS**, and **[8bitcn/ui](https://8bitcn.com)** — featuring hybrid HTML5 Canvas + pixel-art UI mini-games, persistent `localStorage` hero progression, deterministic offline pixel avatars, CRT scanlines, and synthesized Web Audio chiptunes.

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)
[![CI](https://github.com/toxicbishop/8-Bit-UI/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/toxicbishop/8-Bit-UI/actions/workflows/ci.yml)
[![Deploy](https://github.com/toxicbishop/8-Bit-UI/actions/workflows/deploy.yml/badge.svg?branch=master)](https://github.com/toxicbishop/8-Bit-UI/actions/workflows/deploy.yml)
[![CodeQL](https://github.com/toxicbishop/8-Bit-UI/actions/workflows/codeql.yml/badge.svg?branch=master)](https://github.com/toxicbishop/8-Bit-UI/actions/workflows/codeql.yml)
[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![Tailwind CSS 3](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![8bitcn/ui](https://img.shields.io/badge/UI-8bitcn%2Fui-ff2e2e)](https://8bitcn.com)
[![Games](https://img.shields.io/badge/Arcade-15_Games_Online-6ea820)](./docs/GAMES-GUIDE.md)
[![Package Manager](https://img.shields.io/badge/pnpm-11-F69220?logo=pnpm&logoColor=white)](https://pnpm.io)

![8-Bit Adventure Homepage](./public/Homepage.png)

## Features

- **15 Playable Retro Games** across **Easy (6)**, **Medium (7)**, and **Hard (2)** tiers with keyboard and mobile touch/pointer controls.
- **Persistent Progression (`localStorage`):** Tracks Hero Level, XP, Defense, Hero Gold, per-game high scores and clear badges, 18 dynamic achievements, caught monsters, fish species log, unlocked cards, and persistent farm plots.
- **Bounded Hero Perks:** Leveling up grants passive in-game bonuses (`+HP`, `-DMG`, `+BLK`) without gating runs on low HP.
- **Synthesized Web Audio Engine:** 16 distinct chiptune tracks (hub + all 15 games), 21 retro sound effects, and a hardware-synced audio clock for *Rhythm Dungeon*.
- **Inventory & Settings Modals:** Inspect trophies, caught monsters, fish log, cards, and farm progress, toggle CRT scanlines or sound, or reset save data cleanly.
- **Offline-First Pixel Avatar:** Deterministic SVG pixel hero sprite generated locally from your character name.

## The 15 Games

| # | Game | Gameplay | Difficulty |
| --- | --- | --- | --- |
| 1 | **Dungeon Crawler** | Explore 3 crypt floors, fight enemies, collect gems/keys, and reach the exit | Medium |
| 2 | **Pixel Sword Arena** | Real-time top-down arena combat with sword arcs and dash cooldowns | Medium |
| 3 | **Dragon Cave Run** | Dodge falling stalactites & flame vents and collect gems in an endless cave | Easy |
| 4 | **Monster Catcher** | Explore 3 habitats, battle elemental beasts, and capture species with Pixel Orbs | Medium |
| 5 | **Space Defender** | Shoot descending alien waves and protect your base energy shields | Easy |
| 6 | **Pixel Racer** | Dodge highway traffic and oil slicks, grab nitro boosts, and chase high scores | Easy |
| 7 | **Tower Defense** | Place & upgrade 4 tower types to stop 8 enemy waves from reaching the castle | Hard |
| 8 | **Platform Quest** | Jump across platforms, collect coins, stomp enemies, and clear 3 stages | Medium |
| 9 | **Cryptic Mines** | Sweep an 8x8 tomb, flag hidden traps, and uncover buried relic chests | Easy |
| 10 | **Wizard Spell Battle** | Time 4 cooldown spells to block/interrupt enemy casts and slay the Dread Lich | Medium |
| 11 | **Fishing Frenzy** | Hit the moving tension bar in 60s rounds to log 8 fish species & upgrade gear | Easy |
| 12 | **Pixel Farm Builder** | Plant crops, water plots, buy upgrades, and unlock 3 farm areas | Medium |
| 13 | **Card Quest** | Build a 12-card deck of Heroes, Weapons, and Spells for 3-energy turn duels | Hard |
| 14 | **Rhythm Dungeon** | Strike beat-synced notes across 3 BPM floors to attack and dodge guardians | Medium |
| 15 | **Retro Puzzle Room** | Conquer 4 sequential chambers: Pattern, Coupled Switches, Sokoban, and Key Maze | Easy |

## Tech Stack

| Tool | Purpose |
| --- | --- |
| [React 19](https://react.dev) + TypeScript 5.9 | Component UI, hooks, and strict static typing |
| [Vite 8](https://vite.dev) | Dev server and production bundle |
| [8bitcn/ui](https://8bitcn.com) + Radix UI | Pixel-art buttons, cards, inputs, badges, dialogs, tabs, and HUD bars |
| [Tailwind CSS 3.4](https://tailwindcss.com) | Custom `6px` pixel borders, retro color palette, and CRT scanlines |
| HTML5 Canvas + Web Audio API | 60fps real-time games and synthesized 16-track chiptune audio |
| Node 24 (`node --test`) | Native TypeScript unit tests for store, audio, puzzle, and strategy logic |

## Getting Started

```bash
# Install dependencies
pnpm install

# Start dev server
pnpm dev

# Run unit tests (Node 24+)
node --test tests/*.test.ts

# Typecheck + production build
pnpm run build

# Lint codebase
pnpm run lint
```

Open [http://localhost:5173/8-Bit-UI/](http://localhost:5173/8-Bit-UI/) after starting the dev server.

## Documentation

- **[Architecture & Mermaid Diagrams](./docs/ARCHITECTURE.md)** — Component hierarchy, persistence flow, currency partitioning, and audio-clock sync.
- **[Tech Stack & Tooling](./docs/TECH-STACK.md)** — Dependencies, hybrid Canvas/React rendering, and `8bitcn/ui` primitive architecture.
- **[15-Game Arcade Guide](./docs/GAMES-GUIDE.md)** — Controls, clear milestones, hero perks, and achievement mechanics.

## Adding New 8-Bit Components

Use the shadcn CLI with the `8bitcn` registry:

```bash
npx shadcn@latest add https://8bitcn.com/r/progress.json
```

Browse available components at [8bitcn.com/docs/components](https://8bitcn.com/docs/components).

## License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for details.
