export interface SokobanPoint {
  x: number;
  y: number;
}

export interface SokobanMoveResult {
  grid: string[][];
  player: SokobanPoint;
  moved: boolean;
  pushed: boolean;
}

export interface CropDef {
  id: string;
  name: string;
  seedCost: number;
  sellValue: number;
  growMs: number;
  accentColor: string;
  badgeText: string;
}

export interface FarmAreaDef {
  index: number;
  name: string;
  subtitle: string;
  unlockCost: number;
}

export const FARM_CROPS: readonly CropDef[] = [
  {
    id: "turnip",
    name: "Turnip",
    seedCost: 0,
    sellValue: 8,
    growMs: 6000,
    accentColor: "#a3e635",
    badgeText: "FREE",
  },
  {
    id: "carrot",
    name: "Carrot",
    seedCost: 10,
    sellValue: 22,
    growMs: 9000,
    accentColor: "#fb923c",
    badgeText: "10c",
  },
  {
    id: "melon",
    name: "Ruby Melon",
    seedCost: 25,
    sellValue: 55,
    growMs: 13000,
    accentColor: "#f43f5e",
    badgeText: "25c",
  },
  {
    id: "pumpkin",
    name: "Moon Pumpkin",
    seedCost: 50,
    sellValue: 115,
    growMs: 17000,
    accentColor: "#facc15",
    badgeText: "50c",
  },
  {
    id: "starfruit",
    name: "Starfruit",
    seedCost: 90,
    sellValue: 215,
    growMs: 22000,
    accentColor: "#38bdf8",
    badgeText: "90c",
  },
];

export const FARM_AREAS: readonly FarmAreaDef[] = [
  {
    index: 0,
    name: "MEADOW",
    subtitle: "Plots 1–9 • Starter soil",
    unlockCost: 0,
  },
  {
    index: 1,
    name: "RIVERBED",
    subtitle: "Plots 10–18 • Rich loam",
    unlockCost: 120,
  },
  {
    index: 2,
    name: "GREENHOUSE",
    subtitle: "Plots 19–27 • Glass sanctuary",
    unlockCost: 280,
  },
];

export const FARM_UPGRADE_COSTS = {
  sprinkler: 80,
  fertilizer: 110,
  goldenHoe: 150,
} as const;

export function getCropById(cropId: string | null): CropDef | null {
  if (!cropId) return null;
  return FARM_CROPS.find((crop) => crop.id === cropId) ?? null;
}

export function canPlantCrop(coins: number, cropId: string): boolean {
  const crop = getCropById(cropId);
  if (!crop) return false;
  if (crop.seedCost === 0) return true;
  return Number.isFinite(coins) && coins >= crop.seedCost;
}

export function getCropGrowMs(cropId: string, hasFertilizer: boolean): number {
  const crop = getCropById(cropId);
  if (!crop) return 10000;
  return hasFertilizer ? Math.round(crop.growMs / 2) : crop.growMs;
}

export function getCropHarvestValue(cropId: string, hasGoldenHoe: boolean): number {
  const crop = getCropById(cropId);
  if (!crop) return 0;
  return hasGoldenHoe ? Math.round(crop.sellValue * 1.5) : crop.sellValue;
}

export function getCropGrowthProgress(
  plot: { cropId: string | null; plantedAt: number | null; watered: boolean },
  nowMs: number,
  hasFertilizer: boolean,
): number {
  if (!plot.cropId || !plot.watered || plot.plantedAt === null) return 0;
  const duration = getCropGrowMs(plot.cropId, hasFertilizer);
  if (duration <= 0) return 1;
  return Math.max(0, Math.min(1, (nowMs - plot.plantedAt) / duration));
}

export function toggleSwitchPuzzle(state: readonly boolean[], index: number): boolean[] {
  const next = [...state];
  const size = Math.round(Math.sqrt(state.length));
  if (size <= 0 || size * size !== state.length || index < 0 || index >= state.length) {
    return next;
  }

  const row = Math.floor(index / size);
  const col = index % size;
  const offsets: ReadonlyArray<[number, number]> = [
    [0, 0],
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (const [dr, dc] of offsets) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
      const targetIdx = nr * size + nc;
      next[targetIdx] = !next[targetIdx];
    }
  }

  return next;
}

export function isSwitchesSolved(state: readonly boolean[]): boolean {
  return state.length > 0 && state.every(Boolean);
}

export function createSwitchPuzzle(
  moves: readonly number[] = [1, 2, 3, 7],
  size = 3,
): boolean[] {
  let state = Array<boolean>(size * size).fill(true);
  for (const move of moves) {
    state = toggleSwitchPuzzle(state, move);
  }
  return state;
}

export function moveSokoban(
  grid: readonly (readonly string[])[],
  player: SokobanPoint,
  dx: number,
  dy: number,
): SokobanMoveResult {
  const cloned = grid.map((row) => [...row]);
  const nx = player.x + dx;
  const ny = player.y + dy;

  if (ny < 0 || ny >= cloned.length || nx < 0 || nx >= cloned[ny].length) {
    return { grid: cloned, player: { ...player }, moved: false, pushed: false };
  }

  const target = cloned[ny][nx];
  if (target === "#") {
    return { grid: cloned, player: { ...player }, moved: false, pushed: false };
  }

  if (target === " " || target === ".") {
    return {
      grid: cloned,
      player: { x: nx, y: ny },
      moved: true,
      pushed: false,
    };
  }

  if (target === "B" || target === "*") {
    const bx = nx + dx;
    const by = ny + dy;
    if (by < 0 || by >= cloned.length || bx < 0 || bx >= cloned[by].length) {
      return { grid: cloned, player: { ...player }, moved: false, pushed: false };
    }

    const beyond = cloned[by][bx];
    if (beyond !== " " && beyond !== ".") {
      return { grid: cloned, player: { ...player }, moved: false, pushed: false };
    }

    cloned[ny][nx] = target === "*" ? "." : " ";
    cloned[by][bx] = beyond === "." ? "*" : "B";

    return {
      grid: cloned,
      player: { x: nx, y: ny },
      moved: true,
      pushed: true,
    };
  }

  return { grid: cloned, player: { ...player }, moved: false, pushed: false };
}

export function isSokobanSolved(grid: readonly (readonly string[])[]): boolean {
  let cratesOnPlates = 0;
  let emptyPlates = 0;
  let looseCrates = 0;

  for (const row of grid) {
    for (const cell of row) {
      if (cell === "*") cratesOnPlates += 1;
      else if (cell === ".") emptyPlates += 1;
      else if (cell === "B") looseCrates += 1;
    }
  }

  return cratesOnPlates > 0 && emptyPlates === 0 && looseCrates === 0;
}

export const SOKOBAN_LEVEL_MAP: readonly string[] = [
  "#######",
  "#.  # #",
  "# B # #",
  "#  B .#",
  "# #B  #",
  "#   . #",
  "#######",
];

export function createSokobanRoom(): { grid: string[][]; player: SokobanPoint } {
  return {
    grid: SOKOBAN_LEVEL_MAP.map((row) => row.split("")),
    player: { x: 1, y: 5 },
  };
}
