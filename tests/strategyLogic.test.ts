import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { STARTER_CARDS } from "../src/lib/arcadeStoreLogic.ts";
import {
  MONSTER_HABITATS,
  MONSTER_SPECIES,
  ORB_TIERS,
  calculateCatchChance,
  canUseBasicOrb,
  getElementMultiplier,
  mergeCaughtMonster,
  rollEncounterForHabitat,
} from "../src/games/monsterData.ts";
import {
  CARD_POOL,
  DEFAULT_DECK,
  DECK_SIZE,
  getCardById,
  isValidDeck,
  resolveCardPlay,
  type CardCombatState,
} from "../src/games/cardQuestData.ts";

describe("monsterData", () => {
  it("defines 8+ unique monster species across 3 habitats and all 5 elements", () => {
    assert.ok(MONSTER_SPECIES.length >= 8);
    assert.equal(MONSTER_HABITATS.length, 3);

    const ids = new Set(MONSTER_SPECIES.map((m) => m.id));
    assert.equal(ids.size, MONSTER_SPECIES.length);

    const elements = new Set(MONSTER_SPECIES.map((m) => m.element));
    for (const required of ["Fire", "Water", "Grass", "Volt", "Stone"] as const) {
      assert.ok(elements.has(required), `Missing element ${required}`);
    }

    for (const habitat of MONSTER_HABITATS) {
      const encounter = rollEncounterForHabitat(habitat.id, () => 0.25);
      assert.equal(encounter.habitat, habitat.id);
    }
  });

  it("canUseBasicOrb is ALWAYS true even at 0 Hero Gold", () => {
    assert.equal(canUseBasicOrb(), true);
    assert.equal(canUseBasicOrb(0), true);
    assert.equal(canUseBasicOrb(-10), true);
    assert.equal(canUseBasicOrb(999), true);
    assert.equal(ORB_TIERS.pixel.cost, 0);
  });

  it("calculateCatchChance increases as target HP drops and with orb/bait bonuses", () => {
    const fullHp = calculateCatchChance(1.0, 0, 0);
    const halfHp = calculateCatchChance(0.5, 0, 0);
    const lowHp = calculateCatchChance(0.1, 0, 0);

    assert.ok(fullHp > 0 && fullHp < 1);
    assert.ok(halfHp > fullHp, "50% HP should be easier to catch than 100% HP");
    assert.ok(lowHp > halfHp, "10% HP should be easier to catch than 50% HP");

    const withGreatOrb = calculateCatchChance(0.5, ORB_TIERS.great.bonus, 0);
    const withUltraOrb = calculateCatchChance(0.5, ORB_TIERS.ultra.bonus, 0);
    const withBait = calculateCatchChance(0.5, 0, 0.22);

    assert.ok(withGreatOrb > halfHp);
    assert.ok(withUltraOrb > withGreatOrb);
    assert.ok(withBait > halfHp);

    // Clamped within [0.05, 0.95] even for extreme inputs
    assert.ok(calculateCatchChance(0, 1.5, 1.0) <= 0.95);
    assert.ok(calculateCatchChance(2, 0, 0) >= 0.05);
  });

  it("computes element effectiveness and merges caught monsters without duplicates or mutation", () => {
    assert.ok(getElementMultiplier("Fire", "Grass") > 1);
    assert.ok(getElementMultiplier("Water", "Fire") > 1);
    assert.ok(getElementMultiplier("Fire", "Water") < 1);
    assert.equal(getElementMultiplier("Fire", "Fire"), 1);

    const existing = ["sprout_slime", "ember_fox"];
    const unchanged = mergeCaughtMonster(existing, "ember_fox");
    assert.deepEqual(unchanged, ["sprout_slime", "ember_fox"]);
    assert.notEqual(unchanged, existing);

    const added = mergeCaughtMonster(existing, "bubble_crab");
    assert.deepEqual(added, ["sprout_slime", "ember_fox", "bubble_crab"]);
    assert.deepEqual(existing, ["sprout_slime", "ember_fox"]);
  });
});

describe("cardQuestData", () => {
  it("matches exact STARTER_CARDS from arcadeStoreLogic and exposes 18+ unlockable cards", () => {
    assert.equal(DECK_SIZE, 12);
    assert.deepEqual(DEFAULT_DECK, [...STARTER_CARDS]);
    assert.ok(CARD_POOL.length >= 18);

    for (const id of STARTER_CARDS) {
      const card = getCardById(id);
      assert.ok(card !== null, `Starter card ${id} must exist in CARD_POOL`);
    }
  });

  it("isValidDeck validates exact 12 unique unlocked cards from CARD_POOL", () => {
    assert.equal(isValidDeck(DEFAULT_DECK, STARTER_CARDS), true);

    // Too few or too many cards
    assert.equal(isValidDeck(DEFAULT_DECK.slice(0, 11), STARTER_CARDS), false);
    assert.equal(
      isValidDeck([...DEFAULT_DECK, "hero_paladin"], [...STARTER_CARDS, "hero_paladin"]),
      false,
    );

    // Duplicate cards rejected
    const dupDeck = [...DEFAULT_DECK.slice(0, 11), DEFAULT_DECK[0]];
    assert.equal(isValidDeck(dupDeck, STARTER_CARDS), false);

    // Locked card rejected even if valid in CARD_POOL
    const lockedDeck = [...DEFAULT_DECK.slice(0, 11), "spell_meteor"];
    assert.equal(isValidDeck(lockedDeck, STARTER_CARDS), false);
    assert.equal(isValidDeck(lockedDeck, [...STARTER_CARDS, "spell_meteor"]), true);

    // Unknown card ID rejected even if present in unlocked pool
    const fakeDeck = [...DEFAULT_DECK.slice(0, 11), "unknown_card"];
    assert.equal(isValidDeck(fakeDeck, [...STARTER_CARDS, "unknown_card"]), false);
  });

  it("resolveCardPlay calculates energy, block, weapon ATK damage, heal, and draw immutably", () => {
    const baseState: CardCombatState = {
      playerHp: 28,
      playerMaxHp: 40,
      playerBlock: 2,
      energy: 3,
      maxEnergy: 3,
      weaponAtk: 0,
      enemyHp: 30,
      enemyMaxHp: 30,
      enemyBlock: 3,
      enemyWeaken: 0,
      hand: ["weapon_blade", "hero_archer", "spell_spark", "spell_heal", "hero_knight"],
      drawPile: ["spell_barrier", "spell_frost"],
      discardPile: [],
      cardsPlayed: 0,
    };

    // 1) Play Steel Blade (cost 1, dmg 4, atkBuff +2) against enemyBlock 3 -> 1 HP dmg, +2 ATK
    const afterBlade = resolveCardPlay(baseState, 0, (arr) => [...arr]);
    assert.equal(afterBlade.played, true);
    assert.equal(afterBlade.nextState.energy, 2);
    assert.equal(afterBlade.nextState.enemyBlock, 0);
    assert.equal(afterBlade.nextState.enemyHp, 29);
    assert.equal(afterBlade.nextState.weaponAtk, 2);
    assert.equal(afterBlade.nextState.hand.length, 4);
    assert.deepEqual(afterBlade.nextState.discardPile, ["weapon_blade"]);
    // Original state unchanged
    assert.equal(baseState.energy, 3);
    assert.equal(baseState.weaponAtk, 0);

    // 2) Play Swift Archer (cost 1, dmg 6 + 2 weaponAtk = 8, draw 1)
    const afterArcher = resolveCardPlay(afterBlade.nextState, 0, (arr) => [...arr]);
    assert.equal(afterArcher.played, true);
    assert.equal(afterArcher.damageDealt, 8);
    assert.equal(afterArcher.nextState.energy, 1);
    assert.equal(afterArcher.nextState.enemyHp, 21);
    // Removed 1 played card, drew 1 from drawPile -> hand length remains 4
    assert.equal(afterArcher.nextState.hand.length, 4);
    assert.equal(afterArcher.nextState.drawPile.length, 1);

    // 3) Play Herb Potion (cost 1, heal 8) -> energy drops to 0, HP rises 28 -> 36
    const healIdx = afterArcher.nextState.hand.indexOf("spell_heal");
    assert.ok(healIdx >= 0);
    const afterHeal = resolveCardPlay(afterArcher.nextState, healIdx, (arr) => [...arr]);
    assert.equal(afterHeal.played, true);
    assert.equal(afterHeal.nextState.energy, 0);
    assert.equal(afterHeal.nextState.playerHp, 36);

    // 4) Cannot play Iron Knight (cost 2) at 0 energy
    const knightIdx = afterHeal.nextState.hand.indexOf("hero_knight");
    assert.ok(knightIdx >= 0);
    const blocked = resolveCardPlay(afterHeal.nextState, knightIdx, (arr) => [...arr]);
    assert.equal(blocked.played, false);
    assert.equal(blocked.reason, "insufficient_energy");

    // 5) Can still play 0-cost Arcane Spark at 0 energy with +2 weaponAtk = 6 dmg
    const sparkIdx = afterHeal.nextState.hand.indexOf("spell_spark");
    assert.ok(sparkIdx >= 0);
    const afterSpark = resolveCardPlay(afterHeal.nextState, sparkIdx, (arr) => [...arr]);
    assert.equal(afterSpark.played, true);
    assert.equal(afterSpark.damageDealt, 6);
    assert.equal(afterSpark.nextState.energy, 0);
    assert.equal(afterSpark.nextState.enemyHp, 15);
  });
});
