import { useCallback, useRef, useState, type MouseEvent } from "react";
import {
  Bomb,
  CheckCircle2,
  Flag,
  Gem,
  Pickaxe,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import type { GameProps } from "@/lib/arcadeTypes";
import { useGameKeys } from "@/lib/useGameKeys";
import {
  countFlags,
  countSafeRemaining,
  createEmptyMineBoard,
  createMineBoard,
  revealTile,
  toggleFlag,
  type MineBoard,
} from "./minesLogic";

const BOARD_SIZE = 8;

interface TombPreset {
  id: "crypt" | "tomb" | "abyss";
  label: string;
  traps: number;
  treasures: number;
  clearBonus: number;
}

const TOMB_PRESETS: readonly TombPreset[] = [
  { id: "crypt", label: "CRYPT (8)", traps: 8, treasures: 3, clearBonus: 160 },
  { id: "tomb", label: "TOMB (10)", traps: 10, treasures: 4, clearBonus: 220 },
  { id: "abyss", label: "ABYSS (14)", traps: 14, treasures: 5, clearBonus: 320 },
];

const NUMBER_COLORS: Record<number, string> = {
  1: "text-sky-400",
  2: "text-lime-400",
  3: "text-red-400",
  4: "text-purple-400",
  5: "text-amber-400",
  6: "text-cyan-400",
  7: "text-pink-400",
  8: "text-slate-200",
};

function computeScore(board: MineBoard, clearBonus: number): number {
  let safeOpened = 0;
  for (const tile of board.tiles) {
    if (!tile.hasTrap && tile.revealed) {
      safeOpened += 1;
    }
  }
  const base = safeOpened * 15 + board.treasuresFound * 75;
  return board.cleared ? base + clearBonus : base;
}

export function CrypticMinesGame({ perks, audio, onReward }: GameProps) {
  const [preset, setPreset] = useState<TombPreset>(TOMB_PRESETS[1]);
  const [board, setBoard] = useState<MineBoard>(() =>
    createEmptyMineBoard(BOARD_SIZE, TOMB_PRESETS[1].traps, TOMB_PRESETS[1].treasures),
  );
  const [seeded, setSeeded] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const [cursorIndex, setCursorIndex] = useState(0);
  const [statusBanner, setStatusBanner] = useState(
    "Click any tomb tile — your first step is guaranteed safe!",
  );

  const rewardedRef = useRef(false);

  const finishGame = useCallback(
    (finalBoard: MineBoard, activePreset: TombPreset) => {
      if (rewardedRef.current) return;
      rewardedRef.current = true;

      const finalScore = computeScore(finalBoard, activePreset.clearBonus);
      const relicGold = finalBoard.treasuresFound * 5;
      const perkGold = finalBoard.cleared ? perks.bonusHp * 2 : 0;

      if (finalBoard.cleared) {
        audio.play("success");
        setStatusBanner(
          `TOMB CLEARED! +${finalScore} pts • ${finalBoard.treasuresFound} Relics`,
        );
        onReward({
          gameId: "mines",
          score: finalScore,
          xp: 40 + finalBoard.treasuresFound * 6 + (activePreset.id === "abyss" ? 15 : 0),
          gold: 16 + relicGold + perkGold,
          cleared: true,
        });
      } else {
        audio.play("explosion");
        setStatusBanner("TRAP SPRUNG! Watch the number clues next run.");
        onReward({
          gameId: "mines",
          score: finalScore,
          xp: Math.min(20, Math.floor(finalScore / 25)),
          gold: relicGold,
          cleared: false,
        });
      }
    },
    [audio, onReward, perks.bonusHp],
  );

  const resetBoard = useCallback(
    (nextPreset: TombPreset = preset) => {
      rewardedRef.current = false;
      setPreset(nextPreset);
      setBoard(createEmptyMineBoard(BOARD_SIZE, nextPreset.traps, nextPreset.treasures));
      setSeeded(false);
      setFlagMode(false);
      setStatusBanner("Click any tomb tile — your first step is guaranteed safe!");
      audio.play("click");
    },
    [audio, preset],
  );

  const handleFlagToggle = useCallback(
    (index: number) => {
      if (board.exploded || board.cleared) return;
      if (board.tiles[index]?.revealed) return;
      const next = toggleFlag(board, index);
      setBoard(next);
      audio.play("click");
    },
    [audio, board],
  );

  const handleDig = useCallback(
    (index: number) => {
      if (board.exploded || board.cleared) return;
      const target = board.tiles[index];
      if (!target || target.revealed || target.flagged) return;

      let workingBoard = board;
      if (!seeded) {
        const generated = createMineBoard(BOARD_SIZE, preset.traps, preset.treasures, index);
        // Preserve any flags placed before the first dig
        const mergedTiles = generated.tiles.map((tile, i) => ({
          ...tile,
          flagged: i !== index && Boolean(board.tiles[i]?.flagged),
        }));
        workingBoard = { ...generated, tiles: mergedTiles };
        setSeeded(true);
      }

      const prevTreasures = workingBoard.treasuresFound;
      const nextBoard = revealTile(workingBoard, index);
      setBoard(nextBoard);

      if (nextBoard.exploded) {
        finishGame(nextBoard, preset);
        return;
      }

      if (nextBoard.treasuresFound > prevTreasures) {
        const foundNow = nextBoard.treasuresFound - prevTreasures;
        audio.play("collect");
        setStatusBanner(
          `RELIC CHEST FOUND! +${foundNow * 75} pts & +${foundNow * 5} Hero Gold!`,
        );
      } else {
        audio.play("puzzle");
      }

      if (nextBoard.cleared) {
        finishGame(nextBoard, preset);
      }
    },
    [audio, board, finishGame, preset, seeded],
  );

  const handleTileClick = (index: number) => {
    setCursorIndex(index);
    if (flagMode) {
      handleFlagToggle(index);
    } else {
      handleDig(index);
    }
  };

  const handleTileRightClick = (event: MouseEvent<HTMLButtonElement>, index: number) => {
    event.preventDefault();
    setCursorIndex(index);
    handleFlagToggle(index);
  };

  useGameKeys(
    (event) => {
      const key = event.key.toLowerCase();
      const row = Math.floor(cursorIndex / BOARD_SIZE);
      const col = cursorIndex % BOARD_SIZE;

      if (key === "arrowup" || key === "w") {
        event.preventDefault();
        setCursorIndex(((row - 1 + BOARD_SIZE) % BOARD_SIZE) * BOARD_SIZE + col);
      } else if (key === "arrowdown" || key === "s") {
        event.preventDefault();
        setCursorIndex(((row + 1) % BOARD_SIZE) * BOARD_SIZE + col);
      } else if (key === "arrowleft" || key === "a") {
        event.preventDefault();
        setCursorIndex(row * BOARD_SIZE + ((col - 1 + BOARD_SIZE) % BOARD_SIZE));
      } else if (key === "arrowright" || key === "d") {
        event.preventDefault();
        setCursorIndex(row * BOARD_SIZE + ((col + 1) % BOARD_SIZE));
      } else if (key === " " || key === "enter") {
        event.preventDefault();
        if (board.exploded || board.cleared) {
          resetBoard(preset);
        } else if (flagMode) {
          handleFlagToggle(cursorIndex);
        } else {
          handleDig(cursorIndex);
        }
      } else if (key === "f") {
        event.preventDefault();
        handleFlagToggle(cursorIndex);
      } else if (key === "m") {
        event.preventDefault();
        setFlagMode((prev) => !prev);
        audio.play("click");
      } else if (key === "r") {
        event.preventDefault();
        resetBoard(preset);
      }
    },
    true,
  );

  const flagsPlaced = countFlags(board);
  const safeRemaining = seeded
    ? countSafeRemaining(board)
    : BOARD_SIZE * BOARD_SIZE - preset.traps;
  const currentScore = computeScore(board, preset.clearBonus);
  const isFinished = board.exploded || board.cleared;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-4 border-foreground/30 bg-background/90 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className="gap-1 bg-secondary/20 border-secondary text-secondary text-[10px]">
            <Pickaxe className="size-3" /> SAFE LEFT: {safeRemaining}
          </Badge>
          <Badge className="gap-1 bg-destructive/20 border-destructive text-destructive text-[10px]">
            <Flag className="size-3" /> FLAGS: {flagsPlaced}/{preset.traps}
          </Badge>
          <Badge className="gap-1 bg-amber-500/20 border-amber-400 text-amber-300 text-[10px]">
            <Gem className="size-3" /> RELICS: {board.treasuresFound}/{preset.treasures}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge className="bg-primary/20 border-primary text-primary text-[10px]">
            SCORE {currentScore}
          </Badge>
          {board.cleared && (
            <Badge className="gap-1 bg-accent text-accent-foreground border-accent text-[10px]">
              <CheckCircle2 className="size-3" /> CLEARED
            </Badge>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-foreground/20 bg-background/60 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={flagMode ? "outline" : "default"}
            size="sm"
            onClick={() => {
              setFlagMode(false);
              audio.play("click");
            }}
          >
            <Pickaxe className="size-4" /> DIG MODE
          </Button>
          <Button
            type="button"
            variant={flagMode ? "destructive" : "outline"}
            size="sm"
            onClick={() => {
              setFlagMode(true);
              audio.play("click");
            }}
          >
            <Flag className="size-4" /> FLAG MODE
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {TOMB_PRESETS.map((option) => (
            <Button
              key={option.id}
              type="button"
              size="sm"
              variant={preset.id === option.id ? "secondary" : "outline"}
              disabled={seeded && !isFinished}
              onClick={() => resetBoard(option)}
            >
              {option.label}
            </Button>
          ))}
          <Button type="button" size="sm" variant="outline" onClick={() => resetBoard(preset)}>
            <RotateCcw className="size-4" /> NEW
          </Button>
        </div>
      </div>

      <div className="border-2 border-secondary/40 bg-secondary/10 px-3 py-2 font-body text-lg text-foreground">
        {statusBanner}
      </div>

      <div className="relative mx-auto w-full max-w-[460px]">
        <div
          role="grid"
          aria-label="Cryptic Mines 8x8 tomb board"
          className="grid grid-cols-8 gap-1.5 border-4 border-foreground bg-[#0c111e] p-3 pixel-shadow-secondary select-none"
        >
          {board.tiles.map((tile) => {
            const isCursor = tile.index === cursorIndex;
            const showTrap = board.exploded && tile.hasTrap;

            let cellStyle =
              "border-2 border-slate-500/70 bg-slate-800 hover:bg-slate-700 text-foreground";
            if (tile.revealed) {
              if (tile.hasTrap) {
                cellStyle = "border-2 border-red-500 bg-red-950 text-red-400";
              } else if (tile.hasTreasure) {
                cellStyle = "border-2 border-amber-400 bg-amber-950/60 text-amber-300";
              } else {
                cellStyle = "border-2 border-slate-800 bg-[#141b2d]";
              }
            } else if (showTrap) {
              cellStyle = "border-2 border-red-500/70 bg-red-950/70 text-red-400";
            } else if (tile.flagged) {
              cellStyle = "border-2 border-amber-400 bg-amber-950/40 text-amber-300";
            }

            return (
              <button
                key={tile.index}
                type="button"
                aria-label={`Row ${tile.row + 1} Col ${tile.col + 1}${
                  tile.flagged ? " flagged" : tile.revealed ? " revealed" : ""
                }`}
                onClick={() => handleTileClick(tile.index)}
                onContextMenu={(e) => handleTileRightClick(e, tile.index)}
                className={`aspect-square flex items-center justify-center font-heading text-xs sm:text-sm transition-transform active:scale-95 ${cellStyle} ${
                  isCursor ? "ring-2 ring-primary ring-offset-1 ring-offset-[#0c111e]" : ""
                }`}
              >
                {tile.revealed ? (
                  tile.hasTrap ? (
                    <Bomb className="size-4 sm:size-5" />
                  ) : tile.hasTreasure ? (
                    <span className="flex flex-col items-center leading-none">
                      <Gem className="size-3.5 text-amber-300 sm:size-4" />
                      {tile.adjacentTraps > 0 && (
                        <span className={`text-[9px] ${NUMBER_COLORS[tile.adjacentTraps] ?? ""}`}>
                          {tile.adjacentTraps}
                        </span>
                      )}
                    </span>
                  ) : tile.adjacentTraps > 0 ? (
                    <span className={NUMBER_COLORS[tile.adjacentTraps] ?? "text-foreground"}>
                      {tile.adjacentTraps}
                    </span>
                  ) : null
                ) : showTrap ? (
                  <Bomb className="size-4 opacity-90 sm:size-5" />
                ) : tile.flagged ? (
                  <Flag className="size-4 sm:size-5" />
                ) : (
                  <span className="size-1.5 bg-slate-600/70" />
                )}
              </button>
            );
          })}
        </div>

        {isFinished && (
          <div className="mt-4 flex flex-col items-center justify-between gap-3 border-4 border-foreground bg-card p-4 text-center sm:flex-row sm:text-left">
            <div className="flex items-center gap-3">
              {board.cleared ? (
                <Trophy className="size-9 shrink-0 text-accent" />
              ) : (
                <ShieldAlert className="size-9 shrink-0 text-destructive" />
              )}
              <div>
                <p
                  className={
                    board.cleared
                      ? "font-heading text-sm text-accent"
                      : "font-heading text-sm text-destructive"
                  }
                >
                  {board.cleared ? "TOMB SANCTUM CLEARED!" : "CURSED TRAP TRIGGERED"}
                </p>
                <p className="font-body text-lg text-foreground/90">
                  Score: {currentScore} • Relics: {board.treasuresFound}/{preset.treasures}
                  {board.cleared && perks.bonusHp > 0 ? ` (+${perks.bonusHp * 2}g Perk Bonus)` : ""}
                </p>
              </div>
            </div>
            <Button type="button" onClick={() => resetBoard(preset)}>
              <RotateCcw className="size-4" /> PLAY AGAIN
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-foreground/20 bg-background/60 px-3 py-2 font-body text-base text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <Sparkles className="size-4 text-amber-400" />
          Left-click / Space: Dig • Right-click / F: Flag • M: Toggle Mode
        </span>
        <span>Relic chests grant +75 pts &amp; +5 Hero Gold</span>
      </div>
    </div>
  );
}

export default CrypticMinesGame;
