export type GameId =
  | "dungeon"
  | "arena"
  | "cave"
  | "monster"
  | "space"
  | "racer"
  | "tower"
  | "platform"
  | "mines"
  | "wizard"
  | "fishing"
  | "farm"
  | "card"
  | "rhythm"
  | "puzzle";

export type Difficulty = "Easy" | "Medium" | "Hard";

export type ArcadeColor = "primary" | "secondary" | "accent";

export type MusicTrack = "hub" | GameId;

export type RetroSound =
  | "move"
  | "collect"
  | "hit"
  | "shoot"
  | "boost"
  | "puzzle"
  | "success"
  | "error"
  | "click"
  | "sword"
  | "spell"
  | "splash"
  | "catch"
  | "plant"
  | "card"
  | "coin"
  | "tower"
  | "jump"
  | "beat"
  | "explosion"
  | "levelup";

export interface AudioApi {
  enabled: boolean;
  play: (sound: RetroSound) => void;
  music: (track: MusicTrack | null) => void;
  stopMusic: () => void;
  toggle: () => void;
  getAudioClock: () => { now: number; beatInterval: number; startTime: number };
}

export interface HeroStats {
  name: string;
  level: number;
  xp: number;
  hp: number;
  maxHp: number;
  defense: number;
  gold: number;
}

export interface GameRecord {
  highScore: number;
  plays: number;
  cleared: boolean;
}

export interface FarmPlot {
  id: number;
  area: number;
  cropId: string | null;
  plantedAt: number | null;
  watered: boolean;
}

export interface FarmUpgrades {
  sprinkler: boolean;
  fertilizer: boolean;
  goldenHoe: boolean;
}

export interface FarmState {
  coins: number;
  unlockedAreas: number;
  plots: FarmPlot[];
  upgrades: FarmUpgrades;
}

export interface FishingGear {
  rodLevel: number;
  lureLevel: number;
}

export interface ArcadeSettings {
  soundEnabled: boolean;
  crtEnabled: boolean;
}

export interface SaveData {
  version: 1;
  hero: HeroStats;
  records: Record<GameId, GameRecord>;
  monsters: string[];
  fish: Record<string, number>;
  fishingGear: FishingGear;
  unlockedCards: string[];
  deck: string[];
  farm: FarmState;
  achievements: string[];
  settings: ArcadeSettings;
}

export interface HeroPerks {
  bonusHp: number;
  damageReduction: number;
  startingBlock: number;
}

export interface RewardPayload {
  xp: number;
  gold?: number;
  gameId?: GameId;
  score?: number;
  cleared?: boolean;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  check: (save: SaveData) => boolean;
}

export interface AchievementStatus extends AchievementDef {
  unlocked: boolean;
}

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem?: (key: string) => void;
}

export interface GameProps {
  save: SaveData;
  perks: HeroPerks;
  audio: AudioApi;
  onReward: (payload: RewardPayload) => void;
  updateSave: (updater: (prev: SaveData) => SaveData) => void;
  spendGold: (amount: number) => boolean;
}
