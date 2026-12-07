import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import { GameShell } from "@/components/GameShell";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/8bit/card";
import { GAMES, getGameById } from "@/games/registry";
import { useArcadeSave } from "@/lib/arcadeStore";
import {
  ACHIEVEMENTS,
  evaluateAchievements,
} from "@/lib/arcadeStoreLogic";
import type {
  ArcadeColor,
  AudioApi,
  Difficulty,
  GameId,
  RewardPayload,
  SaveData,
} from "@/lib/arcadeTypes";
import { cn } from "@/lib/utils";

type FilterOption = "ALL" | Difficulty;

export interface GameHubProps {
  selectedGameId: GameId | null;
  onSelectGame: (id: GameId | null) => void;
  audio: AudioApi;
  onToast: (message: string, type?: "info" | "success" | "warning" | "error") => void;
}

const COLOR_ICON_BOX: Record<ArcadeColor, string> = {
  primary: "text-primary border-primary bg-primary/10",
  secondary: "text-secondary border-secondary bg-secondary/10",
  accent: "text-accent border-accent bg-accent/10",
};

const COLOR_CARD_SHADOW: Record<ArcadeColor, string> = {
  primary: "pixel-shadow-primary",
  secondary: "pixel-shadow-secondary",
  accent: "pixel-shadow-accent",
};

const DIFFICULTY_BADGE_CLASS: Record<Difficulty, string> = {
  Easy: "border-accent bg-accent/20 text-accent",
  Medium: "border-secondary bg-secondary/20 text-secondary",
  Hard: "border-destructive bg-destructive/20 text-destructive",
};

const FILTER_TABS: readonly { value: FilterOption; label: string }[] = [
  { value: "ALL", label: "ALL (15)" },
  { value: "Easy", label: "EASY" },
  { value: "Medium", label: "MEDIUM" },
  { value: "Hard", label: "HARD" },
];

export function GameHub({
  selectedGameId,
  onSelectGame,
  audio,
  onToast,
}: GameHubProps) {
  const { save, perks, addReward, updateSave, spendGold } = useArcadeSave();
  const [filter, setFilter] = useState<FilterOption>("ALL");
  const [restartKey, setRestartKey] = useState(0);
  const announcedAchievementsRef = useRef<Set<string>>(new Set(save.achievements));
  const lastLevelRef = useRef<number>(save.hero.level);

  useEffect(() => {
    announcedAchievementsRef.current = new Set(save.achievements);
  }, [save.achievements]);

  useEffect(() => {
    lastLevelRef.current = save.hero.level;
  }, [save.hero.level]);

  const selectedGame = useMemo(() => getGameById(selectedGameId), [selectedGameId]);
  const { music, stopMusic } = audio;
  const activeTrack = selectedGame ? selectedGame.id : "hub";

  useEffect(() => {
    music(activeTrack);
    return () => {
      stopMusic();
    };
  }, [activeTrack, music, stopMusic]);

  const clearedCount = useMemo(
    () => GAMES.filter((game) => save.records[game.id]?.cleared).length,
    [save.records],
  );

  const filteredGames = useMemo(() => {
    if (filter === "ALL") return GAMES;
    return GAMES.filter((game) => game.difficulty === filter);
  }, [filter]);

  const handleReward = useCallback(
    (payload: RewardPayload) => {
      const prevLevel = lastLevelRef.current;
      const committed = addReward(payload);
      lastLevelRef.current = committed.hero.level;

      const gameMeta = payload.gameId ? getGameById(payload.gameId) : undefined;
      const parts: string[] = [];
      if (payload.xp > 0 && Number.isFinite(payload.xp)) {
        parts.push(`+${Math.floor(payload.xp)} XP`);
      }
      if (payload.gold && payload.gold > 0 && Number.isFinite(payload.gold)) {
        parts.push(`+${Math.floor(payload.gold)}G`);
      }

      if (payload.cleared && gameMeta) {
        onToast(
          `${gameMeta.title} CLEARED! ${parts.join(" • ")}`.trim(),
          "success",
        );
      } else if (parts.length > 0) {
        onToast(
          `${gameMeta ? `${gameMeta.title}: ` : ""}${parts.join(" • ")}`,
          "info",
        );
      }

      if (committed.hero.level > prevLevel) {
        audio.play("levelup");
        onToast(`LEVEL UP! Hero reached Level ${committed.hero.level}!`, "success");
      }

      for (const id of committed.achievements) {
        if (!announcedAchievementsRef.current.has(id)) {
          announcedAchievementsRef.current.add(id);
          const def = ACHIEVEMENTS.find((a) => a.id === id);
          if (def) {
            onToast(`ACHIEVEMENT: ${def.title}!`, "success");
          }
        }
      }
    },
    [addReward, audio, onToast],
  );

  const handleUpdateSave = useCallback(
    (updater: (prev: SaveData) => SaveData) => {
      const unlockedTitles: string[] = [];
      updateSave((prev) => {
        const next = updater(prev);
        const nextAchievements = evaluateAchievements(next);
        for (const id of nextAchievements) {
          if (!announcedAchievementsRef.current.has(id)) {
            announcedAchievementsRef.current.add(id);
            const def = ACHIEVEMENTS.find((a) => a.id === id);
            if (def) unlockedTitles.push(def.title);
          }
        }
        return next;
      });
      for (const title of unlockedTitles) {
        onToast(`ACHIEVEMENT: ${title}!`, "success");
      }
    },
    [onToast, updateSave],
  );

  if (selectedGame) {
    const GameComponent = selectedGame.component;
    const record = save.records[selectedGame.id];

    return (
      <GameShell
        title={`#${selectedGame.number} ${selectedGame.title}`}
        difficulty={selectedGame.difficulty}
        color={selectedGame.color}
        icon={selectedGame.icon}
        controlsHint={selectedGame.controlsHint}
        perks={perks}
        clearTargetLabel={selectedGame.clearTargetLabel}
        bestScore={record?.highScore ?? 0}
        cleared={record?.cleared ?? false}
        audio={audio}
        onBack={() => onSelectGame(null)}
        onRestart={() => setRestartKey((prev) => prev + 1)}
      >
        <GameComponent
          key={`${selectedGame.id}-${restartKey}`}
          save={save}
          perks={perks}
          audio={audio}
          onReward={handleReward}
          updateSave={handleUpdateSave}
          spendGold={spendGold}
        />
      </GameShell>
    );
  }

  return (
    <section className="space-y-6" aria-labelledby="arcade-heading">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-heading text-xs text-accent sm:text-sm">SELECT YOUR QUEST</p>
          <h2 id="arcade-heading" className="mt-2 font-heading text-2xl text-primary sm:text-3xl md:text-4xl">
            THE ARCADE
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-body text-xl text-muted-foreground">
          <Badge className="gap-1.5 border-accent bg-accent/20 text-[10px] text-accent">
            <Sparkles className="size-3.5" />
            {clearedCount} / 15 CLEARED
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={audio.toggle}
            aria-label={audio.enabled ? "Mute music and sound effects" : "Enable music and sound effects"}
          >
            {audio.enabled ? (
              <>
                <Volume2 className="size-4" />
                SOUND ON
              </>
            ) : (
              <>
                <VolumeX className="size-4" />
                SOUND OFF
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter games by difficulty">
        {FILTER_TABS.map((tab) => {
          const active = filter === tab.value;
          return (
            <Button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={active}
              variant={active ? "default" : "outline"}
              size="sm"
              onClick={() => {
                audio.play("click");
                setFilter(tab.value);
              }}
            >
              {tab.label}
            </Button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {filteredGames.map((game) => {
          const record = save.records[game.id];
          const Icon = game.icon;

          return (
            <button
              key={game.id}
              type="button"
              onClick={() => {
                audio.play("click");
                setRestartKey(0);
                onSelectGame(game.id);
              }}
              className="h-full text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary"
            >
              <Card
                className={cn(
                  "flex h-full min-w-0 flex-col border-4 border-foreground transition-transform hover:-translate-y-1",
                  COLOR_CARD_SHADOW[game.color],
                )}
              >
                <CardHeader className="min-w-0 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={cn(
                        "flex size-12 shrink-0 items-center justify-center border-4",
                        COLOR_ICON_BOX[game.color],
                      )}
                    >
                      <Icon className="size-6" />
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <span className="font-heading text-[10px] text-muted-foreground">
                        #{game.number}
                      </span>
                      <Badge
                        variant="outline"
                        className={cn("text-[9px]", DIFFICULTY_BADGE_CLASS[game.difficulty])}
                      >
                        {game.difficulty.toUpperCase()}
                      </Badge>
                    </div>
                  </div>

                  <div>
                    <CardTitle className="break-words font-heading text-sm leading-snug sm:text-base">
                      {game.title}
                    </CardTitle>
                    <CardDescription className="mt-1 break-words text-lg text-muted-foreground">
                      {game.genre}
                    </CardDescription>
                  </div>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col justify-between gap-4 min-w-0">
                  <p className="break-words font-body text-lg leading-tight text-foreground/85">
                    {game.description}
                  </p>

                  <div className="space-y-3 border-t-2 border-foreground/20 pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1 font-heading text-[10px] text-muted-foreground">
                        <Trophy className="size-3 text-primary" />
                        BEST: {record?.highScore ?? 0}
                      </span>

                      {record?.cleared ? (
                        <Badge className="gap-1 border-accent bg-accent text-[9px] text-accent-foreground">
                          <CheckCircle2 className="size-3" />
                          CLEARED
                        </Badge>
                      ) : (
                        <span className="font-heading text-[9px] text-muted-foreground">
                          {game.clearTargetLabel}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 font-heading text-xs">
                      <span className="text-accent">PRESS START</span>
                      <ArrowRight className="size-4 shrink-0 text-primary" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </button>
          );
        })}
      </div>
    </section>
  );
}
