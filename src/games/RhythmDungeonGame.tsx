import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Heart,
  Music2,
  Play,
  RotateCcw,
  Shield,
  Skull,
  Swords,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/8bit/badge";
import { Button } from "@/components/ui/8bit/button";
import { HealthBar } from "@/components/ui/8bit/health-bar";
import type { AudioApi, GameProps } from "@/lib/arcadeTypes";
import { useGameKeys } from "@/lib/useGameKeys";

const CANVAS_W = 480;
const CANVAS_H = 400;
const STAGE_H = 128;
const HIGHWAY_X = 64;
const HIGHWAY_W = CANVAS_W - HIGHWAY_X * 2;
const LANE_COUNT = 4;
const LANE_W = HIGHWAY_W / LANE_COUNT;
const HIT_LINE_Y = 348;
const TRAVEL_H = HIT_LINE_Y - STAGE_H;

const PERFECT_WINDOW = 0.068;
const GOOD_WINDOW = 0.145;
const EARLY_MISS_WINDOW = 0.22;

type Phase = "ready" | "playing" | "paused" | "ended";
type NoteKind = "attack" | "dodge";
type Judgment = "PERFECT" | "GOOD" | "MISS" | "BLOCKED";

interface FloorConfig {
  floor: 1 | 2 | 3;
  name: string;
  bpm: number;
  guardianMaxHp: number;
  strikeDamage: number;
  approachSec: number;
  bgColor: string;
  accentColor: string;
  guardianColor: string;
  pattern: ReadonlyArray<{ beatOffset: number; lane: number; kind: NoteKind }>;
}

const FLOORS: readonly FloorConfig[] = [
  {
    floor: 1,
    name: "CRYPT SKELETON",
    bpm: 95,
    guardianMaxHp: 110,
    strikeDamage: 2,
    approachSec: 1.55,
    bgColor: "#0c1624",
    accentColor: "#38bdf8",
    guardianColor: "#e2e8f0",
    pattern: [
      { beatOffset: 0, lane: 0, kind: "attack" },
      { beatOffset: 1, lane: 1, kind: "attack" },
      { beatOffset: 2, lane: 2, kind: "attack" },
      { beatOffset: 3, lane: 3, kind: "attack" },
      { beatOffset: 4, lane: 2, kind: "attack" },
      { beatOffset: 5, lane: 1, kind: "attack" },
      { beatOffset: 6, lane: 0, kind: "attack" },
      { beatOffset: 7, lane: 1, kind: "dodge" },
      { beatOffset: 8, lane: 1, kind: "attack" },
      { beatOffset: 9, lane: 3, kind: "attack" },
      { beatOffset: 10, lane: 0, kind: "attack" },
      { beatOffset: 11, lane: 2, kind: "attack" },
      { beatOffset: 12, lane: 0, kind: "attack" },
      { beatOffset: 13, lane: 2, kind: "attack" },
      { beatOffset: 14, lane: 3, kind: "attack" },
      { beatOffset: 15, lane: 2, kind: "dodge" },
    ],
  },
  {
    floor: 2,
    name: "SHADOW GARGOYLE",
    bpm: 112,
    guardianMaxHp: 155,
    strikeDamage: 3,
    approachSec: 1.38,
    bgColor: "#170e29",
    accentColor: "#a855f7",
    guardianColor: "#c084fc",
    pattern: [
      { beatOffset: 0, lane: 0, kind: "attack" },
      { beatOffset: 1, lane: 2, kind: "attack" },
      { beatOffset: 1.5, lane: 3, kind: "attack" },
      { beatOffset: 2, lane: 1, kind: "attack" },
      { beatOffset: 3, lane: 0, kind: "dodge" },
      { beatOffset: 4, lane: 1, kind: "attack" },
      { beatOffset: 4.5, lane: 2, kind: "attack" },
      { beatOffset: 5.5, lane: 3, kind: "attack" },
      { beatOffset: 6, lane: 2, kind: "attack" },
      { beatOffset: 7, lane: 0, kind: "attack" },
      { beatOffset: 8, lane: 3, kind: "attack" },
      { beatOffset: 8.5, lane: 1, kind: "attack" },
      { beatOffset: 9.5, lane: 0, kind: "attack" },
      { beatOffset: 10.5, lane: 2, kind: "attack" },
      { beatOffset: 11, lane: 3, kind: "dodge" },
      { beatOffset: 12, lane: 1, kind: "attack" },
      { beatOffset: 13, lane: 2, kind: "attack" },
      { beatOffset: 13.5, lane: 3, kind: "attack" },
      { beatOffset: 14.5, lane: 1, kind: "attack" },
      { beatOffset: 15, lane: 2, kind: "dodge" },
    ],
  },
  {
    floor: 3,
    name: "ABYSSAL LICH",
    bpm: 128,
    guardianMaxHp: 200,
    strikeDamage: 4,
    approachSec: 1.22,
    bgColor: "#1d0b14",
    accentColor: "#f43f5e",
    guardianColor: "#fb7185",
    pattern: [
      { beatOffset: 0, lane: 0, kind: "attack" },
      { beatOffset: 0.5, lane: 3, kind: "attack" },
      { beatOffset: 1, lane: 1, kind: "attack" },
      { beatOffset: 1.5, lane: 2, kind: "attack" },
      { beatOffset: 2, lane: 3, kind: "attack" },
      { beatOffset: 2.5, lane: 1, kind: "attack" },
      { beatOffset: 3, lane: 0, kind: "dodge" },
      { beatOffset: 4, lane: 2, kind: "attack" },
      { beatOffset: 4.5, lane: 0, kind: "attack" },
      { beatOffset: 5, lane: 3, kind: "attack" },
      { beatOffset: 5.5, lane: 1, kind: "attack" },
      { beatOffset: 6.5, lane: 2, kind: "attack" },
      { beatOffset: 7, lane: 3, kind: "dodge" },
      { beatOffset: 8, lane: 1, kind: "attack" },
      { beatOffset: 8.5, lane: 2, kind: "attack" },
      { beatOffset: 9, lane: 0, kind: "attack" },
      { beatOffset: 9.5, lane: 3, kind: "attack" },
      { beatOffset: 10, lane: 2, kind: "attack" },
      { beatOffset: 10.5, lane: 1, kind: "attack" },
      { beatOffset: 11, lane: 2, kind: "dodge" },
      { beatOffset: 12, lane: 3, kind: "attack" },
      { beatOffset: 12.5, lane: 1, kind: "attack" },
      { beatOffset: 13, lane: 0, kind: "attack" },
      { beatOffset: 13.5, lane: 2, kind: "attack" },
      { beatOffset: 14.5, lane: 3, kind: "attack" },
      { beatOffset: 15, lane: 1, kind: "dodge" },
    ],
  },
];

const LANE_LABELS = ["D / ◄", "F / ▼", "J / ▲", "K / ►"] as const;
const LANE_SHORT = ["D", "F", "J", "K"] as const;
const LANE_COLORS = ["#38bdf8", "#84cc16", "#facc15", "#ec4899"] as const;

interface HighwayNote {
  id: number;
  lane: number;
  kind: NoteKind;
  targetTime: number;
  resolved: boolean;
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

interface FloatingFeedback {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

interface RhythmState {
  phase: Phase;
  floorIndex: number;
  hp: number;
  maxHp: number;
  guardianHp: number;
  guardianMaxHp: number;
  score: number;
  combo: number;
  maxCombo: number;
  perfects: number;
  goods: number;
  misses: number;
  hasCleared: boolean;
  songTime: number;
  lastBeatTick: number;
  generatedMeasures: number;
  nextNoteId: number;
  notes: HighwayNote[];
  laneFlash: [number, number, number, number];
  heroFlash: number;
  heroShieldFlash: number;
  heroHurtFlash: number;
  guardianHitFlash: number;
  floorTransitionTimer: number;
  lastJudgment: Judgment | null;
  lastJudgmentTimer: number;
  bannerText: string;
  bannerTimer: number;
  particles: Particle[];
  feedbacks: FloatingFeedback[];
  // Hybrid audio-clock / performance.now tracking
  lastPerfSec: number;
  audioAnchorSongTime: number;
  audioAnchorClockTime: number | null;
  lastObservedAudioNow: number;
  audioStallSec: number;
  audioStalled: boolean;
  audioPulsePhase: number;
}

interface RhythmHud {
  phase: Phase;
  floor: 1 | 2 | 3;
  floorName: string;
  bpm: number;
  hp: number;
  maxHp: number;
  guardianHp: number;
  guardianMaxHp: number;
  score: number;
  combo: number;
  multiplier: number;
  perfects: number;
  goods: number;
  misses: number;
  hasCleared: boolean;
  lastJudgment: Judgment | null;
}

function getMultiplier(combo: number): number {
  return Math.min(2.5, 1 + Math.floor(combo / 4) * 0.25);
}

function appendMeasureNotes(
  notes: HighwayNote[],
  floor: FloorConfig,
  measureIndex: number,
  startId: number,
): number {
  const beatSec = 60 / floor.bpm;
  const leadInSec = 3 * beatSec;
  const measureStartBeat = measureIndex * 16;
  let id = startId;

  for (const item of floor.pattern) {
    notes.push({
      id: id++,
      lane: item.lane,
      kind: item.kind,
      targetTime: leadInSec + (measureStartBeat + item.beatOffset) * beatSec,
      resolved: false,
    });
  }
  return id;
}

function createInitialRhythm(maxHp: number, phase: Phase): RhythmState {
  const floor = FLOORS[0];
  const notes: HighwayNote[] = [];
  let nextNoteId = appendMeasureNotes(notes, floor, 0, 1);
  nextNoteId = appendMeasureNotes(notes, floor, 1, nextNoteId);

  return {
    phase,
    floorIndex: 0,
    hp: maxHp,
    maxHp,
    guardianHp: floor.guardianMaxHp,
    guardianMaxHp: floor.guardianMaxHp,
    score: 0,
    combo: 0,
    maxCombo: 0,
    perfects: 0,
    goods: 0,
    misses: 0,
    hasCleared: false,
    songTime: 0,
    lastBeatTick: -1,
    generatedMeasures: 2,
    nextNoteId,
    notes,
    laneFlash: [0, 0, 0, 0],
    heroFlash: 0,
    heroShieldFlash: 0,
    heroHurtFlash: 0,
    guardianHitFlash: 0,
    floorTransitionTimer: 0,
    lastJudgment: null,
    lastJudgmentTimer: 0,
    bannerText: `FLOOR 1: ${floor.name} (${floor.bpm} BPM)`,
    bannerTimer: 2.0,
    particles: [],
    feedbacks: [],
    lastPerfSec: 0,
    audioAnchorSongTime: 0,
    audioAnchorClockTime: null,
    lastObservedAudioNow: 0,
    audioStallSec: 0,
    audioStalled: false,
    audioPulsePhase: 0,
  };
}

function resetAudioClockSync(s: RhythmState) {
  s.lastPerfSec = 0;
  s.audioAnchorClockTime = null;
  s.audioStallSec = 0;
  s.audioStalled = false;
}

function setupFloor(s: RhythmState, floorIndex: number) {
  const floor = FLOORS[floorIndex];
  const notes: HighwayNote[] = [];
  let nextId = appendMeasureNotes(notes, floor, 0, s.nextNoteId);
  nextId = appendMeasureNotes(notes, floor, 1, nextId);

  s.floorIndex = floorIndex;
  s.guardianHp = floor.guardianMaxHp;
  s.guardianMaxHp = floor.guardianMaxHp;
  s.songTime = 0;
  s.lastBeatTick = -1;
  s.generatedMeasures = 2;
  s.nextNoteId = nextId;
  s.notes = notes;
  s.floorTransitionTimer = 0;
  s.bannerText = `FLOOR ${floor.floor}: ${floor.name} (${floor.bpm} BPM)`;
  s.bannerTimer = 2.2;
  s.audioAnchorSongTime = 0;
  s.lastObservedAudioNow = 0;
  resetAudioClockSync(s);
}

function syncSongClock(s: RhythmState, audio: AudioApi): number {
  const clk = audio.getAudioClock();
  const perfSec = performance.now() / 1000;
  const perfDelta =
    s.lastPerfSec > 0 ? Math.min(0.05, Math.max(0, perfSec - s.lastPerfSec)) : 0;
  s.lastPerfSec = perfSec;

  const prevTime = s.songTime;

  if (audio.enabled && clk.now > 0) {
    if (s.audioAnchorClockTime === null) {
      s.audioAnchorClockTime = clk.now;
      s.audioAnchorSongTime = s.songTime;
      s.lastObservedAudioNow = clk.now;
      s.audioStallSec = 0;
      s.audioStalled = false;
      s.songTime += perfDelta;
    } else if (clk.now > s.lastObservedAudioNow) {
      if (s.audioStalled) {
        s.songTime += perfDelta;
        s.audioAnchorClockTime = clk.now;
        s.audioAnchorSongTime = s.songTime;
        s.audioStalled = false;
      } else {
        const target = s.audioAnchorSongTime + (clk.now - s.audioAnchorClockTime);
        if (target - s.songTime > 0.08 || target < s.songTime) {
          s.audioAnchorClockTime = clk.now;
          s.audioAnchorSongTime = s.songTime;
        } else {
          s.songTime = target;
        }
      }
      s.lastObservedAudioNow = clk.now;
      s.audioStallSec = 0;
    } else if (s.audioStalled) {
      s.songTime += perfDelta;
    } else {
      s.audioStallSec += perfDelta;
      if (s.audioStallSec > 0.06) {
        s.audioStalled = true;
        s.songTime += perfDelta;
      }
    }
  } else {
    s.audioAnchorClockTime = null;
    s.audioStallSec = 0;
    s.audioStalled = false;
    s.songTime += perfDelta;
  }

  if (audio.enabled && clk.beatInterval > 0 && clk.now > 0 && !s.audioStalled) {
    const raw = (clk.now - clk.startTime) / clk.beatInterval;
    s.audioPulsePhase = raw - Math.floor(raw);
  } else {
    const beatSec = 60 / FLOORS[s.floorIndex].bpm;
    const raw = s.songTime / beatSec;
    s.audioPulsePhase = raw - Math.floor(raw);
  }

  return Math.max(0, s.songTime - prevTime);
}

function spawnRhythmParticles(
  list: Particle[],
  x: number,
  y: number,
  color: string,
  count: number,
) {
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const spd = 45 + Math.random() * 105;
    list.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      life: 0.28 + Math.random() * 0.2,
      color,
      size: 3 + (i % 2),
    });
  }
}

function laneCenterX(lane: number): number {
  return HIGHWAY_X + lane * LANE_W + LANE_W / 2;
}

function drawRhythmScene(ctx: CanvasRenderingContext2D, s: RhythmState) {
  const floor = FLOORS[s.floorIndex];
  const beatSec = 60 / floor.bpm;
  const beatBob = Math.sin((s.songTime / beatSec) * Math.PI * 2) * 3;

  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = floor.bgColor;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Dungeon battle stage header area
  ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
  ctx.fillRect(0, 0, CANVAS_W, STAGE_H);
  // Brick parapet divider
  ctx.fillStyle = "#334155";
  ctx.fillRect(0, STAGE_H - 12, CANVAS_W, 12);
  ctx.fillStyle = floor.accentColor;
  ctx.fillRect(0, STAGE_H - 12, CANVAS_W, 2);

  // Floor torches pulsing on the beat
  const torchPulse = Math.abs(Math.sin((s.songTime / beatSec) * Math.PI)) > 0.5 ? "#facc15" : "#f97316";
  for (const tx of [34, CANVAS_W - 34]) {
    ctx.fillStyle = "rgba(250, 204, 21, 0.14)";
    ctx.beginPath();
    ctx.arc(tx, 52, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#78350f";
    ctx.fillRect(tx - 4, 56, 8, 12);
    ctx.fillStyle = torchPulse;
    ctx.fillRect(tx - 4, 46, 8, 10);
  }

  // Check if a Dodge strike is telegraphing within 1.1s of hit line
  const dodgeWarning = s.notes.some(
    (n) =>
      !n.resolved &&
      n.kind === "dodge" &&
      n.targetTime - s.songTime > -0.05 &&
      n.targetTime - s.songTime <= 1.15,
  );

  // Hero sprite (left)
  const hx = 108;
  const hy = Math.round(78 + beatBob * 0.7);
  if (s.heroShieldFlash > 0) {
    ctx.strokeStyle = "#22d3ee";
    ctx.lineWidth = 3;
    ctx.strokeRect(hx - 20, hy - 22, 42, 42);
  }
  ctx.fillStyle =
    s.heroHurtFlash > 0 ? "#ef4444" : s.heroFlash > 0 ? "#fef08a" : "#38bdf8";
  ctx.fillRect(hx - 10, hy - 6, 20, 22);
  ctx.fillStyle = "#fde68a";
  ctx.fillRect(hx - 8, hy - 18, 16, 12);
  ctx.fillStyle = "#ef4444";
  ctx.fillRect(hx - 10, hy - 18, 20, 4);
  // Sword & Shield
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(hx + 12, hy - 16 - (s.heroFlash > 0 ? 6 : 0), 5, 18);
  ctx.fillStyle = s.heroShieldFlash > 0 ? "#22d3ee" : "#94a3b8";
  ctx.fillRect(hx - 17, hy - 4, 7, 14);

  // Guardian Boss sprite (right)
  const gx = CANVAS_W - 116;
  const gy = Math.round(72 - beatBob);
  if (dodgeWarning) {
    const warnPulse = Math.floor(s.songTime * 16) % 2 === 0;
    ctx.strokeStyle = warnPulse ? "#ef4444" : "#f97316";
    ctx.lineWidth = 3;
    ctx.strokeRect(gx - 28, gy - 32, 56, 58);
    ctx.fillStyle = "#ef4444";
    ctx.font = '8px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.fillText("! STRIKE !", gx, gy - 38);
  }

  const gColor = s.guardianHitFlash > 0 ? "#ffffff" : floor.guardianColor;
  ctx.fillStyle = gColor;
  ctx.fillRect(gx - 18, gy - 16, 36, 36);
  if (floor.floor === 1) {
    // Crypt Skeleton skull & ribs
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(gx - 10, gy - 8, 6, 6);
    ctx.fillRect(gx + 4, gy - 8, 6, 6);
    ctx.fillRect(gx - 8, gy + 6, 16, 4);
  } else if (floor.floor === 2) {
    // Shadow Gargoyle horns & wings
    ctx.fillStyle = gColor;
    ctx.fillRect(gx - 26, gy - 10, 8, 20);
    ctx.fillRect(gx + 18, gy - 10, 8, 20);
    ctx.fillRect(gx - 16, gy - 26, 6, 10);
    ctx.fillRect(gx + 10, gy - 26, 6, 10);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(gx - 9, gy - 8, 5, 5);
    ctx.fillRect(gx + 4, gy - 8, 5, 5);
  } else {
    // Abyssal Lich crown & robe
    ctx.fillStyle = "#facc15";
    ctx.fillRect(gx - 14, gy - 25, 28, 8);
    ctx.fillRect(gx - 14, gy - 30, 5, 5);
    ctx.fillRect(gx - 2, gy - 32, 5, 7);
    ctx.fillRect(gx + 9, gy - 30, 5, 5);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(gx - 10, gy - 7, 6, 6);
    ctx.fillRect(gx + 4, gy - 7, 6, 6);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(gx - 8, gy - 5, 3, 3);
    ctx.fillRect(gx + 6, gy - 5, 3, 3);
  }

  // Guardian in-canvas mini HP bar
  const gPct = Math.max(0, Math.min(1, s.guardianHp / s.guardianMaxHp));
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(gx - 38, 104, 76, 8);
  ctx.fillStyle = floor.accentColor;
  ctx.fillRect(gx - 37, 105, Math.round(74 * gPct), 6);

  // Beat pulse indicator center stage
  ctx.fillStyle = "#f8fafc";
  ctx.font = '8px "Press Start 2P", monospace';
  ctx.textAlign = "center";
  ctx.fillText(`FLOOR ${floor.floor} // ${floor.bpm} BPM`, CANVAS_W / 2, 22);
  const pulseOn = s.audioPulsePhase < 0.3;
  ctx.fillStyle = pulseOn ? "#facc15" : "rgba(148, 163, 184, 0.3)";
  ctx.fillRect(CANVAS_W / 2 - 36, 28, 72, 4);

  // Highway frame
  ctx.fillStyle = "#090d1a";
  ctx.fillRect(HIGHWAY_X, STAGE_H, HIGHWAY_W, CANVAS_H - STAGE_H);

  // Lane columns & active flash
  for (let lane = 0; lane < LANE_COUNT; lane += 1) {
    const lx = HIGHWAY_X + lane * LANE_W;
    ctx.fillStyle = lane % 2 === 0 ? "rgba(30, 41, 59, 0.45)" : "rgba(15, 23, 42, 0.55)";
    ctx.fillRect(lx, STAGE_H, LANE_W, CANVAS_H - STAGE_H);
    if (s.laneFlash[lane] > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${s.laneFlash[lane] * 0.25})`;
      ctx.fillRect(lx, STAGE_H, LANE_W, CANVAS_H - STAGE_H);
    }
    if (lane > 0) {
      ctx.fillStyle = "rgba(148, 163, 184, 0.25)";
      ctx.fillRect(lx - 1, STAGE_H, 2, CANVAS_H - STAGE_H);
    }
  }

  // Side highway borders
  ctx.fillStyle = floor.accentColor;
  ctx.fillRect(HIGHWAY_X - 4, STAGE_H, 4, CANVAS_H - STAGE_H);
  ctx.fillRect(HIGHWAY_X + HIGHWAY_W, STAGE_H, 4, CANVAS_H - STAGE_H);

  // Beat grid lines scrolling at floor BPM
  const firstBeat = Math.floor((s.songTime - 0.1) / beatSec);
  const lastBeat = Math.ceil((s.songTime + floor.approachSec) / beatSec);
  for (let b = firstBeat; b <= lastBeat; b += 1) {
    const bt = b * beatSec;
    const ny = HIT_LINE_Y - ((bt - s.songTime) / floor.approachSec) * TRAVEL_H;
    if (ny >= STAGE_H && ny <= CANVAS_H) {
      ctx.fillStyle = b % 4 === 0 ? "rgba(248, 250, 252, 0.26)" : "rgba(148, 163, 184, 0.12)";
      ctx.fillRect(HIGHWAY_X, Math.round(ny), HIGHWAY_W, b % 4 === 0 ? 2 : 1);
    }
  }

  // Judgment Hit Line & Receptors
  ctx.fillStyle = "rgba(248, 250, 252, 0.85)";
  ctx.fillRect(HIGHWAY_X, HIT_LINE_Y - 2, HIGHWAY_W, 4);

  for (let lane = 0; lane < LANE_COUNT; lane += 1) {
    const cx = Math.round(laneCenterX(lane));
    const active = s.laneFlash[lane] > 0;
    ctx.strokeStyle = active ? "#ffffff" : LANE_COLORS[lane];
    ctx.lineWidth = active ? 3 : 2;
    ctx.strokeRect(cx - 26, HIT_LINE_Y - 14, 52, 28);
    ctx.fillStyle = active ? LANE_COLORS[lane] : "rgba(15, 23, 42, 0.85)";
    ctx.fillRect(cx - 24, HIT_LINE_Y - 12, 48, 24);
    ctx.fillStyle = active ? "#090d1a" : "#e2e8f0";
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.fillText(LANE_SHORT[lane], cx, HIT_LINE_Y + 5);
  }

  // Notes
  for (const note of s.notes) {
    if (note.resolved) continue;
    const timeDiff = note.targetTime - s.songTime;
    const y = HIT_LINE_Y - (timeDiff / floor.approachSec) * TRAVEL_H;
    if (y < STAGE_H - 18 || y > CANVAS_H + 18) continue;

    const cx = Math.round(laneCenterX(note.lane));
    const cy = Math.round(y);

    if (note.kind === "attack") {
      // Attack note: cyan/lane-accent sword crystal
      ctx.fillStyle = LANE_COLORS[note.lane];
      ctx.fillRect(cx - 24, cy - 11, 48, 22);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(cx - 20, cy - 7, 40, 14);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(cx - 12, cy - 3, 24, 6);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(cx - 3, cy - 6, 6, 12);
    } else {
      // Dodge/Shield note: bright crimson-orange warning shield block
      const blink = Math.floor(s.songTime * 18) % 2 === 0;
      ctx.fillStyle = blink ? "#ef4444" : "#f97316";
      ctx.fillRect(cx - 26, cy - 12, 52, 24);
      ctx.fillStyle = "#450a0a";
      ctx.fillRect(cx - 22, cy - 8, 44, 16);
      ctx.fillStyle = "#fef08a";
      ctx.fillRect(cx - 3, cy - 6, 6, 8);
      ctx.fillRect(cx - 3, cy + 4, 6, 3);
    }
  }

  // Particles
  for (const p of s.particles) {
    ctx.fillStyle = p.color;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
  }

  // Floating feedback
  ctx.font = '8px "Press Start 2P", monospace';
  ctx.textAlign = "center";
  for (const fb of s.feedbacks) {
    ctx.fillStyle = fb.color;
    ctx.fillText(fb.text, Math.round(fb.x), Math.round(fb.y));
  }

  // Center judgment banner
  if (s.lastJudgment && s.lastJudgmentTimer > 0) {
    ctx.font = '12px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.fillStyle =
      s.lastJudgment === "PERFECT"
        ? "#facc15"
        : s.lastJudgment === "BLOCKED"
          ? "#22d3ee"
          : s.lastJudgment === "GOOD"
            ? "#84cc16"
            : "#ef4444";
    ctx.fillText(s.lastJudgment, CANVAS_W / 2, 166);
  }

  if (s.bannerTimer > 0 && s.phase === "playing") {
    ctx.fillStyle = "rgba(9, 13, 26, 0.9)";
    ctx.fillRect(42, 46, CANVAS_W - 84, 28);
    ctx.strokeStyle = floor.accentColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(42, 46, CANVAS_W - 84, 28);
    ctx.fillStyle = "#f8fafc";
    ctx.font = '9px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.fillText(s.bannerText, CANVAS_W / 2, 64);
  }
}

export function RhythmDungeonGame({ perks, audio, onReward }: GameProps) {
  const maxHp = 10 + perks.bonusHp * 2;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rewardedRef = useRef(false);
  const stateRef = useRef<RhythmState>(createInitialRhythm(maxHp, "ready"));

  const [hud, setHud] = useState<RhythmHud>({
    phase: "ready",
    floor: 1,
    floorName: FLOORS[0].name,
    bpm: FLOORS[0].bpm,
    hp: maxHp,
    maxHp,
    guardianHp: FLOORS[0].guardianMaxHp,
    guardianMaxHp: FLOORS[0].guardianMaxHp,
    score: 0,
    combo: 0,
    multiplier: 1,
    perfects: 0,
    goods: 0,
    misses: 0,
    hasCleared: false,
    lastJudgment: null,
  });

  const syncHud = useCallback((s: RhythmState) => {
    const floor = FLOORS[s.floorIndex];
    setHud({
      phase: s.phase,
      floor: floor.floor,
      floorName: floor.name,
      bpm: floor.bpm,
      hp: s.hp,
      maxHp: s.maxHp,
      guardianHp: s.guardianHp,
      guardianMaxHp: s.guardianMaxHp,
      score: s.score,
      combo: s.combo,
      multiplier: getMultiplier(s.combo),
      perfects: s.perfects,
      goods: s.goods,
      misses: s.misses,
      hasCleared: s.hasCleared,
      lastJudgment: s.lastJudgmentTimer > 0 ? s.lastJudgment : null,
    });
  }, []);

  const finishRun = useCallback(
    (s: RhythmState) => {
      if (rewardedRef.current) return;
      rewardedRef.current = true;
      s.phase = "ended";
      if (s.hasCleared) {
        audio.play("success");
      } else {
        audio.play("error");
      }
      syncHud(s);
      const floorReached = s.floorIndex + 1;
      const xp = s.score > 0
        ? Math.min(130, 8 + (floorReached - 1) * 18 + Math.floor(s.score / 110))
        : 0;
      const gold = s.score > 0
        ? Math.min(65, 3 + floorReached * 4 + (s.hasCleared ? 18 : 0))
        : 0;
      onReward({
        gameId: "rhythm",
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
      const freshMaxHp = 10 + perks.bonusHp * 2;
      const fresh = createInitialRhythm(freshMaxHp, autoPlay ? "playing" : "ready");
      stateRef.current = fresh;
      if (autoPlay) audio.play("click");
      syncHud(fresh);
    },
    [audio, perks.bonusHp, syncHud],
  );

  const applyDodgeMiss = useCallback(
    (s: RhythmState, x: number, y: number) => {
      const floor = FLOORS[s.floorIndex];
      const dmg = Math.max(1, floor.strikeDamage - perks.damageReduction);
      s.hp = Math.max(0, s.hp - dmg);
      s.heroHurtFlash = 0.25;
      s.combo = 0;
      s.misses += 1;
      s.lastJudgment = "MISS";
      s.lastJudgmentTimer = 0.55;
      audio.play("hit");
      spawnRhythmParticles(s.particles, x, y, "#ef4444", 10);
      s.feedbacks.push({
        x: 108,
        y: 52,
        text: `-${dmg} HP`,
        color: "#ef4444",
        life: 0.75,
      });
      if (s.hp <= 0) {
        finishRun(s);
      }
    },
    [audio, finishRun, perks.damageReduction],
  );

  const handleGuardianDefeated = useCallback(
    (s: RhythmState) => {
      const floor = FLOORS[s.floorIndex];
      const bonus = 300 * floor.floor;
      s.score += bonus;
      spawnRhythmParticles(s.particles, CANVAS_W - 116, 72, "#facc15", 18);

      if (s.floorIndex < FLOORS.length - 1) {
        s.hp = Math.min(s.maxHp, s.hp + 2);
        s.notes = [];
        s.floorTransitionTimer = 1.5;
        const nextFloor = FLOORS[s.floorIndex + 1];
        s.bannerText = `${floor.name} SLAIN! NEXT: ${nextFloor.bpm} BPM`;
        s.bannerTimer = 1.5;
        audio.play("levelup");
      } else {
        s.score += s.hp * 40;
        s.hasCleared = true;
        finishRun(s);
      }
    },
    [audio, finishRun],
  );

  const hitLane = useCallback(
    (lane: number) => {
      const s = stateRef.current;
      if (s.phase === "ready") {
        resetAudioClockSync(s);
        s.phase = "playing";
        audio.play("click");
        syncHud(s);
        return;
      }
      if (s.phase !== "playing" || s.floorTransitionTimer > 0) return;

      syncSongClock(s, audio);
      s.laneFlash[lane] = 1;

      let candidateIdx = -1;
      let bestAbs = Infinity;
      for (let i = 0; i < s.notes.length; i += 1) {
        const note = s.notes[i];
        if (note.resolved || note.lane !== lane) continue;
        const diff = note.targetTime - s.songTime;
        const abs = Math.abs(diff);
        if (diff >= -GOOD_WINDOW && diff <= EARLY_MISS_WINDOW && abs < bestAbs) {
          bestAbs = abs;
          candidateIdx = i;
        }
      }

      if (candidateIdx < 0) {
        return;
      }

      const [hitNote] = s.notes.splice(candidateIdx, 1);
      const cx = laneCenterX(lane);

      if (bestAbs <= GOOD_WINDOW) {
        const isPerfect = bestAbs <= PERFECT_WINDOW;
        s.combo += 1;
        if (s.combo > s.maxCombo) s.maxCombo = s.combo;
        const mult = getMultiplier(s.combo);

        if (isPerfect) s.perfects += 1;
        else s.goods += 1;

        if (hitNote.kind === "attack") {
          const dmg = Math.round((isPerfect ? 8 : 5) * mult);
          const pts = Math.round((isPerfect ? 120 : 70) * mult);
          s.score += pts;
          s.guardianHp = Math.max(0, s.guardianHp - dmg);
          s.heroFlash = 0.18;
          s.guardianHitFlash = 0.16;
          s.lastJudgment = isPerfect ? "PERFECT" : "GOOD";
          s.lastJudgmentTimer = 0.45;
          audio.play(isPerfect ? "sword" : "beat");
          spawnRhythmParticles(
            s.particles,
            cx,
            HIT_LINE_Y,
            isPerfect ? "#facc15" : "#84cc16",
            isPerfect ? 10 : 6,
          );
          s.feedbacks.push({
            x: CANVAS_W - 116,
            y: 44,
            text: `-${dmg}`,
            color: isPerfect ? "#facc15" : "#84cc16",
            life: 0.55,
          });
          if (s.guardianHp <= 0) {
            handleGuardianDefeated(s);
          }
        } else {
          const pts = Math.round((isPerfect ? 140 : 90) * mult);
          s.score += pts;
          s.heroShieldFlash = 0.28;
          s.lastJudgment = "BLOCKED";
          s.lastJudgmentTimer = 0.5;
          audio.play("boost");
          spawnRhythmParticles(s.particles, cx, HIT_LINE_Y, "#22d3ee", 12);
          s.feedbacks.push({
            x: 108,
            y: 44,
            text: isPerfect ? "PARRY!" : "BLOCKED!",
            color: "#22d3ee",
            life: 0.65,
          });
        }
      } else {
        // Early whiff inside miss window
        if (hitNote.kind === "dodge") {
          applyDodgeMiss(s, cx, HIT_LINE_Y);
        } else {
          s.combo = 0;
          s.misses += 1;
          s.lastJudgment = "MISS";
          s.lastJudgmentTimer = 0.45;
          audio.play("error");
          spawnRhythmParticles(s.particles, cx, HIT_LINE_Y, "#ef4444", 5);
        }
      }

      syncHud(s);
    },
    [applyDodgeMiss, audio, handleGuardianDefeated, syncHud],
  );

  useGameKeys(
    (event) => {
      const key = event.key.toLowerCase();
      const laneMap: Record<string, number> = {
        d: 0,
        arrowleft: 0,
        f: 1,
        arrowdown: 1,
        j: 2,
        arrowup: 2,
        k: 3,
        arrowright: 3,
      };
      const lane = laneMap[key];
      if (lane !== undefined) {
        event.preventDefault();
        if (!event.repeat) hitLane(lane);
        return;
      }
      if (event.key === " " || event.key === "Enter") {
        const s = stateRef.current;
        if (s.phase === "ready" || s.phase === "ended") {
          event.preventDefault();
          restartGame(true);
        } else if (s.phase === "paused") {
          event.preventDefault();
          resetAudioClockSync(s);
          s.phase = "playing";
          audio.play("click");
          syncHud(s);
        }
      }
    },
    true,
  );

  useEffect(() => {
    let rafId = 0;

    const onVisibility = () => {
      const s = stateRef.current;
      if (document.hidden && s.phase === "playing") {
        s.phase = "paused";
        resetAudioClockSync(s);
        syncHud(s);
      } else if (!document.hidden && s.phase === "paused") {
        resetAudioClockSync(s);
        s.phase = "playing";
        syncHud(s);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    const step = () => {
      const s = stateRef.current;

      if (s.phase === "playing" && !document.hidden) {
        const dt = syncSongClock(s, audio);
        const floor = FLOORS[s.floorIndex];
        const beatSec = 60 / floor.bpm;
        let hudDirty = false;

        if (s.bannerTimer > 0) s.bannerTimer = Math.max(0, s.bannerTimer - dt);
        if (s.lastJudgmentTimer > 0) {
          s.lastJudgmentTimer = Math.max(0, s.lastJudgmentTimer - dt);
        }
        if (s.heroFlash > 0) s.heroFlash = Math.max(0, s.heroFlash - dt);
        if (s.heroShieldFlash > 0) s.heroShieldFlash = Math.max(0, s.heroShieldFlash - dt);
        if (s.heroHurtFlash > 0) s.heroHurtFlash = Math.max(0, s.heroHurtFlash - dt);
        if (s.guardianHitFlash > 0) s.guardianHitFlash = Math.max(0, s.guardianHitFlash - dt);

        for (let i = 0; i < LANE_COUNT; i += 1) {
          if (s.laneFlash[i] > 0) s.laneFlash[i] = Math.max(0, s.laneFlash[i] - dt * 6);
        }

        if (s.floorTransitionTimer > 0) {
          s.floorTransitionTimer = Math.max(0, s.floorTransitionTimer - dt);
          if (s.floorTransitionTimer <= 0 && s.floorIndex < FLOORS.length - 1) {
            setupFloor(s, s.floorIndex + 1);
            hudDirty = true;
          }
        } else {
          // Metronome pulse synced to beat grid
          const beatIdx = Math.floor(s.songTime / beatSec);
          if (beatIdx > s.lastBeatTick) {
            s.lastBeatTick = beatIdx;
            audio.play("beat");
          }

          // Ensure at least 1 measure ahead is always generated
          const currentMeasure = Math.floor(s.songTime / (16 * beatSec));
          while (s.generatedMeasures <= currentMeasure + 2) {
            s.nextNoteId = appendMeasureNotes(
              s.notes,
              floor,
              s.generatedMeasures,
              s.nextNoteId,
            );
            s.generatedMeasures += 1;
          }

          // Detect missed notes passing the hit window
          for (let i = s.notes.length - 1; i >= 0; i -= 1) {
            const note = s.notes[i];
            if (note.resolved) {
              s.notes.splice(i, 1);
              continue;
            }
            if (s.songTime - note.targetTime > GOOD_WINDOW) {
              note.resolved = true;
              const cx = laneCenterX(note.lane);
              if (note.kind === "dodge") {
                applyDodgeMiss(s, cx, HIT_LINE_Y);
              } else {
                s.combo = 0;
                s.misses += 1;
                s.lastJudgment = "MISS";
                s.lastJudgmentTimer = 0.45;
                audio.play("error");
                s.feedbacks.push({
                  x: cx,
                  y: HIT_LINE_Y - 12,
                  text: "MISS",
                  color: "#ef4444",
                  life: 0.45,
                });
              }
              s.notes.splice(i, 1);
              hudDirty = true;
              if (s.phase !== "playing") break;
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

        for (let i = s.feedbacks.length - 1; i >= 0; i -= 1) {
          const fb = s.feedbacks[i];
          fb.y -= 26 * dt;
          fb.life -= dt;
          if (fb.life <= 0) s.feedbacks.splice(i, 1);
        }

        if (hudDirty && stateRef.current.phase === "playing") {
          syncHud(stateRef.current);
        }
      }

      const ctx = canvasRef.current?.getContext("2d");
      if (ctx) drawRhythmScene(ctx, stateRef.current);

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [applyDodgeMiss, audio, syncHud]);

  const handleCanvasPointer = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const s = stateRef.current;
    if (s.phase === "ready") {
      resetAudioClockSync(s);
      s.phase = "playing";
      audio.play("click");
      syncHud(s);
      return;
    }
    if (s.phase !== "playing") return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = ((event.clientX - rect.left) / rect.width) * CANVAS_W;
    if (x >= HIGHWAY_X && x <= HIGHWAY_X + HIGHWAY_W) {
      const lane = Math.max(0, Math.min(3, Math.floor((x - HIGHWAY_X) / LANE_W)));
      hitLane(lane);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 border-4 border-foreground/30 bg-background/90 p-3 sm:grid-cols-2 sm:items-center">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-heading text-xs">
            <span className="flex items-center gap-1.5 text-primary">
              <Heart className="size-3.5 fill-current" />
              HERO HP {hud.hp}/{hud.maxHp}
            </span>
            <span className="text-secondary">
              FLOOR {hud.floor}/3 • {hud.bpm} BPM
            </span>
          </div>
          <HealthBar
            value={hud.hp}
            max={hud.maxHp}
            variant="retro"
            className="h-3.5"
            progressBg="bg-primary"
          />
          <div className="flex items-center justify-between font-heading text-[10px] pt-1">
            <span className="flex items-center gap-1 text-rose-400">
              <Skull className="size-3" /> {hud.floorName}
            </span>
            <span>
              {hud.guardianHp}/{hud.guardianMaxHp}
            </span>
          </div>
          <HealthBar
            value={hud.guardianHp}
            max={hud.guardianMaxHp}
            variant="retro"
            className="h-3"
            progressBg="bg-secondary"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
          <Badge className="gap-1 bg-yellow-500/20 border-yellow-400 text-yellow-300 text-[10px]">
            <Swords className="size-3" /> COMBO {hud.combo} (x{hud.multiplier.toFixed(2)})
          </Badge>
          <Badge className="bg-primary/20 border-primary text-primary text-[10px]">
            SCORE {hud.score}
          </Badge>
          <Badge variant="outline" className="border-foreground/30 text-[10px]">
            P:{hud.perfects} G:{hud.goods} M:{hud.misses}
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
          aria-label="Rhythm Dungeon highway canvas"
          className="pixelated block w-full aspect-[6/5] cursor-pointer border-4 border-foreground bg-[#0c1624] select-none touch-none"
        />

        {hud.phase === "ready" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/88 p-5 text-center">
            <p className="font-heading text-base text-accent sm:text-lg">
              RHYTHM DUNGEON // 3 FLOORS
            </p>
            <p className="max-w-md font-body text-lg text-foreground/90">
              Hit <span className="text-cyan-400">Attack</span> notes on the beat to
              strike the guardian, and hit red{" "}
              <span className="text-rose-400">Dodge/Shield</span> notes to block
              telegraphed strikes! Escalating tempos: 95, 112, 128 BPM.
            </p>
            <Button type="button" onClick={() => restartGame(true)}>
              <Play className="size-4" /> START BATTLE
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
                resetAudioClockSync(stateRef.current);
                stateRef.current.phase = "playing";
                syncHud(stateRef.current);
              }}
            >
              <Play className="size-4" /> RESUME
            </Button>
          </div>
        )}

        {hud.phase === "ended" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-background/90 p-5 text-center">
            {hud.hasCleared ? (
              <Trophy className="size-10 text-accent" />
            ) : (
              <Skull className="size-10 text-destructive" />
            )}
            <p
              className={
                hud.hasCleared
                  ? "font-heading text-lg text-accent"
                  : "font-heading text-lg text-destructive"
              }
            >
              {hud.hasCleared ? "ABYSSAL LICH DEFEATED!" : "DEFEATED IN THE CRYPT"}
            </p>
            <p className="font-body text-xl text-foreground">
              Score: {hud.score} • Floor {hud.floor}/3 ({hud.bpm} BPM) • Perfect:{" "}
              {hud.perfects} • Good: {hud.goods} • Miss: {hud.misses}
            </p>
            <Button type="button" onClick={() => restartGame(true)}>
              <RotateCcw className="size-4" /> PLAY AGAIN
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-2 border-2 border-foreground/20 bg-background/60 p-3">
        <div className="grid grid-cols-4 gap-2">
          {LANE_LABELS.map((label, lane) => (
            <Button
              key={label}
              type="button"
              variant="outline"
              className="min-h-14 flex-col gap-0.5 px-2 text-xs touch-none select-none"
              aria-label={`Hit lane ${lane + 1} (${label})`}
              onPointerDown={(e) => {
                e.preventDefault();
                hitLane(lane);
              }}
            >
              <span className="font-heading text-xs">{label}</span>
              <span className="font-body text-xs text-muted-foreground">
                LANE {lane + 1}
              </span>
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground font-body text-base">
          <span className="flex items-center gap-1.5">
            <Music2 className="size-4 text-secondary" />
            Keys: D / F / J / K or Arrow Keys
          </span>
          <span className="flex items-center gap-1.5">
            <Shield className="size-4 text-rose-400" />
            Red Notes = Dodge Strike
          </span>
        </div>
      </div>
    </div>
  );
}

export default RhythmDungeonGame;
