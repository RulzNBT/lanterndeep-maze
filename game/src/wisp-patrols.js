// Wisps: violet patrol spirits that drift the corridors between
// random waypoints. A touch costs ten seconds and a gulp of oil,
// then the wisp vanishes far away so one mistake cannot chain.
import { createSeededRandom } from './seeded-random.js';
import { findPathTiles } from './maze-generator.js';

export function createWispsForLevel(maze, level) {
  const rng = createSeededRandom(level.seed + 31337);
  return maze.wispSpawns.map((spawn) => ({
    x: spawn.x + 0.5,
    y: spawn.y + 0.5,
    path: [],
    pathIndex: 0,
    speed: level.wispSpeed * rng.range(0.9, 1.12),
    phase: rng.range(0, Math.PI * 2),
    trailTimer: 0,
    retargetTimer: rng.range(0, 1.5),
  }));
}

export function updateWispPatrols(state, dt, sound, hostile) {
  for (const wisp of state.wisps) {
    wisp.phase += dt * 3.2;
    wisp.retargetTimer -= dt;
    if (wisp.pathIndex >= wisp.path.length || wisp.retargetTimer <= 0) {
      chooseNewWaypoint(state, wisp);
    }
    followPatrolPath(wisp, dt);
    leaveWispTrail(state, wisp, dt);
    if (hostile) {
      checkWispSting(state, wisp, sound);
    }
  }
}

function chooseNewWaypoint(state, wisp) {
  const maze = state.maze;
  const fromX = Math.floor(wisp.x);
  const fromY = Math.floor(wisp.y);
  const candidates = maze.floorTiles.filter((tile) => {
    const distance = Math.abs(tile.x - fromX) + Math.abs(tile.y - fromY);
    return distance >= 5 && distance <= 14;
  });
  const target = candidates.length > 0 ? state.random.pick(candidates) : state.random.pick(maze.floorTiles);
  wisp.path = findPathTiles(maze, fromX, fromY, target.x, target.y, false);
  wisp.pathIndex = wisp.path.length > 1 ? 1 : 0;
  wisp.retargetTimer = state.random.range(6, 11);
}

function followPatrolPath(wisp, dt) {
  if (wisp.pathIndex >= wisp.path.length) return;
  const node = wisp.path[wisp.pathIndex];
  const targetX = node.x + 0.5;
  const targetY = node.y + 0.5;
  const dx = targetX - wisp.x;
  const dy = targetY - wisp.y;
  const distance = Math.hypot(dx, dy);
  const step = wisp.speed * dt;
  if (distance <= step || distance < 0.04) {
    wisp.x = targetX;
    wisp.y = targetY;
    wisp.pathIndex++;
  } else {
    wisp.x += (dx / distance) * step;
    wisp.y += (dy / distance) * step;
  }
}

function leaveWispTrail(state, wisp, dt) {
  wisp.trailTimer -= dt;
  if (wisp.trailTimer > 0) return;
  wisp.trailTimer = 0.07;
  state.particles.push({
    x: wisp.x + state.random.range(-0.12, 0.12),
    y: wisp.y + state.random.range(-0.05, 0.22),
    vx: state.random.range(-0.1, 0.1),
    vy: state.random.range(0.12, 0.35),
    life: 0,
    maxLife: state.random.range(0.5, 0.95),
    size: state.random.range(2, 4),
    color: 'rgba(150, 130, 255, 0.65)',
  });
}

function checkWispSting(state, wisp, sound) {
  if (state.now < state.stingCooldownUntil) return;
  const distance = Math.hypot(state.player.x - wisp.x, state.player.y - wisp.y);
  if (distance >= 0.58) return;

  state.timer += 10;
  state.oil = Math.max(0, state.oil - 12);
  state.flashUntil = state.now + 0.38;
  state.stingCooldownUntil = state.now + 2.6;
  state.message = 'A wisp stings! +10 seconds, oil splashes away.';
  state.messageUntil = state.now + 2.6;
  sound.playWispSting();

  for (let i = 0; i < 26; i++) {
    const angle = state.random.range(0, Math.PI * 2);
    const velocity = state.random.range(0.8, 3.2);
    state.particles.push({
      x: state.player.x,
      y: state.player.y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life: 0,
      maxLife: state.random.range(0.4, 0.9),
      size: state.random.range(2, 4.5),
      color: 'rgba(170, 150, 255, 0.95)',
    });
  }

  teleportWispFarAway(state, wisp);
}

function teleportWispFarAway(state, wisp) {
  const farTiles = state.maze.floorTiles.filter((tile) => {
    const distance = Math.hypot(tile.x + 0.5 - state.player.x, tile.y + 0.5 - state.player.y);
    return distance >= 9;
  });
  const target = farTiles.length > 0 ? state.random.pick(farTiles) : state.random.pick(state.maze.floorTiles);
  wisp.x = target.x + 0.5;
  wisp.y = target.y + 0.5;
  wisp.path = [];
  wisp.pathIndex = 0;
  wisp.retargetTimer = 0;
}
