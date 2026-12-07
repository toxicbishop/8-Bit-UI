import { STARTER_CARDS } from "../lib/arcadeStoreLogic.ts";

export type CardCategory = "hero" | "weapon" | "spell";
export type CardRarity = "Starter" | "Uncommon" | "Rare" | "Epic";

export interface CardDef {
  id: string;
  name: string;
  category: CardCategory;
  rarity: CardRarity;
  cost: number;
  dmg?: number;
  block?: number;
  heal?: number;
  atkBuff?: number;
  draw?: number;
  energyGain?: number;
  weakenEnemy?: number;
  color: string;
  description: string;
}

export interface EnemyIntentDef {
  kind: "attack" | "defend" | "assault";
  label: string;
  dmg: number;
  block: number;
}

export interface CardOpponentDef {
  id: string;
  tier: 1 | 2 | 3;
  name: string;
  title: string;
  maxHp: number;
  color: string;
  rewardScore: number;
  intents: readonly EnemyIntentDef[];
}

export interface CardCombatState {
  playerHp: number;
  playerMaxHp: number;
  playerBlock: number;
  energy: number;
  maxEnergy: number;
  weaponAtk: number;
  enemyHp: number;
  enemyMaxHp: number;
  enemyBlock: number;
  enemyWeaken: number;
  hand: string[];
  drawPile: string[];
  discardPile: string[];
  cardsPlayed: number;
}

export interface CardPlayResult {
  nextState: CardCombatState;
  played: boolean;
  card: CardDef | null;
  damageDealt: number;
  blockGained: number;
  healed: number;
  reason?: "invalid_index" | "unknown_card" | "insufficient_energy";
}

export const DECK_SIZE = 12;
export const DEFAULT_DECK: readonly string[] = [...STARTER_CARDS];
export const BOOSTER_PACK_COST = 25;
export const BOOSTER_PACK_SIZE = 2;

export const CARD_POOL: readonly CardDef[] = [
  // 12 Starter Cards (exact IDs from STARTER_CARDS in arcadeStoreLogic.ts)
  {
    id: "hero_squire",
    name: "Pixel Squire",
    category: "hero",
    rarity: "Starter",
    cost: 1,
    dmg: 5,
    block: 3,
    color: "#38bdf8",
    description: "Deal 5 DMG & gain 3 Block.",
  },
  {
    id: "hero_knight",
    name: "Iron Knight",
    category: "hero",
    rarity: "Starter",
    cost: 2,
    dmg: 8,
    block: 7,
    color: "#60a5fa",
    description: "Deal 8 DMG & gain 7 Block.",
  },
  {
    id: "hero_archer",
    name: "Swift Archer",
    category: "hero",
    rarity: "Starter",
    cost: 1,
    dmg: 6,
    draw: 1,
    color: "#4ade80",
    description: "Deal 6 DMG & draw 1 card.",
  },
  {
    id: "hero_mage",
    name: "Apprentice Mage",
    category: "hero",
    rarity: "Starter",
    cost: 2,
    dmg: 10,
    draw: 1,
    color: "#c084fc",
    description: "Deal 10 DMG & draw 1 card.",
  },
  {
    id: "weapon_blade",
    name: "Steel Blade",
    category: "weapon",
    rarity: "Starter",
    cost: 1,
    dmg: 4,
    atkBuff: 2,
    color: "#f97316",
    description: "Deal 4 DMG & gain +2 Weapon ATK.",
  },
  {
    id: "weapon_axe",
    name: "Battle Axe",
    category: "weapon",
    rarity: "Starter",
    cost: 2,
    dmg: 8,
    atkBuff: 3,
    color: "#ef4444",
    description: "Deal 8 DMG & gain +3 Weapon ATK.",
  },
  {
    id: "weapon_shield",
    name: "Tower Buckler",
    category: "weapon",
    rarity: "Starter",
    cost: 1,
    block: 8,
    color: "#eab308",
    description: "Gain 8 Block.",
  },
  {
    id: "weapon_staff",
    name: "Rune Staff",
    category: "weapon",
    rarity: "Starter",
    cost: 1,
    block: 3,
    atkBuff: 1,
    draw: 1,
    color: "#a78bfa",
    description: "+1 ATK, +3 Block & draw 1 card.",
  },
  {
    id: "spell_spark",
    name: "Arcane Spark",
    category: "spell",
    rarity: "Starter",
    cost: 0,
    dmg: 4,
    color: "#fde047",
    description: "0-Cost! Deal 4 DMG.",
  },
  {
    id: "spell_frost",
    name: "Frost Shard",
    category: "spell",
    rarity: "Starter",
    cost: 1,
    dmg: 5,
    weakenEnemy: 2,
    color: "#67e8f9",
    description: "Deal 5 DMG & weaken foe (-2 ATK).",
  },
  {
    id: "spell_heal",
    name: "Herb Potion",
    category: "spell",
    rarity: "Starter",
    cost: 1,
    heal: 8,
    color: "#86efac",
    description: "Restore 8 HP.",
  },
  {
    id: "spell_barrier",
    name: "Aegis Ward",
    category: "spell",
    rarity: "Starter",
    cost: 2,
    block: 14,
    color: "#93c5fd",
    description: "Gain 14 Block.",
  },

  // 12 Unlockable Cards (Booster Packs & Victory Rewards)
  {
    id: "hero_paladin",
    name: "Sun Paladin",
    category: "hero",
    rarity: "Rare",
    cost: 2,
    dmg: 10,
    block: 8,
    heal: 4,
    color: "#fbbf24",
    description: "10 DMG, +8 Block & heal 4 HP.",
  },
  {
    id: "hero_rogue",
    name: "Shadow Rogue",
    category: "hero",
    rarity: "Uncommon",
    cost: 1,
    dmg: 8,
    draw: 1,
    color: "#f472b6",
    description: "Deal 8 DMG & draw 1 card.",
  },
  {
    id: "hero_dragon_tamer",
    name: "Drake Rider",
    category: "hero",
    rarity: "Epic",
    cost: 2,
    dmg: 14,
    atkBuff: 2,
    color: "#fb7185",
    description: "Deal 14 DMG & gain +2 Weapon ATK.",
  },
  {
    id: "hero_cleric",
    name: "Battle Cleric",
    category: "hero",
    rarity: "Uncommon",
    cost: 1,
    block: 5,
    heal: 6,
    color: "#34d399",
    description: "+5 Block & restore 6 HP.",
  },
  {
    id: "weapon_katana",
    name: "Neon Katana",
    category: "weapon",
    rarity: "Rare",
    cost: 1,
    dmg: 6,
    atkBuff: 3,
    color: "#22d3ee",
    description: "Deal 6 DMG & gain +3 Weapon ATK.",
  },
  {
    id: "weapon_hammer",
    name: "Titan Maul",
    category: "weapon",
    rarity: "Rare",
    cost: 2,
    dmg: 13,
    weakenEnemy: 3,
    color: "#f87171",
    description: "13 DMG & weaken foe (-3 ATK).",
  },
  {
    id: "weapon_aegis",
    name: "Mythril Aegis",
    category: "weapon",
    rarity: "Epic",
    cost: 2,
    block: 16,
    atkBuff: 1,
    color: "#e2e8f0",
    description: "+16 Block & +1 Weapon ATK.",
  },
  {
    id: "weapon_bow",
    name: "Starlight Bow",
    category: "weapon",
    rarity: "Uncommon",
    cost: 1,
    dmg: 7,
    draw: 1,
    color: "#a3e635",
    description: "Deal 7 DMG & draw 1 card.",
  },
  {
    id: "spell_meteor",
    name: "Meteor Strike",
    category: "spell",
    rarity: "Epic",
    cost: 3,
    dmg: 24,
    color: "#f97316",
    description: "Deal 24 massive Spell DMG.",
  },
  {
    id: "spell_flash",
    name: "Mana Surge",
    category: "spell",
    rarity: "Rare",
    cost: 0,
    energyGain: 1,
    draw: 1,
    color: "#38bdf8",
    description: "0-Cost! +1 Energy & draw 1 card.",
  },
  {
    id: "spell_thunder",
    name: "Chain Bolt",
    category: "spell",
    rarity: "Uncommon",
    cost: 2,
    dmg: 14,
    weakenEnemy: 2,
    color: "#facc15",
    description: "14 DMG & weaken foe (-2 ATK).",
  },
  {
    id: "spell_elixir",
    name: "Phoenix Elixir",
    category: "spell",
    rarity: "Rare",
    cost: 1,
    heal: 10,
    block: 5,
    color: "#fb923c",
    description: "Restore 10 HP & gain 5 Block.",
  },
];

export const CARD_OPPONENTS: readonly CardOpponentDef[] = [
  {
    id: "goblin_cardshark",
    tier: 1,
    name: "Goblin Cardshark",
    title: "Opponent 1/3 • Back-Alley Hustler",
    maxHp: 38,
    color: "#4ade80",
    rewardScore: 180,
    intents: [
      { kind: "attack", label: "Shiv Toss", dmg: 6, block: 0 },
      { kind: "assault", label: "Sneaky Guard", dmg: 4, block: 5 },
      { kind: "attack", label: "Cheater's Bash", dmg: 9, block: 0 },
    ],
  },
  {
    id: "clockwork_knight",
    tier: 2,
    name: "Clockwork Knight",
    title: "Opponent 2/3 • Iron Duelist",
    maxHp: 56,
    color: "#38bdf8",
    rewardScore: 280,
    intents: [
      { kind: "assault", label: "Shield Slam", dmg: 7, block: 6 },
      { kind: "attack", label: "Gear Cleave", dmg: 11, block: 0 },
      { kind: "defend", label: "Steam Fortify", dmg: 0, block: 12 },
    ],
  },
  {
    id: "grand_archmage",
    tier: 3,
    name: "Grand Archmage",
    title: "Opponent 3/3 • Champion Boss",
    maxHp: 74,
    color: "#c084fc",
    rewardScore: 450,
    intents: [
      { kind: "attack", label: "Arcane Volley", dmg: 10, block: 0 },
      { kind: "assault", label: "Rune Nova", dmg: 12, block: 6 },
      { kind: "attack", label: "Soul Cataclysm", dmg: 16, block: 0 },
    ],
  },
];

export function getCardById(cardId: string): CardDef | null {
  return CARD_POOL.find((card) => card.id === cardId) ?? null;
}

export function isValidDeck(
  deck: readonly string[],
  unlockedCards: readonly string[],
): boolean {
  if (deck.length !== DECK_SIZE) return false;
  const unlockedSet = new Set(unlockedCards);
  const seen = new Set<string>();

  for (const cardId of deck) {
    if (!unlockedSet.has(cardId)) return false;
    if (!getCardById(cardId)) return false;
    if (seen.has(cardId)) return false;
    seen.add(cardId);
  }

  return true;
}

export function shuffleCards(
  cards: readonly string[],
  rand: () => number = Math.random,
): string[] {
  const arr = [...cards];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function drawFromPiles(
  drawPile: readonly string[],
  discardPile: readonly string[],
  count: number,
  shuffleFn: (cards: readonly string[]) => string[] = shuffleCards,
): { drawn: string[]; drawPile: string[]; discardPile: string[] } {
  let nextDraw = [...drawPile];
  let nextDiscard = [...discardPile];
  const drawn: string[] = [];

  for (let i = 0; i < count; i += 1) {
    if (nextDraw.length === 0) {
      if (nextDiscard.length === 0) break;
      nextDraw = shuffleFn(nextDiscard);
      nextDiscard = [];
    }
    const top = nextDraw.shift();
    if (top !== undefined) {
      drawn.push(top);
    }
  }

  return {
    drawn,
    drawPile: nextDraw,
    discardPile: nextDiscard,
  };
}

export function resolveCardPlay(
  state: CardCombatState,
  handIndex: number,
  shuffleFn: (cards: readonly string[]) => string[] = shuffleCards,
): CardPlayResult {
  if (handIndex < 0 || handIndex >= state.hand.length) {
    return {
      nextState: state,
      played: false,
      card: null,
      damageDealt: 0,
      blockGained: 0,
      healed: 0,
      reason: "invalid_index",
    };
  }

  const cardId = state.hand[handIndex];
  const card = getCardById(cardId);
  if (!card) {
    return {
      nextState: state,
      played: false,
      card: null,
      damageDealt: 0,
      blockGained: 0,
      healed: 0,
      reason: "unknown_card",
    };
  }

  if (state.energy < card.cost) {
    return {
      nextState: state,
      played: false,
      card,
      damageDealt: 0,
      blockGained: 0,
      healed: 0,
      reason: "insufficient_energy",
    };
  }

  let nextEnergy = state.energy - card.cost + (card.energyGain ?? 0);
  if (nextEnergy < 0) nextEnergy = 0;

  const baseDmg = card.dmg ?? 0;
  const totalAttack = baseDmg > 0 ? baseDmg + state.weaponAtk : 0;
  const blocked = Math.min(state.enemyBlock, totalAttack);
  const hpDmg = totalAttack - blocked;
  const nextEnemyBlock = state.enemyBlock - blocked;
  const nextEnemyHp = Math.max(0, state.enemyHp - hpDmg);

  const blockGained = card.block ?? 0;
  const nextPlayerBlock = state.playerBlock + blockGained;

  const healAmt = card.heal ?? 0;
  const nextPlayerHp = Math.min(state.playerMaxHp, state.playerHp + healAmt);
  const actualHealed = Math.max(0, nextPlayerHp - state.playerHp);

  const nextWeaponAtk = state.weaponAtk + (card.atkBuff ?? 0);
  const nextEnemyWeaken = state.enemyWeaken + (card.weakenEnemy ?? 0);

  const remainingHand = state.hand.filter((_, idx) => idx !== handIndex);
  const nextDiscardBase = [...state.discardPile, cardId];

  let nextHand = remainingHand;
  let nextDrawPile = [...state.drawPile];
  let nextDiscardPile = nextDiscardBase;

  if ((card.draw ?? 0) > 0) {
    const drawRes = drawFromPiles(
      nextDrawPile,
      nextDiscardPile,
      card.draw ?? 0,
      shuffleFn,
    );
    nextHand = [...nextHand, ...drawRes.drawn];
    nextDrawPile = drawRes.drawPile;
    nextDiscardPile = drawRes.discardPile;
  }

  return {
    nextState: {
      ...state,
      playerHp: nextPlayerHp,
      playerBlock: nextPlayerBlock,
      energy: nextEnergy,
      weaponAtk: nextWeaponAtk,
      enemyHp: nextEnemyHp,
      enemyBlock: nextEnemyBlock,
      enemyWeaken: nextEnemyWeaken,
      hand: nextHand,
      drawPile: nextDrawPile,
      discardPile: nextDiscardPile,
      cardsPlayed: state.cardsPlayed + 1,
    },
    played: true,
    card,
    damageDealt: totalAttack,
    blockGained,
    healed: actualHealed,
  };
}

export function pickBoosterUnlockIds(
  unlockedCards: readonly string[],
  count = BOOSTER_PACK_SIZE,
  rand: () => number = Math.random,
): string[] {
  const owned = new Set(unlockedCards);
  const locked = CARD_POOL.map((c) => c.id).filter((id) => !owned.has(id));
  if (locked.length === 0 || count <= 0) return [];
  const shuffled = shuffleCards(locked, rand);
  return shuffled.slice(0, Math.min(count, shuffled.length));
}
