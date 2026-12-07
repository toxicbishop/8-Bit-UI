import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Coins,
  Flag,
  Heart,
  Play,
  RotateCcw,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import { HealthBar } from "@/components/ui/8bit/health-bar";
import type { GameProps } from "@/lib/arcadeTypes";
import { shouldIgnoreKeyEvent, useGameKeys } from "@/lib/useGameKeys";

const CANVAS_W = 512;
const CANVAS_H = 320;
const PLAYER_W = 20;
const PLAYER_H = 26;
const GRAVITY = 1080;
const JUMP_VEL = -410;
const RUN_SPEED = 185;
const GROUND_ACCEL = 1600;
const GROUND_FRICTION = 1750;
const AIR_ACCEL = 1280;
const MAX_FALL_SPEED = 540;
const COYOTE_TIME = 0.1;
const JUMP_BUFFER_TIME = 0.1;
const MAX_SUB_STEP = 0.016;

type Phase = "ready" | "playing" | "paused" | "ended";
type SolidKind = "ground" | "brick" | "bridge";
type EnemyKind = "slime" | "crawler" | "guard";

interface SolidPlatform {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: SolidKind;
}

interface SpikeHazard {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface CoinDef {
  id: number;
  x: number;
  y: number;
}

interface EnemyDef {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  minX: number;
  maxX: number;
  speed: number;
  hp: number;
  damage: number;
  points: number;
}

interface StageTheme {
  skyTop: string;
  skyBottom: string;
  hillFar: string;
  hillNear: string;
  groundFill: string;
  groundCap: string;
  brickFill: string;
  brickTrim: string;
  bridgeFill: string;
  accent: string;
}

interface StageDef {
  number: 1 | 2 | 3;
  name: string;
  width: number;
  spawnX: number;
  spawnY: number;
  flagX: number;
  flagY: number;
  theme: StageTheme;
  solids: SolidPlatform[];
  spikes: SpikeHazard[];
  coins: CoinDef[];
  enemies: EnemyDef[];
}

interface ActiveCoin extends CoinDef {
  collected: boolean;
}

interface ActiveEnemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  minX: number;
  maxX: number;
  vx: number;
  speed: number;
  hp: number;
  maxHp: number;
  damage: number;
  points: number;
  stunTimer: number;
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

interface Popup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface PlatformState {
  phase: Phase;
  stageIndex: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  canCutJump: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  invulnTimer: number;
  stageClearTimer: number;
  safeX: number;
  safeY: number;
  camX: number;
  hp: number;
  maxHp: number;
  score: number;
  coinsCollected: number;
  totalCoins: number;
  kills: number;
  hasCleared: boolean;
  elapsed: number;
  bannerText: string;
  bannerTimer: number;
  coins: ActiveCoin[];
  enemies: ActiveEnemy[];
  particles: Particle[];
  popups: Popup[];
}

interface PlatformHud {
  phase: Phase;
  stageNumber: 1 | 2 | 3;
  stageName: string;
  hp: number;
  maxHp: number;
  score: number;
  coinsCollected: number;
  totalCoins: number;
  kills: number;
  hasCleared: boolean;
}

const STAGES: readonly StageDef[] = [
  {
    number: 1,
    name: "EMERALD MEADOW",
    width: 2040,
    spawnX: 40,
    spawnY: 244,
    flagX: 1940,
    flagY: 188,
    theme: {
      skyTop: "#0c1b33",
      skyBottom: "#17375e",
      hillFar: "#1e4b4f",
      hillNear: "#236853",
      groundFill: "#5c3b28",
      groundCap: "#4ade80",
      brickFill: "#854d0e",
      brickTrim: "#ca8a04",
      bridgeFill: "#a16207",
      accent: "#4ade80",
    },
    solids: [
      { x: 0, y: 272, w: 520, h: 48, kind: "ground" },
      { x: 216, y: 222, w: 100, h: 14, kind: "bridge" },
      { x: 376, y: 232, w: 48, h: 40, kind: "brick" },
      { x: 590, y: 272, w: 490, h: 48, kind: "ground" },
      { x: 680, y: 222, w: 112, h: 14, kind: "bridge" },
      { x: 836, y: 176, w: 100, h: 14, kind: "bridge" },
      { x: 1052, y: 222, w: 104, h: 14, kind: "bridge" },
      { x: 1160, y: 272, w: 460, h: 48, kind: "ground" },
      { x: 1264, y: 224, w: 68, h: 16, kind: "brick" },
      { x: 1446, y: 220, w: 112, h: 14, kind: "bridge" },
      { x: 1612, y: 222, w: 96, h: 14, kind: "bridge" },
      { x: 1700, y: 272, w: 340, h: 48, kind: "ground" },
    ],
    spikes: [
      { x: 768, y: 258, w: 32, h: 14 },
      { x: 1368, y: 258, w: 32, h: 14 },
    ],
    coins: [
      { id: 1, x: 140, y: 242 },
      { id: 2, x: 238, y: 194 },
      { id: 3, x: 266, y: 194 },
      { id: 4, x: 294, y: 194 },
      { id: 5, x: 554, y: 226 },
      { id: 6, x: 706, y: 194 },
      { id: 7, x: 736, y: 194 },
      { id: 8, x: 860, y: 148 },
      { id: 9, x: 886, y: 148 },
      { id: 10, x: 912, y: 148 },
      { id: 11, x: 1104, y: 194 },
      { id: 12, x: 1296, y: 196 },
      { id: 13, x: 1474, y: 192 },
      { id: 14, x: 1502, y: 192 },
      { id: 15, x: 1530, y: 192 },
      { id: 16, x: 1660, y: 194 },
      { id: 17, x: 1810, y: 242 },
    ],
    enemies: [
      { id: 1, kind: "slime", x: 456, y: 272, minX: 432, maxX: 506, speed: 48, hp: 1, damage: 2, points: 100 },
      { id: 2, kind: "slime", x: 660, y: 272, minX: 615, maxX: 735, speed: 52, hp: 1, damage: 2, points: 100 },
      { id: 3, kind: "slime", x: 940, y: 272, minX: 840, maxX: 1045, speed: 56, hp: 1, damage: 2, points: 100 },
      { id: 4, kind: "crawler", x: 1510, y: 272, minX: 1420, maxX: 1595, speed: 68, hp: 1, damage: 2, points: 125 },
      { id: 5, kind: "slime", x: 1790, y: 272, minX: 1730, maxX: 1875, speed: 56, hp: 1, damage: 2, points: 100 },
    ],
  },
  {
    number: 2,
    name: "CRYSTAL CAVERN",
    width: 2260,
    spawnX: 40,
    spawnY: 244,
    flagX: 2170,
    flagY: 188,
    theme: {
      skyTop: "#110d24",
      skyBottom: "#231942",
      hillFar: "#322659",
      hillNear: "#4338ca",
      groundFill: "#312e47",
      groundCap: "#38bdf8",
      brickFill: "#475569",
      brickTrim: "#38bdf8",
      bridgeFill: "#0284c7",
      accent: "#38bdf8",
    },
    solids: [
      { x: 0, y: 272, w: 380, h: 48, kind: "ground" },
      { x: 190, y: 222, w: 96, h: 14, kind: "bridge" },
      { x: 452, y: 254, w: 200, h: 66, kind: "ground" },
      { x: 724, y: 232, w: 200, h: 88, kind: "ground" },
      { x: 772, y: 180, w: 100, h: 14, kind: "bridge" },
      { x: 996, y: 272, w: 344, h: 48, kind: "ground" },
      { x: 1080, y: 218, w: 96, h: 14, kind: "bridge" },
      { x: 1398, y: 244, w: 68, h: 76, kind: "brick" },
      { x: 1524, y: 272, w: 356, h: 48, kind: "ground" },
      { x: 1580, y: 222, w: 104, h: 14, kind: "bridge" },
      { x: 1712, y: 172, w: 108, h: 14, kind: "bridge" },
      { x: 1956, y: 272, w: 304, h: 48, kind: "ground" },
    ],
    spikes: [{ x: 1110, y: 258, w: 32, h: 14 }],
    coins: [
      { id: 1, x: 212, y: 194 },
      { id: 2, x: 238, y: 194 },
      { id: 3, x: 264, y: 194 },
      { id: 4, x: 416, y: 218 },
      { id: 5, x: 540, y: 224 },
      { id: 6, x: 688, y: 198 },
      { id: 7, x: 798, y: 152 },
      { id: 8, x: 824, y: 152 },
      { id: 9, x: 850, y: 152 },
      { id: 10, x: 1106, y: 190 },
      { id: 11, x: 1134, y: 190 },
      { id: 12, x: 1432, y: 214 },
      { id: 13, x: 1614, y: 194 },
      { id: 14, x: 1644, y: 194 },
      { id: 15, x: 1744, y: 142 },
      { id: 16, x: 1770, y: 142 },
      { id: 17, x: 1796, y: 142 },
      { id: 18, x: 1918, y: 224 },
    ],
    enemies: [
      { id: 1, kind: "slime", x: 530, y: 254, minX: 472, maxX: 628, speed: 58, hp: 1, damage: 2, points: 100 },
      { id: 2, kind: "crawler", x: 810, y: 232, minX: 744, maxX: 904, speed: 74, hp: 1, damage: 2, points: 125 },
      { id: 3, kind: "guard", x: 1240, y: 272, minX: 1170, maxX: 1315, speed: 62, hp: 2, damage: 3, points: 160 },
      { id: 4, kind: "crawler", x: 1690, y: 272, minX: 1550, maxX: 1850, speed: 78, hp: 1, damage: 2, points: 125 },
      { id: 5, kind: "slime", x: 1760, y: 172, minX: 1724, maxX: 1800, speed: 46, hp: 1, damage: 2, points: 110 },
      { id: 6, kind: "crawler", x: 2040, y: 272, minX: 1980, maxX: 2110, speed: 76, hp: 1, damage: 2, points: 125 },
    ],
  },
  {
    number: 3,
    name: "EMBER CITADEL",
    width: 2460,
    spawnX: 40,
    spawnY: 244,
    flagX: 2365,
    flagY: 188,
    theme: {
      skyTop: "#1a090d",
      skyBottom: "#38121d",
      hillFar: "#4c1d24",
      hillNear: "#7f1d1d",
      groundFill: "#27272a",
      groundCap: "#f97316",
      brickFill: "#3f3f46",
      brickTrim: "#ef4444",
      bridgeFill: "#b45309",
      accent: "#facc15",
    },
    solids: [
      { x: 0, y: 272, w: 340, h: 48, kind: "ground" },
      { x: 395, y: 242, w: 76, h: 78, kind: "brick" },
      { x: 525, y: 212, w: 76, h: 108, kind: "brick" },
      { x: 655, y: 248, w: 385, h: 72, kind: "ground" },
      { x: 726, y: 198, w: 108, h: 14, kind: "bridge" },
      { x: 886, y: 158, w: 100, h: 14, kind: "bridge" },
      { x: 1115, y: 272, w: 365, h: 48, kind: "ground" },
      { x: 1278, y: 224, w: 68, h: 16, kind: "brick" },
      { x: 1535, y: 236, w: 82, h: 16, kind: "brick" },
      { x: 1670, y: 194, w: 94, h: 14, kind: "bridge" },
      { x: 1815, y: 226, w: 82, h: 16, kind: "brick" },
      { x: 1950, y: 272, w: 510, h: 48, kind: "ground" },
      { x: 2030, y: 220, w: 112, h: 14, kind: "bridge" },
    ],
    spikes: [
      { x: 214, y: 258, w: 32, h: 14 },
      { x: 856, y: 234, w: 32, h: 14 },
      { x: 1218, y: 258, w: 32, h: 14 },
      { x: 1368, y: 258, w: 32, h: 14 },
      { x: 2236, y: 258, w: 32, h: 14 },
    ],
    coins: [
      { id: 1, x: 230, y: 222 },
      { id: 2, x: 433, y: 210 },
      { id: 3, x: 563, y: 180 },
      { id: 4, x: 758, y: 170 },
      { id: 5, x: 790, y: 170 },
      { id: 6, x: 912, y: 130 },
      { id: 7, x: 938, y: 130 },
      { id: 8, x: 964, y: 130 },
      { id: 9, x: 1078, y: 212 },
      { id: 10, x: 1300, y: 194 },
      { id: 11, x: 1326, y: 194 },
      { id: 12, x: 1576, y: 204 },
      { id: 13, x: 1704, y: 164 },
      { id: 14, x: 1732, y: 164 },
      { id: 15, x: 1856, y: 194 },
      { id: 16, x: 2060, y: 192 },
      { id: 17, x: 2088, y: 192 },
      { id: 18, x: 2116, y: 192 },
      { id: 19, x: 2252, y: 222 },
    ],
    enemies: [
      { id: 1, kind: "crawler", x: 150, y: 272, minX: 115, maxX: 188, speed: 72, hp: 1, damage: 2, points: 125 },
      { id: 2, kind: "guard", x: 750, y: 248, minX: 685, maxX: 830, speed: 68, hp: 2, damage: 3, points: 160 },
      { id: 3, kind: "crawler", x: 1160, y: 272, minX: 1135, maxX: 1195, speed: 74, hp: 1, damage: 2, points: 125 },
      { id: 4, kind: "guard", x: 2110, y: 272, minX: 2020, maxX: 2205, speed: 72, hp: 2, damage: 3, points: 160 },
      { id: 5, kind: "slime", x: 2080, y: 220, minX: 2042, maxX: 2124, speed: 52, hp: 1, damage: 2, points: 110 },
    ],
  },
];

function enemySize(kind: EnemyKind): { w: number; h: number } {
  if (kind === "guard") return { w: 22, h: 24 };
  if (kind === "crawler") return { w: 20, h: 16 };
  return { w: 20, h: 16 };
}

function buildStageEntities(stage: StageDef): {
  coins: ActiveCoin[];
  enemies: ActiveEnemy[];
} {
  const coins: ActiveCoin[] = stage.coins.map((c) => ({ ...c, collected: false }));
  const enemies: ActiveEnemy[] = stage.enemies.map((e) => {
    const size = enemySize(e.kind);
    return {
      id: e.id,
      kind: e.kind,
      x: e.x,
      y: e.y - size.h,
      w: size.w,
      h: size.h,
      minX: e.minX,
      maxX: e.maxX,
      vx: e.speed,
      speed: e.speed,
      hp: e.hp,
      maxHp: e.hp,
      damage: e.damage,
      points: e.points,
      stunTimer: 0,
    };
  });
  return { coins, enemies };
}

function createInitialState(maxHp: number, phase: Phase): PlatformState {
  const stage = STAGES[0];
  const { coins, enemies } = buildStageEntities(stage);
  return {
    phase,
    stageIndex: 0,
    px: stage.spawnX,
    py: stage.spawnY,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: false,
    canCutJump: false,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    invulnTimer: 0.4,
    stageClearTimer: 0,
    safeX: stage.spawnX,
    safeY: stage.spawnY,
    camX: 0,
    hp: maxHp,
    maxHp,
    score: 0,
    coinsCollected: 0,
    totalCoins: stage.coins.length,
    kills: 0,
    hasCleared: false,
    elapsed: 0,
    bannerText: `STAGE 1: ${stage.name}`,
    bannerTimer: 2.0,
    coins,
    enemies,
    particles: [],
    popups: [],
  };
}

function loadNextStage(s: PlatformState, nextIndex: number) {
  const stage = STAGES[nextIndex];
  const { coins, enemies } = buildStageEntities(stage);
  s.stageIndex = nextIndex;
  s.px = stage.spawnX;
  s.py = stage.spawnY;
  s.vx = 0;
  s.vy = 0;
  s.facing = 1;
  s.grounded = false;
  s.canCutJump = false;
  s.coyoteTimer = 0;
  s.jumpBufferTimer = 0;
  s.invulnTimer = 0.6;
  s.stageClearTimer = 0;
  s.safeX = stage.spawnX;
  s.safeY = stage.spawnY;
  s.camX = 0;
  s.totalCoins += stage.coins.length;
  s.coins = coins;
  s.enemies = enemies;
  s.particles = [];
  s.popups = [];
  s.bannerText = `STAGE ${stage.number}: ${stage.name}`;
  s.bannerTimer = 2.2;
}

function aabbOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number,
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function spawnParticles(
  list: Particle[],
  x: number,
  y: number,
  color: string,
  count: number,
) {
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 45 + Math.random() * 95;
    list.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - 20,
      life: 0.3 + Math.random() * 0.22,
      color,
      size: 3 + (i % 2),
    });
  }
}

function drawPlatformScene(ctx: CanvasRenderingContext2D, s: PlatformState) {
  const stage = STAGES[s.stageIndex];
  const { theme } = stage;
  const camX = Math.round(s.camX);

  ctx.imageSmoothingEnabled = false;

  // Sky gradient bands (pixel-banded)
  ctx.fillStyle = theme.skyTop;
  ctx.fillRect(0, 0, CANVAS_W, Math.round(CANVAS_H * 0.55));
  ctx.fillStyle = theme.skyBottom;
  ctx.fillRect(0, Math.round(CANVAS_H * 0.55), CANVAS_W, CANVAS_H);

  // Far parallax hills / battlements
  ctx.fillStyle = theme.hillFar;
  const farOffset = -(camX * 0.22) % 160;
  for (let x = farOffset - 160; x < CANVAS_W + 160; x += 160) {
    const rx = Math.round(x);
    if (stage.number === 1) {
      ctx.fillRect(rx + 12, 168, 96, 152);
      ctx.fillRect(rx + 36, 146, 48, 22);
    } else if (stage.number === 2) {
      ctx.fillRect(rx + 24, 0, 26, 62);
      ctx.fillRect(rx + 32, 62, 10, 24);
      ctx.fillRect(rx + 96, 162, 56, 158);
    } else {
      ctx.fillRect(rx + 18, 138, 104, 182);
      ctx.fillRect(rx + 26, 120, 20, 18);
      ctx.fillRect(rx + 60, 120, 20, 18);
      ctx.fillRect(rx + 94, 120, 20, 18);
    }
  }

  // Near parallax silhouette
  ctx.fillStyle = theme.hillNear;
  const nearOffset = -(camX * 0.45) % 128;
  for (let x = nearOffset - 128; x < CANVAS_W + 128; x += 128) {
    const rx = Math.round(x);
    ctx.fillRect(rx + 16, 208, 72, 112);
    ctx.fillRect(rx + 32, 192, 40, 16);
  }

  // Solid platforms & ground
  for (const solid of stage.solids) {
    const sx = Math.round(solid.x - camX);
    if (sx + solid.w < -16 || sx > CANVAS_W + 16) continue;
    const sy = Math.round(solid.y);

    if (solid.kind === "ground") {
      ctx.fillStyle = theme.groundFill;
      ctx.fillRect(sx, sy, solid.w, solid.h);
      ctx.fillStyle = theme.groundCap;
      ctx.fillRect(sx, sy, solid.w, 6);
      // Pixel masonry pattern
      ctx.fillStyle = "rgba(0, 0, 0, 0.2)";
      for (let bx = 0; bx < solid.w; bx += 24) {
        ctx.fillRect(sx + bx, sy + 12, 20, 6);
        ctx.fillRect(sx + bx + 8, sy + 24, 14, 6);
      }
    } else if (solid.kind === "brick") {
      ctx.fillStyle = theme.brickFill;
      ctx.fillRect(sx, sy, solid.w, solid.h);
      ctx.fillStyle = theme.brickTrim;
      ctx.fillRect(sx, sy, solid.w, 4);
      ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
      for (let bx = 0; bx < solid.w; bx += 16) {
        ctx.fillRect(sx + bx + 14, sy + 4, 2, Math.max(4, solid.h - 4));
      }
    } else {
      // One-way bridge platform
      ctx.fillStyle = theme.bridgeFill;
      ctx.fillRect(sx, sy, solid.w, solid.h);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(sx, sy, solid.w, 3);
      ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
      for (let bx = 8; bx < solid.w; bx += 16) {
        ctx.fillRect(sx + bx, sy + 4, 4, solid.h - 5);
      }
    }
  }

  // Spikes
  for (const sp of stage.spikes) {
    const sx = Math.round(sp.x - camX);
    if (sx + sp.w < -16 || sx > CANVAS_W + 16) continue;
    const sy = Math.round(sp.y);
    const toothCount = Math.max(1, Math.floor(sp.w / 8));
    for (let i = 0; i < toothCount; i += 1) {
      const tx = sx + i * 8;
      ctx.fillStyle = "#94a3b8";
      ctx.fillRect(tx, sy + 6, 8, sp.h - 6);
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(tx + 2, sy + 2, 4, 6);
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(tx + 3, sy, 2, 3);
    }
  }

  // End-of-stage Flag
  const fx = Math.round(stage.flagX - camX);
  if (fx > -40 && fx < CANVAS_W + 40) {
    const fy = Math.round(stage.flagY);
    ctx.fillStyle = "#334155";
    ctx.fillRect(fx - 8, fy + 74, 20, 10);
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(fx, fy, 4, 78);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(fx - 2, fy - 5, 8, 6);
    const wave = Math.floor(s.elapsed * 7) % 2 === 0 ? 0 : 2;
    ctx.fillStyle = theme.accent;
    ctx.fillRect(fx + 4, fy + 4 + wave, 26, 16);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(fx + 10, fy + 8 + wave, 8, 8);
  }

  // Coins
  const coinWidth = Math.max(4, Math.round(Math.abs(Math.sin(s.elapsed * 5.5)) * 10) + 2);
  for (const coin of s.coins) {
    if (coin.collected) continue;
    const cx = Math.round(coin.x - camX);
    if (cx < -16 || cx > CANVAS_W + 16) continue;
    const bob = Math.round(Math.sin(s.elapsed * 4 + coin.id) * 2);
    const cy = Math.round(coin.y + bob);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(cx - Math.floor(coinWidth / 2), cy - 7, coinWidth, 14);
    if (coinWidth >= 6) {
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(cx - 1, cy - 4, 2, 8);
    }
  }

  // Enemies
  const anim = Math.floor(s.elapsed * 6) % 2;
  for (const enemy of s.enemies) {
    const ex = Math.round(enemy.x - camX);
    if (ex + enemy.w < -20 || ex > CANVAS_W + 20) continue;
    const ey = Math.round(enemy.y);
    const flash = enemy.stunTimer > 0 && Math.floor(enemy.stunTimer * 24) % 2 === 0;

    if (enemy.kind === "slime") {
      ctx.fillStyle = flash ? "#ffffff" : "#84cc16";
      ctx.fillRect(ex, ey + anim * 2, enemy.w, enemy.h - anim * 2);
      ctx.fillStyle = "#1a2e05";
      ctx.fillRect(ex + 4, ey + 5 + anim, 3, 4);
      ctx.fillRect(ex + 13, ey + 5 + anim, 3, 4);
    } else if (enemy.kind === "crawler") {
      ctx.fillStyle = flash ? "#ffffff" : "#a855f7";
      ctx.fillRect(ex, ey + 2, enemy.w, enemy.h - 2);
      ctx.fillStyle = "#f43f5e";
      ctx.fillRect(ex + 3, ey + 5, 4, 4);
      ctx.fillRect(ex + 13, ey + 5, 4, 4);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(ex + (anim ? 2 : 0), ey + enemy.h - 3, 5, 3);
      ctx.fillRect(ex + (anim ? 13 : 15), ey + enemy.h - 3, 5, 3);
    } else {
      // Armored Guard (2 HP until cracked)
      ctx.fillStyle = flash ? "#ffffff" : enemy.hp > 1 ? "#dc2626" : "#f97316";
      ctx.fillRect(ex + 2, ey + 4, enemy.w - 4, enemy.h - 4);
      if (enemy.hp > 1) {
        ctx.fillStyle = "#94a3b8";
        ctx.fillRect(ex + 1, ey, enemy.w - 2, 7);
      }
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(ex + 5, ey + 9, 4, 4);
      ctx.fillRect(ex + 13, ey + 9, 4, 4);
    }
  }

  // Player
  const blink = s.invulnTimer > 0 && Math.floor(s.invulnTimer * 18) % 2 === 0;
  if (!blink) {
    const px = Math.round(s.px - camX);
    const py = Math.round(s.py);
    const running = Math.abs(s.vx) > 20 && s.grounded;
    const stride = running ? (Math.floor(s.elapsed * 14) % 2 === 0 ? 2 : -2) : 0;

    // Cape
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(s.facing === 1 ? px - 2 : px + PLAYER_W - 4, py + 9, 6, 11);

    // Body tunic
    ctx.fillStyle = "#38bdf8";
    ctx.fillRect(px + 3, py + 9, 14, 11);

    // Head & headband
    ctx.fillStyle = "#fde68a";
    ctx.fillRect(px + 3, py, 14, 10);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(px + 2, py + 2, 16, 3);

    // Eye
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(s.facing === 1 ? px + 12 : px + 5, py + 6, 3, 3);

    // Legs
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(px + 4 + stride, py + 20, 5, 6);
    ctx.fillRect(px + 11 - stride, py + 20, 5, 6);
  }

  // Particles
  for (const p of s.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x - camX), Math.round(p.y), p.size, p.size);
  }

  // Floating popups
  ctx.font = '8px "Press Start 2P", monospace';
  ctx.textAlign = "center";
  for (const pop of s.popups) {
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, Math.round(pop.x - camX), Math.round(pop.y));
  }

  // Top progress bar toward Stage Flag
  const progressPct = Math.max(0, Math.min(1, s.px / stage.flagX));
  ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
  ctx.fillRect(16, 10, CANVAS_W - 32, 12);
  ctx.fillStyle = theme.accent;
  ctx.fillRect(18, 12, Math.round((CANVAS_W - 36) * progressPct), 8);

  if (s.bannerTimer > 0 && s.phase === "playing") {
    ctx.fillStyle = "rgba(9, 13, 26, 0.88)";
    ctx.fillRect(56, 30, CANVAS_W - 112, 26);
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(56, 30, CANVAS_W - 112, 26);
    ctx.fillStyle = "#f8fafc";
    ctx.font = '9px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.fillText(s.bannerText, CANVAS_W / 2, 47);
  }
}

export function PlatformQuestGame({ perks, audio, onReward }: GameProps) {
  const maxHp = 8 + perks.bonusHp * 2;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const heldDirsRef = useRef<Set<"left" | "right">>(new Set());
  const jumpHeldRef = useRef(false);
  const rewardedRef = useRef(false);
  const stateRef = useRef<PlatformState>(createInitialState(maxHp, "ready"));

  const [hud, setHud] = useState<PlatformHud>({
    phase: "ready",
    stageNumber: 1,
    stageName: STAGES[0].name,
    hp: maxHp,
    maxHp,
    score: 0,
    coinsCollected: 0,
    totalCoins: STAGES[0].coins.length,
    kills: 0,
    hasCleared: false,
  });

  const syncHud = useCallback((s: PlatformState) => {
    const stage = STAGES[s.stageIndex];
    setHud({
      phase: s.phase,
      stageNumber: stage.number,
      stageName: stage.name,
      hp: s.hp,
      maxHp: s.maxHp,
      score: s.score,
      coinsCollected: s.coinsCollected,
      totalCoins: s.totalCoins,
      kills: s.kills,
      hasCleared: s.hasCleared,
    });
  }, []);

  const finishRun = useCallback(
    (s: PlatformState) => {
      if (rewardedRef.current) return;
      rewardedRef.current = true;
      s.phase = "ended";
      if (s.hasCleared) {
        audio.play("success");
      } else {
        audio.play("error");
      }
      syncHud(s);
      const stageReached = s.stageIndex + 1;
      const xp = s.score > 0
        ? Math.min(130, 8 + (stageReached - 1) * 18 + Math.floor(s.score / 85))
        : 0;
      const gold = s.score > 0
        ? Math.min(65, 3 + s.coinsCollected * 2 + (s.hasCleared ? 18 : 0))
        : 0;
      onReward({
        gameId: "platform",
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
      jumpHeldRef.current = false;
      const freshMaxHp = 8 + perks.bonusHp * 2;
      const fresh = createInitialState(freshMaxHp, autoPlay ? "playing" : "ready");
      stateRef.current = fresh;
      if (autoPlay) audio.play("click");
      syncHud(fresh);
    },
    [audio, perks.bonusHp, syncHud],
  );

  const pressJump = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === "ready") {
      s.phase = "playing";
      audio.play("click");
      syncHud(s);
    }
    if (s.phase !== "playing" || s.stageClearTimer > 0) return;
    jumpHeldRef.current = true;
    s.jumpBufferTimer = JUMP_BUFFER_TIME;
  }, [audio, syncHud]);

  const releaseJump = useCallback(() => {
    jumpHeldRef.current = false;
    const s = stateRef.current;
    if (s.phase === "playing" && s.canCutJump && s.vy < -150) {
      s.vy = -150;
      s.canCutJump = false;
    }
  }, []);

  const startMove = useCallback(
    (dir: "left" | "right") => {
      const s = stateRef.current;
      if (s.phase === "ready") {
        s.phase = "playing";
        syncHud(s);
      }
      if (s.phase === "playing") heldDirsRef.current.add(dir);
    },
    [syncHud],
  );

  const stopMove = useCallback((dir: "left" | "right") => {
    heldDirsRef.current.delete(dir);
  }, []);

  useGameKeys(
    (event) => {
      const key = event.key.toLowerCase();
      if (key === "arrowleft" || key === "a") {
        event.preventDefault();
        startMove("left");
        return;
      }
      if (key === "arrowright" || key === "d") {
        event.preventDefault();
        startMove("right");
        return;
      }
      if (event.key === " " || key === "w" || key === "arrowup") {
        event.preventDefault();
        if (stateRef.current.phase === "ended") {
          restartGame(true);
        } else if (!event.repeat) {
          pressJump();
        }
        return;
      }
      if (event.key === "Enter") {
        const s = stateRef.current;
        if (s.phase === "ready" || s.phase === "ended") {
          event.preventDefault();
          restartGame(true);
        } else if (s.phase === "paused") {
          event.preventDefault();
          s.phase = "playing";
          audio.play("click");
          syncHud(s);
        }
      }
    },
    true,
  );

  useEffect(() => {
    const onKeyUp = (event: KeyboardEvent) => {
      if (shouldIgnoreKeyEvent(event.target)) return;
      const key = event.key.toLowerCase();
      if (key === "arrowleft" || key === "a") stopMove("left");
      if (key === "arrowright" || key === "d") stopMove("right");
      if (event.key === " " || key === "w" || key === "arrowup") releaseJump();
    };
    const clearInputs = () => {
      heldDirsRef.current.clear();
      jumpHeldRef.current = false;
    };
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearInputs);
    return () => {
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearInputs);
    };
  }, [releaseJump, stopMove]);

  useEffect(() => {
    let rafId = 0;
    let lastTime = 0;

    const onVisibility = () => {
      heldDirsRef.current.clear();
      jumpHeldRef.current = false;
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

    const stepPhysics = (s: PlatformState, subDt: number): boolean => {
      const stage = STAGES[s.stageIndex];
      let hudDirty = false;

      if (s.bannerTimer > 0) s.bannerTimer = Math.max(0, s.bannerTimer - subDt);
      if (s.invulnTimer > 0) s.invulnTimer = Math.max(0, s.invulnTimer - subDt);
      if (s.jumpBufferTimer > 0) s.jumpBufferTimer = Math.max(0, s.jumpBufferTimer - subDt);

      // Brief celebration transition between stages 1->2 and 2->3
      if (s.stageClearTimer > 0) {
        s.stageClearTimer = Math.max(0, s.stageClearTimer - subDt);
        if (s.stageClearTimer <= 0 && s.stageIndex < STAGES.length - 1) {
          loadNextStage(s, s.stageIndex + 1);
          hudDirty = true;
        }
        return hudDirty;
      }

      // Horizontal input & acceleration
      let moveDir = 0;
      if (heldDirsRef.current.has("left")) moveDir -= 1;
      if (heldDirsRef.current.has("right")) moveDir += 1;

      if (moveDir !== 0) {
        s.facing = moveDir > 0 ? 1 : -1;
        const accel = s.grounded ? GROUND_ACCEL : AIR_ACCEL;
        s.vx += moveDir * accel * subDt;
        if (s.vx > RUN_SPEED) s.vx = RUN_SPEED;
        if (s.vx < -RUN_SPEED) s.vx = -RUN_SPEED;
      } else {
        const friction = s.grounded ? GROUND_FRICTION : AIR_ACCEL * 0.45;
        if (Math.abs(s.vx) <= friction * subDt) {
          s.vx = 0;
        } else {
          s.vx -= Math.sign(s.vx) * friction * subDt;
        }
      }

      // Coyote + Jump Buffer check
      if (s.grounded) {
        s.coyoteTimer = COYOTE_TIME;
      } else {
        s.coyoteTimer = Math.max(0, s.coyoteTimer - subDt);
      }

      if (s.jumpBufferTimer > 0 && s.coyoteTimer > 0) {
        s.vy = JUMP_VEL;
        s.grounded = false;
        s.canCutJump = true;
        s.coyoteTimer = 0;
        s.jumpBufferTimer = 0;
        audio.play("jump");
        spawnParticles(s.particles, s.px + PLAYER_W / 2, s.py + PLAYER_H, "#cbd5e1", 5);
      }

      // Horizontal move + solid AABB resolution
      s.px = Math.max(0, Math.min(stage.width - PLAYER_W, s.px + s.vx * subDt));
      for (const solid of stage.solids) {
        if (solid.kind === "bridge") continue;
        if (aabbOverlap(s.px, s.py, PLAYER_W, PLAYER_H, solid.x, solid.y, solid.w, solid.h)) {
          if (s.vx > 0) {
            s.px = solid.x - PLAYER_W;
          } else if (s.vx < 0) {
            s.px = solid.x + solid.w;
          }
          s.vx = 0;
        }
      }

      // Vertical move + solid/one-way AABB resolution
      const prevBottom = s.py + PLAYER_H;
      s.vy = Math.min(MAX_FALL_SPEED, s.vy + GRAVITY * subDt);
      s.py += s.vy * subDt;
      s.grounded = false;
      if (s.vy >= 0) s.canCutJump = false;

      let stoodOn: SolidPlatform | null = null;
      for (const solid of stage.solids) {
        if (solid.kind === "bridge") {
          if (
            s.vy >= 0 &&
            prevBottom <= solid.y + 6 &&
            s.px + PLAYER_W > solid.x + 1 &&
            s.px < solid.x + solid.w - 1 &&
            s.py + PLAYER_H >= solid.y &&
            s.py < solid.y + solid.h
          ) {
            s.py = solid.y - PLAYER_H;
            s.vy = 0;
            s.grounded = true;
            stoodOn = solid;
          }
          continue;
        }

        if (aabbOverlap(s.px, s.py, PLAYER_W, PLAYER_H, solid.x, solid.y, solid.w, solid.h)) {
          if (s.vy >= 0) {
            s.py = solid.y - PLAYER_H;
            s.vy = 0;
            s.grounded = true;
            stoodOn = solid;
          } else if (s.vy < 0) {
            s.py = solid.y + solid.h;
            s.vy = 0;
          }
        }
      }

      // Record safe respawn spot on sturdy non-spike ground
      if (s.grounded && stoodOn && stoodOn.kind !== "bridge" && stoodOn.w >= 60) {
        const nearSpike = stage.spikes.some(
          (sp) => s.px + PLAYER_W > sp.x - 10 && s.px < sp.x + sp.w + 10,
        );
        if (!nearSpike) {
          s.safeX = Math.max(
            stoodOn.x + 10,
            Math.min(stoodOn.x + stoodOn.w - PLAYER_W - 10, s.px),
          );
          s.safeY = stoodOn.y - PLAYER_H;
        }
      }

      // Pit fall check
      if (s.py > CANVAS_H + 30) {
        const dmg = Math.max(1, 2 - perks.damageReduction);
        s.hp = Math.max(0, s.hp - dmg);
        audio.play("hit");
        s.popups.push({
          x: s.safeX + PLAYER_W / 2,
          y: s.safeY - 8,
          text: `-${dmg} HP`,
          color: "#ef4444",
          life: 0.9,
        });
        hudDirty = true;
        if (s.hp <= 0) {
          finishRun(s);
          return hudDirty;
        }
        s.px = s.safeX;
        s.py = s.safeY;
        s.vx = 0;
        s.vy = 0;
        s.invulnTimer = 1.25;
        s.coyoteTimer = 0;
        s.jumpBufferTimer = 0;
      }

      // Collect coins
      for (const coin of s.coins) {
        if (coin.collected) continue;
        if (
          aabbOverlap(s.px, s.py, PLAYER_W, PLAYER_H, coin.x - 9, coin.y - 9, 18, 18)
        ) {
          coin.collected = true;
          s.coinsCollected += 1;
          s.score += 25;
          audio.play("coin");
          spawnParticles(s.particles, coin.x, coin.y, "#facc15", 7);
          s.popups.push({
            x: coin.x,
            y: coin.y - 10,
            text: "+25",
            color: "#facc15",
            life: 0.65,
          });
          hudDirty = true;
        }
      }

      // Spikes hazard check
      if (s.invulnTimer <= 0) {
        for (const sp of stage.spikes) {
          if (
            aabbOverlap(
              s.px,
              s.py,
              PLAYER_W,
              PLAYER_H,
              sp.x + 3,
              sp.y + 4,
              sp.w - 6,
              sp.h - 4,
            )
          ) {
            const dmg = Math.max(1, 2 - perks.damageReduction);
            s.hp = Math.max(0, s.hp - dmg);
            s.invulnTimer = 1.2;
            s.vy = -240;
            s.canCutJump = false;
            audio.play("hit");
            spawnParticles(s.particles, s.px + PLAYER_W / 2, s.py + PLAYER_H / 2, "#ef4444", 9);
            s.popups.push({
              x: s.px + PLAYER_W / 2,
              y: s.py - 8,
              text: `-${dmg} HP`,
              color: "#ef4444",
              life: 0.8,
            });
            hudDirty = true;
            if (s.hp <= 0) {
              finishRun(s);
              return hudDirty;
            }
            break;
          }
        }
      }

      // Update & collide patrol enemies
      for (let i = s.enemies.length - 1; i >= 0; i -= 1) {
        const enemy = s.enemies[i];
        if (enemy.stunTimer > 0) {
          enemy.stunTimer = Math.max(0, enemy.stunTimer - subDt);
        } else {
          enemy.x += enemy.vx * subDt;
          if (enemy.x <= enemy.minX) {
            enemy.x = enemy.minX;
            enemy.vx = Math.abs(enemy.speed);
          } else if (enemy.x + enemy.w >= enemy.maxX) {
            enemy.x = enemy.maxX - enemy.w;
            enemy.vx = -Math.abs(enemy.speed);
          }
        }

        if (
          aabbOverlap(
            s.px,
            s.py,
            PLAYER_W,
            PLAYER_H,
            enemy.x + 2,
            enemy.y + 2,
            enemy.w - 4,
            enemy.h - 2,
          )
        ) {
          const playerBottom = s.py + PLAYER_H;
          const stompFromAbove =
            s.vy > 0 &&
            (prevBottom <= enemy.y + enemy.h * 0.62 || playerBottom - s.vy * subDt <= enemy.y + 10);

          if (stompFromAbove) {
            s.py = enemy.y - PLAYER_H - 1;
            s.vy = jumpHeldRef.current ? -380 : -300;
            s.canCutJump = false;
            enemy.hp -= 1;
            enemy.stunTimer = 0.35;

            if (enemy.hp <= 0) {
              s.enemies.splice(i, 1);
              s.kills += 1;
              s.score += enemy.points;
              audio.play("catch");
              spawnParticles(
                s.particles,
                enemy.x + enemy.w / 2,
                enemy.y + enemy.h / 2,
                "#84cc16",
                10,
              );
              s.popups.push({
                x: enemy.x + enemy.w / 2,
                y: enemy.y - 8,
                text: `+${enemy.points}`,
                color: "#84cc16",
                life: 0.75,
              });
            } else {
              s.score += 50;
              audio.play("hit");
              spawnParticles(
                s.particles,
                enemy.x + enemy.w / 2,
                enemy.y + 4,
                "#facc15",
                7,
              );
              s.popups.push({
                x: enemy.x + enemy.w / 2,
                y: enemy.y - 8,
                text: "CRACK +50",
                color: "#facc15",
                life: 0.7,
              });
            }
            hudDirty = true;
          } else if (enemy.stunTimer <= 0 && s.invulnTimer <= 0) {
            const dmg = Math.max(1, enemy.damage - perks.damageReduction);
            s.hp = Math.max(0, s.hp - dmg);
            s.invulnTimer = 1.2;
            const knockDir = s.px + PLAYER_W / 2 < enemy.x + enemy.w / 2 ? -1 : 1;
            s.vx = knockDir * 185;
            s.vy = -215;
            s.canCutJump = false;
            audio.play("hit");
            spawnParticles(s.particles, s.px + PLAYER_W / 2, s.py + PLAYER_H / 2, "#ef4444", 9);
            s.popups.push({
              x: s.px + PLAYER_W / 2,
              y: s.py - 8,
              text: `-${dmg} HP`,
              color: "#ef4444",
              life: 0.85,
            });
            hudDirty = true;
            if (s.hp <= 0) {
              finishRun(s);
              return hudDirty;
            }
          }
        }
      }

      // Flag finish check
      if (
        aabbOverlap(
          s.px,
          s.py,
          PLAYER_W,
          PLAYER_H,
          stage.flagX - 8,
          stage.flagY,
          28,
          84,
        )
      ) {
        const stageBonus = 300 * stage.number;
        s.score += stageBonus;
        spawnParticles(s.particles, stage.flagX + 8, stage.flagY + 18, "#facc15", 16);
        if (s.stageIndex < STAGES.length - 1) {
          s.hp = Math.min(s.maxHp, s.hp + 2);
          s.vx = 0;
          s.vy = 0;
          s.stageClearTimer = 1.1;
          s.bannerText = `STAGE ${stage.number} CLEAR! +${stageBonus}`;
          s.bannerTimer = 1.1;
          audio.play("levelup");
          hudDirty = true;
        } else {
          const hpBonus = s.hp * 50;
          s.score += hpBonus;
          s.hasCleared = true;
          finishRun(s);
          return true;
        }
      }

      // Smooth camera tracking
      const targetCam = Math.max(
        0,
        Math.min(stage.width - CANVAS_W, s.px - CANVAS_W * 0.36),
      );
      s.camX += (targetCam - s.camX) * Math.min(1, subDt * 10);

      return hudDirty;
    };

    const step = (now: number) => {
      const s = stateRef.current;
      if (s.phase !== "playing" || document.hidden) {
        lastTime = now;
      } else {
        if (lastTime === 0) lastTime = now;
        const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
        lastTime = now;

        s.elapsed += dt;
        let hudDirty = false;
        let remaining = dt;
        while (remaining > 0 && s.phase === "playing") {
          const subDt = Math.min(MAX_SUB_STEP, remaining);
          remaining -= subDt;
          if (stepPhysics(s, subDt)) hudDirty = true;
        }

        for (let i = s.particles.length - 1; i >= 0; i -= 1) {
          const p = s.particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 280 * dt;
          p.life -= dt;
          if (p.life <= 0) s.particles.splice(i, 1);
        }

        for (let i = s.popups.length - 1; i >= 0; i -= 1) {
          const pop = s.popups[i];
          pop.y -= 28 * dt;
          pop.life -= dt;
          if (pop.life <= 0) s.popups.splice(i, 1);
        }

        if (hudDirty && stateRef.current.phase === "playing") {
          syncHud(stateRef.current);
        }
      }

      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) drawPlatformScene(ctx, stateRef.current);

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [audio, finishRun, perks.damageReduction, syncHud]);

  const totalHearts = Math.ceil(hud.maxHp / 2);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 border-4 border-foreground/30 bg-background/90 p-3 sm:grid-cols-2 sm:items-center">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-heading text-xs">
            <span className="flex items-center gap-1.5 text-primary">
              <Heart className="size-3.5 fill-current" />
              HP {hud.hp}/{hud.maxHp}
            </span>
            <span className="flex items-center gap-1 text-accent">
              {Array.from({ length: totalHearts }).map((_, idx) => {
                const heartHp = hud.hp - idx * 2;
                return (
                  <span
                    key={idx}
                    className={
                      heartHp >= 2
                        ? "text-primary"
                        : heartHp === 1
                          ? "text-yellow-400"
                          : "text-foreground/25"
                    }
                  >
                    ♥
                  </span>
                );
              })}
            </span>
          </div>
          <HealthBar
            value={hud.hp}
            max={hud.maxHp}
            variant="retro"
            className="h-4"
            progressBg="bg-primary"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <Badge className="gap-1 bg-secondary/20 border-secondary text-secondary text-[10px]">
            <Flag className="size-3" /> STAGE {hud.stageNumber}/3
          </Badge>
          <Badge className="gap-1 bg-yellow-500/20 border-yellow-400 text-yellow-300 text-[10px]">
            <Coins className="size-3" /> {hud.coinsCollected}
          </Badge>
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
          aria-label="Platform Quest canvas"
          className="pixelated block w-full aspect-[16/10] border-4 border-foreground bg-[#0c1b33] select-none touch-none"
        />

        {hud.phase === "ready" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/85 p-5 text-center">
            <p className="font-heading text-base text-accent sm:text-lg">
              PLATFORM QUEST // 3 STAGES
            </p>
            <p className="max-w-md font-body text-lg text-foreground/90">
              Run, jump with 100ms coyote grace, grab coins, stomp patrol enemies from
              above, and reach the Stage 3 Citadel Flag!
            </p>
            <Button type="button" onClick={() => restartGame(true)}>
              <Play className="size-4" /> START QUEST
            </Button>
          </div>
        )}

        {hud.phase === "paused" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/80">
            <p className="font-heading text-lg text-accent">PAUSED</p>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                stateRef.current.phase = "playing";
                syncHud(stateRef.current);
              }}
            >
              <Play className="size-4" /> RESUME
            </Button>
          </div>
        )}

        {hud.phase === "ended" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/88 p-5 text-center">
            {hud.hasCleared ? (
              <Trophy className="size-10 text-accent" />
            ) : (
              <Heart className="size-10 text-destructive" />
            )}
            <p
              className={
                hud.hasCleared
                  ? "font-heading text-lg text-accent"
                  : "font-heading text-lg text-destructive"
              }
            >
              {hud.hasCleared ? "CITADEL CONQUERED!" : "QUEST FAILED"}
            </p>
            <p className="font-body text-xl text-foreground">
              Score: {hud.score} • Stage {hud.stageNumber}/3 • Coins: {hud.coinsCollected} • Stomps: {hud.kills}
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
            aria-label="Move left"
            onPointerDown={(e) => {
              e.preventDefault();
              startMove("left");
            }}
            onPointerUp={() => stopMove("left")}
            onPointerLeave={() => stopMove("left")}
            onPointerCancel={() => stopMove("left")}
          >
            <ArrowLeft className="size-4" /> LEFT
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-12 px-4 touch-none select-none"
            aria-label="Move right"
            onPointerDown={(e) => {
              e.preventDefault();
              startMove("right");
            }}
            onPointerUp={() => stopMove("right")}
            onPointerLeave={() => stopMove("right")}
            onPointerCancel={() => stopMove("right")}
          >
            RIGHT <ArrowRight className="size-4" />
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="font-body text-base text-muted-foreground">
            A/D or Arrows + Space/W/Up
          </span>
          <Button
            type="button"
            className="min-h-12 px-5 bg-accent text-accent-foreground touch-none select-none"
            aria-label="Jump"
            onPointerDown={(e) => {
              e.preventDefault();
              pressJump();
            }}
            onPointerUp={() => releaseJump()}
            onPointerLeave={() => releaseJump()}
            onPointerCancel={() => releaseJump()}
          >
            <ArrowUp className="size-4" /> JUMP
          </Button>
        </div>
      </div>
    </div>
  );
}

export default PlatformQuestGame;
