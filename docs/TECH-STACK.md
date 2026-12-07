# Tech Stack & Tooling

`8-Bit UI` is a static client-side Single Page Application (SPA) built for desktop and mobile browsers, configured for GitHub Pages deployment (`base: "/8-Bit-UI/"` in [vite.config.ts](../vite.config.ts)).

## Core Stack

| Layer | Technology | Version | Purpose |
| --- | --- | --- | --- |
| UI Framework | React + React DOM | `^19.2.7` | Component rendering, hooks, concurrent-safe state |
| Language | TypeScript | `~5.9.3` | Strict static typing across store, audio, and 15 games |
| Bundler & Dev Server | Vite (`@vitejs/plugin-react`) | `^8.1.6` | Fast HMR dev server and optimized production bundles |
| Styling | Tailwind CSS + `tailwindcss-animate` | `^3.4.19` | Retro color tokens, CRT scanlines, `6px` pixel borders |
| Component System | `8bitcn/ui` + Radix UI | `@radix-ui/react-*` | Pixel-framed `Card`, `Button`, `Input`, `Badge`, `Dialog`, `Tabs`, `Progress`, `HealthBar`, `ManaBar`, `XpBar` |
| Icons | `lucide-react` | `^0.575.0` | Crisp arcade, weapon, trophy, and HUD iconography |
| Fonts | `Press Start 2P` & `VT323` | Google Fonts | Retro heading and readable pixel body typography |
| Audio | Web Audio API (`retroAudio.ts`) | Native Browser | Zero-asset synthesized chiptune loops (16 tracks) & 21 SFX |
| Persistence | `localStorage` | Native Browser | Versioned JSON save (`8bit_arcade_save_v1`) without backend |
| Linting | ESLint + `typescript-eslint` | `^10.16.0` | Strict hook rules (`react-hooks`), `react-refresh`, TS checks |
| Unit Tests | Node.js Test Runner | Node `24` | Native `.ts` execution (`node --test tests/*.test.ts`) |
| Package Manager | `pnpm` | `11.15.1` | Fast deterministic workspace installs |

## Rendering Strategy (Hybrid Engine)

Games are grouped by interaction model rather than forcing every genre into one renderer:

```mermaid
flowchart LR
    Game["Selected Game (1 of 15)"] --> Genre{"Genre / Interaction"}
    Genre -->|"Real-Time Action & Timing"| Canvas["HTML5 Canvas + requestAnimationFrame"]
    Genre -->|"Turn-Based, Grid, Card & Sim"| ReactUI["8bitcn React UI + Tailwind Grid"]

    Canvas --> CGames["Dungeon Crawler, Sword Arena, Dragon Cave Run, Space Defender, Pixel Racer, Platform Quest, Rhythm Dungeon, Tower Defense"]
    ReactUI --> RGames["Monster Catcher, Cryptic Mines, Wizard Spell Battle, Fishing Frenzy, Pixel Farm Builder, Card Quest, Retro Puzzle Room"]
```

- **Canvas games** hold mutable 60fps simulation state inside `useRef`, clamp `dt` to `<= 0.05s`, pause automatically when `document.hidden`, and throttle React HUD updates via dirty-sync helpers.
- **React UI games** leverage [src/components/ui/8bit/](../src/components/ui/8bit) primitives (`HealthBar`, `ManaBar`, `XpBar`, `Tabs`, `Dialog`, `Card`, `Button`) and separate pure game logic into `.ts` modules so Node 24 tests run without JSX loaders.

## 8-Bit UI Primitive Architecture

- **`borderWidth: { 6: "6px" }` in [tailwind.config.js](../tailwind.config.js):** Enables `border-x-6` and `border-y-6` stepped pixel frames on `Card`, `Input`, `Dialog`, and `TabsList`.
- **Class Separation ([class-utils.ts](../src/components/ui/8bit/lib/class-utils.ts)):** `splitPixelWrapperClasses` separates outer pixel-frame classes (`margin`, `shadow`, `bg-*`, `border-<color>`) from inner shadcn base classes so borders and shadows never double-apply.
- **Offline Pixel Avatar ([PixelAvatar.tsx](../src/components/PixelAvatar.tsx)):** Deterministic FNV-1a hashed `16x16` `<svg shapeRendering="crispEdges">` sprite generated locally from the hero's name—eliminating external image dependencies.
