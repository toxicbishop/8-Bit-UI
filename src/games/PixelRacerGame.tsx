import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Car,
  CheckCircle2,
  Play,
  RotateCcw,
  Trophy,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import { HealthBar } from "@/components/ui/8bit/health-bar";
import type { GameProps } from "@/lib/arcadeTypes";
import { useGameKeys } from "@/lib/useGameKeys";

const CANVAS_W = 480;
const CANVAS_H = 400;
const SHOULDER_W = 48;
const LANE_W = (CANVAS_W - SHOULDER_W * 2) / 3;
const PLAYER_Y = 330;
const CLEAR_SCORE = 1500;

type Phase = "ready" | "playing" | "paused" | "ended";

interface RoadEntity {
  id: number;
  kind: "barrier" | "oil" | "rival" | "nitro";
  lane: number;
  x: number;
  y: number;
  speedMult: number;
  overtaken: boolean;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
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

interface RacerState {
  phase: Phase;
  lane: number;
  px: number;
  shields: number;
  maxShields: number;
  score: number;
  overtakes: number;
  nitros: number;
  hasCleared: boolean;
  nitroTimer: number;
  invulnTimer: number;
  spinTimer: number;
  spawnTimer: number;
  scrollOffset: number;
  elapsed: number;
  nextId: number;
  entities: RoadEntity[];
  popups: FloatingPopup[];
  particles: Particle[];
  bannerText: string;
  bannerTimer: number;
}

interface RacerHud {
  phase: Phase;
  shields: number;
  maxShields: number;
  score: number;
  lap: number;
  overtakes: number;
  nitroActive: boolean;
  hasCleared: boolean;
}

function laneCenterX(lane: number): number {
  return SHOULDER_W + lane * LANE_W + LANE_W / 2;
}

function createInitialRacer(maxShields: number, phase: Phase): RacerState {
  return {
    phase,
    lane: 1,
    px: laneCenterX(1),
    shields: maxShields,
    maxShields,
    score: 0,
    overtakes: 0,
    nitros: 0,
    hasCleared: false,
    nitroTimer: 0,
    invulnTimer: 0,
    spinTimer: 0,
    spawnTimer: 0.4,
    scrollOffset: 0,
    elapsed: 0,
    nextId: 1,
    entities: [],
    popups: [],
    particles: [],
    bannerText: "LAP 1 // DODGE & OVERTAKE",
    bannerTimer: 2.0,
  };
}

function spawnRacerParticles(
  list: Particle[],
  x: number,
  y: number,
  color: string,
  count: number,
) {
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 45 + Math.random() * 95;
    list.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      life: 0.32 + Math.random() * 0.2,
      color,
      size: 3 + (i % 2),
    });
  }
}

function drawRacer(ctx: CanvasRenderingContext2D, s: RacerState) {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#090d1a";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Asphalt highway
  ctx.fillStyle = "#111827";
  ctx.fillRect(SHOULDER_W, 0, CANVAS_W - SHOULDER_W * 2, CANVAS_H);

  // Active lane subtle highlight
  ctx.fillStyle = s.nitroTimer > 0 ? "rgba(250, 204, 21, 0.08)" : "rgba(56, 189, 248, 0.06)";
  ctx.fillRect(SHOULDER_W + s.lane * LANE_W, 0, LANE_W, CANVAS_H);

  // Neon curb stripes
  for (let y = (s.scrollOffset % 36) - 36; y < CANVAS_H; y += 36) {
    const ry = Math.round(y);
    const odd = Math.floor((y - s.scrollOffset) / 36) % 2 === 0;
    ctx.fillStyle = odd ? "#ec4899" : "#22d3ee";
    ctx.fillRect(SHOULDER_W - 10, ry, 10, 24);
    ctx.fillRect(CANVAS_W - SHOULDER_W, ry, 10, 24);
  }

  // Lane dashes
  ctx.fillStyle = "rgba(248, 250, 252, 0.35)";
  for (let lane = 1; lane < 3; lane += 1) {
    const lx = SHOULDER_W + lane * LANE_W - 2;
    for (let y = (s.scrollOffset % 44) - 44; y < CANVAS_H; y += 44) {
      ctx.fillRect(lx, Math.round(y), 4, 22);
    }
  }

  // Nitro speed lines
  if (s.nitroTimer > 0) {
    ctx.fillStyle = "rgba(250, 204, 21, 0.45)";
    for (let i = 0; i < 6; i += 1) {
      const sy = ((s.scrollOffset * 1.8 + i * 70) % (CANVAS_H + 40)) - 20;
      const sx = i % 2 === 0 ? 18 : CANVAS_W - 22;
      ctx.fillRect(sx, Math.round(sy), 4, 26);
    }
  }

  // Entities
  for (const e of s.entities) {
    const ex = Math.round(e.x);
    const ey = Math.round(e.y);
    if (e.kind === "barrier") {
      ctx.fillStyle = "#dc2626";
      ctx.fillRect(ex - 24, ey - 10, 48, 20);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(ex - 18, ey - 6, 10, 12);
      ctx.fillRect(ex + 8, ey - 6, 10, 12);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(ex - 4, ey - 6, 8, 12);
    } else if (e.kind === "oil") {
      ctx.fillStyle = "#3b0764";
      ctx.fillRect(ex - 22, ey - 11, 44, 22);
      ctx.fillStyle = "#7e22ce";
      ctx.fillRect(ex - 16, ey - 7, 32, 14);
      ctx.fillStyle = "#22d3ee";
      ctx.fillRect(ex - 8, ey - 3, 10, 4);
      ctx.fillStyle = "#ec4899";
      ctx.fillRect(ex + 2, ey + 1, 10, 4);
    } else if (e.kind === "rival") {
      // Rival pixel racecar
      ctx.fillStyle = "#18181b";
      ctx.fillRect(ex - 18, ey - 18, 6, 10);
      ctx.fillRect(ex + 12, ey - 18, 6, 10);
      ctx.fillRect(ex - 18, ey + 8, 6, 10);
      ctx.fillRect(ex + 12, ey + 8, 6, 10);
      ctx.fillStyle = "#f97316";
      ctx.fillRect(ex - 14, ey - 22, 28, 44);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(ex - 10, ey - 10, 20, 12);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(ex - 10, ey + 16, 6, 4);
      ctx.fillRect(ex + 4, ey + 16, 6, 4);
    } else {
      // Nitro ⚡ pickup
      const pulse = Math.floor(s.elapsed * 12) % 2 === 0;
      ctx.fillStyle = pulse ? "#facc15" : "#22d3ee";
      ctx.fillRect(ex - 12, ey - 14, 24, 28);
      ctx.fillStyle = "#090d1a";
      ctx.fillRect(ex - 8, ey - 10, 16, 20);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(ex - 1, ey - 8, 7, 6);
      ctx.fillRect(ex - 5, ey - 2, 10, 4);
      ctx.fillRect(ex - 6, ey + 2, 7, 6);
    }
  }

  // Player Car
  const blink =
    s.invulnTimer > 0 &&
    s.nitroTimer <= 0 &&
    Math.floor(s.invulnTimer * 16) % 2 === 0;
  if (!blink) {
    const px = Math.round(s.px + (s.spinTimer > 0 ? Math.sin(s.elapsed * 45) * 6 : 0));
    const py = PLAYER_Y;
    if (s.nitroTimer > 0) {
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 3;
      ctx.strokeRect(px - 22, py - 28, 44, 56);
      // Flame exhaust
      ctx.fillStyle = Math.floor(s.elapsed * 24) % 2 === 0 ? "#f97316" : "#facc15";
      ctx.fillRect(px - 10, py + 24, 7, 14);
      ctx.fillRect(px + 3, py + 24, 7, 14);
    }
    // Wheels
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(px - 19, py - 18, 6, 11);
    ctx.fillRect(px + 13, py - 18, 6, 11);
    ctx.fillRect(px - 19, py + 8, 6, 11);
    ctx.fillRect(px + 13, py + 8, 6, 11);
    // Body
    ctx.fillStyle = s.nitroTimer > 0 ? "#facc15" : "#22d3ee";
    ctx.fillRect(px - 14, py - 24, 28, 48);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(px - 3, py - 24, 6, 48);
    // Windshield
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(px - 10, py - 11, 20, 12);
    // Headlights
    ctx.fillStyle = "#fef08a";
    ctx.fillRect(px - 11, py - 24, 6, 4);
    ctx.fillRect(px + 5, py - 24, 6, 4);
  }

  // Particles
  for (const p of s.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }

  // Floating popups
  ctx.font = '9px "Press Start 2P", monospace';
  ctx.textAlign = "center";
  for (const pop of s.popups) {
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, Math.round(pop.x), Math.round(pop.y));
  }

  // Score progress bar toward 1,500
  const pct = Math.min(1, s.score / CLEAR_SCORE);
  ctx.fillStyle = "rgba(9, 13, 26, 0.85)";
  ctx.fillRect(SHOULDER_W + 12, 10, CANVAS_W - SHOULDER_W * 2 - 24, 14);
  ctx.fillStyle = s.hasCleared ? "#84cc16" : "#facc15";
  ctx.fillRect(
    SHOULDER_W + 14,
    12,
    Math.round((CANVAS_W - SHOULDER_W * 2 - 28) * pct),
    10,
  );

  if (s.bannerTimer > 0 && s.phase === "playing") {
    ctx.fillStyle = "rgba(9, 13, 26, 0.88)";
    ctx.fillRect(60, 34, CANVAS_W - 120, 26);
    ctx.strokeStyle = s.hasCleared ? "#84cc16" : "#22d3ee";
    ctx.lineWidth = 2;
    ctx.strokeRect(60, 34, CANVAS_W - 120, 26);
    ctx.fillStyle = "#f8fafc";
    ctx.font = '9px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.fillText(s.bannerText, CANVAS_W / 2, 51);
  }
}

export function PixelRacerGame({ perks, audio, onReward }: GameProps) {
  const maxShields = Math.min(6, 3 + perks.bonusHp);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rewardedRef = useRef(false);
  const stateRef = useRef<RacerState>(createInitialRacer(maxShields, "ready"));

  const [hud, setHud] = useState<RacerHud>({
    phase: "ready",
    shields: maxShields,
    maxShields,
    score: 0,
    lap: 1,
    overtakes: 0,
    nitroActive: false,
    hasCleared: false,
  });

  const syncHud = useCallback((s: RacerState) => {
    setHud({
      phase: s.phase,
      shields: s.shields,
      maxShields: s.maxShields,
      score: Math.floor(s.score),
      lap: Math.floor(s.score / 500) + 1,
      overtakes: s.overtakes,
      nitroActive: s.nitroTimer > 0,
      hasCleared: s.hasCleared,
    });
  }, []);

  const finishRun = useCallback(
    (s: RacerState) => {
      if (rewardedRef.current) return;
      rewardedRef.current = true;
      s.phase = "ended";
      const finalScore = Math.floor(s.score);
      if (s.hasCleared) {
        audio.play("success");
      } else {
        audio.play("error");
      }
      syncHud(s);
      const xp = finalScore > 0 ? Math.min(100, 6 + Math.floor(finalScore / 45)) : 0;
      const gold = finalScore > 0 ? Math.min(50, 2 + Math.floor(finalScore / 100)) : 0;
      onReward({
        gameId: "racer",
        score: finalScore,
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
      const freshShields = Math.min(6, 3 + perks.bonusHp);
      const fresh = createInitialRacer(freshShields, autoPlay ? "playing" : "ready");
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
        if (s.spinTimer > 0) s.spinTimer = Math.max(0, s.spinTimer - dt);

        const hadNitro = s.nitroTimer > 0;
        if (s.nitroTimer > 0) s.nitroTimer = Math.max(0, s.nitroTimer - dt);
        let hudDirty = hadNitro !== (s.nitroTimer > 0);

        const baseFactor = 1 + Math.min(1.1, s.elapsed * 0.022);
        const nitroMult = s.nitroTimer > 0 ? 1.7 : 1;
        const roadSpeed = 215 * baseFactor * nitroMult;
        const prevLap = Math.floor(s.score / 500) + 1;

        s.scrollOffset += roadSpeed * dt;
        s.score += (42 * baseFactor * (s.nitroTimer > 0 ? 1.9 : 1)) * dt;

        const nextLap = Math.floor(s.score / 500) + 1;
        if (nextLap > prevLap && nextLap <= 3) {
          s.bannerText = `LAP ${nextLap}/3!`;
          s.bannerTimer = 1.4;
          audio.play("levelup");
          hudDirty = true;
        }

        if (!s.hasCleared && s.score >= CLEAR_SCORE) {
          s.hasCleared = true;
          s.bannerText = "3 LAPS CLEARED! ENDLESS PRIX";
          s.bannerTimer = 2.6;
          audio.play("success");
          hudDirty = true;
        }

        // Smooth lane X steering
        const targetX = laneCenterX(s.lane);
        s.px += (targetX - s.px) * Math.min(1, dt * 16);

        // Fair wave spawner
        s.spawnTimer -= dt;
        if (s.spawnTimer <= 0) {
          s.spawnTimer = Math.max(0.42, (0.92 - s.elapsed * 0.01) / nitroMult);
          const lanes = [0, 1, 2];
          for (let i = lanes.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = lanes[i];
            lanes[i] = lanes[j];
            lanes[j] = tmp;
          }
          const hazardCount = Math.random() < 0.45 ? 2 : 1;
          for (let i = 0; i < hazardCount; i += 1) {
            const lane = lanes[i];
            const roll = Math.random();
            const kind: RoadEntity["kind"] =
              roll < 0.36 ? "rival" : roll < 0.7 ? "barrier" : "oil";
            s.entities.push({
              id: s.nextId++,
              kind,
              lane,
              x: laneCenterX(lane),
              y: -30 - i * 16,
              speedMult: kind === "rival" ? 0.72 : 1,
              overtaken: false,
            });
          }
          if (Math.random() < 0.28) {
            const safeLane = lanes[hazardCount];
            s.entities.push({
              id: s.nextId++,
              kind: "nitro",
              lane: safeLane,
              x: laneCenterX(safeLane),
              y: -32,
              speedMult: 1,
              overtaken: false,
            });
          }
        }

        // Update road entities & check collisions/overtakes
        for (let i = s.entities.length - 1; i >= 0; i -= 1) {
          const e = s.entities[i];
          e.y += roadSpeed * e.speedMult * dt;

          // Check clean rival overtake
          if (e.kind === "rival" && !e.overtaken && e.y > PLAYER_Y + 38) {
            e.overtaken = true;
            const bonus = 75 + perks.damageReduction * 15;
            s.score += bonus;
            s.overtakes += 1;
            audio.play("coin");
            s.popups.push({
              x: s.px,
              y: PLAYER_Y - 34,
              text: `OVERTAKE +${bonus}`,
              color: "#84cc16",
              life: 0.75,
            });
            hudDirty = true;
          }

          if (e.y > CANVAS_H + 44) {
            s.entities.splice(i, 1);
            continue;
          }

          const hitX = Math.abs(e.x - s.px) < 28;
          const hitY = Math.abs(e.y - PLAYER_Y) < (e.kind === "rival" ? 36 : 24);
          if (hitX && hitY) {
            if (e.kind === "nitro") {
              s.entities.splice(i, 1);
              s.nitroTimer = 3.2 + perks.damageReduction * 0.4;
              s.nitros += 1;
              s.score += 60;
              audio.play("boost");
              spawnRacerParticles(s.particles, e.x, e.y, "#facc15", 10);
              s.popups.push({
                x: s.px,
                y: PLAYER_Y - 34,
                text: "NITRO BOOST!",
                color: "#facc15",
                life: 0.8,
              });
              hudDirty = true;
            } else if (s.nitroTimer > 0) {
              // Smash obstacle invulnerably during Nitro
              s.entities.splice(i, 1);
              s.score += 40;
              audio.play("explosion");
              spawnRacerParticles(s.particles, e.x, e.y, "#f97316", 9);
              hudDirty = true;
            } else if (s.invulnTimer <= 0) {
              s.entities.splice(i, 1);
              s.shields = Math.max(0, s.shields - 1);
              s.invulnTimer = 1.0;
              if (e.kind === "oil") s.spinTimer = 0.55;
              audio.play("hit");
              spawnRacerParticles(s.particles, s.px, PLAYER_Y, "#ef4444", 10);
              hudDirty = true;
              if (s.shields <= 0) {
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

        for (let i = s.popups.length - 1; i >= 0; i -= 1) {
          const pop = s.popups[i];
          pop.y -= 32 * dt;
          pop.life -= dt;
          if (pop.life <= 0) s.popups.splice(i, 1);
        }

        if ((hudDirty || hudAccumulator >= 0.1) && stateRef.current.phase === "playing") {
          hudAccumulator = 0;
          syncHud(stateRef.current);
        }
      }

      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) drawRacer(ctx, stateRef.current);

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
    const lane = Math.max(0, Math.min(2, Math.floor((x - SHOULDER_W) / LANE_W)));
    setLane(lane);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 border-4 border-foreground/30 bg-background/90 p-3 sm:grid-cols-2 sm:items-center">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-heading text-xs">
            <span className="text-cyan-400">
              SHIELDS {hud.shields}/{hud.maxShields}
            </span>
            <span className="text-accent">
              LAP {hud.lap}{hud.hasCleared ? " (ENDLESS)" : "/3"}
            </span>
          </div>
          <HealthBar
            value={hud.shields}
            max={hud.maxShields}
            variant="retro"
            className="h-4"
            progressBg="bg-cyan-400"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          {hud.nitroActive && (
            <Badge className="gap-1 bg-yellow-500 text-black border-yellow-300 text-[10px]">
              <Zap className="size-3" /> NITRO!
            </Badge>
          )}
          <Badge className="bg-secondary/20 border-secondary text-secondary text-[10px]">
            PASSES {hud.overtakes}
          </Badge>
          <Badge className="bg-primary/20 border-primary text-primary text-[10px]">
            SCORE {hud.score}/{CLEAR_SCORE}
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
          aria-label="Pixel Racer canvas"
          className="pixelated block w-full aspect-[6/5] cursor-pointer border-4 border-foreground bg-[#090d1a] select-none touch-none"
        />

        {hud.phase === "ready" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/85 p-5 text-center">
            <p className="font-heading text-base text-accent sm:text-lg">
              PIXEL RACER GRAND PRIX
            </p>
            <p className="max-w-md font-body text-lg text-foreground/90">
              Dodge barriers &amp; oil slicks, grab ⚡ Nitro for turbo armor, and
              overtake rival cars. Score 1,500 (3 Laps) to clear &amp; unlock endless!
            </p>
            <Button type="button" onClick={() => restartGame(true)}>
              <Play className="size-4" /> START RACE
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
              <Car className="size-10 text-destructive" />
            )}
            <p
              className={
                hud.hasCleared
                  ? "font-heading text-lg text-accent"
                  : "font-heading text-lg text-destructive"
              }
            >
              {hud.hasCleared ? "GRAND PRIX CLEARED!" : "SHIELDS DEPLETED"}
            </p>
            <p className="font-body text-xl text-foreground">
              Score: {hud.score} • Lap {hud.lap} • Overtakes: {hud.overtakes}
            </p>
            <Button type="button" onClick={() => restartGame(true)}>
              <RotateCcw className="size-4" /> RACE AGAIN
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
            aria-label="Steer left lane"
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
            aria-label="Steer right lane"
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

export default PixelRacerGame;
