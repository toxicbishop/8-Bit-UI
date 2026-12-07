import type { ArcadeColor, Difficulty, GameId } from "../lib/arcadeTypes.ts";

export interface GameMetadata {
  number: number;
  id: GameId;
  title: string;
  difficulty: Difficulty;
  color: ArcadeColor;
  genre: string;
  description: string;
  controlsHint: string;
  clearTargetLabel: string;
}

export const GAME_METADATA: readonly GameMetadata[] = [
  {
    number: 1,
    id: "dungeon",
    title: "DUNGEON CRAWLER",
    difficulty: "Medium",
    color: "secondary",
    genre: "Action RPG",
    description:
      "Explore 3 crypt floors, slash slimes and skeletons, grab the key, and escape alive.",
    controlsHint: "WASD / Arrows to move • Space or Slash button to attack • Touch D-pad supported",
    clearTargetLabel: "Clear Floor 3 Exit",
  },
  {
    number: 2,
    id: "arena",
    title: "PIXEL SWORD ARENA",
    difficulty: "Medium",
    color: "primary",
    genre: "Arena Combat",
    description:
      "Dash and cleave through escalating waves of arena foes with knockback sword arcs.",
    controlsHint: "WASD / Arrows to move • Space / Click to slash • Shift to dash",
    clearTargetLabel: "Survive Wave 5",
  },
  {
    number: 3,
    id: "cave",
    title: "DRAGON CAVE RUN",
    difficulty: "Easy",
    color: "primary",
    genre: "Lane Runner",
    description:
      "Weave between falling stalactites and flame vents across 3 cavern lanes for gems.",
    controlsHint: "A / D or Left / Right Arrows or tap lanes to dodge • Collect gems",
    clearTargetLabel: "Reach 500m Distance",
  },
  {
    number: 4,
    id: "monster",
    title: "MONSTER CATCHER",
    difficulty: "Medium",
    color: "accent",
    genre: "Monster Taming",
    description:
      "Venture into 3 habitats, battle elemental beasts, and capture species with Pixel Orbs.",
    controlsHint: "Click moves to weaken monsters • Use Bait & Orbs to capture",
    clearTargetLabel: "Catch 4 Unique Monsters",
  },
  {
    number: 5,
    id: "space",
    title: "SPACE DEFENDER",
    difficulty: "Easy",
    color: "secondary",
    genre: "Arcade Shooter",
    description:
      "Pilot your starfighter, blast descending alien squads, and defend your energy shields.",
    controlsHint: "A / D or Left / Right Arrows to steer • Space or Fire button to shoot",
    clearTargetLabel: "Clear Wave 5",
  },
  {
    number: 6,
    id: "racer",
    title: "PIXEL RACER",
    difficulty: "Easy",
    color: "accent",
    genre: "Highway Racer",
    description:
      "Blast down a neon 3-lane highway, dodge oil slicks and traffic, and snag nitro boosts.",
    controlsHint: "A / D or Left / Right Arrows or tap lanes to steer • Hit nitro bolts",
    clearTargetLabel: "Reach 1,500 Score",
  },
  {
    number: 7,
    id: "tower",
    title: "TOWER DEFENSE",
    difficulty: "Hard",
    color: "secondary",
    genre: "Strategy TD",
    description:
      "Build and upgrade Arrow, Frost, Cannon, and Arc towers to stop 8 waves from the portal.",
    controlsHint: "Select tower type • Click buildable tiles to place or upgrade • Start Wave",
    clearTargetLabel: "Defend All 8 Waves",
  },
  {
    number: 8,
    id: "platform",
    title: "PLATFORM QUEST",
    difficulty: "Medium",
    color: "accent",
    genre: "2D Platformer",
    description:
      "Run, leap across chasms, stomp patrol monsters, and reach the flag on 3 retro stages.",
    controlsHint: "A / D or Arrows to run • Space / W / Up to jump • Touch controls below canvas",
    clearTargetLabel: "Clear All 3 Stages",
  },
  {
    number: 9,
    id: "mines",
    title: "CRYPTIC MINES",
    difficulty: "Easy",
    color: "secondary",
    genre: "Logic Puzzle",
    description:
      "Sweep an 8x8 ancient tomb, flag hidden spike traps, and uncover buried relic chests.",
    controlsHint: "Click to reveal tile • Right-click or Flag Mode toggle to mark traps",
    clearTargetLabel: "Reveal All Safe Tiles",
  },
  {
    number: 10,
    id: "wizard",
    title: "WIZARD SPELL BATTLE",
    difficulty: "Medium",
    color: "primary",
    genre: "Spell Duel",
    description:
      "Time cooldown spells to block, interrupt, and shatter 4 foes ending with the Dread Lich.",
    controlsHint: "Keys 1-4 or click spells • Time Frost Nova & Arcane Shield vs enemy casts",
    clearTargetLabel: "Defeat Dread Lich",
  },
  {
    number: 11,
    id: "fishing",
    title: "FISHING FRENZY",
    difficulty: "Easy",
    color: "secondary",
    genre: "Timing Sim",
    description:
      "Cast into crystal waters, hit the sweet-spot tension bar, and log 8 fish species.",
    controlsHint: "Space or button to Cast, Hook on bite, and Reel in the green zone",
    clearTargetLabel: "Score 300+ in 60s",
  },
  {
    number: 12,
    id: "farm",
    title: "PIXEL FARM BUILDER",
    difficulty: "Medium",
    color: "accent",
    genre: "Cozy Sim",
    description:
      "Plant crops, water soil, invest in upgrades, and expand from Meadow to Greenhouse.",
    controlsHint: "Click plots or use Arrows + Space to plant, water, and harvest crops",
    clearTargetLabel: "Unlock All 3 Areas",
  },
  {
    number: 13,
    id: "card",
    title: "CARD QUEST",
    difficulty: "Hard",
    color: "primary",
    genre: "Deckbuilder",
    description:
      "Craft a 12-card deck of Heroes, Weapons, and Spells to outsmart 3 duelists.",
    controlsHint: "Play cards with 3 Energy/turn • Read enemy intent • End Turn to resolve",
    clearTargetLabel: "Defeat Grand Archmage",
  },
  {
    number: 14,
    id: "rhythm",
    title: "RHYTHM DUNGEON",
    difficulty: "Medium",
    color: "primary",
    genre: "Beat Action",
    description:
      "Strike beat-synced dungeon notes across 3 escalating BPM floors to slay guardians.",
    controlsHint: "D / F / J / K or Arrow keys or 4 touch pads on the hit line",
    clearTargetLabel: "Clear All 3 Floors",
  },
  {
    number: 15,
    id: "puzzle",
    title: "RETRO PUZZLE ROOM",
    difficulty: "Easy",
    color: "accent",
    genre: "Brain Teaser",
    description:
      "Conquer 4 chained chambers: Simon Pattern, Coupled Switches, Sokoban, and Key Maze.",
    controlsHint: "Click tiles/switches or use WASD / Arrows to push crates & solve rooms",
    clearTargetLabel: "Solve All 4 Rooms",
  },
];
