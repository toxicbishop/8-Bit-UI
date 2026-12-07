import type { MusicTrack, RetroSound } from "./arcadeTypes.ts";

export type ChiptuneWaveform = "sine" | "square" | "sawtooth" | "triangle";

export interface TrackPattern {
  notes: readonly number[];
  stepMs: number;
  waveform: ChiptuneWaveform;
  bassDivisor: number;
}

export interface SoundPreset {
  notes: readonly number[];
  duration: number;
  stepSec: number;
  waveform: ChiptuneWaveform;
  volume: number;
}

export const ALL_MUSIC_TRACKS: readonly MusicTrack[] = [
  "hub",
  "dungeon",
  "arena",
  "cave",
  "monster",
  "space",
  "racer",
  "tower",
  "platform",
  "mines",
  "wizard",
  "fishing",
  "farm",
  "card",
  "rhythm",
  "puzzle",
];

export const TRACK_PATTERNS: Record<MusicTrack, TrackPattern> = {
  hub: {
    notes: [196, 247, 294, 370, 294, 247, 220, 165],
    stepMs: 230,
    waveform: "square",
    bassDivisor: 2,
  },
  dungeon: {
    notes: [147, 175, 220, 196, 147, 175, 262, 220],
    stepMs: 220,
    waveform: "square",
    bassDivisor: 2,
  },
  arena: {
    notes: [220, 220, 262, 330, 294, 262, 247, 196],
    stepMs: 180,
    waveform: "sawtooth",
    bassDivisor: 2,
  },
  cave: {
    notes: [110, 123, 147, 110, 98, 123, 165, 147],
    stepMs: 240,
    waveform: "triangle",
    bassDivisor: 2,
  },
  monster: {
    notes: [262, 330, 392, 440, 392, 349, 330, 294],
    stepMs: 210,
    waveform: "square",
    bassDivisor: 2,
  },
  space: {
    notes: [262, 330, 392, 523, 392, 330, 294, 220],
    stepMs: 185,
    waveform: "square",
    bassDivisor: 2,
  },
  racer: {
    notes: [330, 392, 494, 392, 330, 494, 587, 494],
    stepMs: 155,
    waveform: "sawtooth",
    bassDivisor: 2,
  },
  tower: {
    notes: [196, 233, 294, 349, 294, 233, 220, 175],
    stepMs: 225,
    waveform: "square",
    bassDivisor: 2,
  },
  platform: {
    notes: [330, 392, 440, 523, 494, 440, 392, 330],
    stepMs: 175,
    waveform: "square",
    bassDivisor: 2,
  },
  mines: {
    notes: [165, 196, 247, 220, 165, 196, 294, 247],
    stepMs: 250,
    waveform: "triangle",
    bassDivisor: 2,
  },
  wizard: {
    notes: [247, 294, 370, 440, 370, 330, 294, 247],
    stepMs: 200,
    waveform: "triangle",
    bassDivisor: 2,
  },
  fishing: {
    notes: [262, 330, 392, 494, 392, 330, 294, 262],
    stepMs: 290,
    waveform: "sine",
    bassDivisor: 2,
  },
  farm: {
    notes: [294, 370, 440, 587, 440, 370, 330, 294],
    stepMs: 265,
    waveform: "triangle",
    bassDivisor: 2,
  },
  card: {
    notes: [220, 262, 330, 392, 349, 330, 294, 247],
    stepMs: 235,
    waveform: "square",
    bassDivisor: 2,
  },
  rhythm: {
    notes: [220, 262, 330, 440, 330, 294, 262, 220],
    stepMs: 500,
    waveform: "square",
    bassDivisor: 2,
  },
  puzzle: {
    notes: [262, 294, 330, 392, 330, 294, 247, 220],
    stepMs: 240,
    waveform: "triangle",
    bassDivisor: 2,
  },
};

export const SOUND_PRESETS: Record<RetroSound, SoundPreset> = {
  move: { notes: [220, 330], duration: 0.08, stepSec: 0.06, waveform: "square", volume: 0.09 },
  collect: { notes: [392, 523, 784], duration: 0.1, stepSec: 0.065, waveform: "square", volume: 0.11 },
  hit: { notes: [180, 110], duration: 0.12, stepSec: 0.07, waveform: "sawtooth", volume: 0.12 },
  shoot: { notes: [880, 440], duration: 0.07, stepSec: 0.05, waveform: "square", volume: 0.1 },
  boost: { notes: [330, 494, 659], duration: 0.1, stepSec: 0.06, waveform: "square", volume: 0.11 },
  puzzle: { notes: [294, 370], duration: 0.12, stepSec: 0.07, waveform: "triangle", volume: 0.11 },
  success: { notes: [392, 494, 587, 784], duration: 0.14, stepSec: 0.075, waveform: "square", volume: 0.14 },
  error: { notes: [220, 165, 110], duration: 0.16, stepSec: 0.08, waveform: "sawtooth", volume: 0.12 },
  click: { notes: [330], duration: 0.05, stepSec: 0.05, waveform: "square", volume: 0.09 },
  sword: { notes: [523, 392, 262], duration: 0.08, stepSec: 0.04, waveform: "sawtooth", volume: 0.12 },
  spell: { notes: [392, 523, 659, 880], duration: 0.11, stepSec: 0.055, waveform: "triangle", volume: 0.12 },
  splash: { notes: [330, 262, 196], duration: 0.1, stepSec: 0.06, waveform: "sine", volume: 0.11 },
  catch: { notes: [440, 587, 784, 988], duration: 0.11, stepSec: 0.06, waveform: "square", volume: 0.13 },
  plant: { notes: [262, 330, 392], duration: 0.09, stepSec: 0.05, waveform: "triangle", volume: 0.1 },
  card: { notes: [440, 554], duration: 0.06, stepSec: 0.04, waveform: "triangle", volume: 0.09 },
  coin: { notes: [988, 1319], duration: 0.11, stepSec: 0.07, waveform: "square", volume: 0.11 },
  tower: { notes: [196, 294, 392], duration: 0.09, stepSec: 0.05, waveform: "square", volume: 0.11 },
  jump: { notes: [262, 392, 523], duration: 0.09, stepSec: 0.045, waveform: "square", volume: 0.11 },
  beat: { notes: [165, 330], duration: 0.07, stepSec: 0.035, waveform: "triangle", volume: 0.11 },
  explosion: { notes: [147, 110, 73], duration: 0.18, stepSec: 0.07, waveform: "sawtooth", volume: 0.15 },
  levelup: { notes: [392, 523, 659, 784, 1046], duration: 0.15, stepSec: 0.08, waveform: "square", volume: 0.14 },
};

export function nextMusicTrackAfterToggle(
  currentTrack: MusicTrack | null,
  nextEnabled: boolean,
): MusicTrack | null {
  if (!nextEnabled || !currentTrack) return null;
  return currentTrack;
}
