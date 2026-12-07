import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { AudioApi, MusicTrack, RetroSound } from "./arcadeTypes.ts";
import {
  ALL_MUSIC_TRACKS,
  SOUND_PRESETS,
  TRACK_PATTERNS,
  nextMusicTrackAfterToggle,
} from "./retroAudioTracks.ts";

export { ALL_MUSIC_TRACKS, TRACK_PATTERNS, nextMusicTrackAfterToggle };
export type { AudioApi, MusicTrack, RetroSound };

type AudioEngine = {
  context: AudioContext;
  master: GainNode;
  musicTimer?: number;
};

type AudioClockState = {
  beatInterval: number;
  startTime: number;
};

const MASTER_GAIN = 0.34;

function tone(
  engine: AudioEngine,
  frequency: number,
  duration: number,
  startTime: number,
  type: OscillatorType = "square",
  volume = 0.05,
) {
  const oscillator = engine.context.createOscillator();
  const gain = engine.context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, startTime);
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  oscillator.connect(gain).connect(engine.master);
  oscillator.start(startTime);
  oscillator.stop(startTime + duration + 0.02);
}

function createEngine(initialEnabled: boolean): AudioEngine | null {
  if (typeof window === "undefined") return null;
  const AudioContextClass =
    window.AudioContext ||
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;
  const context = new AudioContextClass();
  const master = context.createGain();
  master.gain.value = initialEnabled ? MASTER_GAIN : 0;
  master.connect(context.destination);
  return { context, master };
}

function playSound(engine: AudioEngine, sound: RetroSound) {
  const preset = SOUND_PRESETS[sound];
  const now = engine.context.currentTime;
  preset.notes.forEach((frequency, index) => {
    tone(
      engine,
      frequency,
      preset.duration,
      now + index * preset.stepSec,
      preset.waveform,
      preset.volume,
    );
  });
}

function stopMusicTimer(engine: AudioEngine | null) {
  if (engine?.musicTimer !== undefined) {
    window.clearInterval(engine.musicTimer);
    engine.musicTimer = undefined;
  }
}

function startMusic(
  engine: AudioEngine,
  track: MusicTrack,
  clockRef: { current: AudioClockState },
) {
  stopMusicTimer(engine);
  const pattern = TRACK_PATTERNS[track];
  const beatInterval = pattern.stepMs / 1000;
  const startTime = engine.context.currentTime;
  clockRef.current = { beatInterval, startTime };

  let step = 0;
  const schedule = () => {
    if (engine.context.state === "suspended") void engine.context.resume();
    const now = engine.context.currentTime;
    const note = pattern.notes[step % pattern.notes.length];
    tone(engine, note, Math.min(0.22, beatInterval * 0.72), now, pattern.waveform, 0.045);
    if (step % 4 === 0) {
      tone(
        engine,
        note / pattern.bassDivisor,
        Math.min(0.28, beatInterval * 0.9),
        now,
        "triangle",
        0.028,
      );
    }
    step += 1;
  };

  schedule();
  engine.musicTimer = window.setInterval(schedule, pattern.stepMs);
}

export function useRetroAudio(initialEnabled = true): AudioApi {
  const engineRef = useRef<AudioEngine | null>(null);
  const enabledRef = useRef<boolean>(initialEnabled);
  const currentTrackRef = useRef<MusicTrack | null>(null);
  const clockRef = useRef<AudioClockState>({ beatInterval: 0.5, startTime: 0 });
  const [enabled, setEnabled] = useState<boolean>(initialEnabled);

  const ensureEngine = useCallback(() => {
    if (!engineRef.current) {
      engineRef.current = createEngine(enabledRef.current);
    }
    if (engineRef.current?.context.state === "suspended") {
      void engineRef.current.context.resume();
    }
    return engineRef.current;
  }, []);

  const play = useCallback(
    (sound: RetroSound) => {
      if (!enabledRef.current) return;
      const engine = ensureEngine();
      if (engine) playSound(engine, sound);
    },
    [ensureEngine],
  );

  const music = useCallback(
    (track: MusicTrack | null) => {
      const samePlayingTrack =
        track !== null &&
        currentTrackRef.current === track &&
        engineRef.current?.musicTimer !== undefined &&
        enabledRef.current;

      currentTrackRef.current = track;

      if (!track) {
        stopMusicTimer(engineRef.current);
        return;
      }

      clockRef.current = {
        ...clockRef.current,
        beatInterval: TRACK_PATTERNS[track].stepMs / 1000,
      };

      if (!enabledRef.current) {
        stopMusicTimer(engineRef.current);
        return;
      }

      if (samePlayingTrack) return;

      const engine = ensureEngine();
      if (engine) startMusic(engine, track, clockRef);
    },
    [ensureEngine],
  );

  const stopMusic = useCallback(() => {
    currentTrackRef.current = null;
    stopMusicTimer(engineRef.current);
  }, []);

  const toggle = useCallback(() => {
    const next = !enabledRef.current;
    enabledRef.current = next;
    setEnabled(next);

    if (next) {
      const engine = ensureEngine();
      if (engine) {
        engine.master.gain.setTargetAtTime(MASTER_GAIN, engine.context.currentTime, 0.03);
        const trackToResume = nextMusicTrackAfterToggle(currentTrackRef.current, next);
        if (trackToResume) {
          startMusic(engine, trackToResume, clockRef);
        }
      }
      return;
    }

    if (engineRef.current) {
      engineRef.current.master.gain.setTargetAtTime(0, engineRef.current.context.currentTime, 0.03);
      stopMusicTimer(engineRef.current);
    }
  }, [ensureEngine]);

  const getAudioClock = useCallback(() => {
    return {
      now: engineRef.current ? engineRef.current.context.currentTime : 0,
      beatInterval: clockRef.current.beatInterval,
      startTime: clockRef.current.startTime,
    };
  }, []);

  useEffect(() => {
    return () => {
      stopMusicTimer(engineRef.current);
      void engineRef.current?.context.close();
      engineRef.current = null;
    };
  }, []);

  return useMemo(
    () => ({ enabled, play, music, stopMusic, toggle, getAudioClock }),
    [enabled, play, music, stopMusic, toggle, getAudioClock],
  );
}
