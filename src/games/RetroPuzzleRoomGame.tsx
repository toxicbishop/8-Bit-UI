import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Box,
  CheckCircle2,
  DoorOpen,
  Eye,
  KeyRound,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import type { GameProps } from "@/lib/arcadeTypes";
import { useGameKeys } from "@/lib/useGameKeys";
import {
  createSokobanRoom,
  createSwitchPuzzle,
  isSokobanSolved,
  isSwitchesSolved,
  moveSokoban,
  toggleSwitchPuzzle,
  type SokobanPoint,
} from "./puzzleLogic";

type RoomNumber = 1 | 2 | 3 | 4;
type PatternPhase = "idle" | "showing" | "input" | "solved";

const ROOM_META: ReadonlyArray<{ num: RoomNumber; name: string; type: string }> = [
  { num: 1, name: "RUNE ECHO", type: "Pattern" },
  { num: 2, name: "ARCANE GRID", type: "Switch" },
  { num: 3, name: "VAULT CRATES", type: "Block" },
  { num: 4, name: "SHADOW MAZE", type: "Maze" },
];

const MAZE_TEMPLATE: readonly string[] = [
  "#########",
  "#P #  K##",
  "## # ## #",
  "#  # #  #",
  "# ## # ##",
  "#    #  #",
  "### ### #",
  "#   G  E#",
  "#########",
];

const RUNE_COLORS = [
  "border-red-400 text-red-300",
  "border-sky-400 text-sky-300",
  "border-lime-400 text-lime-300",
  "border-amber-400 text-amber-300",
  "border-purple-400 text-purple-300",
  "border-cyan-400 text-cyan-300",
  "border-pink-400 text-pink-300",
  "border-orange-400 text-orange-300",
  "border-emerald-400 text-emerald-300",
] as const;

function generatePattern(length = 5): number[] {
  const seq: number[] = [];
  for (let i = 0; i < length; i += 1) {
    let next = Math.floor(Math.random() * 9);
    if (i > 0 && next === seq[i - 1]) {
      next = (next + 1 + Math.floor(Math.random() * 7)) % 9;
    }
    seq.push(next);
  }
  return seq;
}

function getVisibleMazeKeys(x: number, y: number, rows: number, cols: number): string[] {
  const keys: string[] = [];
  for (let r = Math.max(0, y - 2); r <= Math.min(rows - 1, y + 2); r += 1) {
    for (let c = Math.max(0, x - 2); c <= Math.min(cols - 1, x + 2); c += 1) {
      if (Math.abs(r - y) + Math.abs(c - x) <= 3) {
        keys.push(`${c},${r}`);
      }
    }
  }
  return keys;
}

function createInitialMaze(): {
  grid: string[][];
  player: SokobanPoint;
  revealed: Set<string>;
} {
  const grid = MAZE_TEMPLATE.map((row) => row.split(""));
  let px = 1;
  let py = 1;
  for (let r = 0; r < grid.length; r += 1) {
    for (let c = 0; c < grid[r].length; c += 1) {
      if (grid[r][c] === "P") {
        px = c;
        py = r;
        grid[r][c] = " ";
      }
    }
  }
  return {
    grid,
    player: { x: px, y: py },
    revealed: new Set(getVisibleMazeKeys(px, py, grid.length, grid[0].length)),
  };
}

export function RetroPuzzleRoomGame({ perks, audio, onReward }: GameProps) {
  const [room, setRoom] = useState<RoomNumber>(1);
  const [won, setWon] = useState(false);
  const [moves, setMoves] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [statusMessage, setStatusMessage] = useState(
    "Press WATCH SEQUENCE to reveal the 5-rune access code.",
  );

  // Room 1: Pattern state
  const [pattern, setPattern] = useState<number[]>(() => generatePattern(5));
  const [patternPhase, setPatternPhase] = useState<PatternPhase>("idle");
  const [patternInput, setPatternInput] = useState<number[]>([]);
  const [flashedTile, setFlashedTile] = useState<number | null>(null);
  const [playTrigger, setPlayTrigger] = useState(0);

  // Room 2: Switch state
  const [switches, setSwitches] = useState<boolean[]>(() => createSwitchPuzzle());

  // Room 3: Sokoban Block state
  const [sokobanGrid, setSokobanGrid] = useState<string[][]>(
    () => createSokobanRoom().grid,
  );
  const [sokobanPlayer, setSokobanPlayer] = useState<SokobanPoint>(
    () => createSokobanRoom().player,
  );

  // Room 4: Key & Gate Maze state
  const [mazeState, setMazeState] = useState(() => createInitialMaze());
  const [hasKey, setHasKey] = useState(false);

  const rewardedRef = useRef(false);
  const audioRef = useRef(audio);

  useEffect(() => {
    audioRef.current = audio;
  }, [audio]);

  // Run Room 1 Simon flash sequence cleanly when triggered
  useEffect(() => {
    if (room !== 1 || playTrigger === 0) return;
    const timers: number[] = [];

    timers.push(
      window.setTimeout(() => {
        setPatternPhase("showing");
        setPatternInput([]);
        setFlashedTile(null);
        setStatusMessage("Memorize the rune sequence...");
      }, 0),
    );

    pattern.forEach((tile, stepIndex) => {
      const startMs = 260 + stepIndex * 660;
      const offMs = startMs + 430;

      timers.push(
        window.setTimeout(() => {
          setFlashedTile(tile);
          audioRef.current.play("puzzle");
        }, startMs),
      );
      timers.push(
        window.setTimeout(() => {
          setFlashedTile(null);
        }, offMs),
      );
    });

    const endMs = 260 + pattern.length * 660 + 120;
    timers.push(
      window.setTimeout(() => {
        setFlashedTile(null);
        setPatternPhase("input");
        setStatusMessage("Pattern hidden! Repeat all 5 runes in order.");
      }, endMs),
    );

    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
      }
    };
  }, [pattern, playTrigger, room]);

  const startPatternPlayback = useCallback(() => {
    audio.play("click");
    setPlayTrigger((n) => n + 1);
  }, [audio]);

  const handlePatternClick = useCallback(
    (tile: number) => {
      if (room !== 1 || patternPhase !== "input") return;
      const expected = pattern[patternInput.length];
      setMoves((m) => m + 1);

      if (tile !== expected) {
        setMistakes((m) => m + 1);
        setPatternInput([]);
        setPatternPhase("showing");
        audio.play("error");
        setStatusMessage("Wrong rune! Watch the sequence again.");
        setPlayTrigger((n) => n + 1);
        return;
      }

      const nextInput = [...patternInput, tile];
      setPatternInput(nextInput);
      audio.play("puzzle");

      if (nextInput.length === pattern.length) {
        setPatternPhase("solved");
        audio.play("success");
        setRoom(2);
        setStatusMessage("Room 1 cleared! Room 2: Light all 9 coupled runes.");
      } else {
        setStatusMessage(`Matched ${nextInput.length}/${pattern.length} runes...`);
      }
    },
    [audio, pattern, patternInput, patternPhase, room],
  );

  const handleSwitchClick = useCallback(
    (index: number) => {
      if (room !== 2) return;
      const next = toggleSwitchPuzzle(switches, index);
      setSwitches(next);
      setMoves((m) => m + 1);

      if (isSwitchesSolved(next)) {
        audio.play("success");
        setRoom(3);
        setStatusMessage(
          "Room 2 cleared! Room 3: Push all 3 crates onto glowing plates.",
        );
      } else {
        audio.play("puzzle");
      }
    },
    [audio, room, switches],
  );

  const resetSokobanRoom = useCallback(() => {
    const fresh = createSokobanRoom();
    setSokobanGrid(fresh.grid);
    setSokobanPlayer(fresh.player);
    setMistakes((m) => m + 1);
    audio.play("click");
    setStatusMessage("Block room reset. Push all 3 crates onto the glowing plates.");
  }, [audio]);

  const handleSokobanStep = useCallback(
    (dx: number, dy: number) => {
      if (room !== 3) return;
      const res = moveSokoban(sokobanGrid, sokobanPlayer, dx, dy);
      if (!res.moved) {
        audio.play("error");
        return;
      }

      setSokobanGrid(res.grid);
      setSokobanPlayer(res.player);
      setMoves((m) => m + 1);
      audio.play(res.pushed ? "puzzle" : "move");

      if (isSokobanSolved(res.grid)) {
        audio.play("success");
        setRoom(4);
        setStatusMessage(
          "Room 3 cleared! Room 4: Find the Key in the fog, unlock the Gate, and reach Exit!",
        );
      }
    },
    [audio, room, sokobanGrid, sokobanPlayer],
  );

  const finishAllRooms = useCallback(
    (finalMoves: number) => {
      if (rewardedRef.current) return;
      rewardedRef.current = true;
      setWon(true);
      audio.play("success");

      const efficiency = Math.max(50, 320 - finalMoves * 3 - mistakes * 25);
      const finalScore = 400 + efficiency + perks.bonusHp * 25;
      const gold = 30 + perks.bonusHp * 2;
      setStatusMessage(
        `ALL 4 PUZZLE ROOMS SOLVED! Score ${finalScore} • +60 XP & +${gold} Gold`,
      );

      onReward({
        gameId: "puzzle",
        score: finalScore,
        xp: 60,
        gold,
        cleared: true,
      });
    },
    [audio, mistakes, onReward, perks.bonusHp],
  );

  const handleMazeStep = useCallback(
    (dx: number, dy: number) => {
      if (room !== 4 || won) return;
      const nx = mazeState.player.x + dx;
      const ny = mazeState.player.y + dy;
      const rows = mazeState.grid.length;
      const cols = mazeState.grid[0].length;
      if (ny < 0 || ny >= rows || nx < 0 || nx >= cols) return;

      const tile = mazeState.grid[ny][nx];
      if (tile === "#") {
        audio.play("error");
        return;
      }

      if (tile === "G" && !hasKey) {
        audio.play("error");
        setStatusMessage("The Gate is locked! Grab the Golden Key first.");
        return;
      }

      const nextGrid = mazeState.grid.map((r) => [...r]);
      let nextHasKey = hasKey;

      if (tile === "K") {
        nextGrid[ny][nx] = " ";
        nextHasKey = true;
        setHasKey(true);
        audio.play("collect");
        setStatusMessage("Golden Key collected! Unlock the Gate (G) to reach the Exit!");
      } else if (tile === "G" && hasKey) {
        nextGrid[ny][nx] = " ";
        audio.play("puzzle");
        setStatusMessage("Gate unlocked! Step onto the Exit portal!");
      } else {
        audio.play("move");
      }

      const nextRevealed = new Set(mazeState.revealed);
      for (const key of getVisibleMazeKeys(nx, ny, rows, cols)) {
        nextRevealed.add(key);
      }

      const nextMoves = moves + 1;
      setMoves(nextMoves);
      setMazeState({
        grid: nextGrid,
        player: { x: nx, y: ny },
        revealed: nextRevealed,
      });

      if (tile === "E") {
        finishAllRooms(nextMoves);
      } else if (!nextHasKey && tile !== "K") {
        setStatusMessage("Navigate the shadow maze to find the Golden Key.");
      }
    },
    [audio, finishAllRooms, hasKey, mazeState, moves, room, won],
  );

  const restartAll = useCallback(() => {
    rewardedRef.current = false;
    setRoom(1);
    setWon(false);
    setMoves(0);
    setMistakes(0);
    setPattern(generatePattern(5));
    setPatternPhase("idle");
    setPatternInput([]);
    setFlashedTile(null);
    setPlayTrigger(0);
    setSwitches(createSwitchPuzzle());
    const freshSoko = createSokobanRoom();
    setSokobanGrid(freshSoko.grid);
    setSokobanPlayer(freshSoko.player);
    setMazeState(createInitialMaze());
    setHasKey(false);
    setStatusMessage("Press WATCH SEQUENCE to reveal the 5-rune access code.");
    audio.play("click");
  }, [audio]);

  useGameKeys(
    (event) => {
      const key = event.key.toLowerCase();
      if (won) {
        if (key === "enter" || key === " ") {
          event.preventDefault();
          restartAll();
        }
        return;
      }

      if (room === 1 && key >= "1" && key <= "9") {
        event.preventDefault();
        handlePatternClick(Number(key) - 1);
      } else if (room === 2 && key >= "1" && key <= "9") {
        event.preventDefault();
        handleSwitchClick(Number(key) - 1);
      } else if (room === 3 || room === 4) {
        const dirMap: Record<string, [number, number]> = {
          arrowup: [0, -1],
          w: [0, -1],
          arrowdown: [0, 1],
          s: [0, 1],
          arrowleft: [-1, 0],
          a: [-1, 0],
          arrowright: [1, 0],
          d: [1, 0],
        };
        const delta = dirMap[key];
        if (delta) {
          event.preventDefault();
          if (room === 3) handleSokobanStep(delta[0], delta[1]);
          else handleMazeStep(delta[0], delta[1]);
        } else if (room === 3 && key === "r") {
          event.preventDefault();
          resetSokobanRoom();
        }
      }
    },
    true,
  );

  return (
    <div className="space-y-4">
      {/* Room Stepper & Stats */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-4 border-foreground/30 bg-background/90 p-3">
        <div className="flex flex-wrap items-center gap-2">
          {ROOM_META.map((meta) => {
            const isSolved = won || meta.num < room;
            const isCurrent = !won && meta.num === room;
            return (
              <Badge
                key={meta.num}
                className={`gap-1 text-[10px] ${
                  isSolved
                    ? "border-accent bg-accent text-accent-foreground"
                    : isCurrent
                      ? "border-secondary bg-secondary/25 text-secondary"
                      : "border-foreground/25 bg-background text-muted-foreground opacity-60"
                }`}
              >
                {isSolved ? <CheckCircle2 className="size-3" /> : <span>{meta.num}.</span>}
                {meta.type.toUpperCase()}
              </Badge>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <Badge className="bg-primary/20 border-primary text-primary text-[10px]">
            MOVES {moves}
          </Badge>
          <Button type="button" size="sm" variant="outline" onClick={restartAll}>
            <RotateCcw className="size-3.5" /> RESTART
          </Button>
        </div>
      </div>

      <div className="border-2 border-secondary/40 bg-secondary/10 px-3 py-2 font-body text-lg text-foreground">
        {statusMessage}
      </div>

      {/* Room 1: Pattern Memory */}
      {room === 1 && !won && (
        <div className="mx-auto max-w-md space-y-4 border-4 border-foreground bg-card p-4 pixel-shadow-secondary">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-xs text-secondary">ROOM 1: PATTERN</h3>
              <p className="font-body text-base text-muted-foreground">
                Progress: {patternInput.length}/{pattern.length}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={patternPhase === "showing"}
              onClick={startPatternPlayback}
            >
              <Play className="size-3.5" />{" "}
              {patternPhase === "idle" ? "WATCH SEQUENCE" : "REPLAY"}
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {Array.from({ length: 9 }, (_, index) => {
              const isLit = flashedTile === index;
              const isMatched =
                patternPhase === "input" &&
                patternInput.some((v) => v === index);

              return (
                <button
                  key={index}
                  type="button"
                  disabled={patternPhase !== "input"}
                  aria-label={`Pattern rune ${index + 1}`}
                  onClick={() => handlePatternClick(index)}
                  className={`aspect-square flex items-center justify-center border-4 font-heading text-lg transition-all ${
                    isLit
                      ? "scale-105 border-white bg-amber-400 text-slate-950 shadow-[0_0_16px_rgba(251,191,36,0.9)]"
                      : isMatched
                        ? `bg-slate-800 ${RUNE_COLORS[index]}`
                        : `bg-background/90 ${RUNE_COLORS[index]} hover:bg-slate-800`
                  } ${patternPhase !== "input" ? "cursor-default" : "active:scale-95"}`}
                >
                  {index + 1}
                </button>
              );
            })}
          </div>
          <p className="text-center font-body text-base text-muted-foreground">
            {patternPhase === "showing"
              ? "Eyes sharp — watch the runes flash!"
              : patternPhase === "idle"
                ? "Click WATCH SEQUENCE to begin Room 1."
                : "Click runes or press keys 1–9 in order."}
          </p>
        </div>
      )}

      {/* Room 2: Coupled Switches */}
      {room === 2 && !won && (
        <div className="mx-auto max-w-md space-y-4 border-4 border-foreground bg-card p-4 pixel-shadow-secondary">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-xs text-accent">ROOM 2: SWITCH</h3>
              <p className="font-body text-base text-muted-foreground">
                Lit Runes: {switches.filter(Boolean).length}/9 (Toggles neighbors!)
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setSwitches(createSwitchPuzzle());
                setMistakes((m) => m + 1);
                audio.play("click");
              }}
            >
              <RotateCcw className="size-3.5" /> RESET
            </Button>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {switches.map((lit, index) => (
              <button
                key={index}
                type="button"
                aria-label={`Switch ${index + 1} ${lit ? "lit" : "dark"}`}
                onClick={() => handleSwitchClick(index)}
                className={`aspect-square flex flex-col items-center justify-center gap-1 border-4 font-heading text-sm transition-transform active:scale-95 ${
                  lit
                    ? "border-lime-300 bg-lime-500/25 text-lime-200"
                    : "border-slate-600 bg-slate-900 text-slate-400 hover:border-slate-400"
                }`}
              >
                <Sparkles className={`size-5 ${lit ? "text-lime-300" : "opacity-30"}`} />
                <span className="text-[10px]">{lit ? "ON" : "OFF"}</span>
              </button>
            ))}
          </div>
          <p className="text-center font-body text-base text-muted-foreground">
            Click a rune or press 1–9 to flip it and its orthogonal neighbors until all 9 are ON.
          </p>
        </div>
      )}

      {/* Room 3: Sokoban Block Puzzle */}
      {room === 3 && !won && (
        <div className="mx-auto max-w-md space-y-4 border-4 border-foreground bg-card p-4 pixel-shadow-primary">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-xs text-primary">ROOM 3: BLOCK</h3>
              <p className="font-body text-base text-muted-foreground">
                Push all 3 crates onto glowing plates
              </p>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={resetSokobanRoom}>
              <RotateCcw className="size-3.5" /> RESET ROOM
            </Button>
          </div>

          <div
            role="grid"
            aria-label="Sokoban puzzle grid"
            className="grid grid-cols-7 gap-1 border-4 border-foreground bg-[#0c111e] p-2.5 select-none"
          >
            {sokobanGrid.map((rowCells, r) =>
              rowCells.map((cell, c) => {
                const isPlayer = sokobanPlayer.x === c && sokobanPlayer.y === r;
                const isWall = cell === "#";
                const isPlate = cell === ".";
                const isBox = cell === "B";
                const isSolvedBox = cell === "*";

                return (
                  <div
                    key={`${r}-${c}`}
                    className={`aspect-square flex items-center justify-center border ${
                      isWall
                        ? "border-slate-600 bg-slate-700"
                        : isSolvedBox
                          ? "border-lime-400 bg-lime-950/80 text-lime-300"
                          : isBox
                            ? "border-amber-500 bg-amber-900/70 text-amber-300"
                            : isPlate
                              ? "border-cyan-400/70 bg-cyan-950/60 text-cyan-300"
                              : "border-slate-800/70 bg-[#151c2f]"
                    }`}
                  >
                    {isPlayer ? (
                      <div className="size-4/6 border-2 border-white bg-sky-400" />
                    ) : isSolvedBox || isBox ? (
                      <Box className="size-5" />
                    ) : isPlate ? (
                      <Target className="size-4" />
                    ) : null}
                  </div>
                );
              }),
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="font-body text-base text-muted-foreground">
              WASD / Arrows • R to Reset
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              <span />
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Push up"
                onClick={() => handleSokobanStep(0, -1)}
              >
                <ArrowUp className="size-4" />
              </Button>
              <span />
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Push left"
                onClick={() => handleSokobanStep(-1, 0)}
              >
                <ArrowLeft className="size-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Push down"
                onClick={() => handleSokobanStep(0, 1)}
              >
                <ArrowDown className="size-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Push right"
                onClick={() => handleSokobanStep(1, 0)}
              >
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Room 4: Key & Gate Fog Maze */}
      {room === 4 && !won && (
        <div className="mx-auto max-w-md space-y-4 border-4 border-foreground bg-card p-4 pixel-shadow-accent">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-xs text-accent">ROOM 4: MAZE</h3>
              <p className="font-body text-base text-muted-foreground">
                Grab the Key, unlock the Gate, reach Exit
              </p>
            </div>
            <Badge
              className={`gap-1 text-[10px] ${
                hasKey
                  ? "border-amber-400 bg-amber-500/25 text-amber-300"
                  : "border-foreground/30 bg-background text-muted-foreground"
              }`}
            >
              <KeyRound className="size-3" /> {hasKey ? "KEY READY" : "NO KEY"}
            </Badge>
          </div>

          <div
            role="grid"
            aria-label="Shadow Maze grid"
            className="grid grid-cols-9 gap-1 border-4 border-foreground bg-[#060913] p-2.5 select-none"
          >
            {mazeState.grid.map((rowCells, r) =>
              rowCells.map((cell, c) => {
                const key = `${c},${r}`;
                const isPlayer = mazeState.player.x === c && mazeState.player.y === r;
                const dist =
                  Math.abs(c - mazeState.player.x) + Math.abs(r - mazeState.player.y);
                const inTorch = dist <= 3;
                const seen = mazeState.revealed.has(key);

                if (!seen) {
                  return (
                    <div
                      key={key}
                      className="aspect-square border border-slate-900 bg-[#04060d]"
                    />
                  );
                }

                const isWall = cell === "#";
                const isKey = cell === "K";
                const isGate = cell === "G";
                const isExit = cell === "E";

                return (
                  <div
                    key={key}
                    className={`aspect-square flex items-center justify-center border ${
                      isWall
                        ? inTorch
                          ? "border-slate-500 bg-slate-700"
                          : "border-slate-700 bg-slate-800/60"
                        : isExit
                          ? "border-lime-400 bg-lime-950 text-lime-300"
                          : isGate
                            ? "border-red-400 bg-red-950/70 text-red-300"
                            : isKey
                              ? "border-amber-400 bg-amber-950/70 text-amber-300"
                              : inTorch
                                ? "border-slate-700/80 bg-[#172038]"
                                : "border-slate-800/50 bg-[#0d1322]"
                    }`}
                  >
                    {isPlayer ? (
                      <Eye className="size-4 text-sky-300" />
                    ) : isKey ? (
                      <KeyRound className="size-4" />
                    ) : isGate ? (
                      <Lock className="size-4" />
                    ) : isExit ? (
                      <DoorOpen className="size-4" />
                    ) : null}
                  </div>
                );
              }),
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="font-body text-base text-muted-foreground">
              WASD / Arrows to explore fog
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              <span />
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Maze move up"
                onClick={() => handleMazeStep(0, -1)}
              >
                <ArrowUp className="size-4" />
              </Button>
              <span />
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Maze move left"
                onClick={() => handleMazeStep(-1, 0)}
              >
                <ArrowLeft className="size-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Maze move down"
                onClick={() => handleMazeStep(0, 1)}
              >
                <ArrowDown className="size-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="outline"
                aria-label="Maze move right"
                onClick={() => handleMazeStep(1, 0)}
              >
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Victory Banner */}
      {won && (
        <div className="mx-auto max-w-md space-y-4 border-4 border-accent bg-accent/15 p-6 text-center pixel-shadow-accent">
          <Trophy className="mx-auto size-12 text-accent" />
          <h3 className="font-heading text-base text-accent sm:text-lg">
            PUZZLE VAULT CONQUERED!
          </h3>
          <p className="font-body text-xl text-foreground">
            Solved all 4 rooms (Pattern, Switch, Block, Maze) in {moves} moves!
          </p>
          <Button type="button" onClick={restartAll}>
            <RotateCcw className="size-4" /> PLAY AGAIN
          </Button>
        </div>
      )}
    </div>
  );
}

export default RetroPuzzleRoomGame;
