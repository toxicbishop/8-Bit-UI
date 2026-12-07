export interface MineTile {
  index: number;
  row: number;
  col: number;
  hasTrap: boolean;
  hasTreasure: boolean;
  revealed: boolean;
  flagged: boolean;
  adjacentTraps: number;
}

export interface MineBoard {
  size: number;
  trapCount: number;
  treasureCount: number;
  tiles: MineTile[];
  exploded: boolean;
  cleared: boolean;
  treasuresFound: number;
}

function shuffleIndices(indices: number[]): number[] {
  const copy = [...indices];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function getNeighborIndices(size: number, index: number): number[] {
  const row = Math.floor(index / size);
  const col = index % size;
  const neighbors: number[] = [];
  for (let dr = -1; dr <= 1; dr += 1) {
    for (let dc = -1; dc <= 1; dc += 1) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size) {
        neighbors.push(nr * size + nc);
      }
    }
  }
  return neighbors;
}

export function createEmptyMineBoard(
  size: number,
  traps: number,
  treasures: number,
): MineBoard {
  const safeSize = Math.max(1, Math.floor(size));
  const total = safeSize * safeSize;
  const trapCount = Math.max(0, Math.min(total - 1, Math.floor(traps)));
  const treasureCount = Math.max(0, Math.min(total - trapCount, Math.floor(treasures)));

  const tiles: MineTile[] = Array.from({ length: total }, (_, index) => ({
    index,
    row: Math.floor(index / safeSize),
    col: index % safeSize,
    hasTrap: false,
    hasTreasure: false,
    revealed: false,
    flagged: false,
    adjacentTraps: 0,
  }));

  return {
    size: safeSize,
    trapCount,
    treasureCount,
    tiles,
    exploded: false,
    cleared: false,
    treasuresFound: 0,
  };
}

export function createMineBoard(
  size: number,
  traps: number,
  treasures: number,
  firstSafeIndex = 0,
): MineBoard {
  const safeSize = Math.max(1, Math.floor(size));
  const total = safeSize * safeSize;
  const safeIndex = Math.max(0, Math.min(total - 1, Math.floor(firstSafeIndex)));
  const trapCount = Math.max(0, Math.min(total - 1, Math.floor(traps)));

  const safeZone = new Set<number>([safeIndex, ...getNeighborIndices(safeSize, safeIndex)]);
  const nonZoneIndices: number[] = [];
  const allOtherIndices: number[] = [];

  for (let i = 0; i < total; i += 1) {
    if (i !== safeIndex) {
      allOtherIndices.push(i);
    }
    if (!safeZone.has(i)) {
      nonZoneIndices.push(i);
    }
  }

  // Prefer keeping the 3x3 zone around firstSafeIndex trap-free when space allows
  const trapCandidates = nonZoneIndices.length >= trapCount ? nonZoneIndices : allOtherIndices;
  const trapSet = new Set<number>(shuffleIndices(trapCandidates).slice(0, trapCount));

  const safeIndicesExcludingFirst: number[] = [];
  const allSafeIndices: number[] = [];
  for (let i = 0; i < total; i += 1) {
    if (!trapSet.has(i)) {
      allSafeIndices.push(i);
      if (i !== safeIndex) {
        safeIndicesExcludingFirst.push(i);
      }
    }
  }

  const treasureCount = Math.max(0, Math.min(allSafeIndices.length, Math.floor(treasures)));
  const treasureCandidates =
    safeIndicesExcludingFirst.length >= treasureCount
      ? safeIndicesExcludingFirst
      : allSafeIndices;
  const treasureSet = new Set<number>(shuffleIndices(treasureCandidates).slice(0, treasureCount));

  const tiles: MineTile[] = Array.from({ length: total }, (_, index) => ({
    index,
    row: Math.floor(index / safeSize),
    col: index % safeSize,
    hasTrap: trapSet.has(index),
    hasTreasure: treasureSet.has(index),
    revealed: false,
    flagged: false,
    adjacentTraps: 0,
  }));

  for (let i = 0; i < total; i += 1) {
    if (tiles[i].hasTrap) continue;
    let count = 0;
    for (const neighbor of getNeighborIndices(safeSize, i)) {
      if (tiles[neighbor].hasTrap) {
        count += 1;
      }
    }
    tiles[i].adjacentTraps = count;
  }

  return {
    size: safeSize,
    trapCount,
    treasureCount,
    tiles,
    exploded: false,
    cleared: false,
    treasuresFound: 0,
  };
}

export function isBoardCleared(board: MineBoard): boolean {
  if (board.exploded || board.tiles.length === 0) return false;
  return board.tiles.every((tile) => tile.hasTrap || tile.revealed);
}

export function revealTile(board: MineBoard, index: number): MineBoard {
  if (index < 0 || index >= board.tiles.length) return board;
  if (board.exploded || board.cleared) return board;

  const startTile = board.tiles[index];
  if (startTile.revealed || startTile.flagged) return board;

  const nextTiles = board.tiles.map((tile) => ({ ...tile }));

  if (nextTiles[index].hasTrap) {
    nextTiles[index].revealed = true;
    return {
      ...board,
      tiles: nextTiles,
      exploded: true,
      cleared: false,
    };
  }

  let treasuresFound = board.treasuresFound;
  const queue: number[] = [index];
  const queued = new Set<number>([index]);

  while (queue.length > 0) {
    const currentIdx = queue.shift()!;
    const current = nextTiles[currentIdx];
    if (current.revealed || current.flagged || current.hasTrap) continue;

    current.revealed = true;
    if (current.hasTreasure) {
      treasuresFound += 1;
    }

    if (current.adjacentTraps === 0) {
      for (const neighborIdx of getNeighborIndices(board.size, currentIdx)) {
        if (queued.has(neighborIdx)) continue;
        const neighbor = nextTiles[neighborIdx];
        if (!neighbor.revealed && !neighbor.flagged && !neighbor.hasTrap) {
          queued.add(neighborIdx);
          queue.push(neighborIdx);
        }
      }
    }
  }

  const nextBoard: MineBoard = {
    ...board,
    tiles: nextTiles,
    exploded: false,
    cleared: false,
    treasuresFound,
  };

  return {
    ...nextBoard,
    cleared: isBoardCleared(nextBoard),
  };
}

export function toggleFlag(board: MineBoard, index: number): MineBoard {
  if (index < 0 || index >= board.tiles.length) return board;
  if (board.exploded || board.cleared) return board;
  if (board.tiles[index].revealed) return board;

  const nextTiles = board.tiles.map((tile, i) =>
    i === index ? { ...tile, flagged: !tile.flagged } : { ...tile },
  );

  return {
    ...board,
    tiles: nextTiles,
  };
}

export function countFlags(board: MineBoard): number {
  let count = 0;
  for (const tile of board.tiles) {
    if (tile.flagged) count += 1;
  }
  return count;
}

export function countSafeRemaining(board: MineBoard): number {
  let remaining = 0;
  for (const tile of board.tiles) {
    if (!tile.hasTrap && !tile.revealed) remaining += 1;
  }
  return remaining;
}
