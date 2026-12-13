// Maze generation: recursive backtracker on a tile grid, a few loops
// knocked through, then doors placed on corridor tiles that genuinely
// separate the start from the exit, with every key reachable before
// any door is opened. That guarantees each level is solvable while
// still forcing the player to detour for keys.
//
// A layout only counts when it carries at least one locked door and
// exactly as many reachable keys (opening a door consumes a key, so
// fewer keys than doors could strand the player). Some seeds knock
// through so many loops that no single tile cuts the route inside
// the door distance band — the old level 4 shipped with zero doors
// and zero keys that way. Generation therefore retries with
// deterministic seed offsets, gradually knocking through fewer
// loops, until a valid layout lands. The first attempt is the
// level's own seed, so levels that already generate cleanly keep
// their exact layout; a loop-free maze is a tree whose solution
// path always offers cut tiles, so the retry always terminates.
import { createSeededRandom } from './seeded-random.js';
import { placePairedRunePortals } from './rune-portals.js';
import { placeSunkenRelicsInDeadEnds } from './sunken-relics.js';
import { placeShiftingStones } from './shifting-stones.js';

export function generateMazeWithSeed(level) {
  let bestValid = null;
  for (let attempt = 0; attempt < 120; attempt++) {
    const seed = level.seed + attempt * 7919;
    const loopCount = Math.max(0, level.loopCount - Math.floor(attempt / 12));
    const maze = buildMazeAttempt(level, seed, loopCount);
    const valid = maze.doors.length >= 1 && maze.keys.length === maze.doors.length;
    if (!valid) continue;
    if (maze.doors.length >= level.doorCount) return maze;
    if (!bestValid || maze.doors.length > bestValid.doors.length) bestValid = maze;
  }
  // Unreachable in practice: loop-free attempts always produce a
  // valid layout long before the cap. Return the best valid layout
  // seen rather than ever shipping a doorless level.
  return bestValid;
}

function buildMazeAttempt(level, seed, loopCount) {
  const rng = createSeededRandom(seed);
  const width = level.width;
  const height = level.height;
  const tiles = [];
  for (let y = 0; y < height; y++) {
    tiles.push(new Array(width).fill(1));
  }

  carveBacktrackerMaze(tiles, width, height, rng);
  knockThroughLoops(tiles, width, height, loopCount, rng);

  const start = { x: 1, y: 1 };
  const distances = computeTileDistances(tiles, width, height, start, null);
  const exit = findFarthestFloorTile(tiles, width, height, distances, start);
  const floorTiles = collectFloorTiles(tiles, width, height, distances);
  const maxDistance = distances[exit.y][exit.x];

  const doors = placeLockedDoors(tiles, width, height, start, exit, distances, maxDistance, level.doorCount, rng);
  const doorBlocked = new Set(doors.map((door) => door.x + ',' + door.y));
  const reachableBeforeDoors = computeTileDistances(tiles, width, height, start, doorBlocked);

  const taken = new Set([start.x + ',' + start.y, exit.x + ',' + exit.y]);
  doors.forEach((door) => taken.add(door.x + ',' + door.y));

  // Keys sit on floor reachable before any door opens, preferably a
  // real detour from the start. The distance floor only relaxes when
  // the reachable pocket is too small to hold every key, so a valid
  // layout never strands the player short of a key.
  let keyCandidates = [];
  for (const minKeyDistance of [4, 2, 1, 0]) {
    keyCandidates = floorTiles.filter(
      (tile) => reachableBeforeDoors[tile.y][tile.x] >= minKeyDistance
    );
    if (keyCandidates.length >= doors.length) break;
  }
  const keys = placeItemsOnFloor(
    keyCandidates,
    doors.length, taken, 4, rng
  ).map((tile) => ({ x: tile.x, y: tile.y, taken: false, phase: rng.range(0, Math.PI * 2) }));

  const oilBottles = placeItemsOnFloor(
    floorTiles.filter((tile) => tile.distance >= Math.floor(maxDistance * 0.3)),
    level.oilBottles, taken, 5, rng
  ).map((tile) => ({ x: tile.x, y: tile.y, taken: false, phase: rng.range(0, Math.PI * 2) }));

  const wispSpawns = placeItemsOnFloor(
    floorTiles.filter((tile) => tile.distance >= 10),
    level.wispCount, taken, 6, rng
  ).map((tile) => ({ x: tile.x, y: tile.y }));

  // Portals and relics are placed last, on tiles nothing else
  // claimed, so the key/door/bottle/wisp layout above is exactly
  // what it was before they existed. Both are optional: the BFS
  // solvability of the maze itself is untouched.
  const maze = {
    width,
    height,
    tiles,
    start,
    exit,
    doors,
    keys,
    oilBottles,
    wispSpawns,
    floorTiles,
    maxDistance,
    portals: [],
    relics: [],
    shiftingStones: [],
  };
  maze.portals = placePairedRunePortals(maze, level, taken, rng);
  maze.relics = placeSunkenRelicsInDeadEnds(maze, taken, rng);
  // Shifting stones sit in wall tiles and only ever open stone
  // that was solid, so the key/door solvability above is untouched
  // whether they are open, shut, or mid-grind.
  maze.shiftingStones = placeShiftingStones(maze, level, rng);
  return maze;
}

function carveBacktrackerMaze(tiles, width, height, rng) {
  const stack = [{ x: 1, y: 1 }];
  tiles[1][1] = 0;
  const directions = [
    { x: 2, y: 0 },
    { x: -2, y: 0 },
    { x: 0, y: 2 },
    { x: 0, y: -2 },
  ];
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = directions.filter((dir) => {
      const nx = current.x + dir.x;
      const ny = current.y + dir.y;
      return nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && tiles[ny][nx] === 1;
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = rng.pick(options);
    tiles[current.y + dir.y / 2][current.x + dir.x / 2] = 0;
    tiles[current.y + dir.y][current.x + dir.x] = 0;
    stack.push({ x: current.x + dir.x, y: current.y + dir.y });
  }
}

function knockThroughLoops(tiles, width, height, loopCount, rng) {
  let knocked = 0;
  let attempts = 0;
  while (knocked < loopCount && attempts < loopCount * 40) {
    attempts++;
    const x = rng.int(1, width - 1);
    const y = rng.int(1, height - 1);
    if (tiles[y][x] !== 1) continue;
    const horizontalPassage = tiles[y][x - 1] === 0 && tiles[y][x + 1] === 0;
    const verticalPassage = tiles[y - 1][x] === 0 && tiles[y + 1][x] === 0;
    if (horizontalPassage !== verticalPassage) {
      tiles[y][x] = 0;
      knocked++;
    }
  }
}

export function computeTileDistances(tiles, width, height, from, blockedSet) {
  const distances = [];
  for (let y = 0; y < height; y++) {
    distances.push(new Array(width).fill(-1));
  }
  const queue = [{ x: from.x, y: from.y }];
  distances[from.y][from.x] = 0;
  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    const neighbours = [
      { x: current.x + 1, y: current.y },
      { x: current.x - 1, y: current.y },
      { x: current.x, y: current.y + 1 },
      { x: current.x, y: current.y - 1 },
    ];
    for (const next of neighbours) {
      if (next.x < 0 || next.y < 0 || next.x >= width || next.y >= height) continue;
      if (tiles[next.y][next.x] === 1) continue;
      if (blockedSet && blockedSet.has(next.x + ',' + next.y)) continue;
      if (distances[next.y][next.x] !== -1) continue;
      distances[next.y][next.x] = distances[current.y][current.x] + 1;
      queue.push(next);
    }
  }
  return distances;
}

function findFarthestFloorTile(tiles, width, height, distances, start) {
  let best = { x: width - 2, y: height - 2 };
  let bestDistance = -1;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (tiles[y][x] !== 0) continue;
      if (x === start.x && y === start.y) continue;
      if (distances[y][x] > bestDistance) {
        bestDistance = distances[y][x];
        best = { x, y };
      }
    }
  }
  return best;
}

function collectFloorTiles(tiles, width, height, distances) {
  const floors = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (tiles[y][x] === 0) {
        floors.push({ x, y, distance: distances[y][x] });
      }
    }
  }
  return floors;
}

function placeLockedDoors(tiles, width, height, start, exit, distances, maxDistance, doorCount, rng) {
  const candidates = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (tiles[y][x] !== 0) continue;
      if ((x === start.x && y === start.y) || (x === exit.x && y === exit.y)) continue;
      const dist = distances[y][x];
      if (dist < maxDistance * 0.22 || dist > maxDistance * 0.88) continue;
      // A real locked door must cut the only route: with this tile
      // blocked, the exit has to become unreachable from the start.
      const blocked = new Set([x + ',' + y]);
      const without = computeTileDistances(tiles, width, height, start, blocked);
      if (without[exit.y][exit.x] !== -1) continue;
      candidates.push({ x, y, distance: dist });
    }
  }

  const shuffled = rng.shuffle(candidates);
  // Prefer doors spread along the route rather than clustered.
  shuffled.sort((a, b) => Math.abs(a.distance / maxDistance - 0.5) - Math.abs(b.distance / maxDistance - 0.5));
  const doors = [];
  for (const candidate of shuffled) {
    if (doors.length >= doorCount) break;
    const tooClose = doors.some(
      (door) => Math.abs(door.x - candidate.x) + Math.abs(door.y - candidate.y) < 5
    );
    if (tooClose) continue;
    doors.push({ x: candidate.x, y: candidate.y, open: false, openAmount: 0 });
  }
  // Fallback: accept closer doors rather than shipping a level short.
  for (const candidate of shuffled) {
    if (doors.length >= doorCount) break;
    if (doors.some((door) => door.x === candidate.x && door.y === candidate.y)) continue;
    doors.push({ x: candidate.x, y: candidate.y, open: false, openAmount: 0 });
  }
  return doors;
}

function placeItemsOnFloor(candidates, count, taken, minSpacing, rng) {
  const shuffled = rng.shuffle(candidates.filter((tile) => !taken.has(tile.x + ',' + tile.y)));
  const placed = [];
  for (const tile of shuffled) {
    if (placed.length >= count) break;
    const tooClose = placed.some(
      (other) => Math.abs(other.x - tile.x) + Math.abs(other.y - tile.y) < minSpacing
    );
    if (tooClose) continue;
    placed.push(tile);
    taken.add(tile.x + ',' + tile.y);
  }
  for (const tile of shuffled) {
    if (placed.length >= count) break;
    if (taken.has(tile.x + ',' + tile.y)) continue;
    placed.push(tile);
    taken.add(tile.x + ',' + tile.y);
  }
  return placed;
}

// Breadth-first path of tile centres between two tiles. Closed doors
// can be treated as walls (for routing hints) or ignored (wisps drift
// through the bars).
export function findPathTiles(maze, fromX, fromY, toX, toY, doorsBlock) {
  const blocked = new Set();
  if (doorsBlock) {
    maze.doors.forEach((door) => {
      if (!door.open) blocked.add(door.x + ',' + door.y);
    });
  }
  const key = (x, y) => x + ',' + y;
  const previous = new Map();
  const queue = [{ x: fromX, y: fromY }];
  previous.set(key(fromX, fromY), null);
  let head = 0;
  while (head < queue.length) {
    const current = queue[head++];
    if (current.x === toX && current.y === toY) break;
    const neighbours = [
      { x: current.x + 1, y: current.y },
      { x: current.x - 1, y: current.y },
      { x: current.x, y: current.y + 1 },
      { x: current.x, y: current.y - 1 },
    ];
    for (const next of neighbours) {
      if (next.x < 0 || next.y < 0 || next.x >= maze.width || next.y >= maze.height) continue;
      if (maze.tiles[next.y][next.x] === 1) continue;
      if (blocked.has(key(next.x, next.y))) continue;
      if (previous.has(key(next.x, next.y))) continue;
      previous.set(key(next.x, next.y), current);
      queue.push(next);
    }
  }
  if (!previous.has(key(toX, toY))) return [];
  const path = [];
  let cursor = { x: toX, y: toY };
  while (cursor) {
    path.push(cursor);
    cursor = previous.get(key(cursor.x, cursor.y));
  }
  path.reverse();
  return path;
}

export function isWallTile(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.width || y >= maze.height) return true;
  return maze.tiles[y][x] === 1;
}

export function doorAtTile(maze, x, y) {
  return maze.doors.find((door) => door.x === x && door.y === y) || null;
}
