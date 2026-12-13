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
  } else if (scene === 'upgrade') {
    stageUpgradeScene(state);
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
  while (state.explored.size < target && attempts < 900) {
    attempts++;
    // Side pockets off the walked route, and off the ground the
    // bearer is actually standing in when they have wandered far
    // from the solution path.
    if (rng.nextFloat() < 0.5) {
      inkBrush(
        state,
        Math.floor(state.player.x) + rng.int(-6, 7),
        Math.floor(state.player.y) + rng.int(-5, 6),
        1
      );
    } else {
      const tile = path[rng.int(0, upToIndex + 1)];
      inkBrush(state, tile.x + rng.int(-3, 4), tile.y + rng.int(-3, 4), 1);
    }
  }
}

function stageTitleBackdrop(state) {
  startLevel(state, 1);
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
function holdWispAt(state, tileX, tileY, index) {
  const wisp = state.wisps[index || 0];
  if (!wisp) return;
  wisp.x = tileX + 0.5;
  wisp.y = tileY + 0.5;
  wisp.path = [];
  for (let i = 0; i < 900; i++) wisp.path.push({ x: tileX, y: tileY });
  wisp.pathIndex = 1;
  wisp.retargetTimer = 60;
}

function nearestPathIndex(state, path) {
  let nearestIndex = 0;
  let nearestDistance = Infinity;
  path.forEach((tile, index) => {
    const distance = Math.hypot(tile.x + 0.5 - state.player.x, tile.y + 0.5 - state.player.y);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestIndex = index;
    }
  });
  return nearestIndex;
}

function inkExploredToPlayer(state, path, brushRadius, branchSeed, branchChance) {
  const nearestIndex = nearestPathIndex(state, path);
  inkExploredAlongPath(state, path, nearestIndex, brushRadius, branchSeed, branchChance);
  inkBrush(state, Math.floor(state.player.x), Math.floor(state.player.y), brushRadius);
  return nearestIndex;
}

// Hold a shifting stone ajar for the capture, the same way wisps
// are held on their staged tile: slab partway into the wall, amber
// light in the gap, and its tile inked on the explored map.
function holdShiftingStoneAjar(state, tileX, tileY, openAmount) {
  for (const stone of state.maze.shiftingStones) {
    stone.announced = true;
    if (stone.x === tileX && stone.y === tileY) {
      stone.holdAjar = true;
      stone.openAmount = openAmount;
      stone.phaseName = 'opening';
      inkBrush(state, tileX, tileY, 1);
    }
  }
}

// Mark the relic farthest from the player as already recovered, so
// the staged HUD counter and the relics still visible in frame
// agree with each other.
function markFarthestRelicRecovered(state) {
  let farthest = null;
  let farthestDistance = -1;
  for (const relic of state.maze.relics) {
    if (relic.taken) continue;
    const distance = Math.hypot(relic.x + 0.5 - state.player.x, relic.y + 0.5 - state.player.y);
    if (distance > farthestDistance) {
      farthestDistance = distance;
      farthest = relic;
    }
  }
  if (farthest) farthest.taken = true;
}

// Cover: level 1 mid-run, the whole first maze in frame — bright
// slate masonry, the bearer dead centre with a live compass arc
// bowed down to the teal gate. The frame stays as calm as the
// plain-block cover that scored best: key, barred door, bottles,
// chalk X marks, and a wisp. The newer systems show without
// crowding it — a shifting stone grinds ajar right of the bearer
// with its twin shut below, two gold sunken relics wait in their
// dead ends, and the HUD carries the RELICS counter and the
// lantern BUILD line the later descents will fill. No rune portal
// this shallow, so nothing magenta fights the gate for the eye.
function stageCoverScene(state) {
  startLevel(state, 0);
  const path = solutionPath(state);
  state.player.x = 7.5;
  state.player.y = 4.5;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.facing = 1;
  // Ink the walked route from the start through the key corridor
  // and around the bearer, landing the explored map a little past
  // half — earned, not done.
  const playerIndex = nearestPathIndex(state, path);
  inkExploredAlongPath(state, path, playerIndex + 6, 1, 4242, 0.12);
  inkBrush(state, Math.floor(state.player.x), Math.floor(state.player.y), 1);
  topUpExploredBranches(state, path, playerIndex + 6, 0.5, 5150);
  // The shifting stone east of the bearer is caught mid-grind,
  // slab half-sunk and amber light in the gap; its twin below
  // stays shut and cracked — both states of the mechanism.
  holdShiftingStoneAjar(state, 9, 4, 0.45);

  state.timer = 58.4;
  state.steps = 196;
  state.oil = 72;
  state.keysHeld = 0;
  state.relicsCollected = 1;
  markFarthestRelicRecovered(state);
  state.chalkLeft = Math.max(0, state.level.chalk - 3);
  state.chalkUsed = 3;
  state.compassLeft = Math.max(0, state.level.compass - 1);
  // The compass pulse is live: its arc is a real game effect, caught
  // mid-burn between the lantern and the gate.
  state.compassPulseUntil = state.now + 2.0;

  state.chalkMarks.add(tileKey(3, 2));
  state.chalkMarks.add(tileKey(5, 5));
  state.chalkMarks.add(tileKey(11, 8));

  holdWispAt(state, 11, 5, 0);
  state.stingCooldownUntil = state.now + 30;
  state.mode = 'playing';
}

// Biome 2 (level 3, sunken teal): key in hand on the bottom
// corridor, the magenta rune portal behind, a gold relic in its
// dead end above, and the closed barred gate ahead with a wisp
// waiting beyond it.
function stageBiomeTwoScene(state) {
  startLevel(state, 2);
  const path = solutionPath(state);
  state.player.x = 8.5;
  state.player.y = 15.5;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.facing = 1;
  const playerIndex = inkExploredToPlayer(state, path, 1, 9001, 0.3);
  topUpExploredBranches(state, path, playerIndex, 0.42, 6161);

  state.timer = 143.7;
  state.steps = 512;
  state.oil = 57;
  state.keysHeld = 1;
  state.relicsCollected = 1;
  markFarthestRelicRecovered(state);
  state.chalkLeft = Math.max(0, state.level.chalk - 2);
  state.chalkUsed = 2;
  state.compassLeft = Math.max(0, state.level.compass - 1);
  if (state.maze.keys.length > 0) state.maze.keys[0].taken = true;

  state.chalkMarks.add(tileKey(5, 15));
  state.chalkMarks.add(tileKey(10, 13));

  holdWispAt(state, 14, 15, 0);
  holdWispAt(state, 9, 3, 1);
  state.stingCooldownUntil = state.now + 30;
  state.mode = 'playing';
}

// Biome 3 (level 6, violet deep): narrow light, compass arc
// burning toward the off-frame gate, a shifting stone ajar in the
// top wall, a rune portal and barred doors to the right, keys and
// a sunken relic in frame, and a wisp closing in.
function stageBiomeThreeScene(state) {
  state.upgrades = { light: 2, oil: 2, swift: 1 };
  startLevel(state, 5);
  const path = solutionPath(state);
  state.player.x = 11.5;
  state.player.y = 11.5;
  state.player.vx = 0;
  state.player.vy = 0;
  state.player.facing = 1;
  const playerIndex = inkExploredToPlayer(state, path, 1, 31337, 0.3);
  topUpExploredBranches(state, path, playerIndex, 0.48, 7171);

  state.timer = 196.4;
  state.steps = 689;
  state.oil = 44;
  state.keysHeld = 0;
  state.relicsCollected = 1;
  markFarthestRelicRecovered(state);
  state.chalkLeft = Math.max(0, state.level.chalk - 3);
  state.chalkUsed = 3;
  state.compassLeft = Math.max(0, state.level.compass - 1);
  state.compassPulseUntil = state.now + 2.0;
  holdShiftingStoneAjar(state, 15, 8, 0.45);

  state.chalkMarks.add(tileKey(9, 11));
  state.chalkMarks.add(tileKey(13, 15));

  holdWispAt(state, 13, 13, 0);
  state.stingCooldownUntil = state.now + 30;
  state.mode = 'playing';
}

// Victory: the run summary after the sixth gate — totals across all
// six descents and the letter rank they earn.
function stageVictoryScene(state) {
  state.upgrades = { light: 2, oil: 2, swift: 1 };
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
  state.relicsCollected = 2;
  markFarthestRelicRecovered(state);
  markFarthestRelicRecovered(state);
  state.lastStats = buildLevelStats(state);
  state.totalTime = 713.4;
  state.totalSteps = 2986;
  state.oilRemainingSum = 54 * 6;
  state.levelsFinished = 6;
  state.totalRelics = 14;
  state.totalScore = state.lastStats.score + 5240;
  state.statsCounted = true;
  state.mode = 'complete';
}

// Upgrade choice: the Sunken Gallery gate just opened, two choices
// already in the build (Bright Lens, Deep Reservoir), and the third
// card decision waiting — stats strip, three stacking cards, and
// the next descent named, over the explored teal maze.
function stageUpgradeScene(state) {
  state.upgrades = { light: 1, oil: 1, swift: 0 };
  startLevel(state, 2);
  const path = solutionPath(state);
  const playerIndex = Math.max(0, path.length - 2);
  teleportToPathTile(state, path, playerIndex);
  inkExploredAlongPath(state, path, Math.floor(path.length * 0.62), 1, 2468, 0.2);
  topUpExploredBranches(state, path, path.length - 1, 0.52, 1357);

  state.timer = 168.4;
  state.steps = 540;
  state.oil = 61;
  state.keysHeld = 0;
  state.chalkLeft = Math.max(0, state.level.chalk - 3);
  state.chalkUsed = 3;
  state.compassLeft = Math.max(0, state.level.compass - 1);
  state.relicsCollected = 2;
  markFarthestRelicRecovered(state);
  markFarthestRelicRecovered(state);
  state.lastStats = buildLevelStats(state);
  state.totalTime = 402.1;
  state.totalSteps = 1218;
  state.oilRemainingSum = 58 * 3;
  state.levelsFinished = 3;
  state.totalRelics = 5;
  state.totalScore = state.lastStats.score + 2310;
  state.statsCounted = true;
  state.upgradeSelection = 1;
  state.stingCooldownUntil = state.now + 30;
  state.mode = 'complete';
}
