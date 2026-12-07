import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  ACHIEVEMENTS,
  ALL_GAME_IDS,
  SAVE_KEY,
  applyGameReward,
  createDefaultSave,
  evaluateAchievements,
  getHeroPerks,
  loadSave,
  persistSave,
} from "../src/lib/arcadeStoreLogic.ts";
import type { StorageLike } from "../src/lib/arcadeTypes.ts";

function createMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe("arcadeStoreLogic", () => {
  it("creates a complete default save with all 15 game records and 27 farm plots", () => {
    const save = createDefaultSave();
    assert.equal(save.version, 1);
    assert.deepEqual(save.hero, {
      name: "Hero",
      level: 1,
      xp: 0,
      hp: 100,
      maxHp: 100,
      defense: 10,
      gold: 50,
    });
    assert.equal(ALL_GAME_IDS.length, 15);
    for (const id of ALL_GAME_IDS) {
      assert.deepEqual(save.records[id], {
        highScore: 0,
        plays: 0,
        cleared: false,
      });
    }
    assert.deepEqual(save.monsters, []);
    assert.deepEqual(save.fish, {});
    assert.deepEqual(save.fishingGear, { rodLevel: 1, lureLevel: 1 });
    assert.equal(save.unlockedCards.length, 12);
    assert.equal(save.deck.length, 12);
    assert.equal(save.farm.coins, 20);
    assert.equal(save.farm.unlockedAreas, 1);
    assert.equal(save.farm.plots.length, 27);
    assert.deepEqual(save.farm.upgrades, {
      sprinkler: false,
      fertilizer: false,
      goldenHoe: false,
    });
    assert.deepEqual(save.achievements, []);
    assert.deepEqual(save.settings, { soundEnabled: true, crtEnabled: true });
  });

  it("loadSave falls back to default on missing, malformed JSON, or throwing storage", () => {
    const emptySave = loadSave(createMemoryStorage());
    assert.equal(emptySave.hero.name, "Hero");
    assert.equal(emptySave.hero.level, 1);

    const malformedSave = loadSave(createMemoryStorage({ [SAVE_KEY]: "{not-valid-json" }));
    assert.equal(malformedSave.hero.name, "Hero");
    assert.equal(malformedSave.records.dungeon.plays, 0);

    const wrongVersionSave = loadSave(
      createMemoryStorage({ [SAVE_KEY]: JSON.stringify({ version: 99, hero: { name: "Old" } }) }),
    );
    assert.equal(wrongVersionSave.version, 1);
    assert.equal(wrongVersionSave.hero.name, "Hero");

    const throwingStorage: StorageLike = {
      getItem: () => {
        throw new Error("SecurityError: storage blocked");
      },
      setItem: () => {
        throw new Error("SecurityError: storage blocked");
      },
    };
    const fallback = loadSave(throwingStorage);
    assert.equal(fallback.hero.gold, 50);
    assert.equal(persistSave(throwingStorage, fallback), false);
  });

  it("loadSave merges partial valid save data while filling missing records", () => {
    const partial = {
      version: 1,
      hero: { name: "Link", level: 3, xp: 40, hp: 90, maxHp: 120, defense: 14, gold: 125 },
      records: {
        dungeon: { highScore: 420, plays: 2, cleared: true },
      },
      settings: { soundEnabled: false, crtEnabled: true },
    };
    const loaded = loadSave(createMemoryStorage({ [SAVE_KEY]: JSON.stringify(partial) }));
    assert.equal(loaded.hero.name, "Link");
    assert.equal(loaded.hero.level, 3);
    assert.equal(loaded.hero.gold, 125);
    assert.deepEqual(loaded.records.dungeon, { highScore: 420, plays: 2, cleared: true });
    assert.deepEqual(loaded.records.rhythm, { highScore: 0, plays: 0, cleared: false });
    assert.equal(loaded.settings.soundEnabled, false);
    assert.equal(loaded.farm.plots.length, 27);
  });

  it("persistSave writes JSON cleanly to storage", () => {
    const storage = createMemoryStorage();
    const save = createDefaultSave();
    save.hero.name = "Pixel";
    assert.equal(persistSave(storage, save), true);
    const reloaded = loadSave(storage);
    assert.equal(reloaded.hero.name, "Pixel");
  });

  it("applyGameReward updates xp, level, hp, defense, gold, monotonic highScore, plays, and sticky cleared", () => {
    let save = createDefaultSave();
    save.hero.hp = 60;

    // First run: earn 120 XP (level 1 -> 2, xp = 20), 30 gold, score 500, cleared true
    save = applyGameReward(save, {
      xp: 120,
      gold: 30,
      gameId: "dungeon",
      score: 500,
      cleared: true,
    });
    assert.equal(save.hero.level, 2);
    assert.equal(save.hero.xp, 20);
    assert.equal(save.hero.hp, save.hero.maxHp);
    assert.ok(save.hero.maxHp > 100);
    assert.ok(save.hero.defense > 10);
    assert.equal(save.hero.gold, 80);
    assert.equal(save.records.dungeon.plays, 1);
    assert.equal(save.records.dungeon.highScore, 500);
    assert.equal(save.records.dungeon.cleared, true);
    assert.ok(save.achievements.includes("first_clear"));

    const defenseAfterFirstClear = save.hero.defense;

    // Second run on same game: lower score, cleared: false -> highScore stays 500, cleared stays true
    save = applyGameReward(save, {
      xp: 30,
      gold: 10,
      gameId: "dungeon",
      score: 120,
      cleared: false,
    });
    assert.equal(save.hero.xp, 50);
    assert.equal(save.hero.gold, 90);
    assert.equal(save.records.dungeon.plays, 2);
    assert.equal(save.records.dungeon.highScore, 500);
    assert.equal(save.records.dungeon.cleared, true);
    assert.equal(save.hero.defense, defenseAfterFirstClear);
  });

  it("applyGameReward sanitizes NaN, Infinity, and negative payloads without corrupting state or looping", () => {
    const initial = createDefaultSave();

    const nanResult = applyGameReward(initial, {
      xp: Number.NaN,
      gold: Number.POSITIVE_INFINITY,
      score: Number.NEGATIVE_INFINITY,
      gameId: "dungeon",
      cleared: false,
    });
    assert.equal(nanResult.hero.level, initial.hero.level);
    assert.equal(nanResult.hero.xp, initial.hero.xp);
    assert.equal(nanResult.hero.gold, initial.hero.gold);
    assert.equal(nanResult.records.dungeon.highScore, 0);
    assert.equal(nanResult.records.dungeon.plays, 1);

    const infXpResult = applyGameReward(initial, {
      xp: Number.POSITIVE_INFINITY,
      gold: -25,
      score: Number.NaN,
      gameId: "cave",
      cleared: false,
    });
    assert.equal(infXpResult.hero.level, initial.hero.level);
    assert.equal(infXpResult.hero.xp, 0);
    assert.equal(infXpResult.hero.gold, initial.hero.gold);
    assert.equal(infXpResult.records.cave.highScore, 0);
    assert.equal(infXpResult.records.cave.plays, 1);
  });

  it("getHeroPerks scales bounded bonuses from hero level and defense", () => {
    const low = createDefaultSave();
    assert.deepEqual(getHeroPerks(low), {
      bonusHp: 0,
      damageReduction: 0,
      startingBlock: 0,
    });

    const mid = createDefaultSave();
    mid.hero.level = 6;
    mid.hero.defense = 20;
    const midPerks = getHeroPerks(mid);
    assert.ok(midPerks.bonusHp > 0);
    assert.ok(midPerks.damageReduction > 0);
    assert.ok(midPerks.startingBlock > 0);

    const extreme = createDefaultSave();
    extreme.hero.level = 99;
    extreme.hero.defense = 500;
    const extremePerks = getHeroPerks(extreme);
    assert.equal(extremePerks.bonusHp, 3);
    assert.equal(extremePerks.damageReduction, 3);
    assert.equal(extremePerks.startingBlock, 6);
  });

  it("evaluateAchievements defines 18 achievements and unlocks clear & level milestones", () => {
    assert.equal(ACHIEVEMENTS.length, 18);
    assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, 18);

    const save = createDefaultSave();
    assert.deepEqual(evaluateAchievements(save), []);

    save.records.cave.cleared = true;
    let unlocked = evaluateAchievements(save);
    assert.ok(unlocked.includes("first_clear"));
    assert.ok(!unlocked.includes("five_cleared"));

    save.records.space.cleared = true;
    save.records.racer.cleared = true;
    save.records.mines.cleared = true;
    save.records.fishing.cleared = true;
    unlocked = evaluateAchievements(save);
    assert.ok(unlocked.includes("five_cleared"));
    assert.ok(!unlocked.includes("all_cleared"));

    for (const id of ALL_GAME_IDS) {
      save.records[id].cleared = true;
    }
    save.hero.level = 5;
    unlocked = evaluateAchievements(save);
    assert.ok(unlocked.includes("all_cleared"));
    assert.ok(unlocked.includes("level_5"));
  });
});
