import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createMineBoard,
  isBoardCleared,
  revealTile,
  toggleFlag,
  type MineBoard,
} from "../src/games/minesLogic.ts";
import {
  canPlantCrop,
  createSokobanRoom,
  createSwitchPuzzle,
  getCropGrowthProgress,
  getCropHarvestValue,
  isSokobanSolved,
  isSwitchesSolved,
  moveSokoban,
  toggleSwitchPuzzle,
} from "../src/games/puzzleLogic.ts";

describe("minesLogic", () => {
  it("createMineBoard guarantees firstSafeIndex is never a trap and preserves exact trap and treasure counts", () => {
    for (let attempt = 0; attempt < 25; attempt += 1) {
      const firstSafe = attempt % 64;
      const board = createMineBoard(8, 10, 4, firstSafe);
      assert.equal(board.size, 8);
      assert.equal(board.tiles.length, 64);
      assert.equal(board.tiles[firstSafe].hasTrap, false);
      assert.equal(board.tiles.filter((t) => t.hasTrap).length, 10);
      assert.equal(board.tiles.filter((t) => t.hasTreasure).length, 4);
      assert.equal(board.tiles.some((t) => t.hasTrap && t.hasTreasure), false);
      assert.equal(board.exploded, false);
      assert.equal(board.cleared, false);
      assert.equal(isBoardCleared(board), false);
    }

    // Extreme density: 4x4 with 15 traps leaves only firstSafeIndex safe
    const dense = createMineBoard(4, 15, 0, 5);
    assert.equal(dense.tiles[5].hasTrap, false);
    assert.equal(dense.tiles.filter((t) => t.hasTrap).length, 15);
  });

  it("revealTile flood-fills 0-adjacency regions and marks cleared when all safe tiles open", () => {
    // Construct a deterministic 4x4 board with a single trap at bottom-right (index 15)
    const board: MineBoard = {
      size: 4,
      trapCount: 1,
      treasureCount: 1,
      exploded: false,
      cleared: false,
      treasuresFound: 0,
      tiles: Array.from({ length: 16 }, (_, index) => {
        const row = Math.floor(index / 4);
        const col = index % 4;
        const hasTrap = index === 15;
        const isAdj = !hasTrap && row >= 2 && col >= 2;
        return {
          index,
          row,
          col,
          hasTrap,
          hasTreasure: index === 6,
          revealed: false,
          flagged: false,
          adjacentTraps: isAdj ? 1 : 0,
        };
      }),
    };

    const next = revealTile(board, 0);
    // Original board remains unmutated
    assert.equal(board.tiles[0].revealed, false);
    // All 15 non-trap tiles should flood-fill open because tile 0 connects across 0-tiles to all adjacent 1-tiles
    assert.equal(next.exploded, false);
    assert.equal(next.cleared, true);
    assert.equal(isBoardCleared(next), true);
    assert.equal(next.treasuresFound, 1);
    assert.equal(next.tiles[15].revealed, false);
    for (let i = 0; i < 15; i += 1) {
      assert.equal(next.tiles[i].revealed, true, `Expected safe tile ${i} to be revealed`);
    }
  });

  it("toggleFlag protects tiles from revealTile and exploded traps prevent clearing", () => {
    const board = createMineBoard(4, 4, 0, 0);
    const trapIndex = board.tiles.findIndex((t) => t.hasTrap);
    assert.ok(trapIndex > 0);

    const flagged = toggleFlag(board, trapIndex);
    assert.equal(flagged.tiles[trapIndex].flagged, true);

    // Clicking a flagged tile should not reveal or detonate it
    const afterSafeClick = revealTile(flagged, trapIndex);
    assert.equal(afterSafeClick.tiles[trapIndex].revealed, false);
    assert.equal(afterSafeClick.exploded, false);

    // Unflag then reveal trap detonates it
    const unflagged = toggleFlag(afterSafeClick, trapIndex);
    assert.equal(unflagged.tiles[trapIndex].flagged, false);

    const detonated = revealTile(unflagged, trapIndex);
    assert.equal(detonated.exploded, true);
    assert.equal(detonated.cleared, false);
    assert.equal(isBoardCleared(detonated), false);
  });
});

describe("puzzleLogic", () => {
  it("toggleSwitchPuzzle flips target and orthogonal neighbors without mutating input", () => {
    const initial = Array<boolean>(9).fill(false);

    // Center index 4 flips 1, 3, 4, 5, 7
    const afterCenter = toggleSwitchPuzzle(initial, 4);
    assert.deepEqual(initial, Array<boolean>(9).fill(false));
    assert.deepEqual(afterCenter, [
      false, true, false,
      true, true, true,
      false, true, false,
    ]);
    assert.equal(isSwitchesSolved(afterCenter), false);

    // Corner index 0 flips 0, 1, 3
    const afterCorner = toggleSwitchPuzzle(afterCenter, 0);
    assert.deepEqual(afterCorner, [
      true, false, false,
      false, true, true,
      false, true, false,
    ]);

    // Solved when all switches are true
    const allTrue = Array<boolean>(9).fill(true);
    assert.equal(isSwitchesSolved(allTrue), true);
  });

  it("moveSokoban pushes crates onto pressure plates and blocks pushing through walls or other crates", () => {
    const grid = [
      "#####".split(""),
      "#   #".split(""),
      "# B.#".split(""),
      "#  B#".split(""),
      "#####".split(""),
    ];
    // Player at (1, 2), crate at (2, 2), plate at (3, 2)
    const pushOntoPlate = moveSokoban(grid, { x: 1, y: 2 }, 1, 0);
    assert.equal(pushOntoPlate.moved, true);
    assert.equal(pushOntoPlate.pushed, true);
    assert.deepEqual(pushOntoPlate.player, { x: 2, y: 2 });
    assert.equal(pushOntoPlate.grid[2][3], "*");
    assert.equal(pushOntoPlate.grid[2][2], " ");
    // Input grid remained unchanged
    assert.equal(grid[2][2], "B");
    assert.equal(isSokobanSolved(pushOntoPlate.grid), false);

    // Cannot push crate at (3, 2) further right into wall at (4, 2)
    const blockedByWall = moveSokoban(pushOntoPlate.grid, pushOntoPlate.player, 1, 0);
    assert.equal(blockedByWall.moved, false);
    assert.equal(blockedByWall.pushed, false);
    assert.deepEqual(blockedByWall.player, { x: 2, y: 2 });
    assert.equal(blockedByWall.grid[2][3], "*");

    // Cannot push crate at (3, 3) up into crate at (3, 2)
    const blockedByCrate = moveSokoban(pushOntoPlate.grid, { x: 3, y: 4 }, 0, -1);
    assert.equal(blockedByCrate.moved, false);

    // Solved state when all plates hold crates and no loose crates remain
    const solvedGrid = [
      "#####".split(""),
      "#   #".split(""),
      "#  *#".split(""),
      "#####".split(""),
    ];
    assert.equal(isSokobanSolved(solvedGrid), true);
  });

  it("canPlantCrop allows free turnip seeds at 0 coins and enforces costs on paid crops", () => {
    assert.equal(canPlantCrop(0, "turnip"), true);
    assert.equal(canPlantCrop(0, "starfruit"), false);
    assert.equal(canPlantCrop(50, "starfruit"), false);
    assert.equal(canPlantCrop(200, "starfruit"), true);
    assert.equal(canPlantCrop(100, "nonexistent_crop"), false);
  });

  it("createSwitchPuzzle and createSokobanRoom produce verified solvable Room 2 & Room 3 levels", () => {
    // Room 2 Switch level solved by toggling [1, 2, 3, 7]
    let sw = createSwitchPuzzle();
    assert.equal(isSwitchesSolved(sw), false);
    for (const idx of [1, 2, 3, 7]) {
      sw = toggleSwitchPuzzle(sw, idx);
    }
    assert.equal(isSwitchesSolved(sw), true);

    // Room 3 Sokoban level solved step-by-step
    let { grid, player } = createSokobanRoom();
    assert.equal(isSokobanSolved(grid), false);
    const solutionMoves: Array<[number, number]> = [
      [0, -1], [0, -1], [1, 0], // to (2,3)
      [0, -1], // push (2,2)->(2,1)
      [1, 0], [0, -1], [-1, 0], // to (3,1) and push (2,1)->(1,1)*
      [0, 1], [-1, 0], [0, 1], [1, 0], // to (2,3)
      [1, 0], [1, 0], // push (3,3)->(4,3)->(5,3)*
      [-1, 0], [0, 1], // to (3,3) and push (3,4)->(3,5)
      [0, -1], [-1, 0], [-1, 0], [0, 1], [0, 1], [1, 0], [1, 0], // to (2,5) and push (3,5)->(4,5)*
    ];
    for (const [dx, dy] of solutionMoves) {
      const next = moveSokoban(grid, player, dx, dy);
      assert.equal(next.moved, true, `Expected move (${dx},${dy}) from (${player.x},${player.y}) to succeed`);
      grid = next.grid;
      player = next.player;
    }
    assert.equal(isSokobanSolved(grid), true);
  });

  it("farm growth progress respects watering, fertilizer 2x speed, and golden hoe +50% value", () => {
    assert.equal(
      getCropGrowthProgress({ cropId: "turnip", plantedAt: 1000, watered: false }, 10000, false),
      0,
    );
    // Turnip base growMs = 6000; at +3000ms without fertilizer = 0.5, with fertilizer = 1.0
    assert.equal(
      getCropGrowthProgress({ cropId: "turnip", plantedAt: 1000, watered: true }, 4000, false),
      0.5,
    );
    assert.equal(
      getCropGrowthProgress({ cropId: "turnip", plantedAt: 1000, watered: true }, 4000, true),
      1,
    );
    assert.equal(getCropHarvestValue("turnip", false), 8);
    assert.equal(getCropHarvestValue("turnip", true), 12);
  });
});
