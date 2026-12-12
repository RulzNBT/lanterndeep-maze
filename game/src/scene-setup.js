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
  } else if (scene === 'biome2') {
    stageBiomeTwoScene(state);
  } else if (scene === 'biome3') {
    stageBiomeThreeScene(state);
  } else if (scene === 'victory') {
    stageVictoryScene(state);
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

// Hold a wisp on its staged tile: a patrol path of repeated nodes
// keeps it drifting in place for the capture instead of wandering
// off-frame before the shutter.
function holdWispAt(state, tileX, tileY) {
  if (state.wisps.length === 0) return;
  const wisp = state.wisps[0];
  wisp.x = tileX + 0.5;
  wisp.y = tileY + 0.5;
  wisp.path = [];
  for (let i = 0; i < 900; i++) wisp.path.push({ x: tileX, y: tileY });
  wisp.pathIndex = 1;
  wisp.retargetTimer = 60;
}

// Cover: level 1, whose whole 15x11 maze fits the viewport, so the
// frame is the full blueprint — branching corridors, the player dead
// centre, a live compass arc bowed from lantern to teal gate, key,
// barred door, oil bottles, chalk X marks, and a wisp, all at once.
function stageCoverScene(state) {
  startLevel(state, 0);
  const path = solutionPath(state);
  const playerTile = { x: 7, y: 4 };
  const playerIndex = path.findIndex((tile) => tile.x === playerTile.x && tile.y === playerTile.y);
  teleportToPathTile(state, path, playerIndex);
  state.player.facing = 1;
  inkExploredAlongPath(state, path, playerIndex, 1, 4242, 0.3);
  topUpExploredBranches(state, path, playerIndex, 0.52, 5150);

  state.timer = 52.6;
  state.steps = 188;
  state.oil = 74;
  state.keysHeld = 0;
  state.chalkLeft = Math.max(0, state.level.chalk - 3);
  state.chalkUsed = 3;
  state.compassLeft = Math.max(0, state.level.compass - 1);
  // The compass pulse is live: its arc is a real game effect, caught
  // mid-burn between the lantern and the gate.
  state.compassPulseUntil = state.now + 2.0;

  state.chalkMarks.add(tileKey(3, 1));
  state.chalkMarks.add(tileKey(5, 4));
  state.chalkMarks.add(tileKey(11, 7));

  holdWispAt(state, 11, 5);
  state.stingCooldownUntil = state.now + 30;
  state.mode = 'playing';
}

// Biome 2 (level 3, sunken teal): key in hand, standing right in
// front of the closed barred gate it is about to open, wisp waiting
// on the far side.
function stageBiomeTwoScene(state) {
  startLevel(state, 2);
  const path = solutionPath(state);
  const doorTiles = new Set(state.maze.doors.map((door) => tileKey(door.x, door.y)));
  let doorIndex = path.findIndex((tile) => doorTiles.has(tileKey(tile.x, tile.y)));
  if (doorIndex < 6) doorIndex = Math.min(path.length - 4, 14);
  const doorTile = path[doorIndex];
  const playerIndex = Math.max(0, doorIndex - 1);
  const playerTile = teleportToPathTile(state, path, playerIndex);
  // Stand right in front of the bars but outside the auto-open
  // radius: a held key turns the moment the player steps closer,
  // and this frame is the breath before that happens.
  state.player.x += Math.sign(playerTile.x - doorTile.x) * 0.35;
  state.player.y += Math.sign(playerTile.y - doorTile.y) * 0.35;
  state.player.facing = doorTile.x >= state.player.x ? 1 : -1;
  inkExploredAlongPath(state, path, playerIndex, 1, 9001, 0.3);
  topUpExploredBranches(state, path, playerIndex, 0.42, 6161);

  state.timer = 143.7;
  state.steps = 512;
  state.oil = 57;
  state.keysHeld = 1;
  state.chalkLeft = Math.max(0, state.level.chalk - 2);
  state.chalkUsed = 2;
  state.compassLeft = Math.max(0, state.level.compass - 1);
  if (state.maze.keys.length > 0) state.maze.keys[0].taken = true;

  const chalkA = path[Math.max(0, playerIndex - 5)];
  const chalkB = path[Math.max(0, playerIndex - 2)];
  state.chalkMarks.add(tileKey(chalkA.x, chalkA.y));
  state.chalkMarks.add(tileKey(chalkB.x, chalkB.y));

  const wispTile = path[Math.min(path.length - 1, doorIndex + 4)];
  holdWispAt(state, wispTile.x, wispTile.y);
  state.stingCooldownUntil = state.now + 30;
  state.mode = 'playing';
}

// Biome 3 (level 6, violet deep): narrow light, a locked door ahead,
// key and oil in frame, wisp closing in, compass arc burning.
function stageBiomeThreeScene(state) {
  startLevel(state, 5);
  const path = solutionPath(state);
  const doorTiles = new Set(state.maze.doors.map((door) => tileKey(door.x, door.y)));
  let doorIndex = path.findIndex((tile) => doorTiles.has(tileKey(tile.x, tile.y)));
  if (doorIndex < 8) doorIndex = Math.min(path.length - 4, 16);
  const playerIndex = Math.max(0, doorIndex - 3);
  teleportToPathTile(state, path, playerIndex);
  state.player.facing = 1;
  inkExploredAlongPath(state, path, playerIndex, 1, 31337, 0.3);
  topUpExploredBranches(state, path, playerIndex, 0.4, 7171);

  state.timer = 196.4;
  state.steps = 689;
  state.oil = 44;
  state.keysHeld = 1;
  state.chalkLeft = Math.max(0, state.level.chalk - 3);
  state.chalkUsed = 3;
  state.compassLeft = Math.max(0, state.level.compass - 1);
  state.compassPulseUntil = state.now + 2.0;

  // An untaken key and an oil bottle staged into the frame.
  const keyTile = path[Math.max(0, playerIndex - 4)];
  const freeKey = state.maze.keys.find((key) => !key.taken);
  if (freeKey) {
    freeKey.x = keyTile.x;
    freeKey.y = keyTile.y;
  }
  const bottleTile = path[Math.max(0, playerIndex - 6)];
  const freeBottle = state.maze.oilBottles.find((bottle) => !bottle.taken);
  if (freeBottle) {
    freeBottle.x = bottleTile.x;
    freeBottle.y = bottleTile.y;
  }

  const chalkA = path[Math.max(0, playerIndex - 7)];
  const chalkB = path[Math.max(0, playerIndex - 2)];
  state.chalkMarks.add(tileKey(chalkA.x, chalkA.y));
  state.chalkMarks.add(tileKey(chalkB.x, chalkB.y));

  const wispTile = path[Math.min(path.length - 1, doorIndex + 3)];
  holdWispAt(state, wispTile.x, wispTile.y);
  state.stingCooldownUntil = state.now + 30;
  state.mode = 'playing';
}

// Victory: the run summary after the sixth gate — totals across all
// six descents and the letter rank they earn.
function stageVictoryScene(state) {
  startLevel(state, 5);
  const path = solutionPath(state);
  const playerIndex = Math.max(0, path.length - 2);
  teleportToPathTile(state, path, playerIndex);
  inkExploredAlongPath(state, path, path.length - 1, 2, 1357);
  topUpExploredBranches(state, path, path.length - 1, 0.62, 8181);

  state.timer = 171.3;
  state.steps = 604;
  state.oil = 58;
  state.keysHeld = 0;
  state.chalkLeft = Math.max(0, state.level.chalk - 3);
  state.chalkUsed = 3;
  state.compassLeft = Math.max(0, state.level.compass - 2);
  state.lastStats = buildLevelStats(state);
  state.totalTime = 713.4;
  state.totalSteps = 2986;
  state.oilRemainingSum = 54 * 6;
  state.levelsFinished = 6;
  state.totalScore = state.lastStats.score + 5240;
  state.statsCounted = true;
  state.mode = 'complete';
}
