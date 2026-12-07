export type MonsterElement = "Fire" | "Water" | "Grass" | "Volt" | "Stone";
export type HabitatId = "meadow" | "tide" | "volcano";
export type MonsterRarity = "Common" | "Uncommon" | "Rare" | "Epic";

export interface MonsterSpecies {
  id: string;
  name: string;
  element: MonsterElement;
  habitat: HabitatId;
  rarity: MonsterRarity;
  baseHp: number;
  atk: number;
  def: number;
  rewardXp: number;
  rewardGold: number;
  color: string;
  accentColor: string;
  moveName: string;
  lore: string;
}

export interface HabitatDef {
  id: HabitatId;
  name: string;
  subtitle: string;
  bgColor: string;
  groundColor: string;
  accentColor: string;
  speciesIds: readonly string[];
}

export interface OrbTierDef {
  id: "pixel" | "great" | "ultra";
  name: string;
  cost: number;
  bonus: number;
  color: string;
}

export const MONSTER_ELEMENTS: readonly MonsterElement[] = [
  "Fire",
  "Water",
  "Grass",
  "Volt",
  "Stone",
];

export const ELEMENT_META: Record<
  MonsterElement,
  { color: string; strongAgainst: readonly MonsterElement[]; weakAgainst: readonly MonsterElement[]; moveName: string }
> = {
  Fire: {
    color: "#f97316",
    strongAgainst: ["Grass"],
    weakAgainst: ["Water", "Stone"],
    moveName: "Ember Flare",
  },
  Water: {
    color: "#38bdf8",
    strongAgainst: ["Fire", "Stone"],
    weakAgainst: ["Grass", "Volt"],
    moveName: "Tide Surge",
  },
  Grass: {
    color: "#4ade80",
    strongAgainst: ["Water", "Stone"],
    weakAgainst: ["Fire"],
    moveName: "Razor Vine",
  },
  Volt: {
    color: "#facc15",
    strongAgainst: ["Water"],
    weakAgainst: ["Stone"],
    moveName: "Volt Spark",
  },
  Stone: {
    color: "#a8a29e",
    strongAgainst: ["Fire", "Volt"],
    weakAgainst: ["Water", "Grass"],
    moveName: "Quake Slam",
  },
};

export const MONSTER_SPECIES: readonly MonsterSpecies[] = [
  {
    id: "sprout_slime",
    name: "Sprout Slime",
    element: "Grass",
    habitat: "meadow",
    rarity: "Common",
    baseHp: 30,
    atk: 6,
    def: 2,
    rewardXp: 12,
    rewardGold: 4,
    color: "#4ade80",
    accentColor: "#bef264",
    moveName: "Leaf Whip",
    lore: "Bouncy meadow slime crowned with a sunlit sprout.",
  },
  {
    id: "ember_fox",
    name: "Ember Fox",
    element: "Fire",
    habitat: "meadow",
    rarity: "Common",
    baseHp: 34,
    atk: 7,
    def: 3,
    rewardXp: 14,
    rewardGold: 5,
    color: "#fb923c",
    accentColor: "#fde047",
    moveName: "Cinder Dash",
    lore: "Quick-footed kit whose tail crackles like a campfire.",
  },
  {
    id: "spark_mite",
    name: "Spark Mite",
    element: "Volt",
    habitat: "meadow",
    rarity: "Uncommon",
    baseHp: 32,
    atk: 8,
    def: 2,
    rewardXp: 15,
    rewardGold: 6,
    color: "#facc15",
    accentColor: "#38bdf8",
    moveName: "Static Zap",
    lore: "Charged beetle buzzing between clover patches.",
  },
  {
    id: "bubble_crab",
    name: "Bubble Crab",
    element: "Water",
    habitat: "tide",
    rarity: "Common",
    baseHp: 42,
    atk: 9,
    def: 4,
    rewardXp: 18,
    rewardGold: 7,
    color: "#38bdf8",
    accentColor: "#e0f2fe",
    moveName: "Foam Claw",
    lore: "Armored pincer guardian of shallow crystal pools.",
  },
  {
    id: "pebble_golem",
    name: "Pebble Golem",
    element: "Stone",
    habitat: "tide",
    rarity: "Uncommon",
    baseHp: 48,
    atk: 10,
    def: 5,
    rewardXp: 20,
    rewardGold: 8,
    color: "#a8a29e",
    accentColor: "#60a5fa",
    moveName: "Boulder Toss",
    lore: "Ancient sea-stack pebbles bound by glowing runes.",
  },
  {
    id: "kelp_drake",
    name: "Kelp Drake",
    element: "Grass",
    habitat: "tide",
    rarity: "Rare",
    baseHp: 46,
    atk: 11,
    def: 4,
    rewardXp: 24,
    rewardGold: 10,
    color: "#10b981",
    accentColor: "#2dd4bf",
    moveName: "Reef Gale",
    lore: "Sleek coastal wyrm camouflaged in emerald kelp.",
  },
  {
    id: "volt_wyvern",
    name: "Volt Wyvern",
    element: "Volt",
    habitat: "volcano",
    rarity: "Rare",
    baseHp: 56,
    atk: 13,
    def: 5,
    rewardXp: 28,
    rewardGold: 12,
    color: "#eab308",
    accentColor: "#f43f5e",
    moveName: "Storm Lance",
    lore: "Soars above ash clouds summoning jagged lightning.",
  },
  {
    id: "magma_titan",
    name: "Magma Titan",
    element: "Fire",
    habitat: "volcano",
    rarity: "Epic",
    baseHp: 64,
    atk: 14,
    def: 6,
    rewardXp: 35,
    rewardGold: 15,
    color: "#ef4444",
    accentColor: "#fbbf24",
    moveName: "Caldera Smash",
    lore: "Molten colossus forged inside the deepest crater.",
  },
];

export const MONSTER_HABITATS: readonly HabitatDef[] = [
  {
    id: "meadow",
    name: "PIXEL MEADOW",
    subtitle: "Gentle Grass, Fire & Volt critters",
    bgColor: "#0c2218",
    groundColor: "#1a3c29",
    accentColor: "#4ade80",
    speciesIds: ["sprout_slime", "ember_fox", "spark_mite"],
  },
  {
    id: "tide",
    name: "TIDEPOOL COVE",
    subtitle: "Coastal Water, Stone & Grass beasts",
    bgColor: "#0b1e33",
    groundColor: "#143554",
    accentColor: "#38bdf8",
    speciesIds: ["bubble_crab", "pebble_golem", "kelp_drake"],
  },
  {
    id: "volcano",
    name: "CINDER PEAK",
    subtitle: "Fierce Volt & Fire apex monsters",
    bgColor: "#270f14",
    groundColor: "#43181b",
    accentColor: "#f97316",
    speciesIds: ["volt_wyvern", "magma_titan"],
  },
];

export const ORB_TIERS: Record<"pixel" | "great" | "ultra", OrbTierDef> = {
  pixel: {
    id: "pixel",
    name: "Pixel Orb",
    cost: 0,
    bonus: 0,
    color: "#ef4444",
  },
  great: {
    id: "great",
    name: "Great Orb",
    cost: 12,
    bonus: 0.25,
    color: "#38bdf8",
  },
  ultra: {
    id: "ultra",
    name: "Ultra Orb",
    cost: 24,
    bonus: 0.45,
    color: "#facc15",
  },
};

export const BAIT_COST = 5;
export const BAIT_CATCH_BONUS = 0.22;
export const MAX_BAIT_BONUS = 0.44;
export const MONSTER_CLEAR_COUNT = 4;

export function getMonsterById(id: string): MonsterSpecies | null {
  return MONSTER_SPECIES.find((species) => species.id === id) ?? null;
}

export function canUseBasicOrb(_heroGold?: number): boolean {
  void _heroGold;
  return true;
}

export function calculateCatchChance(
  hpRatio: number,
  orbBonus: number,
  baitBonus: number,
): number {
  const safeHpRatio = Number.isFinite(hpRatio)
    ? Math.max(0, Math.min(1, hpRatio))
    : 1;
  const safeOrb = Number.isFinite(orbBonus) ? Math.max(0, orbBonus) : 0;
  const safeBait = Number.isFinite(baitBonus) ? Math.max(0, baitBonus) : 0;

  const baseChance = 0.16 + (1 - safeHpRatio) * 0.56;
  const raw = baseChance + safeOrb + safeBait;
  return Math.max(0.05, Math.min(0.95, Number(raw.toFixed(4))));
}

export function getElementMultiplier(
  attackElement: MonsterElement,
  defenderElement: MonsterElement,
): number {
  const meta = ELEMENT_META[attackElement];
  if (meta.strongAgainst.includes(defenderElement)) return 1.6;
  if (meta.weakAgainst.includes(defenderElement)) return 0.75;
  return 1.0;
}

export function rollEncounterForHabitat(
  habitatId: HabitatId,
  rand: () => number = Math.random,
): MonsterSpecies {
  const habitat =
    MONSTER_HABITATS.find((item) => item.id === habitatId) ?? MONSTER_HABITATS[0];
  const pool = habitat.speciesIds
    .map((id) => getMonsterById(id))
    .filter((item): item is MonsterSpecies => item !== null);
  const safeList = pool.length > 0 ? pool : MONSTER_SPECIES;
  const idx = Math.min(
    safeList.length - 1,
    Math.max(0, Math.floor(rand() * safeList.length)),
  );
  return safeList[idx];
}

export function mergeCaughtMonster(
  existing: readonly string[],
  speciesId: string,
): string[] {
  if (existing.includes(speciesId)) {
    return [...existing];
  }
  return [...existing, speciesId];
}
