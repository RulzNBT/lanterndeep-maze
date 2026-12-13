// Player movement and interaction: smooth acceleration with wall
// sliding, oil burn, key and oil pickups, locked doors, chalk marks,
// and the compass pulse.
import { VIEW, showMessage, spawnParticleBurst, tileKey } from './game-state.js';
import { doorAtTile, isWallTile } from './maze-generator.js';
import { updateRunePortalTravel } from './rune-portals.js';
import { checkSunkenRelicPickups } from './sunken-relics.js';
import { isShiftingStonePassable, shiftingStoneAtTile } from './shifting-stones.js';
import {
  compassPulseSeconds,
  moveSpeedMultiplier,
  oilBurnMultiplier,
} from './lantern-upgrades.js';

export function updatePlayerMovement(state, input, dt, sound) {
  const player = state.player;
  const direction = readMoveDirection(state, input);
  // Hurrying is a trade: faster feet, faster-burning oil.
  const hurrying = input.isDown('ShiftLeft', 'ShiftRight') && state.oil > 0;
  const baseSpeed = state.oil <= 0 ? 1.75 : hurrying ? 4.6 : 3.45;
  const maxSpeed = baseSpeed * moveSpeedMultiplier(state.upgrades);
  const acceleration = 20;

  player.vx += direction.x * acceleration * dt;
  player.vy += direction.y * acceleration * dt;
  const friction = Math.exp(-7.5 * dt);
  if (direction.x === 0) player.vx *= friction;
  if (direction.y === 0) player.vy *= friction;

  const speed = Math.hypot(player.vx, player.vy);
  if (speed > maxSpeed) {
    player.vx = (player.vx / speed) * maxSpeed;
    player.vy = (player.vy / speed) * maxSpeed;
  }

  const beforeX = player.x;
  const beforeY = player.y;
  moveAlongAxis(state, player.vx * dt, 0);
  moveAlongAxis(state, 0, player.vy * dt);

  const travelled = Math.hypot(player.x - beforeX, player.y - beforeY);
  player.moving = travelled > 0.001;
  if (player.moving) {
    player.stepPhase += travelled * 6.5;
    if (Math.abs(player.vx) > 0.15) {
      player.facing = player.vx > 0 ? 1 : -1;
    }
    state.distanceSinceStep += travelled;
    if (state.distanceSinceStep >= 0.55) {
      state.distanceSinceStep = 0;
      state.steps++;
      sound.playFootstep();
    }
  }

  burnLanternOil(state, dt, hurrying && player.moving);
  updateRunePortalTravel(state, sound);
  checkSunkenRelicPickups(state, sound);
  checkPickups(state, sound);
  checkLockedDoors(state, sound);
  checkExitGate(state);
}

function readMoveDirection(state, input) {
  let x = 0;
  let y = 0;
  if (input.isDown('KeyA', 'ArrowLeft')) x -= 1;
  if (input.isDown('KeyD', 'ArrowRight')) x += 1;
  if (input.isDown('KeyW', 'ArrowUp')) y -= 1;
  if (input.isDown('KeyS', 'ArrowDown')) y += 1;
  if (x === 0 && y === 0 && input.mouse.down && input.mouse.x < VIEW.playWidth) {
    const targetX = (input.mouse.x + state.camera.x) / VIEW.tileSize;
    const targetY = (input.mouse.y + state.camera.y) / VIEW.tileSize;
    const dx = targetX - state.player.x;
    const dy = targetY - state.player.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 0.28) {
      x = dx / distance;
      y = dy / distance;
    }
  }
  const length = Math.hypot(x, y);
  if (length > 0) {
    x /= length;
    y /= length;
  }
  return { x, y };
}

// Axis-separated circle collision gives natural wall sliding along
// corridors instead of sticking on corners.
function moveAlongAxis(state, deltaX, deltaY) {
  const player = state.player;
  const radius = 0.32;
  const nextX = player.x + deltaX;
  const nextY = player.y + deltaY;
  const minTileX = Math.floor(nextX - radius);
  const maxTileX = Math.floor(nextX + radius);
  const minTileY = Math.floor(nextY - radius);
  const maxTileY = Math.floor(nextY + radius);
  for (let tileY = minTileY; tileY <= maxTileY; tileY++) {
    for (let tileX = minTileX; tileX <= maxTileX; tileX++) {
      if (!isSolidTile(state, tileX, tileY)) continue;
      const closestX = Math.max(tileX, Math.min(nextX, tileX + 1));
      const closestY = Math.max(tileY, Math.min(nextY, tileY + 1));
      const dx = nextX - closestX;
      const dy = nextY - closestY;
      if (dx * dx + dy * dy < radius * radius) {
        if (deltaX !== 0) player.vx = 0;
        if (deltaY !== 0) player.vy = 0;
        return;
      }
    }
  }
  player.x = nextX;
  player.y = nextY;
}

function isSolidTile(state, tileX, tileY) {
  const stone = shiftingStoneAtTile(state.maze, tileX, tileY);
  if (stone) {
    // Escape hatch: a bearer already inside the gap can always
    // walk out, whatever the slab is doing.
    const insideGap =
      Math.floor(state.player.x) === tileX && Math.floor(state.player.y) === tileY;
    return !insideGap && !isShiftingStonePassable(stone);
  }
  if (isWallTile(state.maze, tileX, tileY)) return true;
  const door = doorAtTile(state.maze, tileX, tileY);
  return Boolean(door && !door.open);
}

function burnLanternOil(state, dt, hurrying) {
  if (state.oil <= 0) return;
  const burnRate =
    state.level.oilDrainPerSecond * (hurrying ? 2.3 : 1) * oilBurnMultiplier(state.upgrades);
  state.oil = Math.max(0, state.oil - burnRate * dt);
  if (state.oil <= 0 && !state.oilEmptyWarned) {
    state.oilEmptyWarned = true;
    showMessage(state, 'The lantern is empty — light and speed are fading. Find oil!', 3.4);
  } else if (state.oil <= 18 && state.oil > 17.4) {
    showMessage(state, 'Oil is running low.', 2);
  }
}

function checkPickups(state, sound) {
  const player = state.player;
  for (const key of state.maze.keys) {
    if (key.taken) continue;
    if (Math.hypot(player.x - (key.x + 0.5), player.y - (key.y + 0.5)) < 0.58) {
      key.taken = true;
      state.keysHeld++;
      sound.playKeyChime();
      spawnParticleBurst(state, key.x + 0.5, key.y + 0.5, 'rgba(255, 205, 92, 0.95)', 18, 2.2);
      showMessage(state, 'Brass key taken. Keys held: ' + state.keysHeld, 2);
    }
  }
  for (const bottle of state.maze.oilBottles) {
    if (bottle.taken) continue;
    if (Math.hypot(player.x - (bottle.x + 0.5), player.y - (bottle.y + 0.5)) < 0.58) {
      bottle.taken = true;
      state.oil = Math.min(100, state.oil + 38);
      state.oilEmptyWarned = false;
      sound.playOilGulp();
      spawnParticleBurst(state, bottle.x + 0.5, bottle.y + 0.5, 'rgba(255, 170, 60, 0.95)', 20, 2.4);
      showMessage(state, 'Oil refilled. The lantern flares back to life.', 2);
    }
  }
}

function checkLockedDoors(state, sound) {
  const player = state.player;
  for (const door of state.maze.doors) {
    if (door.open) continue;
    const distance = Math.hypot(player.x - (door.x + 0.5), player.y - (door.y + 0.5));
    if (distance > 1.18) continue;
    if (state.keysHeld > 0) {
      state.keysHeld--;
      door.open = true;
      sound.playDoorCreak();
      spawnParticleBurst(state, door.x + 0.5, door.y + 0.5, 'rgba(232, 197, 120, 0.9)', 16, 1.8);
      showMessage(state, 'The brass key turns. The gate grinds open.', 2.2);
    } else if (state.now >= state.doorMessageCooldownUntil) {
      state.doorMessageCooldownUntil = state.now + 1.6;
      sound.playLockedThud();
      showMessage(state, 'Locked. A brass key is hidden somewhere in the dark.', 2.2);
    }
  }
}

function checkExitGate(state) {
  const exit = state.maze.exit;
  const distance = Math.hypot(state.player.x - (exit.x + 0.5), state.player.y - (exit.y + 0.5));
  if (distance < 0.52) {
    state.reachedExit = true;
  }
}

// Chalk marks dead ends so a wrong turn costs time once, not twice.
export function placeChalkMark(state, sound) {
  const tileX = Math.floor(state.player.x);
  const tileY = Math.floor(state.player.y);
  const key = tileKey(tileX, tileY);
  if (state.chalkMarks.has(key)) {
    showMessage(state, 'This floor is already chalked.', 1.4);
    return;
  }
  if (state.chalkLeft <= 0) {
    showMessage(state, 'No chalk left.', 1.4);
    return;
  }
  state.chalkLeft--;
  state.chalkUsed++;
  state.chalkMarks.add(key);
  sound.playChalkScratch();
  spawnParticleBurst(state, state.player.x, state.player.y + 0.25, 'rgba(245, 245, 240, 0.9)', 8, 0.9);
}

export function fireCompassPulse(state, sound) {
  if (state.compassLeft <= 0) {
    showMessage(state, 'No compass pulses left.', 1.4);
    return;
  }
  state.compassLeft--;
  state.compassPulseUntil = state.now + compassPulseSeconds(state.upgrades);
  sound.playCompassPulse();
  spawnParticleBurst(state, state.player.x, state.player.y, 'rgba(45, 212, 191, 0.95)', 22, 3);
  showMessage(state, 'The compass needle burns toward the gate.', 1.8);
}
