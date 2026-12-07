import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Gem,
  KeyRound,
  Play,
  RotateCcw,
  Swords,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import { HealthBar } from "@/components/ui/8bit/health-bar";
import type { GameProps } from "@/lib/arcadeTypes";
import { shouldIgnoreKeyEvent, useGameKeys } from "@/lib/useGameKeys";

const COLS = 16;
const ROWS = 12;
const TILE = 32;
const CANVAS_W = COLS * TILE;
const CANVAS_H = ROWS * TILE;
const PLAYER_SIZE = 20;
const PLAYER_SPEED = 142;

type Dir = "up" | "down" | "left" | "right";
type Phase = "ready" | "playing" | "paused" | "won" | "lost";

interface Enemy {
  id: number;
  kind: "slime" | "skeleton" | "warden";
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  hitFlash: number;
  scoreValue: number;
}

interface GemPickup {
  id: number;
  x: number;
  y: number;
  collected: boolean;
}

interface SpikeTrap {
  x: number;
  y: number;
  phaseOffset: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface DungeonState {
  phase: Phase;
  roomIndex: number;
  grid: string[][];
  px: number;
  py: number;
  dir: Dir;
  hp: number;
  maxHp: number;
  gems: number;
  kills: number;
  score: number;
  hasKey: boolean;
  keyPos: { x: number; y: number } | null;
  exitPos: { x: number; y: number };
  enemies: Enemy[];
  pickups: GemPickup[];
  spikes: SpikeTrap[];
  particles: Particle[];
  slashTimer: number;
  slashCooldown: number;
  slashDir: Dir;
  hitIdsThisSlash: Set<number>;
  invulnTimer: number;
  elapsed: number;
  bannerText: string;
  bannerTimer: number;
}

interface HudSnapshot {
  phase: Phase;
  roomIndex: number;
  hp: number;
  maxHp: number;
  gems: number;
  score: number;
  hasKey: boolean;
  bannerText: string;
}

const ROOM_MAPS: readonly (readonly string[])[] = [
  [
    "################",
    "#P..#......G...#",
    "#...#..##..###.#",
    "#.#....#..M....#",
    "#.#.##.#.###.#.#",
    "#G..#..S.....#.#",
    "###.#.####.#.#.#",
    "#...#....#.#..G#",
    "#.######.#.###.#",
    "#....M...#...S.#",
    "#..Y.....#....E#",
    "################",
  ],
  [
    "################",
    "#P.....#..G....#",
    "#.###..#.#####.#",
    "#G..#..S...M...#",
    "###.#.####.###.#",
    "#...#....#...#.#",
    "#.###.##.###.#.#",
    "#..S..#..K...G.#",
    "#.###.#.######.#",
    "#..M..#..S.....#",
    "#..Y..#...G...E#",
    "################",
  ],
  [
    "################",
    "#P..#..G...G.#Y#",
    "#.#.#.#####..#.#",
    "#.#.....S....#.#",
    "#.##.####.##.#.#",
    "#..S.#..W..#...#",
    "###..#.....#.###",
    "#G...###.###...#",
    "#.##..K...K..#.#",
    "#....#..S..#..G#",
    "#..G.#.....#..E#",
    "################",
  ],
];

const ROOM_NAMES = ["ENTRY CRYPT", "SPIKE HALL", "OBSIDIAN SANCTUM"];

function dirToVec(dir: Dir): { dx: number; dy: number } {
  switch (dir) {
    case "up":
      return { dx: 0, dy: -1 };
    case "down":
      return { dx: 0, dy: 1 };
    case "left":
      return { dx: -1, dy: 0 };
    case "right":
      return { dx: 1, dy: 0 };
  }
}

function buildRoomState(
  roomIndex: number,
  hp: number,
  maxHp: number,
  gems: number,
  kills: number,
  score: number,
  phase: Phase,
): DungeonState {
  const raw = ROOM_MAPS[roomIndex];
  const grid = raw.map((row) => row.split(""));
  let px = TILE * 1.5;
  let py = TILE * 1.5;
  let keyPos: { x: number; y: number } | null = null;
  let exitPos = { x: TILE * 14.5, y: TILE * 10.5 };
  const enemies: Enemy[] = [];
  const pickups: GemPickup[] = [];
  const spikes: SpikeTrap[] = [];
  let nextId = roomIndex * 100 + 1;

  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      const ch = grid[r][c];
      const cx = c * TILE + TILE / 2;
      const cy = r * TILE + TILE / 2;
      if (ch === "P") {
        px = cx;
        py = cy;
      } else if (ch === "G") {
        pickups.push({ id: nextId++, x: cx, y: cy, collected: false });
      } else if (ch === "S") {
        spikes.push({ x: c * TILE, y: r * TILE, phaseOffset: (c + r) * 0.45 });
      } else if (ch === "Y") {
        keyPos = { x: cx, y: cy };
      } else if (ch === "E") {
        exitPos = { x: cx, y: cy };
      } else if (ch === "M" || ch === "K" || ch === "W") {
        const isWarden = ch === "W";
        const isSkeleton = ch === "K";
        const speed = isWarden ? 68 : isSkeleton ? 62 : 48;
        const horizontal = (c + r) % 2 === 0;
        enemies.push({
          id: nextId++,
          kind: isWarden ? "warden" : isSkeleton ? "skeleton" : "slime",
          x: cx,
          y: cy,
          vx: horizontal ? speed : 0,
          vy: horizontal ? 0 : speed,
          hp: isWarden ? 5 : isSkeleton ? 3 : 2,
          maxHp: isWarden ? 5 : isSkeleton ? 3 : 2,
          damage: isWarden || isSkeleton ? 2 : 1,
          speed,
          hitFlash: 0,
          scoreValue: isWarden ? 220 : isSkeleton ? 100 : 50,
        });
      }
    }
  }

  return {
    phase,
    roomIndex,
    grid,
    px,
    py,
    dir: "right",
    hp,
    maxHp,
    gems,
    kills,
    score,
    hasKey: false,
    keyPos,
    exitPos,
    enemies,
    pickups,
    spikes,
    particles: [],
    slashTimer: 0,
    slashCooldown: 0,
    slashDir: "right",
    hitIdsThisSlash: new Set<number>(),
    invulnTimer: 0.4,
    elapsed: 0,
    bannerText: `ROOM ${roomIndex + 1}: ${ROOM_NAMES[roomIndex]}`,
    bannerTimer: 2.2,
  };
}

function isWallAt(grid: string[][], x: number, y: number, half: number): boolean {
  const left = Math.floor((x - half) / TILE);
  const right = Math.floor((x + half) / TILE);
  const top = Math.floor((y - half) / TILE);
  const bottom = Math.floor((y + half) / TILE);
  for (let r = top; r <= bottom; r += 1) {
    for (let c = left; c <= right; c += 1) {
      if (r < 0 || r >= ROWS || c < 0 || c >= COLS || grid[r][c] === "#") {
        return true;
      }
    }
  }
  return false;
}

function moveWithSlide(
  grid: string[][],
  x: number,
  y: number,
  dx: number,
  dy: number,
  half: number,
): { x: number; y: number; hitX: boolean; hitY: boolean } {
  let nx = x;
  let ny = y;
  let hitX = false;
  let hitY = false;

  if (!isWallAt(grid, x + dx, y, half)) {
    nx = x + dx;
  } else {
    hitX = true;
  }
  if (!isWallAt(grid, nx, y + dy, half)) {
    ny = y + dy;
  } else {
    hitY = true;
  }
  return { x: nx, y: ny, hitX, hitY };
}

function spawnParticles(
  list: Particle[],
  x: number,
  y: number,
  color: string,
  count: number,
) {
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const speed = 40 + Math.random() * 85;
    list.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.35 + Math.random() * 0.25,
      maxLife: 0.6,
      color,
      size: 3 + (i % 2),
    });
  }
}

function isSpikeActive(spike: SpikeTrap, elapsed: number): "safe" | "warn" | "active" {
  const cycle = (elapsed + spike.phaseOffset) % 2.8;
  if (cycle < 1.35) return "safe";
  if (cycle < 1.8) return "warn";
  return "active";
}

function drawDungeon(ctx: CanvasRenderingContext2D, state: DungeonState) {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#0b0f1d";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      const tx = c * TILE;
      const ty = r * TILE;
      if (state.grid[r][c] === "#") {
        ctx.fillStyle = "#262b44";
        ctx.fillRect(tx, ty, TILE, TILE);
        ctx.fillStyle = "#3a4466";
        ctx.fillRect(tx + 2, ty + 2, TILE - 4, 8);
        ctx.fillStyle = "#181425";
        ctx.fillRect(tx, ty + TILE - 4, TILE, 4);
      } else {
        ctx.fillStyle = (r + c) % 2 === 0 ? "#13192b" : "#161d31";
        ctx.fillRect(tx, ty, TILE, TILE);
        ctx.fillStyle = "rgba(255,255,255,0.03)";
        ctx.fillRect(tx + 4, ty + 4, 4, 4);
      }
    }
  }

  for (const spike of state.spikes) {
    const mode = isSpikeActive(spike, state.elapsed);
    ctx.fillStyle = "#1f2438";
    ctx.fillRect(spike.x + 3, spike.y + 3, TILE - 6, TILE - 6);
    if (mode === "warn") {
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(spike.x + 6, spike.y + 6, TILE - 12, TILE - 12);
    } else if (mode === "active") {
      ctx.fillStyle = "#ef4444";
      for (let i = 0; i < 4; i += 1) {
        const sx = spike.x + 5 + (i % 2) * 14;
        const sy = spike.y + 5 + Math.floor(i / 2) * 14;
        ctx.fillRect(sx, sy, 8, 8);
        ctx.fillStyle = "#fca5a5";
        ctx.fillRect(sx + 2, sy + 2, 4, 4);
        ctx.fillStyle = "#ef4444";
      }
    } else {
      ctx.fillStyle = "#475569";
      ctx.fillRect(spike.x + 7, spike.y + 7, 5, 5);
      ctx.fillRect(spike.x + 20, spike.y + 7, 5, 5);
      ctx.fillRect(spike.x + 7, spike.y + 20, 5, 5);
      ctx.fillRect(spike.x + 20, spike.y + 20, 5, 5);
    }
  }

  // Exit portal
  const pulse = Math.sin(state.elapsed * 6) * 2;
  const ex = Math.round(state.exitPos.x);
  const ey = Math.round(state.exitPos.y);
  ctx.fillStyle = state.hasKey ? "#10b981" : "#64748b";
  ctx.fillRect(ex - 12, ey - 12, 24, 24);
  ctx.fillStyle = state.hasKey ? "#6ee7b7" : "#334155";
  ctx.fillRect(
    Math.round(ex - 7 + pulse * 0.4),
    Math.round(ey - 7 + pulse * 0.4),
    14,
    14,
  );
  if (!state.hasKey) {
    ctx.fillStyle = "#facc15";
    ctx.fillRect(ex - 4, ey - 3, 8, 7);
  }

  // Floor key
  if (state.keyPos && !state.hasKey) {
    const bob = Math.round(Math.sin(state.elapsed * 5) * 2);
    const kx = Math.round(state.keyPos.x);
    const ky = Math.round(state.keyPos.y) + bob;
    ctx.fillStyle = "#facc15";
    ctx.fillRect(kx - 7, ky - 4, 8, 8);
    ctx.fillRect(kx + 1, ky - 2, 8, 3);
    ctx.fillRect(kx + 6, ky + 1, 3, 4);
    ctx.fillStyle = "#0b0f1d";
    ctx.fillRect(kx - 5, ky - 2, 4, 4);
  }

  // Gems
  for (const gem of state.pickups) {
    if (gem.collected) continue;
    const bob = Math.round(Math.sin(state.elapsed * 4 + gem.id) * 2);
    const gx = Math.round(gem.x);
    const gy = Math.round(gem.y) + bob;
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(gx - 6, gy - 4, 12, 8);
    ctx.fillRect(gx - 3, gy - 7, 6, 14);
    ctx.fillStyle = "#bae6fd";
    ctx.fillRect(gx - 2, gy - 4, 4, 4);
  }

  // Enemies
  for (const enemy of state.enemies) {
    if (enemy.hp <= 0) continue;
    const exPos = Math.round(enemy.x);
    const eyPos = Math.round(enemy.y);
    const flash = enemy.hitFlash > 0;
    if (enemy.kind === "slime") {
      ctx.fillStyle = flash ? "#ffffff" : "#84cc16";
      ctx.fillRect(exPos - 10, eyPos - 6, 20, 14);
      ctx.fillRect(exPos - 7, eyPos - 10, 14, 4);
      ctx.fillStyle = "#0b0f1d";
      ctx.fillRect(exPos - 5, eyPos - 4, 3, 4);
      ctx.fillRect(exPos + 2, eyPos - 4, 3, 4);
    } else if (enemy.kind === "skeleton") {
      ctx.fillStyle = flash ? "#ffffff" : "#e2e8f0";
      ctx.fillRect(exPos - 8, eyPos - 11, 16, 12);
      ctx.fillStyle = flash ? "#ffffff" : "#94a3b8";
      ctx.fillRect(exPos - 6, eyPos + 1, 12, 10);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(exPos - 5, eyPos - 7, 3, 3);
      ctx.fillRect(exPos + 2, eyPos - 7, 3, 3);
    } else {
      ctx.fillStyle = flash ? "#ffffff" : "#a855f7";
      ctx.fillRect(exPos - 12, eyPos - 12, 24, 24);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(exPos - 8, eyPos - 14, 16, 4);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(exPos - 6, eyPos - 5, 4, 4);
      ctx.fillRect(exPos + 2, eyPos - 5, 4, 4);
    }
    if (enemy.hp < enemy.maxHp) {
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(exPos - 10, eyPos - 17, 20, 3);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(exPos - 10, eyPos - 17, Math.round((enemy.hp / enemy.maxHp) * 20), 3);
    }
  }

  // Player
  const blinkSkip = state.invulnTimer > 0 && Math.floor(state.invulnTimer * 16) % 2 === 0;
  if (!blinkSkip) {
    const px = Math.round(state.px);
    const py = Math.round(state.py);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(px - 9, py - 8, 18, 18);
    ctx.fillStyle = "#fde68a";
    ctx.fillRect(px - 6, py - 11, 12, 8);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(px - 7, py - 12, 14, 4);
    const { dx, dy } = dirToVec(state.dir);
    ctx.fillStyle = "#0b0f1d";
    ctx.fillRect(px - 3 + dx * 3, py - 8 + dy * 2, 2, 3);
    ctx.fillRect(px + 2 + dx * 3, py - 8 + dy * 2, 2, 3);
  }

  // Sword slash arc
  if (state.slashTimer > 0) {
    const { dx, dy } = dirToVec(state.slashDir);
    const sx = Math.round(state.px + dx * 22);
    const sy = Math.round(state.py + dy * 22);
    ctx.fillStyle = "#fef08a";
    if (dx !== 0) {
      ctx.fillRect(sx - 6, sy - 16, 12, 32);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(sx - 2, sy - 13, 5, 26);
    } else {
      ctx.fillRect(sx - 16, sy - 6, 32, 12);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(sx - 13, sy - 2, 26, 5);
    }
  }

  // Particles
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }

  // Banner inside canvas
  if (state.bannerTimer > 0 && state.phase === "playing") {
    ctx.fillStyle = "rgba(11, 15, 29, 0.84)";
    ctx.fillRect(64, 12, CANVAS_W - 128, 28);
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.strokeRect(64, 12, CANVAS_W - 128, 28);
    ctx.fillStyle = "#f8fafc";
    ctx.font = '11px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.fillText(state.bannerText, CANVAS_W / 2, 31);
  }
}

export function DungeonCrawlerGame({ perks, audio, onReward }: GameProps) {
  const maxHp = 5 + perks.bonusHp;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const heldDirsRef = useRef<Set<Dir>>(new Set());
  const rewardedRef = useRef(false);
  const stateRef = useRef<DungeonState>(
    buildRoomState(0, maxHp, maxHp, 0, 0, 0, "ready"),
  );

  const [hud, setHud] = useState<HudSnapshot>({
    phase: "ready",
    roomIndex: 0,
    hp: maxHp,
    maxHp,
    gems: 0,
    score: 0,
    hasKey: false,
    bannerText: `ROOM 1: ${ROOM_NAMES[0]}`,
  });

  const syncHud = useCallback((s: DungeonState) => {
    setHud({
      phase: s.phase,
      roomIndex: s.roomIndex,
      hp: s.hp,
      maxHp: s.maxHp,
      gems: s.gems,
      score: s.score,
      hasKey: s.hasKey,
      bannerText: s.bannerText,
    });
  }, []);

  const finishRun = useCallback(
    (s: DungeonState, won: boolean) => {
      if (rewardedRef.current) return;
      rewardedRef.current = true;
      s.phase = won ? "won" : "lost";
      if (won) {
        audio.play("success");
      } else {
        audio.play("error");
      }
      syncHud(s);
      onReward({
        gameId: "dungeon",
        score: s.score,
        xp: won
          ? 35 + s.gems * 3 + s.kills * 3
          : Math.min(25, Math.floor(s.score / 25)),
        gold: won ? 18 + s.gems * 2 : Math.floor(s.gems),
        cleared: won,
      });
    },
    [audio, onReward, syncHud],
  );

  const restartGame = useCallback(
    (autoPlay = true) => {
      rewardedRef.current = false;
      heldDirsRef.current.clear();
      const freshMaxHp = 5 + perks.bonusHp;
      const fresh = buildRoomState(
        0,
        freshMaxHp,
        freshMaxHp,
        0,
        0,
        0,
        autoPlay ? "playing" : "ready",
      );
      stateRef.current = fresh;
      if (autoPlay) audio.play("click");
      syncHud(fresh);
    },
    [audio, perks.bonusHp, syncHud],
  );

  const triggerSlash = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === "ready") {
      s.phase = "playing";
      audio.play("click");
      syncHud(s);
      return;
    }
    if (s.phase !== "playing" || s.slashCooldown > 0) return;
    s.slashCooldown = 0.28;
    s.slashTimer = 0.16;
    s.slashDir = s.dir;
    s.hitIdsThisSlash.clear();
    audio.play("sword");
  }, [audio, syncHud]);

  useGameKeys(
    (event) => {
      const key = event.key.toLowerCase();
      const map: Record<string, Dir> = {
        arrowup: "up",
        w: "up",
        arrowdown: "down",
        s: "down",
        arrowleft: "left",
        a: "left",
        arrowright: "right",
        d: "right",
      };
      const dir = map[key];
      if (dir) {
        event.preventDefault();
        const s = stateRef.current;
        if (s.phase === "ready") {
          s.phase = "playing";
          syncHud(s);
        }
        if (s.phase === "playing") {
          heldDirsRef.current.add(dir);
        }
        return;
      }
      if (event.key === " " || key === "j" || event.key === "enter") {
        event.preventDefault();
        const s = stateRef.current;
        if (s.phase === "won" || s.phase === "lost") {
          restartGame(true);
        } else {
          triggerSlash();
        }
      }
    },
    true,
  );

  useEffect(() => {
    const onKeyUp = (event: KeyboardEvent) => {
      if (shouldIgnoreKeyEvent(event.target)) return;
      const key = event.key.toLowerCase();
      const map: Record<string, Dir> = {
        arrowup: "up",
        w: "up",
        arrowdown: "down",
        s: "down",
        arrowleft: "left",
        a: "left",
        arrowright: "right",
        d: "right",
      };
      const dir = map[key];
      if (dir) heldDirsRef.current.delete(dir);
    };
    const clearKeys = () => heldDirsRef.current.clear();
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearKeys);
    return () => {
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearKeys);
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTime = 0;

    const onVisibility = () => {
      heldDirsRef.current.clear();
      const s = stateRef.current;
      if (document.hidden && s.phase === "playing") {
        s.phase = "paused";
        syncHud(s);
      } else if (!document.hidden && s.phase === "paused") {
        lastTime = 0;
        s.phase = "playing";
        syncHud(s);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    const step = (now: number) => {
      const s = stateRef.current;
      if (lastTime === 0) lastTime = now;
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      if (s.phase === "playing" && !document.hidden) {
        s.elapsed += dt;
        if (s.bannerTimer > 0) s.bannerTimer = Math.max(0, s.bannerTimer - dt);
        if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);
        if (s.slashCooldown > 0) s.slashCooldown = Math.max(0, s.slashCooldown - dt);
        if (s.slashTimer > 0) s.slashTimer = Math.max(0, s.slashTimer - dt);

        // Player movement
        let mx = 0;
        let my = 0;
        if (heldDirsRef.current.has("left")) mx -= 1;
        if (heldDirsRef.current.has("right")) mx += 1;
        if (heldDirsRef.current.has("up")) my -= 1;
        if (heldDirsRef.current.has("down")) my += 1;
        if (mx !== 0 || my !== 0) {
          if (Math.abs(mx) >= Math.abs(my)) {
            s.dir = mx < 0 ? "left" : "right";
          } else {
            s.dir = my < 0 ? "up" : "down";
          }
          const len = Math.hypot(mx, my);
          const vx = (mx / len) * PLAYER_SPEED * dt;
          const vy = (my / len) * PLAYER_SPEED * dt;
          const moved = moveWithSlide(s.grid, s.px, s.py, vx, vy, PLAYER_SIZE / 2);
          s.px = moved.x;
          s.py = moved.y;
        }

        // Sword hit detection
        if (s.slashTimer > 0) {
          const { dx, dy } = dirToVec(s.slashDir);
          const hitX = s.px + dx * 24;
          const hitY = s.py + dy * 24;
          for (const enemy of s.enemies) {
            if (enemy.hp <= 0 || s.hitIdsThisSlash.has(enemy.id)) continue;
            if (Math.abs(enemy.x - hitX) < 24 && Math.abs(enemy.y - hitY) < 24) {
              s.hitIdsThisSlash.add(enemy.id);
              enemy.hp -= 1;
              enemy.hitFlash = 0.16;
              const knock = moveWithSlide(
                s.grid,
                enemy.x,
                enemy.y,
                dx * 16,
                dy * 16,
                10,
              );
              enemy.x = knock.x;
              enemy.y = knock.y;
              if (enemy.hp <= 0) {
                s.kills += 1;
                s.score += enemy.scoreValue;
                audio.play("explosion");
                spawnParticles(s.particles, enemy.x, enemy.y, "#facc15", 10);
                syncHud(s);
              } else {
                audio.play("hit");
                spawnParticles(s.particles, enemy.x, enemy.y, "#ffffff", 5);
              }
            }
          }
        }

        // Enemy patrol & player collision
        let hudDirty = false;
        for (const enemy of s.enemies) {
          if (enemy.hp <= 0) continue;
          if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);
          const distToPlayer = Math.hypot(s.px - enemy.x, s.py - enemy.y);
          if (enemy.kind !== "slime" && distToPlayer < 130) {
            const chaseSpeed = enemy.speed * 0.95;
            const nx = ((s.px - enemy.x) / Math.max(1, distToPlayer)) * chaseSpeed * dt;
            const ny = ((s.py - enemy.y) / Math.max(1, distToPlayer)) * chaseSpeed * dt;
            const moved = moveWithSlide(s.grid, enemy.x, enemy.y, nx, ny, 10);
            enemy.x = moved.x;
            enemy.y = moved.y;
          } else {
            const moved = moveWithSlide(
              s.grid,
              enemy.x,
              enemy.y,
              enemy.vx * dt,
              enemy.vy * dt,
              10,
            );
            enemy.x = moved.x;
            enemy.y = moved.y;
            if (moved.hitX) enemy.vx = -enemy.vx;
            if (moved.hitY) enemy.vy = -enemy.vy;
          }

          if (s.invulnTimer <= 0 && Math.hypot(s.px - enemy.x, s.py - enemy.y) < 20) {
            const dmg = Math.max(1, enemy.damage - perks.damageReduction);
            s.hp = Math.max(0, s.hp - dmg);
            s.invulnTimer = 1.0;
            audio.play("hit");
            spawnParticles(s.particles, s.px, s.py, "#ef4444", 8);
            hudDirty = true;
            if (s.hp <= 0) {
              finishRun(s, false);
              break;
            }
          }
        }

        // Spike trap collision
        if (s.phase === "playing" && s.invulnTimer <= 0) {
          for (const spike of s.spikes) {
            if (isSpikeActive(spike, s.elapsed) !== "active") continue;
            const sx = spike.x + TILE / 2;
            const sy = spike.y + TILE / 2;
            if (Math.abs(s.px - sx) < 14 && Math.abs(s.py - sy) < 14) {
              const dmg = Math.max(1, 1 - perks.damageReduction);
              s.hp = Math.max(0, s.hp - dmg);
              s.invulnTimer = 0.95;
              audio.play("hit");
              spawnParticles(s.particles, s.px, s.py, "#ef4444", 8);
              hudDirty = true;
              if (s.hp <= 0) {
                finishRun(s, false);
              }
              break;
            }
          }
        }

        // Single-use Gem pickups
        if (s.phase === "playing") {
          for (const gem of s.pickups) {
            if (gem.collected) continue;
            if (Math.hypot(s.px - gem.x, s.py - gem.y) < 18) {
              gem.collected = true;
              s.gems += 1;
              s.score += 35;
              audio.play("collect");
              spawnParticles(s.particles, gem.x, gem.y, "#38bdf8", 7);
              hudDirty = true;
            }
          }
        }

        // Floor Key
        if (
          s.phase === "playing" &&
          !s.hasKey &&
          s.keyPos &&
          Math.hypot(s.px - s.keyPos.x, s.py - s.keyPos.y) < 18
        ) {
          s.hasKey = true;
          s.score += 50;
          s.bannerText = "KEY FOUND! HEAD TO EXIT";
          s.bannerTimer = 2.0;
          audio.play("coin");
          spawnParticles(s.particles, s.keyPos.x, s.keyPos.y, "#facc15", 10);
          hudDirty = true;
        }

        // Exit portal
        if (
          s.phase === "playing" &&
          s.hasKey &&
          Math.hypot(s.px - s.exitPos.x, s.py - s.exitPos.y) < 18
        ) {
          if (s.roomIndex + 1 < ROOM_MAPS.length) {
            const nextRoom = s.roomIndex + 1;
            const bonusHp = Math.min(s.maxHp, s.hp + 1);
            const nextScore = s.score + 120;
            const nextState = buildRoomState(
              nextRoom,
              bonusHp,
              s.maxHp,
              s.gems,
              s.kills,
              nextScore,
              "playing",
            );
            stateRef.current = nextState;
            audio.play("levelup");
            syncHud(nextState);
          } else {
            s.score += 250;
            finishRun(s, true);
          }
        }

        // Update particles
        for (let i = s.particles.length - 1; i >= 0; i -= 1) {
          const p = s.particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          if (p.life <= 0) s.particles.splice(i, 1);
        }

        if (hudDirty && stateRef.current.phase === "playing") {
          syncHud(stateRef.current);
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (ctx) {
        drawDungeon(ctx, stateRef.current);
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [audio, finishRun, perks.damageReduction, syncHud]);

  const startHoldDir = useCallback(
    (dir: Dir) => {
      const s = stateRef.current;
      if (s.phase === "ready") {
        s.phase = "playing";
        syncHud(s);
      }
      if (s.phase === "playing") {
        heldDirsRef.current.add(dir);
      }
    },
    [syncHud],
  );

  const stopHoldDir = useCallback((dir: Dir) => {
    heldDirsRef.current.delete(dir);
  }, []);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 border-4 border-foreground/30 bg-background/90 p-3 sm:grid-cols-2 sm:items-center">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-heading text-xs">
            <span className="text-red-400">
              HP {hud.hp}/{hud.maxHp}
            </span>
            <span className="text-secondary">
              ROOM {hud.roomIndex + 1}/{ROOM_MAPS.length}
            </span>
          </div>
          <HealthBar
            value={hud.hp}
            max={hud.maxHp}
            variant="retro"
            className="h-4"
            progressBg="bg-red-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <Badge className="gap-1 bg-sky-500/20 border-sky-400 text-sky-300 text-[10px]">
            <Gem className="size-3" /> {hud.gems}
          </Badge>
          <Badge
            className={
              hud.hasKey
                ? "gap-1 bg-accent text-accent-foreground border-accent text-[10px]"
                : "gap-1 bg-muted/20 border-foreground/40 text-muted-foreground text-[10px]"
            }
          >
            <KeyRound className="size-3" /> {hud.hasKey ? "KEY READY" : "NO KEY"}
          </Badge>
          <Badge className="bg-primary/20 border-primary text-primary text-[10px]">
            SCORE {hud.score}
          </Badge>
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[640px]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onClick={triggerSlash}
          aria-label="Dungeon Crawler game canvas"
          className="pixelated block w-full aspect-[4/3] cursor-crosshair border-4 border-foreground bg-[#0b0f1d] select-none touch-none"
        />

        {hud.phase === "ready" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/85 p-5 text-center">
            <p className="font-heading text-base text-secondary sm:text-lg">
              3-FLOOR CRYPT EXPEDITION
            </p>
            <p className="max-w-md font-body text-lg text-foreground/90">
              Grab each room&apos;s golden key, dodge red spikes, slash patrols,
              and reach Room 3&apos;s exit portal!
            </p>
            <Button type="button" onClick={() => restartGame(true)}>
              <Play className="size-4" /> ENTER DUNGEON
            </Button>
          </div>
        )}

        {hud.phase === "paused" && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/75">
            <p className="font-heading text-lg text-accent">PAUSED</p>
          </div>
        )}

        {(hud.phase === "won" || hud.phase === "lost") && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/88 p-5 text-center">
            {hud.phase === "won" ? (
              <Trophy className="size-10 text-accent" />
            ) : (
              <Swords className="size-10 text-destructive" />
            )}
            <p
              className={
                hud.phase === "won"
                  ? "font-heading text-lg text-accent"
                  : "font-heading text-lg text-destructive"
              }
            >
              {hud.phase === "won" ? "DUNGEON CLEARED!" : "FALLEN IN THE CRYPT"}
            </p>
            <p className="font-body text-xl text-foreground">
              Score: {hud.score} • Gems: {hud.gems} • Room {hud.roomIndex + 1}/3
            </p>
            <Button type="button" onClick={() => restartGame(true)}>
              <RotateCcw className="size-4" /> PLAY AGAIN
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-2 border-foreground/20 bg-background/60 p-3">
        <div className="grid grid-cols-3 gap-1.5 touch-none select-none">
          <span />
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11"
            aria-label="Move up"
            onPointerDown={(e) => {
              e.preventDefault();
              startHoldDir("up");
            }}
            onPointerUp={() => stopHoldDir("up")}
            onPointerLeave={() => stopHoldDir("up")}
            onPointerCancel={() => stopHoldDir("up")}
          >
            <ArrowUp className="size-5" />
          </Button>
          <span />
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11"
            aria-label="Move left"
            onPointerDown={(e) => {
              e.preventDefault();
              startHoldDir("left");
            }}
            onPointerUp={() => stopHoldDir("left")}
            onPointerLeave={() => stopHoldDir("left")}
            onPointerCancel={() => stopHoldDir("left")}
          >
            <ArrowLeft className="size-5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11"
            aria-label="Move down"
            onPointerDown={(e) => {
              e.preventDefault();
              startHoldDir("down");
            }}
            onPointerUp={() => stopHoldDir("down")}
            onPointerLeave={() => stopHoldDir("down")}
            onPointerCancel={() => stopHoldDir("down")}
          >
            <ArrowDown className="size-5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-11"
            aria-label="Move right"
            onPointerDown={(e) => {
              e.preventDefault();
              startHoldDir("right");
            }}
            onPointerUp={() => stopHoldDir("right")}
            onPointerLeave={() => stopHoldDir("right")}
            onPointerCancel={() => stopHoldDir("right")}
          >
            <ArrowRight className="size-5" />
          </Button>
        </div>

        <div className="flex flex-col items-end gap-2">
          <Button
            type="button"
            variant="default"
            className="min-h-12 px-5 touch-none select-none"
            onPointerDown={(e) => {
              e.preventDefault();
              triggerSlash();
            }}
          >
            <Swords className="size-4" /> SLASH (SPACE)
          </Button>
          <span className="font-body text-base text-muted-foreground">
            Move: WASD/Arrows • Attack: Space/Click
          </span>
        </div>
      </div>
    </div>
  );
}

export default DungeonCrawlerGame;
