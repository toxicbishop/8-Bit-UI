import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Play,
  RotateCcw,
  Swords,
  Trophy,
  Wind,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import { HealthBar } from "@/components/ui/8bit/health-bar";
import type { GameProps } from "@/lib/arcadeTypes";
import { shouldIgnoreKeyEvent, useGameKeys } from "@/lib/useGameKeys";

const CANVAS_W = 512;
const CANVAS_H = 384;
const WALL = 26;
const PLAYER_SPEED = 178;
const DASH_SPEED = 460;
const DASH_DURATION = 0.16;
const DASH_COOLDOWN = 1.2;
const SLASH_DURATION = 0.16;
const SLASH_COOLDOWN = 0.24;
const SLASH_REACH = 52;
const CLEAR_WAVE = 5;

type Dir = "up" | "down" | "left" | "right";
type Phase = "ready" | "playing" | "paused" | "ended";

interface ArenaEnemy {
  id: number;
  kind: "goblin" | "brute" | "imp";
  x: number;
  y: number;
  vx: number;
  vy: number;
  knockVx: number;
  knockVy: number;
  hp: number;
  maxHp: number;
  damage: number;
  speed: number;
  spawnTimer: number;
  hitFlash: number;
  shootTimer: number;
  scoreValue: number;
}

interface EnemyBolt {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
}

interface HeartDrop {
  x: number;
  y: number;
  ttl: number;
}

interface Afterimage {
  x: number;
  y: number;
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

interface ArenaState {
  phase: Phase;
  px: number;
  py: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  wave: number;
  score: number;
  kills: number;
  hasCleared: boolean;
  slashTimer: number;
  slashCooldown: number;
  slashAngle: number;
  slashHitIds: Set<number>;
  dashTimer: number;
  dashCooldown: number;
  dashDx: number;
  dashDy: number;
  invulnTimer: number;
  waveDelayTimer: number;
  nextEnemyId: number;
  enemies: ArenaEnemy[];
  bolts: EnemyBolt[];
  hearts: HeartDrop[];
  afterimages: Afterimage[];
  particles: Particle[];
  elapsed: number;
  bannerText: string;
  bannerTimer: number;
}

interface ArenaHud {
  phase: Phase;
  hp: number;
  maxHp: number;
  wave: number;
  score: number;
  kills: number;
  hasCleared: boolean;
  dashReady: boolean;
  bannerText: string;
}

function clampToArena(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function angleDiff(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

function spawnWaveEnemies(wave: number, startId: number, px: number, py: number): {
  enemies: ArenaEnemy[];
  nextId: number;
} {
  const goblins = Math.min(12, 4 + wave);
  const brutes = wave >= 2 ? Math.min(6, Math.floor(wave / 2) + (wave >= 5 ? 1 : 0)) : 0;
  const imps = wave >= 3 ? Math.min(6, Math.floor((wave - 1) / 2)) : 0;

  const list: ArenaEnemy[] = [];
  let id = startId;

  const pickEdgeSpot = (idx: number, total: number) => {
    const angle = (Math.PI * 2 * idx) / Math.max(1, total) + wave * 0.4;
    let sx = CANVAS_W / 2 + Math.cos(angle) * (CANVAS_W * 0.38);
    let sy = CANVAS_H / 2 + Math.sin(angle) * (CANVAS_H * 0.36);
    if (Math.hypot(sx - px, sy - py) < 110) {
      sx = CANVAS_W - sx;
      sy = CANVAS_H - sy;
    }
    return {
      x: clampToArena(sx, WALL + 20, CANVAS_W - WALL - 20),
      y: clampToArena(sy, WALL + 20, CANVAS_H - WALL - 20),
    };
  };

  const total = goblins + brutes + imps;
  let slot = 0;

  for (let i = 0; i < goblins; i += 1) {
    const pos = pickEdgeSpot(slot++, total);
    list.push({
      id: id++,
      kind: "goblin",
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      knockVx: 0,
      knockVy: 0,
      hp: 1,
      maxHp: 1,
      damage: 1,
      speed: 74 + Math.min(35, wave * 4),
      spawnTimer: 0.75,
      hitFlash: 0,
      shootTimer: 0,
      scoreValue: 40,
    });
  }

  for (let i = 0; i < brutes; i += 1) {
    const pos = pickEdgeSpot(slot++, total);
    list.push({
      id: id++,
      kind: "brute",
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      knockVx: 0,
      knockVy: 0,
      hp: 3,
      maxHp: 3,
      damage: 2,
      speed: 52 + Math.min(24, wave * 2.5),
      spawnTimer: 0.9,
      hitFlash: 0,
      shootTimer: 0,
      scoreValue: 90,
    });
  }

  for (let i = 0; i < imps; i += 1) {
    const pos = pickEdgeSpot(slot++, total);
    list.push({
      id: id++,
      kind: "imp",
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      knockVx: 0,
      knockVy: 0,
      hp: 2,
      maxHp: 2,
      damage: 1,
      speed: 60 + Math.min(20, wave * 2),
      spawnTimer: 0.85,
      hitFlash: 0,
      shootTimer: 1.5 + (i % 3) * 0.45,
      scoreValue: 70,
    });
  }

  return { enemies: list, nextId: id };
}

function createInitialArena(maxHp: number, phase: Phase): ArenaState {
  const px = CANVAS_W / 2;
  const py = CANVAS_H / 2;
  const wave1 = spawnWaveEnemies(1, 1, px, py);
  return {
    phase,
    px,
    py,
    aimAngle: 0,
    hp: maxHp,
    maxHp,
    wave: 1,
    score: 0,
    kills: 0,
    hasCleared: false,
    slashTimer: 0,
    slashCooldown: 0,
    slashAngle: 0,
    slashHitIds: new Set<number>(),
    dashTimer: 0,
    dashCooldown: 0,
    dashDx: 1,
    dashDy: 0,
    invulnTimer: 0.5,
    waveDelayTimer: 0,
    nextEnemyId: wave1.nextId,
    enemies: wave1.enemies,
    bolts: [],
    hearts: [],
    afterimages: [],
    particles: [],
    elapsed: 0,
    bannerText: "WAVE 1 START",
    bannerTimer: 1.8,
  };
}

function spawnArenaParticles(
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
      life: 0.35 + Math.random() * 0.2,
      color,
      size: 3 + (i % 2),
    });
  }
}

function drawArena(ctx: CanvasRenderingContext2D, s: ArenaState) {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#111827";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Arena stone floor tiles
  for (let y = WALL; y < CANVAS_H - WALL; y += 32) {
    for (let x = WALL; x < CANVAS_W - WALL; x += 32) {
      const alt = ((x / 32 + y / 32) | 0) % 2 === 0;
      ctx.fillStyle = alt ? "#192136" : "#1d2740";
      ctx.fillRect(x, y, Math.min(32, CANVAS_W - WALL - x), Math.min(32, CANVAS_H - WALL - y));
    }
  }

  // Center arena ring emblem
  ctx.strokeStyle = "rgba(56, 189, 248, 0.16)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(CANVAS_W / 2, CANVAS_H / 2, 64, 0, Math.PI * 2);
  ctx.stroke();

  // Outer carved walls
  ctx.fillStyle = "#334155";
  ctx.fillRect(0, 0, CANVAS_W, WALL);
  ctx.fillRect(0, CANVAS_H - WALL, CANVAS_W, WALL);
  ctx.fillRect(0, 0, WALL, CANVAS_H);
  ctx.fillRect(CANVAS_W - WALL, 0, WALL, CANVAS_H);

  ctx.fillStyle = "#475569";
  ctx.fillRect(4, 4, CANVAS_W - 8, 6);
  ctx.fillRect(4, CANVAS_H - WALL + 4, CANVAS_W - 8, 6);

  // Corner torches
  const flicker = Math.sin(s.elapsed * 14) > 0 ? "#facc15" : "#f97316";
  const torches = [
    [WALL + 14, WALL + 14],
    [CANVAS_W - WALL - 14, WALL + 14],
    [WALL + 14, CANVAS_H - WALL - 14],
    [CANVAS_W - WALL - 14, CANVAS_H - WALL - 14],
  ];
  for (const [tx, ty] of torches) {
    ctx.fillStyle = "rgba(251, 146, 60, 0.14)";
    ctx.beginPath();
    ctx.arc(tx, ty, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#78350f";
    ctx.fillRect(tx - 4, ty - 2, 8, 8);
    ctx.fillStyle = flicker;
    ctx.fillRect(tx - 3, ty - 7, 6, 6);
  }

  // Heart drops
  for (const heart of s.hearts) {
    const bob = Math.round(Math.sin(s.elapsed * 6 + heart.x) * 2);
    const hx = Math.round(heart.x);
    const hy = Math.round(heart.y) + bob;
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(hx - 6, hy - 4, 5, 5);
    ctx.fillRect(hx + 1, hy - 4, 5, 5);
    ctx.fillRect(hx - 6, hy, 12, 4);
    ctx.fillRect(hx - 4, hy + 4, 8, 3);
    ctx.fillRect(hx - 2, hy + 7, 4, 2);
    ctx.fillStyle = "#fecaca";
    ctx.fillRect(hx - 4, hy - 3, 2, 2);
  }

  // Dash afterimages
  for (const img of s.afterimages) {
    ctx.fillStyle = `rgba(56, 189, 248, ${(img.life / 0.18) * 0.55})`;
    ctx.fillRect(Math.round(img.x) - 8, Math.round(img.y) - 8, 16, 16);
  }

  // Enemies
  for (const enemy of s.enemies) {
    const ex = Math.round(enemy.x);
    const ey = Math.round(enemy.y);
    if (enemy.spawnTimer > 0) {
      ctx.strokeStyle = enemy.kind === "brute" ? "#f97316" : "#a855f7";
      ctx.lineWidth = 2;
      const r = 8 + enemy.spawnTimer * 14;
      ctx.strokeRect(Math.round(ex - r), Math.round(ey - r), Math.round(r * 2), Math.round(r * 2));
      continue;
    }

    const flash = enemy.hitFlash > 0;
    if (enemy.kind === "goblin") {
      ctx.fillStyle = flash ? "#ffffff" : "#84cc16";
      ctx.fillRect(ex - 9, ey - 9, 18, 18);
      ctx.fillStyle = "#1a2e05";
      ctx.fillRect(ex - 5, ey - 4, 3, 3);
      ctx.fillRect(ex + 2, ey - 4, 3, 3);
    } else if (enemy.kind === "brute") {
      ctx.fillStyle = flash ? "#ffffff" : "#dc2626";
      ctx.fillRect(ex - 13, ey - 13, 26, 26);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(ex - 11, ey - 15, 5, 5);
      ctx.fillRect(ex + 6, ey - 15, 5, 5);
      ctx.fillStyle = "#18181b";
      ctx.fillRect(ex - 6, ey - 4, 4, 4);
      ctx.fillRect(ex + 2, ey - 4, 4, 4);
    } else {
      ctx.fillStyle = flash ? "#ffffff" : "#a855f7";
      ctx.fillRect(ex - 10, ey - 10, 20, 20);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(ex - 4, ey - 4, 3, 3);
      ctx.fillRect(ex + 1, ey - 4, 3, 3);
    }

    if (enemy.hp < enemy.maxHp) {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(ex - 10, ey - 19, 20, 3);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(ex - 10, ey - 19, Math.round((enemy.hp / enemy.maxHp) * 20), 3);
    }
  }

  // Enemy bolts
  for (const bolt of s.bolts) {
    const bx = Math.round(bolt.x);
    const by = Math.round(bolt.y);
    ctx.fillStyle = "#f97316";
    ctx.fillRect(bx - 5, by - 5, 10, 10);
    ctx.fillStyle = "#fef08a";
    ctx.fillRect(bx - 2, by - 2, 4, 4);
  }

  // Player
  const blink = s.invulnTimer > 0 && s.dashTimer <= 0 && Math.floor(s.invulnTimer * 16) % 2 === 0;
  if (!blink) {
    const px = Math.round(s.px);
    const py = Math.round(s.py);
    ctx.fillStyle = s.dashTimer > 0 ? "#67e8f9" : "#38bdf8";
    ctx.fillRect(px - 9, py - 9, 18, 18);
    ctx.fillStyle = "#fde68a";
    ctx.fillRect(px - 6, py - 11, 12, 7);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(px - 7, py - 12, 14, 3);
    // Direction sword tip preview
    const tipX = Math.round(px + Math.cos(s.aimAngle) * 14);
    const tipY = Math.round(py + Math.sin(s.aimAngle) * 14);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(tipX - 2, tipY - 2, 5, 5);
  }

  // Sword slash arc
  if (s.slashTimer > 0) {
    ctx.save();
    ctx.translate(Math.round(s.px), Math.round(s.py));
    ctx.rotate(s.slashAngle);
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, SLASH_REACH - 10, -1.05, 1.05);
    ctx.stroke();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, SLASH_REACH - 8, -0.95, 0.95);
    ctx.stroke();
    ctx.restore();
  }

  // Particles
  for (const p of s.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }

  // Wave banner
  if (s.bannerTimer > 0 && s.phase === "playing") {
    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    ctx.fillRect(72, 34, CANVAS_W - 144, 28);
    ctx.strokeStyle = s.hasCleared ? "#84cc16" : "#facc15";
    ctx.lineWidth = 2;
    ctx.strokeRect(72, 34, CANVAS_W - 144, 28);
    ctx.fillStyle = "#f8fafc";
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.fillText(s.bannerText, CANVAS_W / 2, 53);
  }
}

export function PixelSwordArenaGame({ perks, audio, onReward }: GameProps) {
  const maxHp = 5 + perks.bonusHp;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const heldDirsRef = useRef<Set<Dir>>(new Set());
  const rewardedRef = useRef(false);
  const stateRef = useRef<ArenaState>(createInitialArena(maxHp, "ready"));

  const [hud, setHud] = useState<ArenaHud>({
    phase: "ready",
    hp: maxHp,
    maxHp,
    wave: 1,
    score: 0,
    kills: 0,
    hasCleared: false,
    dashReady: true,
    bannerText: "WAVE 1 START",
  });

  const syncHud = useCallback((s: ArenaState) => {
    setHud({
      phase: s.phase,
      hp: s.hp,
      maxHp: s.maxHp,
      wave: s.wave,
      score: s.score,
      kills: s.kills,
      hasCleared: s.hasCleared,
      dashReady: s.dashCooldown <= 0,
      bannerText: s.bannerText,
    });
  }, []);

  const finishRun = useCallback(
    (s: ArenaState) => {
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
        ? Math.min(120, 10 + s.wave * 7 + Math.floor(s.score / 120))
        : 0;
      const gold = s.score > 0
        ? Math.min(60, 3 + (s.wave - 1) * 3 + Math.floor(s.kills / 3))
        : 0;
      onReward({
        gameId: "arena",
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
      heldDirsRef.current.clear();
      const freshMaxHp = 5 + perks.bonusHp;
      const fresh = createInitialArena(freshMaxHp, autoPlay ? "playing" : "ready");
      stateRef.current = fresh;
      if (autoPlay) audio.play("click");
      syncHud(fresh);
    },
    [audio, perks.bonusHp, syncHud],
  );

  const triggerSlash = useCallback(
    (explicitAngle?: number) => {
      const s = stateRef.current;
      if (s.phase === "ready") {
        s.phase = "playing";
        audio.play("click");
        syncHud(s);
        return;
      }
      if (s.phase !== "playing" || s.slashCooldown > 0) return;
      if (explicitAngle !== undefined) {
        s.aimAngle = explicitAngle;
      }
      s.slashCooldown = SLASH_COOLDOWN;
      s.slashTimer = SLASH_DURATION;
      s.slashAngle = s.aimAngle;
      s.slashHitIds.clear();
      audio.play("sword");
    },
    [audio, syncHud],
  );

  const triggerDash = useCallback(() => {
    const s = stateRef.current;
    if (s.phase !== "playing" || s.dashCooldown > 0 || s.dashTimer > 0) return;
    let dx = 0;
    let dy = 0;
    if (heldDirsRef.current.has("left")) dx -= 1;
    if (heldDirsRef.current.has("right")) dx += 1;
    if (heldDirsRef.current.has("up")) dy -= 1;
    if (heldDirsRef.current.has("down")) dy += 1;
    if (dx === 0 && dy === 0) {
      dx = Math.cos(s.aimAngle);
      dy = Math.sin(s.aimAngle);
    } else {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }
    s.dashDx = dx;
    s.dashDy = dy;
    s.dashTimer = DASH_DURATION;
    s.dashCooldown = DASH_COOLDOWN;
    s.invulnTimer = Math.max(s.invulnTimer, DASH_DURATION + 0.06);
    audio.play("boost");
    syncHud(s);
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
        if (s.phase === "playing") heldDirsRef.current.add(dir);
        return;
      }
      if (event.key === " " || key === "j") {
        event.preventDefault();
        if (stateRef.current.phase === "ended") {
          restartGame(true);
        } else {
          triggerSlash();
        }
        return;
      }
      if (event.key === "Shift" || key === "k") {
        event.preventDefault();
        triggerDash();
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

        const prevDashReady = s.dashCooldown <= 0;
        if (s.dashCooldown > 0) s.dashCooldown = Math.max(0, s.dashCooldown - dt);
        const nowDashReady = s.dashCooldown <= 0;
        let hudDirty = prevDashReady !== nowDashReady;

        // Movement or Dash
        if (s.dashTimer > 0) {
          s.dashTimer = Math.max(0, s.dashTimer - dt);
          s.px = clampToArena(s.px + s.dashDx * DASH_SPEED * dt, WALL + 10, CANVAS_W - WALL - 10);
          s.py = clampToArena(s.py + s.dashDy * DASH_SPEED * dt, WALL + 10, CANVAS_H - WALL - 10);
          s.afterimages.push({ x: s.px, y: s.py, life: 0.18 });
        } else {
          let mx = 0;
          let my = 0;
          if (heldDirsRef.current.has("left")) mx -= 1;
          if (heldDirsRef.current.has("right")) mx += 1;
          if (heldDirsRef.current.has("up")) my -= 1;
          if (heldDirsRef.current.has("down")) my += 1;
          if (mx !== 0 || my !== 0) {
            const len = Math.hypot(mx, my);
            mx /= len;
            my /= len;
            s.aimAngle = Math.atan2(my, mx);
            s.px = clampToArena(s.px + mx * PLAYER_SPEED * dt, WALL + 10, CANVAS_W - WALL - 10);
            s.py = clampToArena(s.py + my * PLAYER_SPEED * dt, WALL + 10, CANVAS_H - WALL - 10);
          }
        }

        // Sword hit detection
        if (s.slashTimer > 0) {
          for (let i = s.enemies.length - 1; i >= 0; i -= 1) {
            const enemy = s.enemies[i];
            if (enemy.spawnTimer > 0 || s.slashHitIds.has(enemy.id)) continue;
            const dx = enemy.x - s.px;
            const dy = enemy.y - s.py;
            const dist = Math.hypot(dx, dy);
            const enemyRadius = enemy.kind === "brute" ? 15 : 12;
            if (dist <= SLASH_REACH + enemyRadius) {
              const ang = Math.atan2(dy, dx);
              if (dist < 18 || angleDiff(ang, s.slashAngle) <= 1.2) {
                s.slashHitIds.add(enemy.id);
                const damageDealt = s.dashTimer > 0 ? 2 : 1;
                enemy.hp -= damageDealt;
                enemy.hitFlash = 0.16;
                const push = enemy.kind === "brute" ? 170 : 250;
                const nLen = Math.max(1, dist);
                enemy.knockVx = (dx / nLen) * push;
                enemy.knockVy = (dy / nLen) * push;

                if (enemy.hp <= 0) {
                  s.kills += 1;
                  s.score += enemy.scoreValue;
                  audio.play("explosion");
                  spawnArenaParticles(
                    s.particles,
                    enemy.x,
                    enemy.y,
                    enemy.kind === "brute" ? "#f97316" : "#a3e635",
                    10,
                  );
                  if (s.hearts.length < 3 && Math.random() < 0.22) {
                    s.hearts.push({ x: enemy.x, y: enemy.y, ttl: 12 });
                  }
                  s.enemies.splice(i, 1);
                  hudDirty = true;
                } else {
                  audio.play("hit");
                  spawnArenaParticles(s.particles, enemy.x, enemy.y, "#ffffff", 5);
                }
              }
            }
          }
        }

        // Enemies update
        for (const enemy of s.enemies) {
          if (enemy.spawnTimer > 0) {
            enemy.spawnTimer = Math.max(0, enemy.spawnTimer - dt);
            continue;
          }
          if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);

          const dx = s.px - enemy.x;
          const dy = s.py - enemy.y;
          const dist = Math.max(1, Math.hypot(dx, dy));

          if (enemy.kind === "imp") {
            // Imps keep mid-range & shoot firebolts
            const dirFactor = dist < 120 ? -0.6 : dist > 180 ? 1 : 0.2;
            enemy.vx = (dx / dist) * enemy.speed * dirFactor;
            enemy.vy = (dy / dist) * enemy.speed * dirFactor;
            enemy.shootTimer -= dt;
            if (enemy.shootTimer <= 0) {
              enemy.shootTimer = Math.max(1.3, 2.3 - s.wave * 0.08);
              s.bolts.push({
                x: enemy.x,
                y: enemy.y,
                vx: (dx / dist) * 165,
                vy: (dy / dist) * 165,
                damage: 1,
              });
            }
          } else {
            enemy.vx = (dx / dist) * enemy.speed;
            enemy.vy = (dy / dist) * enemy.speed;
          }

          enemy.x = clampToArena(
            enemy.x + (enemy.vx + enemy.knockVx) * dt,
            WALL + 12,
            CANVAS_W - WALL - 12,
          );
          enemy.y = clampToArena(
            enemy.y + (enemy.vy + enemy.knockVy) * dt,
            WALL + 12,
            CANVAS_H - WALL - 12,
          );
          enemy.knockVx *= Math.pow(0.002, dt);
          enemy.knockVy *= Math.pow(0.002, dt);

          if (s.invulnTimer <= 0 && dist < (enemy.kind === "brute" ? 21 : 17)) {
            const dmg = Math.max(1, enemy.damage - perks.damageReduction);
            s.hp = Math.max(0, s.hp - dmg);
            s.invulnTimer = 0.85;
            audio.play("hit");
            spawnArenaParticles(s.particles, s.px, s.py, "#ef4444", 9);
            hudDirty = true;
            if (s.hp <= 0) {
              finishRun(s);
              break;
            }
          }
        }

        // Enemy bolts
        if (s.phase === "playing") {
          for (let i = s.bolts.length - 1; i >= 0; i -= 1) {
            const b = s.bolts[i];
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            if (
              b.x < WALL ||
              b.x > CANVAS_W - WALL ||
              b.y < WALL ||
              b.y > CANVAS_H - WALL
            ) {
              s.bolts.splice(i, 1);
              continue;
            }
            if (s.invulnTimer <= 0 && Math.hypot(b.x - s.px, b.y - s.py) < 13) {
              s.bolts.splice(i, 1);
              const dmg = Math.max(1, b.damage - perks.damageReduction);
              s.hp = Math.max(0, s.hp - dmg);
              s.invulnTimer = 0.85;
              audio.play("hit");
              spawnArenaParticles(s.particles, s.px, s.py, "#f97316", 8);
              hudDirty = true;
              if (s.hp <= 0) {
                finishRun(s);
                break;
              }
            }
          }
        }

        // Heart pickups
        if (s.phase === "playing") {
          for (let i = s.hearts.length - 1; i >= 0; i -= 1) {
            const h = s.hearts[i];
            h.ttl -= dt;
            if (h.ttl <= 0) {
              s.hearts.splice(i, 1);
              continue;
            }
            if (Math.hypot(h.x - s.px, h.y - s.py) < 18) {
              s.hearts.splice(i, 1);
              s.hp = Math.min(s.maxHp, s.hp + 1);
              s.score += 25;
              audio.play("collect");
              spawnArenaParticles(s.particles, h.x, h.y, "#fca5a5", 7);
              hudDirty = true;
            }
          }
        }

        // Wave progression
        if (s.phase === "playing" && s.enemies.length === 0) {
          if (s.waveDelayTimer <= 0) {
            s.waveDelayTimer = 1.3;
            s.score += s.wave * 100;
            if (s.wave >= CLEAR_WAVE && !s.hasCleared) {
              s.hasCleared = true;
              s.bannerText = "WAVE 5 CLEARED! ENDLESS UNLOCKED";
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
              const next = spawnWaveEnemies(s.wave, s.nextEnemyId, s.px, s.py);
              s.enemies = next.enemies;
              s.nextEnemyId = next.nextId;
              s.bannerText = `WAVE ${s.wave}${s.hasCleared ? " (ENDLESS)" : ""}`;
              s.bannerTimer = 1.6;
              hudDirty = true;
            }
          }
        }

        // Visual trails
        for (let i = s.afterimages.length - 1; i >= 0; i -= 1) {
          s.afterimages[i].life -= dt;
          if (s.afterimages[i].life <= 0) s.afterimages.splice(i, 1);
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
      if (ctx) drawArena(ctx, stateRef.current);

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [audio, finishRun, perks.damageReduction, syncHud]);

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.phase === "ready") {
      s.phase = "playing";
      audio.play("click");
      syncHud(s);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    const cx = (event.clientX - rect.left) * scaleX;
    const cy = (event.clientY - rect.top) * scaleY;
    const angle = Math.atan2(cy - s.py, cx - s.px);
    triggerSlash(angle);
  };

  const startHoldDir = useCallback(
    (dir: Dir) => {
      const s = stateRef.current;
      if (s.phase === "ready") {
        s.phase = "playing";
        syncHud(s);
      }
      if (s.phase === "playing") heldDirsRef.current.add(dir);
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
              WAVE {hud.wave}{hud.hasCleared ? " (ENDLESS)" : `/${CLEAR_WAVE}`}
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
          <Badge className="bg-primary/20 border-primary text-primary text-[10px]">
            SCORE {hud.score}
          </Badge>
          <Badge className="bg-secondary/20 border-secondary text-secondary text-[10px]">
            KILLS {hud.kills}
          </Badge>
          {hud.hasCleared && (
            <Badge className="gap-1 bg-accent text-accent-foreground border-accent text-[10px]">
              <CheckCircle2 className="size-3" /> CLEAR READY
            </Badge>
          )}
        </div>
      </div>

      <div className="relative mx-auto w-full max-w-[640px]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onClick={handleCanvasClick}
          aria-label="Pixel Sword Arena canvas"
          className="pixelated block w-full aspect-[4/3] cursor-crosshair border-4 border-foreground bg-[#111827] select-none touch-none"
        />

        {hud.phase === "ready" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/85 p-5 text-center">
            <p className="font-heading text-base text-primary sm:text-lg">
              PIXEL SWORD ARENA
            </p>
            <p className="max-w-md font-body text-lg text-foreground/90">
              Slash waves of goblins, brutes, and imps. Dash through danger with
              Shift! Clear Wave 5 to unlock victory &amp; endless waves.
            </p>
            <Button type="button" onClick={() => restartGame(true)}>
              <Play className="size-4" /> ENTER ARENA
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
              <Swords className="size-10 text-destructive" />
            )}
            <p
              className={
                hud.hasCleared
                  ? "font-heading text-lg text-accent"
                  : "font-heading text-lg text-destructive"
              }
            >
              {hud.hasCleared ? "ARENA VICTORY!" : "DEFEATED IN ARENA"}
            </p>
            <p className="font-body text-xl text-foreground">
              Score: {hud.score} • Wave {hud.wave} • Kills: {hud.kills}
            </p>
            <Button type="button" onClick={() => restartGame(true)}>
              <RotateCcw className="size-4" /> FIGHT AGAIN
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

        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="default"
            className="min-h-12 px-4 touch-none select-none"
            onPointerDown={(e) => {
              e.preventDefault();
              triggerSlash();
            }}
          >
            <Swords className="size-4" /> SLASH (SPACE)
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={!hud.dashReady && hud.phase === "playing"}
            className="min-h-12 px-4 touch-none select-none"
            onPointerDown={(e) => {
              e.preventDefault();
              triggerDash();
            }}
          >
            <Wind className="size-4" /> {hud.dashReady ? "DASH (SHIFT)" : "COOLING..."}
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

export default PixelSwordArenaGame;
