import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { ALL_GAME_IDS } from "../src/lib/arcadeStoreLogic.ts";
import { ALL_MUSIC_TRACKS } from "../src/lib/retroAudioTracks.ts";
import { GAME_METADATA } from "../src/games/metadata.ts";

const VALID_COLORS = new Set(["primary", "secondary", "accent"]);
const VALID_DIFFICULTIES = new Set(["Easy", "Medium", "Hard"]);

describe("GAME_METADATA integrity", () => {
  it("has 15 unique games numbered 1..15 in canonical order", () => {
    assert.equal(GAME_METADATA.length, 15);
    assert.deepEqual(
      GAME_METADATA.map((g) => g.number),
      Array.from({ length: 15 }, (_, idx) => idx + 1),
    );
    assert.deepEqual(
      GAME_METADATA.map((g) => g.id),
      [...ALL_GAME_IDS],
    );
    assert.equal(new Set(GAME_METADATA.map((g) => g.id)).size, 15);
  });

  it("maps every game ID to a music track in ALL_MUSIC_TRACKS", () => {
    for (const game of GAME_METADATA) {
      assert.ok(
        ALL_MUSIC_TRACKS.includes(game.id),
        `Expected ALL_MUSIC_TRACKS to contain "${game.id}"`,
      );
    }
  });

  it("uses only valid ArcadeColor and Difficulty values and non-empty labels", () => {
    for (const game of GAME_METADATA) {
      assert.ok(
        VALID_COLORS.has(game.color),
        `Invalid color "${game.color}" for game "${game.id}"`,
      );
      assert.ok(
        VALID_DIFFICULTIES.has(game.difficulty),
        `Invalid difficulty "${game.difficulty}" for game "${game.id}"`,
      );
      assert.ok(game.title.trim().length > 0, `Missing title for "${game.id}"`);
      assert.ok(game.genre.trim().length > 0, `Missing genre for "${game.id}"`);
      assert.ok(game.description.trim().length > 0, `Missing description for "${game.id}"`);
      assert.ok(game.controlsHint.trim().length > 0, `Missing controlsHint for "${game.id}"`);
      assert.ok(game.clearTargetLabel.trim().length > 0, `Missing clearTargetLabel for "${game.id}"`);
    }
  });
});
