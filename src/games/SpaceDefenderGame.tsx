import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Crosshair,
  Play,
  Rocket,
  RotateCcw,
  Shield,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import { HealthBar } from "@/components/ui/8bit/health-bar";
import type { GameProps } from "@/lib/arcadeTypes";
import { shouldIgnoreKeyEvent, useGameKeys } from "@/lib/useGameKeys";

const CANVAS_W = 480;
const CANVAS_H = 360;
const SHIP_Y = 324;
const SHIP_SPEED = 245;
const CLEAR_WAVE = 5;

type Phase = "ready" | "playing" | "paused" | "ended";

interface Alien {
  x: number;
  y: number;
  w: number;
  h: number;
  row: number;
  col: number;
  hp: number;
  maxHp: number;
  scoreValue: number;
}

interface Bullet {
  x: number;
  y: number;
  vy: number;
  fromPlayer: boolean;
}

interface BunkerBrick {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
}

interface Ufo {
  x: number;
  y: number;
  vx: number;
}

interface Star {
  x: number;
  y: number;
  speed: number;
  size: number;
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

interface SpaceState {
  phase: Phase;
  shipX: number;
  shields: number;
  maxShields: number;
  armor: number;
  wave: number;
  score: number;
  kills: number;
  hasCleared: boolean;
  fireCooldown: number;
  dualTimer: number;
  invulnTimer: number;
  waveDelayTimer: number;
  alienDir: 1 | -1;
  alienShootTimer: number;
  ufoTimer: number;
  ufo: Ufo | null;
  aliens: Alien[];
  bullets: Bullet[];
  bunkers: BunkerBrick[];
  stars: Star[];
  particles: Particle[];
  elapsed: number;
  bannerText: string;
  bannerTimer: number;
}

interface SpaceHud {
  phase: Phase;
  shields: number;
  maxShields: number;
  armor: number;
  wave: number;
  score: number;
  hasCleared: boolean;
  dualLaser: boolean;
}

function createStars(): Star[] {
  const stars: Star[] = [];
  for (let i = 0; i < 42; i += 1) {
    stars.push({
      x: (i * 73) % CANVAS_W,
      y: (i * 137) % CANVAS_H,
      speed: 14 + (i % 4) * 12,
      size: i % 5 === 0 ? 3 : 2,
    });
  }
  return stars;
}

function createBunkers(): BunkerBrick[] {
  const bricks: BunkerBrick[] = [];
  const centers = [105, 240, 375];
  for (const cx of centers) {
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        if (r === 1 && (c === 1 || c === 2)) continue;
        bricks.push({
          x: cx - 20 + c * 10,
          y: 274 + r * 8,
          w: 10,
          h: 8,
          hp: 2,
        });
      }
    }
  }
  return bricks;
}

function createAlienWave(wave: number): Alien[] {
  const rows = wave >= 3 ? 4 : 3;
  const cols = wave >= 4 ? 8 : 7;
  const spacingX = 44;
  const spacingY = 30;
  const startX = (CANVAS_W - (cols - 1) * spacingX) / 2;
  const aliens: Alien[] = [];

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const armored = r === 0 && wave >= 3;
      aliens.push({
        x: startX + c * spacingX,
        y: 56 + r * spacingY,
        w: 24,
        h: 18,
        row: r,
        col: c,
        hp: armored ? 2 : 1,
        maxHp: armored ? 2 : 1,
        scoreValue: (rows - r) * 20 + (armored ? 25 : 0),
      });
    }
  }
  return aliens;
}

function createInitialSpace(maxShields: number, armor: number, phase: Phase): SpaceState {
  return {
    phase,
    shipX: CANVAS_W / 2,
    shields: maxShields,
    maxShields,
    armor,
    wave: 1,
    score: 0,
    kills: 0,
    hasCleared: false,
    fireCooldown: 0,
    dualTimer: 0,
    invulnTimer: 0,
    waveDelayTimer: 0,
    alienDir: 1,
    alienShootTimer: 1.1,
    ufoTimer: 9,
    ufo: null,
    aliens: createAlienWave(1),
    bullets: [],
    bunkers: createBunkers(),
    stars: createStars(),
    particles: [],
    elapsed: 0,
    bannerText: "WAVE 1 INCOMING",
    bannerTimer: 1.8,
  };
}

function spawnSpaceParticles(
  list: Particle[],
  x: number,
  y: number,
  color: string,
  count: number,
) {
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 45 + Math.random() * 100;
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

function drawSpace(ctx: CanvasRenderingContext2D, s: SpaceState) {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#060919";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Starfield
  for (const star of s.stars) {
    ctx.fillStyle = star.size > 2 ? "#bae6fd" : "#64748b";
    ctx.fillRect(Math.round(star.x), Math.round(star.y), star.size, star.size);
  }

  // Defense line
  ctx.fillStyle = "rgba(56, 189, 248, 0.28)";
  ctx.fillRect(0, 304, CANVAS_W, 2);

  // Bunkers
  for (const brick of s.bunkers) {
    ctx.fillStyle = brick.hp > 1 ? "#84cc16" : "#eab308";
    ctx.fillRect(brick.x, brick.y, brick.w - 1, brick.h - 1);
  }

  // UFO
  if (s.ufo) {
    const ux = Math.round(s.ufo.x);
    const uy = Math.round(s.ufo.y);
    ctx.fillStyle = "#ec4899";
    ctx.fillRect(ux - 16, uy - 5, 32, 10);
    ctx.fillStyle = "#fbcfe8";
    ctx.fillRect(ux - 8, uy - 10, 16, 6);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(ux - 10, uy - 2, 4, 4);
    ctx.fillRect(ux - 2, uy - 2, 4, 4);
    ctx.fillRect(ux + 6, uy - 2, 4, 4);
  }

  // Aliens
  const frame = Math.floor(s.elapsed * 3) % 2;
  for (const a of s.aliens) {
    const ax = Math.round(a.x);
    const ay = Math.round(a.y);
    const color =
      a.hp > 1
        ? "#facc15"
        : a.row === 0
          ? "#f43f5e"
          : a.row === 1
            ? "#fb923c"
            : "#38bdf8";
    ctx.fillStyle = color;
    ctx.fillRect(ax - 10, ay - 7, 20, 12);
    ctx.fillRect(ax - 13 + frame * 2, ay - 2, 4, 7);
    ctx.fillRect(ax + 9 - frame * 2, ay - 2, 4, 7);
    ctx.fillRect(ax - 7, ay + 5, 4, 4);
    ctx.fillRect(ax + 3, ay + 5, 4, 4);
    ctx.fillStyle = "#060919";
    ctx.fillRect(ax - 6, ay - 4, 4, 4);
    ctx.fillRect(ax + 2, ay - 4, 4, 4);
  }

  // Bullets
  for (const b of s.bullets) {
    const bx = Math.round(b.x);
    const by = Math.round(b.y);
    ctx.fillStyle = b.fromPlayer ? "#38bdf8" : "#f97316";
    ctx.fillRect(bx - 2, by - 6, 4, 12);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(bx - 1, by - 4, 2, 8);
  }

  // Player Ship
  const blink = s.invulnTimer > 0 && Math.floor(s.invulnTimer * 16) % 2 === 0;
  if (!blink) {
    const sx = Math.round(s.shipX);
    const sy = SHIP_Y;
    ctx.fillStyle = s.dualTimer > 0 ? "#facc15" : "#38bdf8";
    ctx.fillRect(sx - 14, sy + 2, 28, 10);
    ctx.fillRect(sx - 8, sy - 6, 16, 8);
    ctx.fillRect(sx - 3, sy - 13, 6, 8);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(sx - 14, sy + 6, 5, 6);
    ctx.fillRect(sx + 9, sy + 6, 5, 6);
    if (s.armor > 0) {
      ctx.strokeStyle = "#84cc16";
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 18, sy - 15, 36, 30);
    }
  }

  // Particles
  for (const p of s.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }

  if (s.bannerTimer > 0 && s.phase === "playing") {
    ctx.fillStyle = "rgba(6, 9, 25, 0.88)";
    ctx.fillRect(68, 12, CANVAS_W - 136, 26);
    ctx.strokeStyle = s.hasCleared ? "#84cc16" : "#38bdf8";
    ctx.lineWidth = 2;
    ctx.strokeRect(68, 12, CANVAS_W - 136, 26);
    ctx.fillStyle = "#f8fafc";
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.fillText(s.bannerText, CANVAS_W / 2, 30);
  }
}

export function SpaceDefenderGame({ perks, audio, onReward }: GameProps) {
  const maxShields = 3 + perks.bonusHp;
  const startingArmor = perks.damageReduction;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const heldInputsRef = useRef<Set<"left" | "right" | "fire">>(new Set());
  const rewardedRef = useRef(false);
  const stateRef = useRef<SpaceState>(
    createInitialSpace(maxShields, startingArmor, "ready"),
  );

  const [hud, setHud] = useState<SpaceHud>({
    phase: "ready",
    shields: maxShields,
    maxShields,
    armor: startingArmor,
    wave: 1,
    score: 0,
    hasCleared: false,
    dualLaser: false,
  });

  const syncHud = useCallback((s: SpaceState) => {
    setHud({
      phase: s.phase,
      shields: s.shields,
      maxShields: s.maxShields,
      armor: s.armor,
      wave: s.wave,
      score: s.score,
      hasCleared: s.hasCleared,
      dualLaser: s.dualTimer > 0,
    });
  }, []);

  const finishRun = useCallback(
    (s: SpaceState) => {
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
        ? Math.min(110, 8 + (s.wave - 1) * 8 + Math.floor(s.score / 150))
        : 0;
      const gold = s.score > 0
        ? Math.min(55, 2 + (s.wave - 1) * 4 + Math.floor(s.score / 300))
        : 0;
      onReward({
        gameId: "space",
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
      heldInputsRef.current.clear();
      const freshShields = 3 + perks.bonusHp;
      const fresh = createInitialSpace(
        freshShields,
        perks.damageReduction,
        autoPlay ? "playing" : "ready",
      );
      stateRef.current = fresh;
      if (autoPlay) audio.play("click");
      syncHud(fresh);
    },
    [audio, perks.bonusHp, perks.damageReduction, syncHud],
  );

  const fireLaser = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === "ready") {
      s.phase = "playing";
      audio.play("click");
      syncHud(s);
      return;
    }
    if (s.phase !== "playing" || s.fireCooldown > 0) return;
    const playerBullets = s.bullets.filter((b) => b.fromPlayer).length;
    const cap = s.dualTimer > 0 ? 6 : 3;
    if (playerBullets >= cap) return;

    s.fireCooldown = 0.22;
    if (s.dualTimer > 0) {
      s.bullets.push(
        { x: s.shipX - 9, y: SHIP_Y - 12, vy: -390, fromPlayer: true },
        { x: s.shipX + 9, y: SHIP_Y - 12, vy: -390, fromPlayer: true },
      );
    } else {
      s.bullets.push({ x: s.shipX, y: SHIP_Y - 14, vy: -380, fromPlayer: true });
    }
    audio.play("shoot");
  }, [audio, syncHud]);

  useGameKeys(
    (event) => {
      const key = event.key.toLowerCase();
      if (key === "arrowleft" || key === "a") {
        event.preventDefault();
        const s = stateRef.current;
        if (s.phase === "ready") {
          s.phase = "playing";
          syncHud(s);
        }
        if (s.phase === "playing") heldInputsRef.current.add("left");
        return;
      }
      if (key === "arrowright" || key === "d") {
        event.preventDefault();
        const s = stateRef.current;
        if (s.phase === "ready") {
          s.phase = "playing";
          syncHud(s);
        }
        if (s.phase === "playing") heldInputsRef.current.add("right");
        return;
      }
      if (event.key === " " || key === "w" || key === "arrowup") {
        event.preventDefault();
        if (stateRef.current.phase === "ended") {
          restartGame(true);
        } else {
          heldInputsRef.current.add("fire");
          fireLaser();
        }
        return;
      }
      if (
        event.key === "Enter" &&
        (stateRef.current.phase === "ready" || stateRef.current.phase === "ended")
      ) {
        event.preventDefault();
        restartGame(true);
      }
    },
    true,
  );

  useEffect(() => {
    const onKeyUp = (event: KeyboardEvent) => {
      if (shouldIgnoreKeyEvent(event.target)) return;
      const key = event.key.toLowerCase();
      if (key === "arrowleft" || key === "a") heldInputsRef.current.delete("left");
      if (key === "arrowright" || key === "d") heldInputsRef.current.delete("right");
      if (event.key === " " || key === "w" || key === "arrowup") {
        heldInputsRef.current.delete("fire");
      }
    };
    const clearInputs = () => heldInputsRef.current.clear();
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearInputs);
    return () => {
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearInputs);
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    let lastTime = 0;

    const onVisibility = () => {
      heldInputsRef.current.clear();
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

      // Always twinkle stars slightly when not hidden
      if (!document.hidden) {
        for (const star of s.stars) {
          star.y += star.speed * dt;
          if (star.y > CANVAS_H) {
            star.y = 0;
            star.x = (star.x + 67) % CANVAS_W;
          }
        }
      }

      if (s.phase === "playing" && !document.hidden) {
        s.elapsed += dt;
        if (s.bannerTimer > 0) s.bannerTimer = Math.max(0, s.bannerTimer - dt);
        if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - dt);
        if (s.fireCooldown > 0) s.fireCooldown = Math.max(0, s.fireCooldown - dt);

        const hadDual = s.dualTimer > 0;
        if (s.dualTimer > 0) s.dualTimer = Math.max(0, s.dualTimer - dt);
        let hudDirty = hadDual !== (s.dualTimer > 0);

        // Ship movement
        let mx = 0;
        if (heldInputsRef.current.has("left")) mx -= 1;
        if (heldInputsRef.current.has("right")) mx += 1;
        if (mx !== 0) {
          s.shipX = Math.max(22, Math.min(CANVAS_W - 22, s.shipX + mx * SHIP_SPEED * dt));
        }

        if (heldInputsRef.current.has("fire") && s.fireCooldown <= 0) {
          fireLaser();
        }

        // UFO spawn & movement
        if (!s.ufo) {
          s.ufoTimer -= dt;
          if (s.ufoTimer <= 0) {
            s.ufoTimer = 14 + Math.random() * 6;
            const fromLeft = Math.random() < 0.5;
            s.ufo = {
              x: fromLeft ? -20 : CANVAS_W + 20,
              y: 26,
              vx: fromLeft ? 110 : -110,
            };
          }
        } else {
          s.ufo.x += s.ufo.vx * dt;
          if (s.ufo.x < -36 || s.ufo.x > CANVAS_W + 36) {
            s.ufo = null;
          }
        }

        // Alien formation march
        if (s.aliens.length > 0) {
          const remainingRatio = Math.max(0.22, s.aliens.length / 28);
          const marchSpeed = (34 + s.wave * 7) / Math.sqrt(remainingRatio);
          let hitEdge = false;
          for (const alien of s.aliens) {
            alien.x += s.alienDir * marchSpeed * dt;
            if (
              (s.alienDir === 1 && alien.x >= CANVAS_W - 22) ||
              (s.alienDir === -1 && alien.x <= 22)
            ) {
              hitEdge = true;
            }
          }
          if (hitEdge) {
            s.alienDir = s.alienDir === 1 ? -1 : 1;
            for (const alien of s.aliens) {
              alien.y += 14;
              if (alien.y >= 296) {
                s.shields = 0;
                audio.play("explosion");
                finishRun(s);
                break;
              }
            }
          }

          // Enemy shooting
          if (s.phase === "playing") {
            s.alienShootTimer -= dt;
            if (s.alienShootTimer <= 0) {
              s.alienShootTimer = Math.max(0.45, 1.35 - s.wave * 0.12);
              const shooter = s.aliens[Math.floor(Math.random() * s.aliens.length)];
              s.bullets.push({
                x: shooter.x,
                y: shooter.y + 10,
                vy: 175 + Math.min(95, s.wave * 12),
                fromPlayer: false,
              });
            }
          }
        }

        // Bullets update & collisions
        if (s.phase === "playing") {
          for (let i = s.bullets.length - 1; i >= 0; i -= 1) {
            const b = s.bullets[i];
            b.y += b.vy * dt;
            if (b.y < -12 || b.y > CANVAS_H + 12) {
              s.bullets.splice(i, 1);
              continue;
            }

            // Bunker collision
            let consumed = false;
            for (let k = s.bunkers.length - 1; k >= 0; k -= 1) {
              const brick = s.bunkers[k];
              if (
                b.x >= brick.x &&
                b.x <= brick.x + brick.w &&
                b.y >= brick.y &&
                b.y <= brick.y + brick.h
              ) {
                brick.hp -= 1;
                if (brick.hp <= 0) s.bunkers.splice(k, 1);
                s.bullets.splice(i, 1);
                consumed = true;
                break;
              }
            }
            if (consumed) continue;

            if (b.fromPlayer) {
              // Check UFO hit
              if (
                s.ufo &&
                Math.abs(b.x - s.ufo.x) < 18 &&
                Math.abs(b.y - s.ufo.y) < 12
              ) {
                s.bullets.splice(i, 1);
                s.score += 150;
                s.dualTimer = 6.0;
                s.bannerText = "UFO HIT! DUAL LASER!";
                s.bannerTimer = 1.6;
                audio.play("collect");
                spawnSpaceParticles(s.particles, s.ufo.x, s.ufo.y, "#ec4899", 12);
                s.ufo = null;
                hudDirty = true;
                continue;
              }

              // Check alien hit
              for (let j = s.aliens.length - 1; j >= 0; j -= 1) {
                const a = s.aliens[j];
                if (Math.abs(b.x - a.x) < 14 && Math.abs(b.y - a.y) < 11) {
                  s.bullets.splice(i, 1);
                  a.hp -= 1;
                  if (a.hp <= 0) {
                    s.aliens.splice(j, 1);
                    s.kills += 1;
                    s.score += a.scoreValue;
                    audio.play("explosion");
                    spawnSpaceParticles(s.particles, a.x, a.y, "#facc15", 8);
                  } else {
                    audio.play("hit");
                    spawnSpaceParticles(s.particles, a.x, a.y, "#ffffff", 4);
                  }
                  hudDirty = true;
                  break;
                }
              }
            } else if (
              s.invulnTimer <= 0 &&
              Math.abs(b.x - s.shipX) < 15 &&
              Math.abs(b.y - SHIP_Y) < 12
            ) {
              s.bullets.splice(i, 1);
              s.invulnTimer = 0.85;
              if (s.armor > 0) {
                s.armor -= 1;
                audio.play("click");
                spawnSpaceParticles(s.particles, s.shipX, SHIP_Y, "#84cc16", 7);
              } else {
                s.shields = Math.max(0, s.shields - 1);
                audio.play("hit");
                spawnSpaceParticles(s.particles, s.shipX, SHIP_Y, "#ef4444", 10);
              }
              hudDirty = true;
              if (s.shields <= 0) {
                finishRun(s);
                break;
              }
            }
          }
        }

        // Wave clear check
        if (s.phase === "playing" && s.aliens.length === 0) {
          if (s.waveDelayTimer <= 0) {
            s.waveDelayTimer = 1.3;
            s.score += s.wave * 100;
            if (s.wave >= CLEAR_WAVE && !s.hasCleared) {
              s.hasCleared = true;
              s.bannerText = "WAVE 5 CLEARED! ENDLESS GALAXY";
              s.bannerTimer = 2.6;
              audio.play("success");
            } else {
              s.bannerText = `WAVE ${s.wave} CLEARED!`;
              s.bannerTimer = 1.3;
              audio.play("levelup");
            }
            hudDirty = true;
          } else {
            s.waveDelayTimer -= dt;
            if (s.waveDelayTimer <= 0) {
              s.wave += 1;
              s.alienDir = 1;
              s.bullets = [];
              s.aliens = createAlienWave(s.wave);
              s.bannerText = `WAVE ${s.wave}${s.hasCleared ? " (ENDLESS)" : ""}`;
              s.bannerTimer = 1.6;
              hudDirty = true;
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

        if (hudDirty && stateRef.current.phase === "playing") {
          syncHud(stateRef.current);
        }
      }

      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) drawSpace(ctx, stateRef.current);

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [audio, finishRun, fireLaser, syncHud]);

  const startSteer = useCallback(
    (dir: "left" | "right") => {
      const s = stateRef.current;
      if (s.phase === "ready") {
        s.phase = "playing";
        syncHud(s);
      }
      if (s.phase === "playing") heldInputsRef.current.add(dir);
    },
    [syncHud],
  );

  const stopSteer = useCallback((dir: "left" | "right") => {
    heldInputsRef.current.delete(dir);
  }, []);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 border-4 border-foreground/30 bg-background/90 p-3 sm:grid-cols-2 sm:items-center">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-heading text-xs">
            <span className="text-cyan-400">
              SHIELDS {hud.shields}/{hud.maxShields}
            </span>
            <span className="text-secondary">
              WAVE {hud.wave}{hud.hasCleared ? " (ENDLESS)" : `/${CLEAR_WAVE}`}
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
          {hud.armor > 0 && (
            <Badge className="gap-1 bg-accent/20 border-accent text-accent text-[10px]">
              <Shield className="size-3" /> ARMOR {hud.armor}
            </Badge>
          )}
          {hud.dualLaser && (
            <Badge className="bg-yellow-500/20 border-yellow-400 text-yellow-300 text-[10px]">
              DUAL LASER
            </Badge>
          )}
          <Badge className="bg-primary/20 border-primary text-primary text-[10px]">
            SCORE {hud.score}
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
          onClick={fireLaser}
          aria-label="Space Defender canvas"
          className="pixelated block w-full aspect-[4/3] cursor-crosshair border-4 border-foreground bg-[#060919] select-none touch-none"
        />

        {hud.phase === "ready" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/85 p-5 text-center">
            <p className="font-heading text-base text-secondary sm:text-lg">
              SPACE DEFENDER
            </p>
            <p className="max-w-md font-body text-lg text-foreground/90">
              Steer with A/D or Arrows and blast marching alien fleets with Space.
              Clear Wave 5 to win &amp; unlock endless galaxy defense!
            </p>
            <Button type="button" onClick={() => restartGame(true)}>
              <Play className="size-4" /> LAUNCH SHIP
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
              <Rocket className="size-10 text-destructive" />
            )}
            <p
              className={
                hud.hasCleared
                  ? "font-heading text-lg text-accent"
                  : "font-heading text-lg text-destructive"
              }
            >
              {hud.hasCleared ? "SECTOR DEFENDED!" : "SHIELDS BREACHED"}
            </p>
            <p className="font-body text-xl text-foreground">
              Score: {hud.score} • Wave {hud.wave}
            </p>
            <Button type="button" onClick={() => restartGame(true)}>
              <RotateCcw className="size-4" /> PLAY AGAIN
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
            aria-label="Steer left"
            onPointerDown={(e) => {
              e.preventDefault();
              startSteer("left");
            }}
            onPointerUp={() => stopSteer("left")}
            onPointerLeave={() => stopSteer("left")}
            onPointerCancel={() => stopSteer("left")}
          >
            <ArrowLeft className="size-4" /> LEFT
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-12 px-4 touch-none select-none"
            aria-label="Steer right"
            onPointerDown={(e) => {
              e.preventDefault();
              startSteer("right");
            }}
            onPointerUp={() => stopSteer("right")}
            onPointerLeave={() => stopSteer("right")}
            onPointerCancel={() => stopSteer("right")}
          >
            RIGHT <ArrowRight className="size-4" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="default"
            className="min-h-12 px-5 touch-none select-none"
            onPointerDown={(e) => {
              e.preventDefault();
              if (stateRef.current.phase === "ready") {
                stateRef.current.phase = "playing";
                syncHud(stateRef.current);
              }
              heldInputsRef.current.add("fire");
              fireLaser();
            }}
            onPointerUp={() => heldInputsRef.current.delete("fire")}
            onPointerLeave={() => heldInputsRef.current.delete("fire")}
            onPointerCancel={() => heldInputsRef.current.delete("fire")}
          >
            <Crosshair className="size-4" /> FIRE (SPACE)
          </Button>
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
        </div>
      </div>
    </div>
  );
}

export default SpaceDefenderGame;
