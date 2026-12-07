import type {
  AchievementDef,
  FarmPlot,
  GameId,
  GameRecord,
  HeroPerks,
  RewardPayload,
  SaveData,
  StorageLike,
} from "./arcadeTypes.ts";

export const SAVE_KEY = "8bit_arcade_save_v1";

export const ALL_GAME_IDS: readonly GameId[] = [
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

export const STARTER_CARDS: readonly string[] = [
  "hero_squire",
  "hero_knight",
  "hero_archer",
  "hero_mage",
  "weapon_blade",
  "weapon_axe",
  "weapon_shield",
  "weapon_staff",
  "spell_spark",
  "spell_frost",
  "spell_heal",
  "spell_barrier",
];

const XP_PER_LEVEL = 100;
const FARM_PLOT_COUNT = 27;
const PLOTS_PER_AREA = 9;

function createDefaultPlots(): FarmPlot[] {
  return Array.from({ length: FARM_PLOT_COUNT }, (_, id) => ({
    id,
    area: Math.floor(id / PLOTS_PER_AREA),
    cropId: null,
    plantedAt: null,
    watered: false,
  }));
}

function createDefaultRecords(): Record<GameId, GameRecord> {
  const records = {} as Record<GameId, GameRecord>;
  for (const id of ALL_GAME_IDS) {
    records[id] = { highScore: 0, plays: 0, cleared: false };
  }
  return records;
}

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    hero: {
      name: "Hero",
      level: 1,
      xp: 0,
      hp: 100,
      maxHp: 100,
      defense: 10,
      gold: 50,
    },
    records: createDefaultRecords(),
    monsters: [],
    fish: {},
    fishingGear: {
      rodLevel: 1,
      lureLevel: 1,
    },
    unlockedCards: [...STARTER_CARDS],
    deck: [...STARTER_CARDS],
    farm: {
      coins: 20,
      unlockedAreas: 1,
      plots: createDefaultPlots(),
      upgrades: {
        sprinkler: false,
        fertilizer: false,
        goldenHoe: false,
      },
    },
    achievements: [],
    settings: {
      soundEnabled: true,
      crtEnabled: true,
    },
  };
}

function isRecordObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toFiniteInt(value: unknown, fallback: number, min = 0): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.floor(value));
}

function toStringArray(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return [...fallback];
  return value.filter((item): item is string => typeof item === "string" && item.length > 0);
}

export function loadSave(storage: StorageLike | null | undefined): SaveData {
  const defaults = createDefaultSave();
  if (!storage) return defaults;

  let raw: string | null;
  try {
    raw = storage.getItem(SAVE_KEY);
  } catch {
    return defaults;
  }

  if (!raw) return defaults;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return defaults;
  }

  if (!isRecordObject(parsed) || parsed.version !== 1) {
    return defaults;
  }

  const rawHero = isRecordObject(parsed.hero) ? parsed.hero : {};
  const level = toFiniteInt(rawHero.level, defaults.hero.level, 1);
  const maxHp = toFiniteInt(rawHero.maxHp, 100 + (level - 1) * 10, 1);
  const hp = Math.min(maxHp, toFiniteInt(rawHero.hp, maxHp, 0));

  const rawRecords = isRecordObject(parsed.records) ? parsed.records : {};
  const records = createDefaultRecords();
  for (const id of ALL_GAME_IDS) {
    const entry = rawRecords[id];
    if (isRecordObject(entry)) {
      records[id] = {
        highScore: toFiniteInt(entry.highScore, 0, 0),
        plays: toFiniteInt(entry.plays, 0, 0),
        cleared: Boolean(entry.cleared),
      };
    }
  }

  const rawFish: Record<string, number> = {};
  if (isRecordObject(parsed.fish)) {
    for (const [species, count] of Object.entries(parsed.fish)) {
      if (typeof count === "number" && Number.isFinite(count) && count > 0) {
        rawFish[species] = Math.floor(count);
      }
    }
  }

  const rawGear = isRecordObject(parsed.fishingGear) ? parsed.fishingGear : {};
  const rawFarm = isRecordObject(parsed.farm) ? parsed.farm : {};
  const rawUpgrades = isRecordObject(rawFarm.upgrades) ? rawFarm.upgrades : {};

  const defaultPlots = createDefaultPlots();
  const plots = Array.isArray(rawFarm.plots)
    ? defaultPlots.map((fallbackPlot, index) => {
        const candidate = rawFarm.plots && (rawFarm.plots as unknown[])[index];
        if (!isRecordObject(candidate)) return fallbackPlot;
        return {
          id: index,
          area: Math.floor(index / PLOTS_PER_AREA),
          cropId: typeof candidate.cropId === "string" ? candidate.cropId : null,
          plantedAt:
            typeof candidate.plantedAt === "number" && Number.isFinite(candidate.plantedAt)
              ? candidate.plantedAt
              : null,
          watered: Boolean(candidate.watered),
        };
      })
    : defaultPlots;

  const rawSettings = isRecordObject(parsed.settings) ? parsed.settings : {};

  const unlockedCards = toStringArray(parsed.unlockedCards, defaults.unlockedCards);
  const deck = toStringArray(parsed.deck, defaults.deck);

  return {
    version: 1,
    hero: {
      name:
        typeof rawHero.name === "string" && rawHero.name.trim().length > 0
          ? rawHero.name.trim().slice(0, 24)
          : defaults.hero.name,
      level,
      xp: toFiniteInt(rawHero.xp, defaults.hero.xp, 0),
      hp,
      maxHp,
      defense: toFiniteInt(rawHero.defense, defaults.hero.defense, 0),
      gold: toFiniteInt(rawHero.gold, defaults.hero.gold, 0),
    },
    records,
    monsters: Array.from(new Set(toStringArray(parsed.monsters, defaults.monsters))),
    fish: rawFish,
    fishingGear: {
      rodLevel: toFiniteInt(rawGear.rodLevel, defaults.fishingGear.rodLevel, 1),
      lureLevel: toFiniteInt(rawGear.lureLevel, defaults.fishingGear.lureLevel, 1),
    },
    unlockedCards: unlockedCards.length > 0 ? Array.from(new Set(unlockedCards)) : defaults.unlockedCards,
    deck: deck.length > 0 ? deck : defaults.deck,
    farm: {
      coins: toFiniteInt(rawFarm.coins, defaults.farm.coins, 0),
      unlockedAreas: Math.min(3, toFiniteInt(rawFarm.unlockedAreas, defaults.farm.unlockedAreas, 1)),
      plots,
      upgrades: {
        sprinkler: Boolean(rawUpgrades.sprinkler),
        fertilizer: Boolean(rawUpgrades.fertilizer),
        goldenHoe: Boolean(rawUpgrades.goldenHoe),
      },
    },
    achievements: Array.from(new Set(toStringArray(parsed.achievements, defaults.achievements))),
    settings: {
      soundEnabled:
        typeof rawSettings.soundEnabled === "boolean"
          ? rawSettings.soundEnabled
          : defaults.settings.soundEnabled,
      crtEnabled:
        typeof rawSettings.crtEnabled === "boolean"
          ? rawSettings.crtEnabled
          : defaults.settings.crtEnabled,
    },
  };
}

export function persistSave(storage: StorageLike | null | undefined, save: SaveData): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

function countClearedGames(save: SaveData): number {
  let count = 0;
  for (const id of ALL_GAME_IDS) {
    if (save.records[id]?.cleared) count += 1;
  }
  return count;
}

function countTotalPlays(save: SaveData): number {
  let plays = 0;
  for (const id of ALL_GAME_IDS) {
    plays += save.records[id]?.plays ?? 0;
  }
  return plays;
}

function countTotalFish(save: SaveData): number {
  let total = 0;
  for (const count of Object.values(save.fish)) {
    total += count;
  }
  return total;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  {
    id: "first_clear",
    title: "First Victory",
    description: "Clear any 1 arcade game.",
    icon: "🏆",
    check: (save) => countClearedGames(save) >= 1,
  },
  {
    id: "five_cleared",
    title: "Arcade Challenger",
    description: "Clear 5 different arcade games.",
    icon: "🎖️",
    check: (save) => countClearedGames(save) >= 5,
  },
  {
    id: "ten_cleared",
    title: "Retro Master",
    description: "Clear 10 different arcade games.",
    icon: "👑",
    check: (save) => countClearedGames(save) >= 10,
  },
  {
    id: "all_cleared",
    title: "15-Game Legend",
    description: "Clear all 15 games in the arcade.",
    icon: "🌟",
    check: (save) => countClearedGames(save) >= 15,
  },
  {
    id: "level_5",
    title: "Seasoned Hero",
    description: "Reach Hero Level 5.",
    icon: "⚔️",
    check: (save) => save.hero.level >= 5,
  },
  {
    id: "level_10",
    title: "Mythic Paladin",
    description: "Reach Hero Level 10.",
    icon: "🛡️",
    check: (save) => save.hero.level >= 10,
  },
  {
    id: "gold_hoarder",
    title: "Treasure Vault",
    description: "Hold 500 or more Hero Gold.",
    icon: "🪙",
    check: (save) => save.hero.gold >= 500,
  },
  {
    id: "veteran_player",
    title: "Quarter Muncher",
    description: "Complete 25 total arcade runs.",
    icon: "🕹️",
    check: (save) => countTotalPlays(save) >= 25,
  },
  {
    id: "monster_tamer",
    title: "Monster Tamer",
    description: "Catch 4 unique monster species.",
    icon: "🐉",
    check: (save) => save.monsters.length >= 4,
  },
  {
    id: "monster_master",
    title: "Bestiary Complete",
    description: "Catch all 8 unique monster species.",
    icon: "📖",
    check: (save) => save.monsters.length >= 8,
  },
  {
    id: "master_angler",
    title: "River Regular",
    description: "Catch 10 fish in Fishing Frenzy.",
    icon: "🎣",
    check: (save) => countTotalFish(save) >= 10,
  },
  {
    id: "angler_dex",
    title: "Species Hunter",
    description: "Catch 5 distinct fish species.",
    icon: "🐟",
    check: (save) => Object.keys(save.fish).length >= 5,
  },
  {
    id: "farm_tycoon",
    title: "Greenhouse Baron",
    description: "Unlock all 3 farm areas.",
    icon: "🌱",
    check: (save) => save.farm.unlockedAreas >= 3,
  },
  {
    id: "card_collector",
    title: "Deck Archivist",
    description: "Unlock 18 or more cards in Card Quest.",
    icon: "🃏",
    check: (save) => save.unlockedCards.length >= 18,
  },
  {
    id: "dungeon_delver",
    title: "Crypt Conqueror",
    description: "Clear Dungeon Crawler.",
    icon: "🗝️",
    check: (save) => Boolean(save.records.dungeon?.cleared),
  },
  {
    id: "arena_champion",
    title: "Arena Champion",
    description: "Clear Pixel Sword Arena.",
    icon: "⚡",
    check: (save) => Boolean(save.records.arena?.cleared),
  },
  {
    id: "tower_tactician",
    title: "Bastion Commander",
    description: "Clear Tower Defense.",
    icon: "🏰",
    check: (save) => Boolean(save.records.tower?.cleared),
  },
  {
    id: "card_champion",
    title: "Grand Duelist",
    description: "Clear Card Quest.",
    icon: "💎",
    check: (save) => Boolean(save.records.card?.cleared),
  },
];

export function evaluateAchievements(save: SaveData): string[] {
  const unlocked = new Set<string>(save.achievements);
  for (const achievement of ACHIEVEMENTS) {
    if (achievement.check(save)) {
      unlocked.add(achievement.id);
    }
  }
  return Array.from(unlocked);
}

export function getHeroPerks(save: SaveData): HeroPerks {
  const level = Math.max(1, save.hero.level);
  const extraDefense = Math.max(0, save.hero.defense - 10);

  return {
    bonusHp: Math.min(3, Math.floor(level / 3)),
    damageReduction: Math.min(3, Math.floor(extraDefense / 5)),
    startingBlock: Math.min(6, Math.floor(extraDefense / 2) + Math.floor(level / 3)),
  };
}

export function applyGameReward(save: SaveData, payload: RewardPayload): SaveData {
  const xpGain = Math.max(0, Math.floor(payload.xp));
  const goldGain = Math.max(0, Math.floor(payload.gold ?? 0));
  const score = Math.max(0, Math.floor(payload.score ?? 0));

  let nextXp = save.hero.xp + xpGain;
  let nextLevel = save.hero.level;
  let nextMaxHp = save.hero.maxHp;
  let nextHp = save.hero.hp;
  let nextDefense = save.hero.defense;
  let leveledUp = false;

  while (nextXp >= XP_PER_LEVEL) {
    nextXp -= XP_PER_LEVEL;
    nextLevel += 1;
    nextMaxHp += 10;
    nextDefense += 2;
    leveledUp = true;
  }

  const nextRecords = { ...save.records };
  let firstTimeClear = false;

  if (payload.gameId) {
    const prevRecord = nextRecords[payload.gameId] ?? { highScore: 0, plays: 0, cleared: false };
    const isCleared = Boolean(payload.cleared);
    firstTimeClear = !prevRecord.cleared && isCleared;

    nextRecords[payload.gameId] = {
      highScore: Math.max(prevRecord.highScore, score),
      plays: prevRecord.plays + 1,
      cleared: prevRecord.cleared || isCleared,
    };
  }

  if (firstTimeClear) {
    nextDefense += 2;
  }

  if (leveledUp || payload.cleared) {
    nextHp = nextMaxHp;
  }

  const draft: SaveData = {
    ...save,
    hero: {
      ...save.hero,
      level: nextLevel,
      xp: nextXp,
      hp: Math.min(nextMaxHp, nextHp),
      maxHp: nextMaxHp,
      defense: nextDefense,
      gold: save.hero.gold + goldGain,
    },
    records: nextRecords,
  };

  return {
    ...draft,
    achievements: evaluateAchievements(draft),
  };
}
