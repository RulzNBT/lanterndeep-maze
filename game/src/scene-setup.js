// Deterministic screenshot scenes, built through the game's own
// systems: teleport the player along the real solution path, ink the
// explored map along the route walked, and set timer, steps, oil,
// and tool counts to believable mid-run values. The game keeps
// running normally from the staged state.
import { buildLevelStats, startLevel, tileKey } from './game-state.js';
import { findPathTiles } from './maze-generator.js';
import { createSeededRandom } from './seeded-random.js';

export function applySceneFromUrl(state) {
  const params = new URLSearchParams(window.location.search);
  const scene = params.get('scene');
  if (scene === 'cover') {
    stageCoverScene(state);
  } else if (scene === 'hard') {
    stageHardScene(state);
  } else if (scene === 'finish') {
    stageFinishScene(state);
  } else {
    stageTitleBackdrop(state);
  }
  return scene || 'title';
}

function solutionPath(state) {
  return findPathTiles(
    state.maze,
    state.maze.start.x,
    state.maze.start.y,
    state.maze.exit.x,
    state.maze.exit.y,
    false
  );
}

function teleportToPathTile(state, path, index) {
  const tile = path[Math.max(0, Math.min(path.length - 1, index))];
  state.player.x = tile.x + 0.5;
  state.player.y = tile.y + 0.5;
  state.player.vx = 0;
  state.player.vy = 0;
  return tile;
}

// Ink the minimap along the walked route with a lantern-width brush,
// plus a few explored side branches, so the map looks honestly
// earned rather than painted.
function inkExploredAlongPath(state, path, upToIndex, brushRadius, branchSeed, branchChance) {
  const rng = createSeededRandom(branchSeed);
  const chance = branchChance === undefined ? 0.3 : branchChance;
  for (let i = 0; i <= upToIndex && i < path.length; i++) {
    inkBrush(state, path[i].x, path[i].y, brushRadius);
    if (rng.nextFloat() < chance) {
      const branchX = path[i].x + rng.int(-3, 4);
      const branchY = path[i].y + rng.int(-3, 4);
      inkBrush(state, branchX, branchY, 1);
    }
  }
}

function inkBrush(state, centreX, centreY, radius) {
  for (let y = centreY - radius; y <= centreY + radius; y++) {
    for (let x = centreX - radius; x <= centreX + radius; x++) {
      if (x < 0 || y < 0 || x >= state.maze.width || y >= state.maze.height) continue;
      const dx = x - centreX;
      const dy = y - centreY;
      if (dx * dx + dy * dy <= radius * radius + 0.5) {
        state.explored.add(tileKey(x, y));
      }
    }
  }
}

// Add explored side pockets off the walked route until the map
// reaches the target fraction, so the staged explored percentage
// lands in range regardless of the exact solution-path length.
function topUpExploredBranches(state, path, upToIndex, targetFraction, seed) {
  const rng = createSeededRandom(seed);
  const target = Math.floor(state.maze.width * state.maze.height * targetFraction);
  let attempts = 0;
  while (state.explored.size < target && attempts < 400) {
    attempts++;
    const tile = path[rng.int(0, upToIndex + 1)];
    inkBrush(state, tile.x + rng.int(-3, 4), tile.y + rng.int(-3, 4), 1);
  }
}

function stageTitleBackdrop(state) {
  startLevel(state, 0);
  const path = solutionPath(state);
  // Early-run backdrop: player partway along the route, thin inked
  // trail behind them, so the side panel reads clean (low explored,
  // small timer) behind the title veil.
  const playerIndex = Math.max(0, Math.floor(path.length * 0.45));
  teleportToPathTile(state, path, playerIndex);
  inkExploredAlongPath(state, path, playerIndex, 1, 777, 0.25);
  state.timer = 38.2;
  state.steps = 164;
  state.oil = 86;
  state.mode = 'title';
}

// Cover: level 3 mid-run, gate beacon in frame, map about half
// inked, a wisp drifting the corridor ahead.
function stageCoverScene(state) {
  startLevel(state, 2);
  const path = solutionPath(state);
  const playerIndex = Math.max(0, path.length - 7);
  teleportToPathTile(state, path, playerIndex);
  state.player.facing = 1;
  // Single-tile route ink plus sparse side branches, topped up to
  // 34%: the previous radius-1 route ink at 45% branch chance could
  // already exceed the top-up target on its own (top-up only adds,
  // never removes), and staging at 55% rendered as 84% explored
  // once the playing loop inked the lantern disk around the player
  // (+29 points, not the ~5 expected). Keeping the route ink thin
  // lets the 34% top-up actually set the staged total, so the
  // playing loop's inking lands the rendered map near 60-63%.
  inkExploredAlongPath(state, path, playerIndex, 0, 4242, 0.15);
  topUpExploredBranches(state, path, playerIndex, 0.34, 5150);

  state.timer = 107.4;
  state.steps = 486;
  state.oil = 60;
  state.keysHeld = 1;
  state.chalkLeft = Math.max(0, state.level.chalk - 3);
  state.chalkUsed = 3;
  state.compassLeft = Math.max(0, state.level.compass - 1);
  if (state.maze.keys.length > 0) state.maze.keys[0].taken = true;
  if (state.maze.oilBottles.length > 0) state.maze.oilBottles[0].taken = true;

  const chalkA = path[Math.max(0, playerIndex - 9)];
  const chalkB = path[Math.max(0, playerIndex - 4)];
  state.chalkMarks.add(tileKey(chalkA.x, chalkA.y));
  state.chalkMarks.add(tileKey(chalkB.x, chalkB.y));

  if (state.wisps.length > 0) {
    const wispTile = path[Math.min(path.length - 1, playerIndex + 4)];
    state.wisps[0].x = wispTile.x + 0.5;
    state.wisps[0].y = wispTile.y + 0.5;
    state.wisps[0].path = [];
    state.wisps[0].pathIndex = 0;
    state.wisps[0].retargetTimer = 4;
  }
  state.stingCooldownUntil = state.now + 5;
  state.mode = 'playing';
}

// Hard: level 5, narrow light, a locked barred door ahead, its key
// behind, and a wisp closing in.
function stageHardScene(state) {
  startLevel(state, 4);
  const path = solutionPath(state);
  const doorTiles = new Set(state.maze.doors.map((door) => tileKey(door.x, door.y)));
  let doorIndex = path.findIndex((tile) => doorTiles.has(tileKey(tile.x, tile.y)));
  if (doorIndex < 6) doorIndex = Math.min(path.length - 4, 12);
  const playerIndex = Math.max(0, doorIndex - 3);
  teleportToPathTile(state, path, playerIndex);
  inkExploredAlongPath(state, path, playerIndex, 2, 9001);

  state.timer = 154.8;
  state.steps = 612;
  state.oil = 48;
  state.keysHeld = 0;
  state.chalkLeft = Math.max(0, state.level.chalk - 4);
  state.chalkUsed = 4;
  state.compassLeft = Math.max(0, state.level.compass - 2);

  // Put an untaken key in frame behind the player.
  const keyTile = path[Math.max(0, playerIndex - 3)];
  const freeKey = state.maze.keys.find((key) => !key.taken);
  if (freeKey) {
    freeKey.x = keyTile.x;
    freeKey.y = keyTile.y;
  }

  if (state.wisps.length > 0) {
    const wispTile = path[Math.max(0, playerIndex - 5)];
    state.wisps[0].x = wispTile.x + 0.5;
    state.wisps[0].y = wispTile.y + 0.5;
    state.wisps[0].path = [];
    state.wisps[0].pathIndex = 0;
    state.wisps[0].retargetTimer = 4;
  }
  const chalkTile = path[Math.max(0, playerIndex - 2)];
  state.chalkMarks.add(tileKey(chalkTile.x, chalkTile.y));
  state.stingCooldownUntil = state.now + 5;
  state.mode = 'playing';
}

function stageFinishScene(state) {
  startLevel(state, 2);
  const path = solutionPath(state);
  const playerIndex = Math.max(0, path.length - 2);
  teleportToPathTile(state, path, playerIndex);
  inkExploredAlongPath(state, path, path.length - 1, 2, 1357);

  state.timer = 168.2;
  state.steps = 743;
  state.oil = 37;
  state.keysHeld = 0;
  state.chalkLeft = Math.max(0, state.level.chalk - 3);
  state.chalkUsed = 3;
  state.compassLeft = Math.max(0, state.level.compass - 1);
  state.lastStats = buildLevelStats(state);
  state.totalScore = state.lastStats.score + 1840;
  state.totalTime = state.timer + 211.5;
  state.statsCounted = true;
  state.mode = 'complete';
}
