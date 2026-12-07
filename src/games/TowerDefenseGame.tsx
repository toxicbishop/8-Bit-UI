import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpCircle,
  Castle,
  CheckCircle2,
  Coins,
  FastForward,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
  Zap,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import { HealthBar } from "@/components/ui/8bit/health-bar";
import type { GameProps } from "@/lib/arcadeTypes";
import { useGameKeys } from "@/lib/useGameKeys";

const COLS = 10;
const ROWS = 7;
const TILE = 48;
const CANVAS_W = COLS * TILE;
const CANVAS_H = ROWS * TILE;
const TOTAL_WAVES = 8;
const STARTING_RUN_GOLD = 155;

type TowerKind = "arrow" | "frost" | "cannon" | "arc";
type EnemyKind = "scout" | "brute" | "flyer" | "boss";
type Phase = "ready" | "playing" | "paused" | "won" | "lost";

interface GridPoint {
  col: number;
  row: number;
}

interface TowerDef {
  kind: TowerKind;
  name: string;
  cost: number;
  upgradeBase: number;
  range: number;
  fireRate: number;
  damage: number;
  color: string;
  tag: string;
}

const TOWER_DEFS: Record<TowerKind, TowerDef> = {
  arrow: {
    kind: "arrow",
    name: "Arrow",
    cost: 40,
    upgradeBase: 35,
    range: 134,
    fireRate: 0.55,
    damage: 11,
    color: "#4ade80",
    tag: "Fast • Ground+Air",
  },
  frost: {
    kind: "frost",
    name: "Frost",
    cost: 55,
    upgradeBase: 45,
    range: 114,
    fireRate: 1.0,
    damage: 8,
    color: "#38bdf8",
    tag: "Slow AoE • All",
  },
  cannon: {
    kind: "cannon",
    name: "Cannon",
    cost: 75,
    upgradeBase: 60,
    range: 122,
    fireRate: 1.35,
    damage: 24,
    color: "#f97316",
    tag: "Splash • Ground",
  },
  arc: {
    kind: "arc",
    name: "Arc",
    cost: 90,
    upgradeBase: 70,
    range: 126,
    fireRate: 1.05,
    damage: 15,
    color: "#facc15",
    tag: "Chain 3+ • All",
  },
};

const TOWER_ORDER: readonly TowerKind[] = ["arrow", "frost", "cannon", "arc"];

const PATH_WAYPOINTS: readonly GridPoint[] = [
  { col: 0, row: 1 },
  { col: 2, row: 1 },
  { col: 2, row: 5 },
  { col: 5, row: 5 },
  { col: 5, row: 1 },
  { col: 7, row: 1 },
  { col: 7, row: 4 },
  { col: 9, row: 4 },
];

const BUILDABLE_PLOTS: readonly GridPoint[] = [
  { col: 1, row: 0 },
  { col: 3, row: 0 },
  { col: 6, row: 0 },
  { col: 8, row: 0 },
  { col: 0, row: 2 },
  { col: 1, row: 2 },
  { col: 3, row: 2 },
  { col: 4, row: 2 },
  { col: 6, row: 2 },
  { col: 8, row: 2 },
  { col: 1, row: 3 },
  { col: 3, row: 3 },
  { col: 4, row: 3 },
  { col: 6, row: 3 },
  { col: 8, row: 3 },
  { col: 1, row: 4 },
  { col: 3, row: 4 },
  { col: 4, row: 4 },
  { col: 6, row: 4 },
  { col: 1, row: 5 },
  { col: 6, row: 5 },
  { col: 8, row: 5 },
  { col: 3, row: 6 },
  { col: 4, row: 6 },
];

interface WaveSpec {
  wave: number;
  label: string;
  entries: ReadonlyArray<{ kind: EnemyKind; count: number; interval: number }>;
}

const WAVES: readonly WaveSpec[] = [
  {
    wave: 1,
    label: "Scouts Approaching",
    entries: [{ kind: "scout", count: 8, interval: 0.8 }],
  },
  {
    wave: 2,
    label: "Scouts & Armored Brutes",
    entries: [
      { kind: "scout", count: 8, interval: 0.7 },
      { kind: "brute", count: 3, interval: 1.2 },
    ],
  },
  {
    wave: 3,
    label: "Vanguard Rush",
    entries: [
      { kind: "scout", count: 10, interval: 0.6 },
      { kind: "brute", count: 5, interval: 1.05 },
    ],
  },
  {
    wave: 4,
    label: "Skyborne Flyers (Use Arrow/Frost/Arc!)",
    entries: [{ kind: "flyer", count: 10, interval: 0.72 }],
  },
  {
    wave: 5,
    label: "Siege & Wings",
    entries: [
      { kind: "brute", count: 7, interval: 0.95 },
      { kind: "flyer", count: 8, interval: 0.68 },
    ],
  },
  {
    wave: 6,
    label: "Mixed Swarm",
    entries: [
      { kind: "scout", count: 12, interval: 0.45 },
      { kind: "brute", count: 7, interval: 0.9 },
      { kind: "flyer", count: 7, interval: 0.65 },
    ],
  },
  {
    wave: 7,
    label: "Iron Armada",
    entries: [
      { kind: "brute", count: 10, interval: 0.8 },
      { kind: "flyer", count: 10, interval: 0.58 },
    ],
  },
  {
    wave: 8,
    label: "FINAL WAVE: DREAD TITAN BOSS",
    entries: [
      { kind: "brute", count: 6, interval: 0.8 },
      { kind: "flyer", count: 8, interval: 0.6 },
      { kind: "boss", count: 1, interval: 1.4 },
    ],
  },
];

interface PlacedTower {
  id: number;
  plotIndex: number;
  col: number;
  row: number;
  x: number;
  y: number;
  kind: TowerKind;
  level: number;
  cooldown: number;
  investedGold: number;
}

interface TdEnemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  waypointIdx: number;
  progressDist: number;
  hp: number;
  maxHp: number;
  baseSpeed: number;
  slowTimer: number;
  slowFactor: number;
  flying: boolean;
  rewardGold: number;
  scoreValue: number;
  castleDmg: number;
}

interface Projectile {
  x: number;
  y: number;
  targetId: number;
  tx: number;
  ty: number;
  speed: number;
  damage: number;
  kind: TowerKind;
  splashRadius: number;
  slowFactor: number;
}

interface ArcBoltEffect {
  points: ReadonlyArray<{ x: number; y: number }>;
  life: number;
}

interface ImpactParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

interface TdState {
  phase: Phase;
  speedMult: 1 | 2;
  wave: number;
  waveActive: boolean;
  spawnQueue: Array<{ kind: EnemyKind; delay: number }>;
  spawnTimer: number;
  castleHp: number;
  maxCastleHp: number;
  runGold: number;
  score: number;
  kills: number;
  nextId: number;
  towers: PlacedTower[];
  enemies: TdEnemy[];
  projectiles: Projectile[];
  arcs: ArcBoltEffect[];
  particles: ImpactParticle[];
  selectedPlotIndex: number;
  selectedTool: TowerKind;
  elapsed: number;
}

interface TdHud {
  phase: Phase;
  speedMult: 1 | 2;
  wave: number;
  waveActive: boolean;
  castleHp: number;
  maxCastleHp: number;
  runGold: number;
  score: number;
  kills: number;
  selectedPlotIndex: number;
  selectedTool: TowerKind;
  selectedTower: PlacedTower | null;
}

function gridCenter(pt: GridPoint): { x: number; y: number } {
  return {
    x: pt.col * TILE + TILE / 2,
    y: pt.row * TILE + TILE / 2,
  };
}

function buildSpawnQueue(waveNum: number): Array<{ kind: EnemyKind; delay: number }> {
  const spec = WAVES[waveNum - 1];
  if (!spec) return [];
  const queue: Array<{ kind: EnemyKind; delay: number }> = [];
  for (const entry of spec.entries) {
    for (let i = 0; i < entry.count; i += 1) {
      queue.push({ kind: entry.kind, delay: entry.interval });
    }
  }
  return queue;
}

function makeEnemy(kind: EnemyKind, wave: number, id: number): TdEnemy {
  const start = gridCenter(PATH_WAYPOINTS[0]);
  const scale = 1 + (wave - 1) * 0.14;
  if (kind === "scout") {
    const hp = Math.round(28 * scale);
    return {
      id,
      kind,
      x: start.x,
      y: start.y,
      waypointIdx: 1,
      progressDist: 0,
      hp,
      maxHp: hp,
      baseSpeed: 62,
      slowTimer: 0,
      slowFactor: 1,
      flying: false,
      rewardGold: 9,
      scoreValue: 25,
      castleDmg: 1,
    };
  }
  if (kind === "brute") {
    const hp = Math.round(78 * scale);
    return {
      id,
      kind,
      x: start.x,
      y: start.y,
      waypointIdx: 1,
      progressDist: 0,
      hp,
      maxHp: hp,
      baseSpeed: 36,
      slowTimer: 0,
      slowFactor: 1,
      flying: false,
      rewardGold: 16,
      scoreValue: 55,
      castleDmg: 2,
    };
  }
  if (kind === "flyer") {
    const hp = Math.round(36 * scale);
    return {
      id,
      kind,
      x: start.x,
      y: start.y,
      waypointIdx: 1,
      progressDist: 0,
      hp,
      maxHp: hp,
      baseSpeed: 72,
      slowTimer: 0,
      slowFactor: 1,
      flying: true,
      rewardGold: 12,
      scoreValue: 40,
      castleDmg: 1,
    };
  }
  // boss
  const hp = 680;
  return {
    id,
    kind: "boss",
    x: start.x,
    y: start.y,
    waypointIdx: 1,
    progressDist: 0,
    hp,
    maxHp: hp,
    baseSpeed: 28,
    slowTimer: 0,
    slowFactor: 1,
    flying: false,
    rewardGold: 100,
    scoreValue: 400,
    castleDmg: 5,
  };
}

function towerRange(t: PlacedTower): number {
  return TOWER_DEFS[t.kind].range + (t.level - 1) * 16;
}

function towerDamage(t: PlacedTower): number {
  const base = TOWER_DEFS[t.kind].damage;
  return Math.round(base * (1 + (t.level - 1) * 0.65));
}

function towerFireRate(t: PlacedTower): number {
  return Math.max(0.28, TOWER_DEFS[t.kind].fireRate * (1 - (t.level - 1) * 0.14));
}

function towerUpgradeCost(t: PlacedTower): number | null {
  if (t.level >= 3) return null;
  return TOWER_DEFS[t.kind].upgradeBase + (t.level - 1) * 25;
}

function spawnParticles(
  list: ImpactParticle[],
  x: number,
  y: number,
  color: string,
  count: number,
) {
  for (let i = 0; i < count; i += 1) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 35 + Math.random() * 75;
    list.push({
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      life: 0.28 + Math.random() * 0.18,
      color,
      size: 3,
    });
  }
}

function isPathTile(col: number, row: number): boolean {
  for (let i = 0; i < PATH_WAYPOINTS.length - 1; i += 1) {
    const a = PATH_WAYPOINTS[i];
    const b = PATH_WAYPOINTS[i + 1];
    if (a.col === b.col && col === a.col) {
      if (row >= Math.min(a.row, b.row) && row <= Math.max(a.row, b.row)) return true;
    }
    if (a.row === b.row && row === a.row) {
      if (col >= Math.min(a.col, b.col) && col <= Math.max(a.col, b.col)) return true;
    }
  }
  return false;
}

function drawArena(ctx: CanvasRenderingContext2D, s: TdState) {
  ctx.imageSmoothingEnabled = false;

  // Pixel grass tiles
  for (let r = 0; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      const path = isPathTile(c, r);
      const checker = (r + c) % 2 === 0;
      if (path) {
        ctx.fillStyle = checker ? "#57412b" : "#4e3924";
      } else {
        ctx.fillStyle = checker ? "#143021" : "#183827";
      }
      ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
    }
  }

  // Path dashed lane pebbles
  ctx.fillStyle = "rgba(253, 224, 71, 0.18)";
  for (let i = 0; i < PATH_WAYPOINTS.length - 1; i += 1) {
    const a = gridCenter(PATH_WAYPOINTS[i]);
    const b = gridCenter(PATH_WAYPOINTS[i + 1]);
    const steps = 6;
    for (let k = 0; k <= steps; k += 1) {
      const px = Math.round(a.x + ((b.x - a.x) * k) / steps);
      const py = Math.round(a.y + ((b.y - a.y) * k) / steps);
      ctx.fillRect(px - 2, py - 2, 4, 4);
    }
  }

  // Spawn Portal
  const portal = gridCenter(PATH_WAYPOINTS[0]);
  ctx.fillStyle = "#7e22ce";
  ctx.fillRect(portal.x - 16, portal.y - 16, 32, 32);
  ctx.fillStyle = "#d8b4fe";
  const pPulse = Math.floor(s.elapsed * 4) % 2 === 0 ? 12 : 8;
  ctx.fillRect(portal.x - pPulse / 2, portal.y - pPulse / 2, pPulse, pPulse);

  // Castle Gate
  const castle = gridCenter(PATH_WAYPOINTS[PATH_WAYPOINTS.length - 1]);
  ctx.fillStyle = "#94a3b8";
  ctx.fillRect(castle.x - 18, castle.y - 16, 36, 34);
  ctx.fillStyle = "#64748b";
  ctx.fillRect(castle.x - 20, castle.y - 20, 10, 8);
  ctx.fillRect(castle.x - 5, castle.y - 20, 10, 8);
  ctx.fillRect(castle.x + 10, castle.y - 20, 10, 8);
  ctx.fillStyle = "#f59e0b";
  ctx.fillRect(castle.x - 7, castle.y, 14, 18);

  // Buildable plots & cursor
  for (let idx = 0; idx < BUILDABLE_PLOTS.length; idx += 1) {
    const pt = BUILDABLE_PLOTS[idx];
    const x = pt.col * TILE;
    const y = pt.row * TILE;
    const hasTower = s.towers.some((t) => t.plotIndex === idx);
    if (!hasTower) {
      ctx.fillStyle = "#264635";
      ctx.fillRect(x + 7, y + 7, TILE - 14, TILE - 14);
      ctx.strokeStyle = "#4d7c5f";
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 7, y + 7, TILE - 14, TILE - 14);
      ctx.fillStyle = "#86efac";
      ctx.fillRect(x + 22, y + 18, 4, 12);
      ctx.fillRect(x + 18, y + 22, 12, 4);
    }

    if (idx === s.selectedPlotIndex) {
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 3, y + 3, TILE - 6, TILE - 6);
    }
  }

  // Selected tower range circle
  const selectedTower = s.towers.find((t) => t.plotIndex === s.selectedPlotIndex);
  if (selectedTower) {
    const r = towerRange(selectedTower);
    ctx.beginPath();
    ctx.arc(selectedTower.x, selectedTower.y, r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(250, 204, 21, 0.10)";
    ctx.fill();
    ctx.strokeStyle = "rgba(250, 204, 21, 0.7)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Towers
  for (const t of s.towers) {
    const def = TOWER_DEFS[t.kind];
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(t.x - 16, t.y - 16, 32, 32);
    ctx.fillStyle = def.color;
    if (t.kind === "arrow") {
      ctx.fillRect(t.x - 10, t.y - 10, 20, 20);
      ctx.fillStyle = "#dcfce7";
      ctx.fillRect(t.x - 3, t.y - 14, 6, 12);
    } else if (t.kind === "frost") {
      ctx.fillRect(t.x - 11, t.y - 11, 22, 22);
      ctx.fillStyle = "#e0f2fe";
      ctx.fillRect(t.x - 5, t.y - 5, 10, 10);
    } else if (t.kind === "cannon") {
      ctx.fillRect(t.x - 13, t.y - 10, 26, 22);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(t.x - 6, t.y - 15, 12, 12);
    } else {
      ctx.fillRect(t.x - 10, t.y - 12, 20, 24);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(t.x - 4, t.y - 16, 8, 8);
    }

    // Level pips
    ctx.fillStyle = "#fde047";
    for (let lvl = 0; lvl < t.level; lvl += 1) {
      ctx.fillRect(t.x - 11 + lvl * 8, t.y + 11, 5, 4);
    }
  }

  // Enemies
  for (const e of s.enemies) {
    const ex = Math.round(e.x);
    const ey = Math.round(e.y - (e.flying ? 8 : 0));
    if (e.flying) {
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.fillRect(ex - 8, Math.round(e.y) + 6, 16, 4);
    }
    if (e.kind === "scout") {
      ctx.fillStyle = e.slowTimer > 0 ? "#67e8f9" : "#ef4444";
      ctx.fillRect(ex - 8, ey - 8, 16, 16);
    } else if (e.kind === "brute") {
      ctx.fillStyle = e.slowTimer > 0 ? "#38bdf8" : "#b91c1c";
      ctx.fillRect(ex - 12, ey - 12, 24, 24);
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(ex - 10, ey - 12, 20, 5);
    } else if (e.kind === "flyer") {
      const flap = Math.sin(s.elapsed * 16 + e.id) * 4;
      ctx.fillStyle = e.slowTimer > 0 ? "#7dd3fc" : "#c084fc";
      ctx.fillRect(ex - 9, ey - 7, 18, 14);
      ctx.fillRect(ex - 17, ey - 5 + Math.round(flap), 8, 6);
      ctx.fillRect(ex + 9, ey - 5 + Math.round(flap), 8, 6);
    } else {
      // Dread Boss
      ctx.fillStyle = e.slowTimer > 0 ? "#38bdf8" : "#991b1b";
      ctx.fillRect(ex - 17, ey - 17, 34, 34);
      ctx.fillStyle = "#fbbf24";
      ctx.fillRect(ex - 12, ey - 22, 6, 6);
      ctx.fillRect(ex - 3, ey - 24, 6, 8);
      ctx.fillRect(ex + 6, ey - 22, 6, 6);
    }

    // HP Bar
    const barW = e.kind === "boss" ? 36 : 22;
    const ratio = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(ex - barW / 2, ey - (e.kind === "boss" ? 28 : 17), barW, 4);
    ctx.fillStyle = e.kind === "boss" ? "#facc15" : "#4ade80";
    ctx.fillRect(
      ex - barW / 2,
      ey - (e.kind === "boss" ? 28 : 17),
      Math.round(barW * ratio),
      4,
    );
  }

  // Projectiles
  for (const p of s.projectiles) {
    ctx.fillStyle = TOWER_DEFS[p.kind].color;
    const sz = p.kind === "cannon" ? 7 : 5;
    ctx.fillRect(Math.round(p.x - sz / 2), Math.round(p.y - sz / 2), sz, sz);
  }

  // Chain Arc Lightning effects
  for (const arc of s.arcs) {
    ctx.strokeStyle = "#fef08a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < arc.points.length; i += 1) {
      const pt = arc.points[i];
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  }

  // Particles
  for (const pt of s.particles) {
    ctx.fillStyle = pt.color;
    ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
  }
}

function createInitialTdState(maxCastleHp: number, phase: Phase): TdState {
  return {
    phase,
    speedMult: 1,
    wave: 0,
    waveActive: false,
    spawnQueue: [],
    spawnTimer: 0,
    castleHp: maxCastleHp,
    maxCastleHp,
    runGold: STARTING_RUN_GOLD,
    score: 0,
    kills: 0,
    nextId: 1,
    towers: [],
    enemies: [],
    projectiles: [],
    arcs: [],
    particles: [],
    selectedPlotIndex: 5,
    selectedTool: "arrow",
    elapsed: 0,
  };
}

function snapshotHud(s: TdState): TdHud {
  const selectedTower =
    s.towers.find((t) => t.plotIndex === s.selectedPlotIndex) ?? null;
  return {
    phase: s.phase,
    speedMult: s.speedMult,
    wave: s.wave,
    waveActive: s.waveActive,
    castleHp: s.castleHp,
    maxCastleHp: s.maxCastleHp,
    runGold: s.runGold,
    score: s.score,
    kills: s.kills,
    selectedPlotIndex: s.selectedPlotIndex,
    selectedTool: s.selectedTool,
    selectedTower: selectedTower ? { ...selectedTower } : null,
  };
}

export function TowerDefenseGame({
  save,
  perks,
  audio,
  onReward,
}: GameProps) {
  const maxCastleHp = 12 + perks.bonusHp;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rewardedRef = useRef(false);
  const stateRef = useRef<TdState>(createInitialTdState(maxCastleHp, "ready"));
  const [hud, setHud] = useState<TdHud>(() =>
    snapshotHud(createInitialTdState(maxCastleHp, "ready")),
  );
  const [statusBanner, setStatusBanner] = useState(
    "Build towers on [+] pads using your run budget, then send Wave 1!",
  );

  const syncHud = useCallback((s: TdState) => {
    setHud(snapshotHud(s));
  }, []);

  const finishRun = useCallback(
    (won: boolean, s: TdState) => {
      s.phase = won ? "won" : "lost";
      s.waveActive = false;
      syncHud(s);

      if (rewardedRef.current) return;
      rewardedRef.current = true;

      const wavesCleared = won ? TOTAL_WAVES : Math.max(0, s.wave - 1);
      const bonusScore = won ? s.castleHp * 40 + s.runGold : 0;
      const finalScore = s.score + bonusScore;
      s.score = finalScore;
      syncHud(s);

      const xp = won
        ? 60 + s.castleHp * 2
        : Math.min(36, 4 + wavesCleared * 5);
      const gold = won
        ? 34 + s.castleHp * 2
        : Math.min(18, wavesCleared * 2);

      audio.play(won ? "success" : "error");
      onReward({
        gameId: "tower",
        score: finalScore,
        xp,
        gold,
        cleared: won,
      });
    },
    [audio, onReward, syncHud],
  );

  const restartGame = useCallback(
    (autoPlay = true) => {
      rewardedRef.current = false;
      const freshMax = 12 + perks.bonusHp;
      const fresh = createInitialTdState(freshMax, autoPlay ? "playing" : "ready");
      stateRef.current = fresh;
      syncHud(fresh);
      setStatusBanner("Place Arrow/Frost/Cannon/Arc towers and start Wave 1!");
      audio.play("click");
    },
    [audio, perks.bonusHp, syncHud],
  );

  const startNextWave = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === "won" || s.phase === "lost") return;
    if (s.phase === "ready") {
      s.phase = "playing";
    }
    if (s.phase === "paused") {
      s.phase = "playing";
    }
    if (s.waveActive || s.wave >= TOTAL_WAVES) return;

    s.wave += 1;
    s.waveActive = true;
    s.spawnQueue = buildSpawnQueue(s.wave);
    s.spawnTimer = 0.25;
    const spec = WAVES[s.wave - 1];
    setStatusBanner(`Wave ${s.wave}/${TOTAL_WAVES}: ${spec?.label ?? "Incoming!"}`);
    audio.play("tower");
    syncHud(s);
  }, [audio, syncHud]);

  const placeOrSelectPlot = useCallback(
    (plotIdx: number) => {
      const s = stateRef.current;
      if (s.phase === "won" || s.phase === "lost") return;
      if (s.phase === "ready") s.phase = "playing";

      s.selectedPlotIndex = plotIdx;
      const existing = s.towers.find((t) => t.plotIndex === plotIdx);
      if (existing) {
        audio.play("click");
        setStatusBanner(
          `Selected Lv.${existing.level} ${TOWER_DEFS[existing.kind].name} Tower.`,
        );
        syncHud(s);
        return;
      }

      const def = TOWER_DEFS[s.selectedTool];
      if (s.runGold < def.cost) {
        audio.play("error");
        setStatusBanner(
          `Need ${def.cost} Run Gold for ${def.name} Tower (have ${s.runGold}g).`,
        );
        syncHud(s);
        return;
      }

      const pt = BUILDABLE_PLOTS[plotIdx];
      const center = gridCenter(pt);
      s.runGold -= def.cost;
      s.towers.push({
        id: s.nextId++,
        plotIndex: plotIdx,
        col: pt.col,
        row: pt.row,
        x: center.x,
        y: center.y,
        kind: def.kind,
        level: 1,
        cooldown: 0,
        investedGold: def.cost,
      });
      spawnParticles(s.particles, center.x, center.y, def.color, 8);
      audio.play("tower");
      setStatusBanner(`Built ${def.name} Tower (-${def.cost} Run Gold).`);
      syncHud(s);
    },
    [audio, syncHud],
  );

  const upgradeSelectedTower = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === "won" || s.phase === "lost") return;
    const tower = s.towers.find((t) => t.plotIndex === s.selectedPlotIndex);
    if (!tower) return;
    const cost = towerUpgradeCost(tower);
    if (cost === null) {
      setStatusBanner(`${TOWER_DEFS[tower.kind].name} Tower is already Max Level 3!`);
      return;
    }
    if (s.runGold < cost) {
      audio.play("error");
      setStatusBanner(`Need ${cost} Run Gold to upgrade ${TOWER_DEFS[tower.kind].name}.`);
      return;
    }
    s.runGold -= cost;
    tower.level += 1;
    tower.investedGold += cost;
    spawnParticles(s.particles, tower.x, tower.y, "#fde047", 10);
    audio.play("levelup");
    setStatusBanner(
      `Upgraded ${TOWER_DEFS[tower.kind].name} to Lv.${tower.level}!`,
    );
    syncHud(s);
  }, [audio, syncHud]);

  const sellSelectedTower = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === "won" || s.phase === "lost") return;
    const idx = s.towers.findIndex((t) => t.plotIndex === s.selectedPlotIndex);
    if (idx < 0) return;
    const tower = s.towers[idx];
    const refund = Math.round(tower.investedGold * 0.7);
    s.runGold += refund;
    s.towers.splice(idx, 1);
    spawnParticles(s.particles, tower.x, tower.y, "#94a3b8", 8);
    audio.play("coin");
    setStatusBanner(
      `Sold ${TOWER_DEFS[tower.kind].name} Tower for +${refund} Run Gold.`,
    );
    syncHud(s);
  }, [audio, syncHud]);

  const selectTool = useCallback(
    (kind: TowerKind) => {
      stateRef.current.selectedTool = kind;
      audio.play("click");
      syncHud(stateRef.current);
    },
    [audio, syncHud],
  );

  const toggleSpeed = useCallback(() => {
    const s = stateRef.current;
    s.speedMult = s.speedMult === 1 ? 2 : 1;
    audio.play("click");
    syncHud(s);
  }, [audio, syncHud]);

  const togglePause = useCallback(() => {
    const s = stateRef.current;
    if (s.phase === "playing") s.phase = "paused";
    else if (s.phase === "paused") s.phase = "playing";
    audio.play("click");
    syncHud(s);
  }, [audio, syncHud]);

  const movePlotCursor = useCallback(
    (dx: number, dy: number) => {
      const s = stateRef.current;
      const current = BUILDABLE_PLOTS[s.selectedPlotIndex] ?? BUILDABLE_PLOTS[0];
      let bestIdx = s.selectedPlotIndex;
      let bestScore = Number.POSITIVE_INFINITY;

      for (let i = 0; i < BUILDABLE_PLOTS.length; i += 1) {
        const pt = BUILDABLE_PLOTS[i];
        const diffX = pt.col - current.col;
        const diffY = pt.row - current.row;
        if (dx !== 0 && Math.sign(diffX) !== Math.sign(dx)) continue;
        if (dy !== 0 && Math.sign(diffY) !== Math.sign(dy)) continue;
        const dist = Math.abs(diffX) * (dx !== 0 ? 1 : 2.5) + Math.abs(diffY) * (dy !== 0 ? 1 : 2.5);
        if (dist < bestScore) {
          bestScore = dist;
          bestIdx = i;
        }
      }

      if (bestIdx !== s.selectedPlotIndex) {
        s.selectedPlotIndex = bestIdx;
        audio.play("move");
        syncHud(s);
      }
    },
    [audio, syncHud],
  );

  useGameKeys(
    (event) => {
      const key = event.key.toLowerCase();
      if (key >= "1" && key <= "4") {
        event.preventDefault();
        selectTool(TOWER_ORDER[Number(key) - 1]);
      } else if (key === "arrowleft" || key === "a") {
        event.preventDefault();
        movePlotCursor(-1, 0);
      } else if (key === "arrowright" || key === "d") {
        event.preventDefault();
        movePlotCursor(1, 0);
      } else if (key === "arrowup" || key === "w") {
        event.preventDefault();
        movePlotCursor(0, -1);
      } else if (key === "arrowdown" || key === "s") {
        event.preventDefault();
        movePlotCursor(0, 1);
      } else if (key === " " || key === "enter") {
        event.preventDefault();
        if (stateRef.current.phase === "won" || stateRef.current.phase === "lost") {
          restartGame(true);
        } else {
          placeOrSelectPlot(stateRef.current.selectedPlotIndex);
        }
      } else if (key === "u") {
        event.preventDefault();
        upgradeSelectedTower();
      } else if (key === "x" || key === "backspace") {
        event.preventDefault();
        sellSelectedTower();
      } else if (key === "n") {
        event.preventDefault();
        startNextWave();
      } else if (key === "f") {
        event.preventDefault();
        toggleSpeed();
      } else if (key === "p") {
        event.preventDefault();
        togglePause();
      }
    },
    true,
  );

  // Main requestAnimationFrame simulation loop with clamped dt, visibility pause & unmount cleanup
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudTimer = 0;

    const onVisibility = () => {
      lastTime = performance.now();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const step = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const s = stateRef.current;
      if (!document.hidden && s.phase === "playing") {
        const dt = rawDt * s.speedMult;
        s.elapsed += dt;
        let hudDirty = false;

        // Spawn queued wave enemies
        if (s.waveActive && s.spawnQueue.length > 0) {
          s.spawnTimer -= dt;
          if (s.spawnTimer <= 0) {
            const nextEntry = s.spawnQueue.shift();
            if (nextEntry) {
              s.enemies.push(makeEnemy(nextEntry.kind, s.wave, s.nextId++));
              s.spawnTimer = nextEntry.delay;
            }
          }
        }

        // Move enemies along winding path
        for (let i = s.enemies.length - 1; i >= 0; i -= 1) {
          const e = s.enemies[i];
          if (e.slowTimer > 0) {
            e.slowTimer = Math.max(0, e.slowTimer - dt);
            if (e.slowTimer <= 0) e.slowFactor = 1;
          }

          const targetPt = PATH_WAYPOINTS[e.waypointIdx];
          if (!targetPt) {
            s.enemies.splice(i, 1);
            continue;
          }
          const target = gridCenter(targetPt);
          const dx = target.x - e.x;
          const dy = target.y - e.y;
          const dist = Math.hypot(dx, dy);
          const moveDist = e.baseSpeed * e.slowFactor * dt;

          if (dist <= moveDist) {
            e.x = target.x;
            e.y = target.y;
            e.progressDist += dist;
            e.waypointIdx += 1;
            if (e.waypointIdx >= PATH_WAYPOINTS.length) {
              s.enemies.splice(i, 1);
              s.castleHp = Math.max(0, s.castleHp - e.castleDmg);
              spawnParticles(s.particles, target.x, target.y, "#ef4444", 10);
              audio.play("hit");
              hudDirty = true;
              if (s.castleHp <= 0) {
                finishRun(false, s);
                break;
              }
            }
          } else {
            e.x += (dx / dist) * moveDist;
            e.y += (dy / dist) * moveDist;
            e.progressDist += moveDist;
          }
        }

        if (s.phase === "playing") {
          // Towers acquire targets & fire
          for (const tower of s.towers) {
            if (tower.cooldown > 0) {
              tower.cooldown = Math.max(0, tower.cooldown - dt);
            }
            if (tower.cooldown > 0) continue;

            const r = towerRange(tower);
            let bestTarget: TdEnemy | null = null;
            for (const e of s.enemies) {
              if (tower.kind === "cannon" && e.flying) continue;
              if (Math.hypot(e.x - tower.x, e.y - tower.y) <= r) {
                if (!bestTarget || e.progressDist > bestTarget.progressDist) {
                  bestTarget = e;
                }
              }
            }

            if (!bestTarget) continue;

            tower.cooldown = towerFireRate(tower);
            const dmg = towerDamage(tower);

            if (tower.kind === "arc") {
              const hitSet = new Set<number>([bestTarget.id]);
              const chainPoints: Array<{ x: number; y: number }> = [
                { x: tower.x, y: tower.y },
                { x: bestTarget.x, y: bestTarget.y },
              ];
              const maxJumps = 2 + tower.level;
              let anchor = bestTarget;

              const dealArcDamage = (enemy: TdEnemy, amount: number) => {
                enemy.hp -= amount;
                spawnParticles(s.particles, enemy.x, enemy.y, "#fde047", 4);
              };
              dealArcDamage(bestTarget, dmg);

              for (let jump = 1; jump < maxJumps; jump += 1) {
                let nextNode: TdEnemy | null = null;
                let nextDist = 96;
                for (const cand of s.enemies) {
                  if (hitSet.has(cand.id) || cand.hp <= 0) continue;
                  const d = Math.hypot(cand.x - anchor.x, cand.y - anchor.y);
                  if (d < nextDist) {
                    nextDist = d;
                    nextNode = cand;
                  }
                }
                if (!nextNode) break;
                hitSet.add(nextNode.id);
                chainPoints.push({ x: nextNode.x, y: nextNode.y });
                dealArcDamage(nextNode, Math.max(4, Math.round(dmg * 0.8)));
                anchor = nextNode;
              }

              s.arcs.push({ points: chainPoints, life: 0.14 });
              audio.play("shoot");
            } else {
              s.projectiles.push({
                x: tower.x,
                y: tower.y,
                targetId: bestTarget.id,
                tx: bestTarget.x,
                ty: bestTarget.y,
                speed: tower.kind === "cannon" ? 240 : 320,
                damage: dmg,
                kind: tower.kind,
                splashRadius:
                  tower.kind === "cannon"
                    ? 56 + (tower.level - 1) * 10
                    : tower.kind === "frost"
                      ? 34
                      : 0,
                slowFactor:
                  tower.kind === "frost"
                    ? Math.max(0.38, 0.56 - (tower.level - 1) * 0.07)
                    : 1,
              });
              audio.play("shoot");
            }
          }

          // Move projectiles & resolve hits
          for (let i = s.projectiles.length - 1; i >= 0; i -= 1) {
            const p = s.projectiles[i];
            const target = s.enemies.find((e) => e.id === p.targetId);
            if (target) {
              p.tx = target.x;
              p.ty = target.y;
            }
            const dx = p.tx - p.x;
            const dy = p.ty - p.y;
            const dist = Math.hypot(dx, dy);
            const stepDist = p.speed * dt;

            if (dist <= stepDist) {
              if (p.splashRadius > 0) {
                for (const e of s.enemies) {
                  if (p.kind === "cannon" && e.flying) continue;
                  if (Math.hypot(e.x - p.tx, e.y - p.ty) <= p.splashRadius) {
                    e.hp -= p.damage;
                    if (p.slowFactor < 1) {
                      e.slowFactor = Math.min(e.slowFactor, p.slowFactor);
                      e.slowTimer = 2.4;
                    }
                  }
                }
                spawnParticles(
                  s.particles,
                  p.tx,
                  p.ty,
                  p.kind === "cannon" ? "#f97316" : "#38bdf8",
                  9,
                );
                if (p.kind === "cannon") audio.play("explosion");
              } else if (target) {
                target.hp -= p.damage;
                spawnParticles(s.particles, target.x, target.y, "#86efac", 4);
              }
              s.projectiles.splice(i, 1);
            } else {
              p.x += (dx / dist) * stepDist;
              p.y += (dy / dist) * stepDist;
            }
          }

          // Remove defeated enemies & award runGold + score
          for (let i = s.enemies.length - 1; i >= 0; i -= 1) {
            const e = s.enemies[i];
            if (e.hp <= 0) {
              s.runGold += e.rewardGold;
              s.score += e.scoreValue;
              s.kills += 1;
              spawnParticles(
                s.particles,
                e.x,
                e.y,
                e.kind === "boss" ? "#facc15" : "#fb7185",
                e.kind === "boss" ? 18 : 8,
              );
              s.enemies.splice(i, 1);
              hudDirty = true;
            }
          }

          // Check wave completion
          if (s.waveActive && s.spawnQueue.length === 0 && s.enemies.length === 0) {
            s.waveActive = false;
            const waveClearBonus = 25 + s.wave * 6;
            s.runGold += waveClearBonus;
            s.score += s.wave * 100;
            hudDirty = true;

            if (s.wave >= TOTAL_WAVES) {
              finishRun(true, s);
            } else {
              audio.play("levelup");
              setStatusBanner(
                `Wave ${s.wave} cleared! +${waveClearBonus} Run Gold. Next: ${WAVES[s.wave]?.label ?? ""}`,
              );
            }
          }

          // Effects decay
          for (let i = s.arcs.length - 1; i >= 0; i -= 1) {
            s.arcs[i].life -= dt;
            if (s.arcs[i].life <= 0) s.arcs.splice(i, 1);
          }
          for (let i = s.particles.length - 1; i >= 0; i -= 1) {
            const pt = s.particles[i];
            pt.x += pt.vx * dt;
            pt.y += pt.vy * dt;
            pt.life -= dt;
            if (pt.life <= 0) s.particles.splice(i, 1);
          }

          hudTimer += dt;
          if (hudDirty || hudTimer >= 0.25) {
            hudTimer = 0;
            syncHud(s);
          }
        }
      }

      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) {
        drawArena(ctx, stateRef.current);
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [audio, finishRun, syncHud]);

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const cx = ((event.clientX - rect.left) / rect.width) * CANVAS_W;
    const cy = ((event.clientY - rect.top) / rect.height) * CANVAS_H;
    const col = Math.floor(cx / TILE);
    const row = Math.floor(cy / TILE);
    const plotIdx = BUILDABLE_PLOTS.findIndex((p) => p.col === col && p.row === row);
    if (plotIdx >= 0) {
      placeOrSelectPlot(plotIdx);
    }
  };

  const selectedUpgradeCost = hud.selectedTower
    ? towerUpgradeCost(hud.selectedTower)
    : null;
  const selectedSellValue = hud.selectedTower
    ? Math.round(hud.selectedTower.investedGold * 0.7)
    : 0;
  const nextWaveLabel = WAVES[hud.wave]?.label ?? "All Waves Complete";

  return (
    <div className="space-y-4">
      {/* Top HUD */}
      <div className="grid grid-cols-1 gap-3 border-4 border-foreground/30 bg-background/90 p-3 sm:grid-cols-2 sm:items-center">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-heading text-xs">
            <span className="flex items-center gap-1.5 text-red-400">
              <Castle className="size-3.5" /> CASTLE {hud.castleHp}/{hud.maxCastleHp}
            </span>
            <span className="text-secondary">
              WAVE {hud.wave}/{TOTAL_WAVES}
            </span>
          </div>
          <HealthBar
            value={hud.castleHp}
            max={hud.maxCastleHp}
            variant="retro"
            className="h-4"
            progressBg="bg-red-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <Badge className="gap-1 border-amber-400 bg-amber-500/20 text-[10px] text-amber-300">
            <Coins className="size-3" /> RUN GOLD: {hud.runGold}
          </Badge>
          <Badge className="border-primary bg-primary/20 text-[10px] text-primary">
            SCORE {hud.score}
          </Badge>
          {(hud.phase === "won" || save.records.tower.cleared) && (
            <Badge className="gap-1 border-accent bg-accent text-[10px] text-accent-foreground">
              <CheckCircle2 className="size-3" /> CLEARED
            </Badge>
          )}
        </div>
      </div>

      {/* Arena Canvas */}
      <div className="relative mx-auto w-full max-w-[640px]">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onClick={handleCanvasClick}
          aria-label="Tower Defense arena"
          className="pixelated block w-full aspect-[10/7] cursor-pointer border-4 border-foreground bg-[#143021] select-none"
        />

        {hud.phase === "ready" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/85 p-4 text-center">
            <p className="font-heading text-base text-secondary sm:text-lg">
              PIXEL TOWER DEFENSE
            </p>
            <p className="max-w-md font-body text-lg text-foreground/90">
              Tap [+] plots to deploy Arrow, Frost, Cannon &amp; Arc towers with your
              per-run budget. Survive Wave 8 to claim victory!
            </p>
            <Button
              type="button"
              onClick={() => {
                stateRef.current.phase = "playing";
                syncHud(stateRef.current);
                audio.play("click");
              }}
            >
              <Play className="size-4" /> START DEFENSE
            </Button>
          </div>
        )}

        {hud.phase === "paused" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/78">
            <p className="font-heading text-lg text-accent">PAUSED</p>
            <Button type="button" onClick={togglePause}>
              <Play className="size-4" /> RESUME
            </Button>
          </div>
        )}

        {(hud.phase === "won" || hud.phase === "lost") && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/88 p-4 text-center">
            {hud.phase === "won" ? (
              <Trophy className="size-10 text-accent" />
            ) : (
              <Shield className="size-10 text-destructive" />
            )}
            <p
              className={
                hud.phase === "won"
                  ? "font-heading text-base text-accent sm:text-lg"
                  : "font-heading text-base text-destructive sm:text-lg"
              }
            >
              {hud.phase === "won" ? "BASTION VICTORY!" : "CASTLE BREACHED!"}
            </p>
            <p className="font-body text-xl text-foreground">
              Score: {hud.score} • Wave {hud.wave}/{TOTAL_WAVES} • Kills: {hud.kills}
            </p>
            <Button type="button" onClick={() => restartGame(true)}>
              <RotateCcw className="size-4" /> PLAY AGAIN
            </Button>
          </div>
        )}
      </div>

      {/* Wave & Status Controls */}
      <div className="space-y-3 border-4 border-foreground/40 bg-card p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-body text-base text-foreground sm:text-lg">
            {statusBanner}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={toggleSpeed}
              aria-label="Toggle game speed"
            >
              <FastForward className="size-4" /> {hud.speedMult}×
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={hud.phase !== "playing" && hud.phase !== "paused"}
              onClick={togglePause}
            >
              <Pause className="size-4" /> [P]
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={
                hud.waveActive ||
                hud.wave >= TOTAL_WAVES ||
                hud.phase === "won" ||
                hud.phase === "lost"
              }
              onClick={startNextWave}
            >
              <Zap className="size-4" />
              {hud.waveActive
                ? `WAVE ${hud.wave} ACTIVE`
                : `[N] SEND WAVE ${Math.min(TOTAL_WAVES, hud.wave + 1)}`}
            </Button>
          </div>
        </div>

        {/* Tower Build Palette */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TOWER_ORDER.map((kind, index) => {
            const def = TOWER_DEFS[kind];
            const active = hud.selectedTool === kind;
            const affordable = hud.runGold >= def.cost;
            return (
              <button
                key={kind}
                type="button"
                onClick={() => selectTool(kind)}
                className={`flex flex-col items-start gap-0.5 border-2 p-2 text-left transition-colors ${
                  active
                    ? "border-primary bg-primary/15"
                    : affordable
                      ? "border-foreground/30 bg-background hover:border-foreground/60"
                      : "border-foreground/20 bg-background/40 opacity-65"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span
                    className="font-heading text-[10px]"
                    style={{ color: def.color }}
                  >
                    [{index + 1}] {def.name}
                  </span>
                  <span className="font-heading text-[9px] text-amber-300">
                    {def.cost}g
                  </span>
                </div>
                <span className="font-body text-sm text-muted-foreground">
                  {def.tag}
                </span>
              </button>
            );
          })}
        </div>

        {/* Selected Plot / Tower Inspector */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-foreground/20 bg-background/70 p-2.5">
          {hud.selectedTower ? (
            <>
              <div className="space-y-0.5">
                <p
                  className="font-heading text-[11px]"
                  style={{ color: TOWER_DEFS[hud.selectedTower.kind].color }}
                >
                  {TOWER_DEFS[hud.selectedTower.kind].name.toUpperCase()} LV.
                  {hud.selectedTower.level}/3
                </p>
                <p className="font-body text-sm text-muted-foreground">
                  DMG {towerDamage(hud.selectedTower)} • Range{" "}
                  {towerRange(hud.selectedTower)} • Rate{" "}
                  {towerFireRate(hud.selectedTower).toFixed(2)}s
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={
                    selectedUpgradeCost === null ||
                    hud.runGold < selectedUpgradeCost ||
                    hud.phase === "won" ||
                    hud.phase === "lost"
                  }
                  onClick={upgradeSelectedTower}
                >
                  <ArrowUpCircle className="size-4" />
                  {selectedUpgradeCost === null
                    ? "MAX LEVEL"
                    : `[U] UPGRADE (${selectedUpgradeCost}g)`}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={hud.phase === "won" || hud.phase === "lost"}
                  onClick={sellSelectedTower}
                >
                  <Trash2 className="size-4" /> [X] SELL (+{selectedSellValue}g)
                </Button>
              </div>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1.5 font-body text-base text-muted-foreground">
                <Sparkles className="size-4 text-primary" />
                Empty Plot #{hud.selectedPlotIndex + 1} • Next: {nextWaveLabel}
              </span>
              <Button
                type="button"
                size="sm"
                disabled={
                  hud.runGold < TOWER_DEFS[hud.selectedTool].cost ||
                  hud.phase === "won" ||
                  hud.phase === "lost"
                }
                onClick={() => placeOrSelectPlot(hud.selectedPlotIndex)}
              >
                BUILD {TOWER_DEFS[hud.selectedTool].name.toUpperCase()} (
                {TOWER_DEFS[hud.selectedTool].cost}g)
              </Button>
            </>
          )}
        </div>

        <p className="font-body text-sm text-muted-foreground">
          Run Gold stays inside this defense run (Hero Gold untouched) • Keys: 1–4 Tower •
          WASD/Arrows Plot • Space Build • U Upgrade • X Sell • N Wave
        </p>
      </div>
    </div>
  );
}

export default TowerDefenseGame;
