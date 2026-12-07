import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ALL_GAME_IDS } from "../src/lib/arcadeStoreLogic.ts";
import {
  ALL_MUSIC_TRACKS,
  SOUND_PRESETS,
  TRACK_PATTERNS,
  nextMusicTrackAfterToggle,
} from "../src/lib/retroAudioTracks.ts";
import {
  isGameKeysEnabled,
  shouldIgnoreKeyEvent,
  useGameKeys,
} from "../src/lib/useGameKeys.ts";
import type { RetroSound } from "../src/lib/arcadeTypes.ts";

describe("retroAudioTracks", () => {
  it("ALL_MUSIC_TRACKS covers hub plus all 15 GameIds with no duplicates", () => {
    assert.equal(ALL_MUSIC_TRACKS.length, 16);
    assert.equal(new Set(ALL_MUSIC_TRACKS).size, 16);
    assert.equal(ALL_MUSIC_TRACKS[0], "hub");
    for (const gameId of ALL_GAME_IDS) {
      assert.ok(
        ALL_MUSIC_TRACKS.includes(gameId),
        `Expected ALL_MUSIC_TRACKS to include ${gameId}`,
      );
    }
  });

  it("TRACK_PATTERNS provides distinct chiptune note arrays and valid tempos for all 16 tracks", () => {
    const serializedPatterns = new Set<string>();
    for (const track of ALL_MUSIC_TRACKS) {
      const pattern = TRACK_PATTERNS[track];
      assert.ok(pattern, `Missing pattern for track ${track}`);
      assert.ok(
        Array.isArray(pattern.notes) && pattern.notes.length >= 4,
        `Track ${track} should have at least 4 notes`,
      );
      for (const note of pattern.notes) {
        assert.ok(Number.isFinite(note) && note > 0, `Invalid frequency ${note} in ${track}`);
      }
      assert.ok(
        Number.isFinite(pattern.stepMs) && pattern.stepMs >= 100 && pattern.stepMs <= 1000,
        `Invalid stepMs ${pattern.stepMs} in ${track}`,
      );
      serializedPatterns.add(pattern.notes.join(","));
    }
    assert.equal(
      serializedPatterns.size,
      ALL_MUSIC_TRACKS.length,
      "All 16 tracks should have distinct note patterns",
    );
    assert.equal(TRACK_PATTERNS.rhythm.stepMs, 500);
  });

  it("SOUND_PRESETS defines all 21 RetroSound effects", () => {
    const expectedSounds: RetroSound[] = [
      "move",
      "collect",
      "hit",
      "shoot",
      "boost",
      "puzzle",
      "success",
      "error",
      "click",
      "sword",
      "spell",
      "splash",
      "catch",
      "plant",
      "card",
      "coin",
      "tower",
      "jump",
      "beat",
      "explosion",
      "levelup",
    ];
    for (const sound of expectedSounds) {
      const preset = SOUND_PRESETS[sound];
      assert.ok(preset, `Missing sound preset for ${sound}`);
      assert.ok(preset.notes.length > 0, `Sound ${sound} must have at least 1 note`);
      assert.ok(preset.duration > 0, `Sound ${sound} must have positive duration`);
    }
  });

  it("nextMusicTrackAfterToggle returns currentTrack when re-enabled and null when muted", () => {
    assert.equal(nextMusicTrackAfterToggle("dungeon", true), "dungeon");
    assert.equal(nextMusicTrackAfterToggle("hub", true), "hub");
    assert.equal(nextMusicTrackAfterToggle("rhythm", false), null);
    assert.equal(nextMusicTrackAfterToggle(null, true), null);
    assert.equal(nextMusicTrackAfterToggle(null, false), null);
  });
});

describe("shouldIgnoreKeyEvent", () => {
  it("returns true for form input elements and contentEditable targets", () => {
    assert.equal(shouldIgnoreKeyEvent({ tagName: "INPUT" }), true);
    assert.equal(shouldIgnoreKeyEvent({ tagName: "TEXTAREA" }), true);
    assert.equal(shouldIgnoreKeyEvent({ tagName: "SELECT" }), true);
    assert.equal(shouldIgnoreKeyEvent({ tagName: "input" }), true);
    assert.equal(shouldIgnoreKeyEvent({ tagName: "DIV", isContentEditable: true }), true);
  });

  it("returns false for body, canvas, button, div, and null targets", () => {
    assert.equal(shouldIgnoreKeyEvent({ tagName: "BODY" }), false);
    assert.equal(shouldIgnoreKeyEvent({ tagName: "CANVAS" }), false);
    assert.equal(shouldIgnoreKeyEvent({ tagName: "BUTTON" }), false);
    assert.equal(shouldIgnoreKeyEvent({ tagName: "DIV", isContentEditable: false }), false);
    assert.equal(shouldIgnoreKeyEvent(null), false);
  });
});

describe("isGameKeysEnabled & useGameKeys signature", () => {
  it("supports boolean enabled, DependencyList deps, and optional third enabled flag", () => {
    assert.equal(isGameKeysEnabled(), true);
    assert.equal(isGameKeysEnabled(true), true);
    assert.equal(isGameKeysEnabled(false), false);
    assert.equal(isGameKeysEnabled(["dep1", 2]), true);
    assert.equal(isGameKeysEnabled(["dep1", 2], false), false);
    assert.equal(isGameKeysEnabled(["dep1", 2], true), true);
    assert.equal(isGameKeysEnabled(undefined, false), false);

    // Verify both (handler, enabled) and (handler, deps, enabled) parameter contracts
    const signatures: Array<Parameters<typeof useGameKeys>> = [
      [() => {}],
      [() => {}, true],
      [() => {}, [1, "a"]],
      [() => {}, [1, "a"], false],
    ];
    assert.equal(signatures.length, 4);
  });
});
