import type { ComponentType } from "react";
import {
  Bomb,
  Car,
  Castle,
  Compass,
  Fish,
  Flame,
  Footprints,
  LockKeyhole,
  Music,
  Rocket,
  Skull,
  Sparkles,
  Sprout,
  Spade,
  Swords,
  type LucideIcon,
} from "lucide-react";
import type { GameId, GameProps } from "@/lib/arcadeTypes";
import { GAME_METADATA, type GameMetadata } from "./metadata";
import { CardQuestGame } from "./CardQuestGame";
import { CrypticMinesGame } from "./CrypticMinesGame";
import { DragonCaveRunGame } from "./DragonCaveRunGame";
import { DungeonCrawlerGame } from "./DungeonCrawlerGame";
import { FishingFrenzyGame } from "./FishingFrenzyGame";
import { MonsterCatcherGame } from "./MonsterCatcherGame";
import { PixelFarmBuilderGame } from "./PixelFarmBuilderGame";
import { PixelRacerGame } from "./PixelRacerGame";
import { PixelSwordArenaGame } from "./PixelSwordArenaGame";
import { PlatformQuestGame } from "./PlatformQuestGame";
import { RetroPuzzleRoomGame } from "./RetroPuzzleRoomGame";
import { RhythmDungeonGame } from "./RhythmDungeonGame";
import { SpaceDefenderGame } from "./SpaceDefenderGame";
import { TowerDefenseGame } from "./TowerDefenseGame";
import { WizardSpellBattleGame } from "./WizardSpellBattleGame";

export type { GameMetadata };

export interface GameDefinition extends GameMetadata {
  icon: LucideIcon;
  component: ComponentType<GameProps>;
}

const GAME_COMPONENTS: Record<
  GameId,
  { icon: LucideIcon; component: ComponentType<GameProps> }
> = {
  dungeon: { icon: Compass, component: DungeonCrawlerGame },
  arena: { icon: Swords, component: PixelSwordArenaGame },
  cave: { icon: Skull, component: DragonCaveRunGame },
  monster: { icon: Sparkles, component: MonsterCatcherGame },
  space: { icon: Rocket, component: SpaceDefenderGame },
  racer: { icon: Car, component: PixelRacerGame },
  tower: { icon: Castle, component: TowerDefenseGame },
  platform: { icon: Footprints, component: PlatformQuestGame },
  mines: { icon: Bomb, component: CrypticMinesGame },
  wizard: { icon: Flame, component: WizardSpellBattleGame },
  fishing: { icon: Fish, component: FishingFrenzyGame },
  farm: { icon: Sprout, component: PixelFarmBuilderGame },
  card: { icon: Spade, component: CardQuestGame },
  rhythm: { icon: Music, component: RhythmDungeonGame },
  puzzle: { icon: LockKeyhole, component: RetroPuzzleRoomGame },
};

export const GAMES: readonly GameDefinition[] = GAME_METADATA.map((meta) => ({
  ...meta,
  ...GAME_COMPONENTS[meta.id],
}));

export function getGameById(id: GameId | null): GameDefinition | undefined {
  if (!id) return undefined;
  return GAMES.find((game) => game.id === id);
}
