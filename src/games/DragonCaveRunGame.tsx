import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Flame,
  Gem,
  Play,
  RotateCcw,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import { HealthBar } from "@/components/ui/8bit/health-bar";
import type { GameProps } from "@/lib/arcadeTypes";
import { useGameKeys } from "@/lib/useGameKeys";

const CANVAS_W = 480;
const CANVAS_H = 400;
const WALL_W = 30;
const LANE_WIDTH = (CANVAS_W - WALL_W * 2) / 3;
const PLAYER_Y = 338;
const CLEAR_DISTANCE = 500;

type Phase = "ready" | "playing" | "paused" | "ended";

interface CaveObject {
  id: number;
  kind: "stalactite" | "flame" | "gem" | "heart";
  lane: number;
  x: number;
  y: number;
  speedMult: number;
  age: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

interface CaveState {
  phase: Phase;
  lane: number;
  px: number;
  hp: number;
  maxHp: number;
  distance: number;
  gems: number;
  score: number;
  hasCleared: boolean;
  invulnTimer: number;
  spawnTimer: number;
  scrollOffset: number;
  elapsed: number;
  nextId: number;
  objects: CaveObject[];
  particles: Particle[];
  bannerText: string;
  bannerTimer: number;
}

interface CaveHud {
  phase: Phase;
  hp: number;
  maxHp: number;
  distance: number;
  gems: number;
  score: number;
  hasCleared: boolean;
  speedMultiplier: number;
}

function laneCenterX(lane: number): number {
  return WALL_W + LANE_WIDTH * lane + LANE_WIDTH / 2;
}

function createInitialCave(maxHp: number, phase: Phase): CaveState {
  return {
    phase,
    lane: 1,
    px: laneCenterX(1),
    hp: maxHp,
    maxHp,
    distance: 0,
    gems: 0,
    score: 0,
    hasCleared: false,
    invulnTimer: 0,
    spawnTimer: 0.45,
    scrollOffset: 0,
    elapsed: 0,
    nextId: 1,
    objects: [],
    particles: [],
    bannerText: "DODGE STALACTITES & FLAMES",
    bannerTimer: 2.0,
  };
}

function spawnCaveParticles(
  list: Particle[],
  x: number,
  y: number,
  color: string,
  count: number,
) {
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 45 + Math.random() * 90;
    list.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      life: 0.35 + Math.random() * 0.2,
      color,
      size: 3 + (i % 2),
    });
  }
}

function drawCave(ctx: CanvasRenderingContext2D, s: CaveState) {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#120c18";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Lane floor strips
  for (let lane = 0; lane < 3; lane += 1) {
    const lx = WALL_W + lane * LANE_WIDTH;
    ctx.fillStyle = lane === s.lane ? "#1d1429" : "#171021";
    ctx.fillRect(lx, 0, LANE_WIDTH, CANVAS_H);
  }

  // Scrolling cave grid lines & pebbles
  ctx.fillStyle = "rgba(249, 115, 22, 0.14)";
  for (let lane = 1; lane < 3; lane += 1) {
    const dx = WALL_W + lane * LANE_WIDTH;
    for (let y = (s.scrollOffset % 40) - 40; y < CANVAS_H; y += 40) {
      ctx.fillRect(dx - 2, Math.round(y), 4, 20);
    }
  }

  // Side rocky cavern walls
  for (let y = (s.scrollOffset % 32) - 32; y < CANVAS_H; y += 32) {
    const ry = Math.round(y);
    ctx.fillStyle = "#3f2e3e";
    ctx.fillRect(0, ry, WALL_W, 30);
    ctx.fillRect(CANVAS_W - WALL_W, ry, WALL_W, 30);
    ctx.fillStyle = "#5c3d46";
    ctx.fillRect(4, ry + 4, WALL_W - 10, 12);
    ctx.fillRect(CANVAS_W - WALL_W + 6, ry + 10, WALL_W - 10, 12);
    ctx.fillStyle = "#f97316";
    ctx.fillRect(WALL_W - 4, ry + 6, 4, 8);
    ctx.fillRect(CANVAS_W - WALL_W, ry + 18, 4, 8);
  }

  // Objects
  for (const obj of s.objects) {
    const ox = Math.round(obj.x);
    const oy = Math.round(obj.y);
    if (obj.kind === "stalactite") {
      // Warning shadow on floor ahead of rock
      ctx.fillStyle = "rgba(239, 68, 68, 0.25)";
      ctx.fillRect(ox - 16, oy + 14, 32, 8);
      // Pixel stalactite
      ctx.fillStyle = "#78716c";
      ctx.fillRect(ox - 16, oy - 18, 32, 12);
      ctx.fillStyle = "#a8a29e";
      ctx.fillRect(ox - 11, oy - 6, 22, 12);
      ctx.fillStyle = "#d6d3d1";
      ctx.fillRect(ox - 5, oy + 6, 10, 10);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(ox - 2, oy + 12, 4, 4);
    } else if (obj.kind === "flame") {
      // Grate base
      ctx.fillStyle = "#334155";
      ctx.fillRect(ox - 24, oy - 12, 48, 24);
      const active = obj.age >= 0.4;
      if (!active) {
        ctx.fillStyle = Math.floor(s.elapsed * 16) % 2 === 0 ? "#f59e0b" : "#92400e";
        ctx.fillRect(ox - 18, oy - 6, 36, 12);
      } else {
        const flicker = Math.floor(s.elapsed * 20) % 2;
        ctx.fillStyle = "#ef4444";
        ctx.fillRect(ox - 20, oy - 14 - flicker * 4, 40, 22);
        ctx.fillStyle = "#f97316";
        ctx.fillRect(ox - 14, oy - 18 + flicker * 3, 28, 18);
        ctx.fillStyle = "#fef08a";
        ctx.fillRect(ox - 8, oy - 10, 16, 10);
      }
    } else if (obj.kind === "gem") {
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(ox - 8, oy - 6, 16, 12);
      ctx.fillRect(ox - 4, oy - 10, 8, 20);
      ctx.fillStyle = "#e0f2fe";
      ctx.fillRect(ox - 3, oy - 5, 5, 5);
    } else {
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(ox - 8, oy - 6, 7, 7);
      ctx.fillRect(ox + 1, oy - 6, 7, 7);
      ctx.fillRect(ox - 8, oy - 1, 16, 6);
      ctx.fillRect(ox - 4, oy + 5, 8, 4);
    }
  }

  // Player runner
  const blink = s.invulnTimer > 0 && Math.floor(s.invulnTimer * 18) % 2 === 0;
  if (!blink) {
    const px = Math.round(s.px);
    const py = PLAYER_Y;
    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(px - 14, py + 15, 28, 6);
    // Cloak & armor
    ctx.fillStyle = "#0ea5e9";
    ctx.fillRect(px - 12, py - 8, 24, 22);
    // Helmet & visor
    ctx.fillStyle = "#cbd5e1";
    ctx.fillRect(px - 10, py - 20, 20, 14);
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(px - 6, py - 14, 12, 4);
    // Shield emblem
    ctx.fillStyle = "#facc15";
    ctx.fillRect(px - 4, py - 2, 8, 10);
  }

  // Particles
  for (const p of s.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }

  // Progress bar to 500 inside top of canvas
  const goalPct = Math.min(1, s.distance / CLEAR_DISTANCE);
  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.fillRect(WALL_W + 10, 10, CANVAS_W - WALL_W * 2 - 20, 14);
  ctx.fillStyle = s.hasCleared ? "#84cc16" : "#f97316";
  ctx.fillRect(
    WALL_W + 12,
    12,
    Math.round((CANVAS_W - WALL_W * 2 - 24) * goalPct),
    10,
  );

  if (s.bannerTimer > 0 && s.phase === "playing") {
    ctx.fillStyle = "rgba(18, 12, 24, 0.88)";
    ctx.fillRect(54, 34, CANVAS_W - 108, 26);
    ctx.strokeStyle = s.hasCleared ? "#84cc16" : "#f97316";
    ctx.lineWidth = 2;
    ctx.strokeRect(54, 34, CANVAS_W - 108, 26);
    ctx.fillStyle = "#f8fafc";
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.fillText(s.bannerText, CANVAS_W / 2, 52);
  }
}

export function DragonCaveRunGame({ perks, audio, onReward }: GameProps) {
  const maxHp = 10 + perks.bonusHp;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rewardedRef = useRef(false);
  const stateRef = useRef<CaveState>(createInitialCave(maxHp, "ready"));

  const [hud, setHud] = useState<CaveHud>({
    phase: "ready",
    hp: maxHp,
    maxHp,
    distance: 0,
    gems: 0,
    score: 0,
    hasCleared: false,
    speedMultiplier: 1,
  });

  const syncHud = useCallback((s: CaveState) => {
    setHud({
      phase: s.phase,
      hp: s.hp,
      maxHp: s.maxHp,
      distance: Math.floor(s.distance),
      gems: s.gems,
      score: s.score,
      hasCleared: s.hasCleared,
      speedMultiplier: Number((1 + Math.min(1.2, s.elapsed * 0.025)).toFixed(1)),
    });
  }, []);

  const finishRun = useCallback(
    (s: CaveState) => {
      if (rewardedRef.current) return;
      rewardedRef.current = true;
      s.phase = "ended";
      if (s.hasCleared) {
        audio.play("success");
      } else {
        audio.play("error");
      }
      syncHud(s);
      const xp = s.score > 0
        ? Math.min(100, 5 + Math.floor(s.distance / 25) + s.gems * 2)
        : 0;
      const gold = s.score > 0
        ? Math.min(50, Math.floor(s.distance / 40) + s.gems)
        : 0;
      onReward({
        gameId: "cave",
        score: s.score,
        xp,
        gold,
        cleared: s.hasCleared,
      });
    },
    [audio, onReward, syncHud],
  );

  const restartGame = useCallback(
    (autoPlay = true) => {
      rewardedRef.current = false;
      const freshMaxHp = 10 + perks.bonusHp;
      const fresh = createInitialCave(freshMaxHp, autoPlay ? "playing" : "ready");
      stateRef.current = fresh;
      if (autoPlay) audio.play("click");
      syncHud(fresh);
    },
    [audio, perks.bonusHp, syncHud],
  );

  const setLane = useCallback(
    (nextLane: number) => {
      const s = stateRef.current;
      if (s.phase === "ready") {
        s.phase = "playing";
        syncHud(s);
      }
      if (s.phase !== "playing") return;
      const clamped = Math.max(0, Math.min(2, nextLane));
      if (clamped !== s.lane) {
        s.lane = clamped;
        audio.play("move");
      }
    },
    [audio, syncHud],
  );

  useGameKeys(
    (event) => {
      const key = event.key.toLowerCase();
      if (key === "arrowleft" || key === "a") {
        event.preventDefault();
        setLane(stateRef.current.lane - 1);
        return;
      }
      if (key === "arrowright" || key === "d") {
        event.preventDefault();
        setLane(stateRef.current.lane + 1);
        return;
      }
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        const s = stateRef.current;
        if (s.phase === "ready") {
          s.phase = "playing";
          audio.play("click");
          syncHud(s);
        } else if (s.phase === "ended") {
          restartGame(true);
        }
      }
    },
    true,
  );

  useEffect(() => {
    let rafId = 0;
    let lastTime = 0;
    let hudAccumulator = 0;

    const onVisibility = () => {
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
        hudAccumulator += dt;
        if (s.bannerTimer > 0) s.bannerTimer = Math.max(0, s.bannerTimer - dt);
        if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);

        const speedFactor = 1 + Math.min(1.25, s.elapsed * 0.028);
        const scrollSpeed = 190 * speedFactor;
        const distRate = 15.5 * speedFactor;
        s.distance += distRate * dt;
        s.scrollOffset += scrollSpeed * dt;
        s.score = Math.floor(s.distance) + s.gems * 35;

        // Check Distance 500 clear milestone
        let hudDirty = false;
        if (!s.hasCleared && s.distance >= CLEAR_DISTANCE) {
          s.hasCleared = true;
          s.bannerText = "500M CLEARED! ENDLESS CAVE";
          s.bannerTimer = 2.6;
          audio.play("success");
          hudDirty = true;
        }

        // Smooth lane X interpolation
        const targetX = laneCenterX(s.lane);
        s.px += (targetX - s.px) * Math.min(1, dt * 16);

        // Spawn hazards & pickups safely (never blocking all 3 lanes)
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          s.spawnTimer = Math.max(0.46, 0.94 - s.elapsed * 0.012);
          const lanes = [0, 1, 2];
          // Shuffle lanes
          for (let i = lanes.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = lanes[i];
            lanes[i] = lanes[j];
            lanes[j] = tmp;
          }
          const hazardCount = Math.random() < 0.35 + Math.min(0.4, s.elapsed * 0.01) ? 2 : 1;
          for (let h = 0; h < hazardCount; h += 1) {
            const lane = lanes[h];
            const isFlame = Math.random() < 0.42;
            s.objects.push({
              id: s.nextId++,
              kind: isFlame ? "flame" : "stalactite",
              lane,
              x: laneCenterX(lane),
              y: -24 - h * 18,
              speedMult: isFlame ? 1 : 1.18,
              age: 0,
            });
          }
          const safeLane = lanes[hazardCount];
          const pickupRoll = Math.random();
          if (pickupRoll < 0.48) {
            s.objects.push({
              id: s.nextId++,
              kind: "gem",
              lane: safeLane,
              x: laneCenterX(safeLane),
              y: -26,
              speedMult: 1,
              age: 0,
            });
          } else if (pickupRoll < 0.56 && s.hp < s.maxHp) {
            s.objects.push({
              id: s.nextId++,
              kind: "heart",
              lane: safeLane,
              x: laneCenterX(safeLane),
              y: -26,
              speedMult: 1,
              age: 0,
            });
          }
        }

        // Update objects & check lane collision
        for (let i = s.objects.length - 1; i >= 0; i -= 1) {
          const obj = s.objects[i];
          obj.age += dt;
          obj.y += scrollSpeed * obj.speedMult * dt;
          if (obj.y > CANVAS_H + 36) {
            s.objects.splice(i, 1);
            continue;
          }

          if (Math.abs(obj.x - s.px) < 32 && Math.abs(obj.y - PLAYER_Y) < 26) {
            if (obj.kind === "gem") {
              s.objects.splice(i, 1);
              s.gems += 1;
              s.score = Math.floor(s.distance) + s.gems * 35;
              audio.play("collect");
              spawnCaveParticles(s.particles, obj.x, obj.y, "#38bdf8", 8);
              hudDirty = true;
            } else if (obj.kind === "heart") {
              s.objects.splice(i, 1);
              s.hp = Math.min(s.maxHp, s.hp + 2);
              audio.play("catch");
              spawnCaveParticles(s.particles, obj.x, obj.y, "#fca5a5", 8);
              hudDirty = true;
            } else if (s.invulnTimer <= 0) {
              const rawDmg = obj.kind === "flame" ? 4 : 3;
              const dmg = Math.max(1, rawDmg - perks.damageReduction);
              s.objects.splice(i, 1);
              s.hp = Math.max(0, s.hp - dmg);
              s.invulnTimer = 0.65;
              audio.play("hit");
              spawnCaveParticles(s.particles, s.px, PLAYER_Y, "#ef4444", 10);
              hudDirty = true;
              if (s.hp <= 0) {
                finishRun(s);
                break;
              }
            }
          }
        }

        for (let i = s.particles.length - 1; i >= 0; i -= 1) {
          const p = s.particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          if (p.life <= 0) s.particles.splice(i, 1);
        }

        if ((hudDirty || hudAccumulator >= 0.1) && stateRef.current.phase === "playing") {
          hudAccumulator = 0;
          syncHud(stateRef.current);
        }
      }

      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) drawCave(ctx, stateRef.current);

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [audio, finishRun, perks.damageReduction, syncHud]);

  const handleCanvasPointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.phase === "ready") {
      s.phase = "playing";
      audio.play("click");
      syncHud(s);
      return;
    }
    if (s.phase !== "playing") return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = ((event.clientX - rect.left) / rect.width) * CANVAS_W;
    const lane = Math.max(0, Math.min(2, Math.floor((x - WALL_W) / LANE_WIDTH)));
    setLane(lane);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 border-4 border-foreground/30 bg-background/90 p-3 sm:grid-cols-2 sm:items-center">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-heading text-xs">
            <span className="text-red-400">
              HP {hud.hp}/{hud.maxHp}
            </span>
            <span className="text-primary">
              DIST {hud.distance}/{CLEAR_DISTANCE}M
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
          <Badge className="bg-primary/20 border-primary text-primary text-[10px]">
            SCORE {hud.score}
          </Badge>
          <Badge className="bg-secondary/20 border-secondary text-secondary text-[10px]">
            {hud.speedMultiplier}X
          </Badge>
          {hud.hasCleared && (
            <Badge className="gap-1 bg-accent text-accent-foreground border-accent text-[10px]">
              <CheckCircle2 className="size-3" /> CLEARED
            </Badge>
          )}
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[640px]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onPointerDown={handleCanvasPointer}
          aria-label="Dragon Cave Run canvas"
          className="pixelated block w-full aspect-[6/5] cursor-pointer border-4 border-foreground bg-[#120c18] select-none touch-none"
        />

        {hud.phase === "ready" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/85 p-5 text-center">
            <p className="font-heading text-base text-primary sm:text-lg">
              DRAGON CAVE RUN
            </p>
            <p className="max-w-md font-body text-lg text-foreground/90">
              Switch across 3 cavern lanes to dodge falling stalactites &amp;
              flame vents. Reach 500m to clear &amp; unlock endless mode!
            </p>
            <Button type="button" onClick={() => restartGame(true)}>
              <Play className="size-4" /> START RUN
            </Button>
          </div>
        )}

        {hud.phase === "paused" && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/75">
            <p className="font-heading text-lg text-accent">PAUSED</p>
          </div>
        )}

        {hud.phase === "ended" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/88 p-5 text-center">
            {hud.hasCleared ? (
              <Trophy className="size-10 text-accent" />
            ) : (
              <Flame className="size-10 text-destructive" />
            )}
            <p
              className={
                hud.hasCleared
                  ? "font-heading text-lg text-accent"
                  : "font-heading text-lg text-destructive"
              }
            >
              {hud.hasCleared ? "CAVE CONQUERED!" : "RUN COLLAPSED"}
            </p>
            <p className="font-body text-xl text-foreground">
              Distance: {hud.distance}m • Gems: {hud.gems} • Score: {hud.score}
            </p>
            <Button type="button" onClick={() => restartGame(true)}>
              <RotateCcw className="size-4" /> RUN AGAIN
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-foreground/20 bg-background/60 p-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-12 px-4 touch-none select-none"
            aria-label="Move left lane"
            onPointerDown={(e) => {
              e.preventDefault();
              setLane(stateRef.current.lane - 1);
            }}
          >
            <ArrowLeft className="size-4" /> LEFT
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-12 px-4 touch-none select-none"
            aria-label="Move right lane"
            onPointerDown={(e) => {
              e.preventDefault();
              setLane(stateRef.current.lane + 1);
            }}
          >
            RIGHT <ArrowRight className="size-4" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hud.phase === "playing" && hud.hasCleared && (
            <Button
              type="button"
              variant="outline"
              className="min-h-12 border-accent text-accent"
              onClick={() => finishRun(stateRef.current)}
            >
              <Trophy className="size-4" /> BANK VICTORY
            </Button>
          )}
          <span className="font-body text-base text-muted-foreground">
            A/D, Arrows, or tap lanes
          </span>
        </div>
      </div>
    </div>
  );
}

export default DragonCaveRunGame;
