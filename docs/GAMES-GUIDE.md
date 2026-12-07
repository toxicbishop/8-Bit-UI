# 15-Game Arcade Guide

Every game in the arcade includes keyboard and pointer/touch controls, an automatic single-submit reward guard, and a specific **Clear Milestone** that unlocks its `CLEARED` badge and contributes toward the `15 / 15` arcade completion achievements.

## Full Game Roster

| # | Game | Genre | Difficulty | Core Gameplay | Clear Milestone |
| --- | --- | --- | --- | --- | --- |
| **1** | **Dungeon Crawler** | Action RPG | Medium | Navigate 3 crypt floors, slash slimes & skeletons, dodge traps, collect keys/gems | Reach Room 3 Exit |
| **2** | **Pixel Sword Arena** | Arena Combat | Medium | Top-down real-time combat with directional sword arcs, knockback & dash | Survive Wave 5 *(endless continues)* |
| **3** | **Dragon Cave Run** | Lane Runner | Easy | Weave across 3 cavern lanes dodging stalactites & flame vents while grabbing gems | Reach 500m Distance *(endless continues)* |
| **4** | **Monster Catcher** | Monster Taming | Medium | Explore 3 habitats, battle elemental beasts, weaken & capture with Pixel Orbs | Catch 4 Unique Species |
| **5** | **Space Defender** | Arcade Shooter | Easy | Steer laser cannon, shoot descending alien waves & defend base energy shields | Clear Wave 5 *(endless continues)* |
| **6** | **Pixel Racer** | Highway Racer | Easy | Dodge traffic/oil slicks, collect nitro bolts & overtake rivals on a 3-lane highway | Reach 1,500 Score *(endless continues)* |
| **7** | **Tower Defense** | Strategy TD | Hard | Place & upgrade Arrow, Frost, Cannon & Arc towers along a winding castle path | Defend All 8 Waves |
| **8** | **Platform Quest** | 2D Platformer | Medium | Run, jump with coyote time, collect coins, stomp patrol foes & reach the flag | Clear All 3 Stages |
| **9** | **Cryptic Mines** | Logic Puzzle | Easy | Sweep an 8x8 tomb with first-click safety, flood-fill, flags & relic chests | Reveal All Safe Tiles |
| **10** | **Wizard Spell Battle** | Spell Duel | Medium | Time 4 cooldown spells (Firebolt, Frost Nova, Shield, Meteor) vs enemy cast bars | Defeat Dread Lich |
| **11** | **Fishing Frenzy** | Timing Sim | Easy | Cast, react to bites & hit the tension-bar sweet spot in 60s; upgrade Rod/Lure | Score 300+ in 60s |
| **12** | **Pixel Farm Builder** | Cozy Sim | Medium | Plant crops (free Turnips at 0 coins), water, buy upgrades & expand 3 farm areas | Unlock All 3 Areas |
| **13** | **Card Quest** | Deckbuilder | Hard | Build a 12-card deck of Heroes, Weapons & Spells; 3-energy turn battles vs 3 foes | Defeat Grand Archmage |
| **14** | **Rhythm Dungeon** | Beat Action | Medium | Strike Attack & Dodge notes in 4 beat-synced lanes across 3 BPM floors | Clear All 3 Floors |
| **15** | **Retro Puzzle Room** | Brain Teaser | Easy | Solve 4 sequential chambers: Simon Pattern, Coupled Switches, Sokoban, Key Maze | Solve All 4 Rooms |

## Hero Perks & Progression

Playing and clearing games awards **Hero XP** and **Hero Gold** (stored in `localStorage`):

- **Leveling Up:** Every `100 XP` increments Hero Level, increases Defense, and restores Hero HP to `maxHp`.
- **Passive In-Game Perks:**
  - **Bonus HP (`+HP`):** `+1` per 3 Hero Levels (capped at `+3`), granting extra hearts/shields inside action and combat games.
  - **Damage Reduction (`-DMG`):** Scales with Hero Defense (capped at `-3`), reducing incoming enemy/hazard damage (always at least `1`).
  - **Starting Block (`+BLK`):** Scales with Defense (capped at `+6`), granting bonus starting block in tactical card/spell battles.
- **18 Achievements:** Evaluated automatically across game clears (`1`, `5`, `10`, `15` cleared), Hero level milestones, Monster/Fish/Card collections, and Hard mode victories (**Tower Defense**, **Card Quest**).
