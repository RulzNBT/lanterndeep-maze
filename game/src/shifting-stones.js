// Shifting stones: cracked wall blocks that grind sideways on a
// slow cycle, opening a timed shortcut through the masonry, then
// slide shut again. They only ever open a wall tile that was solid
// stone, so every level stays solvable with all of them shut, and a
// stone never closes on the lantern-bearer: while the player stands
// in or beside the gap its cycle holds still. Amber light leaks
// through the crack as it moves, so the route tool reads at a
// glance — and at thumbnail size — in every biome.
import { VIEW, showMessage, spawnParticleBurst } from './game-state.js';
import { biomePaletteForLevel } from './level-definitions.js';
import { computeTileDistances } from './maze-generator.js';
import { hashTileCoordinates } from './seeded-random.js';

const STONE_CYCLE_SECONDS = 16;
const STONE_OPENING_SECONDS = 1.8;
const STONE_OPEN_SECONDS = 5.2;
const STONE_CLOSING_SECONDS = 1.8;
// The gap is walkable once the slab has ground most of the way into
// the wall; before that the crack is light and promise, not a path.
const STONE_PASSABLE_AMOUNT = 0.62;
// A closing stone holds still while the player is this close to its
// centre, so it can never trap or crush the lantern-bearer.
const STONE_HOLD_RADIUS = 1.35;

// Place this level's shifting stones in interior wall tiles that
// separate two corridors: floor on both sides of the passage axis,
// stone on both flanks. Candidates are ranked by the walking
// distance they shortcut, so an open stone is always a real route
// change, never decoration. Deterministic via the level's rng.
export function placeShiftingStones(maze, level, rng) {
  const wanted = level.shiftingStones || 0;
  if (wanted === 0) return [];
  const candidates = shiftingStoneCandidates(maze);
  const ranked = rng
    .shuffle(candidates)
    .sort((a, b) => b.shortcutSaving - a.shortcutSaving);
  const stones = [];
  for (const minSpacing of [6, 4, 2]) {
    for (const candidate of ranked) {
      if (stones.length >= wanted) break;
      if (stones.some((stone) => stone.x === candidate.x && stone.y === candidate.y)) continue;
      const tooClose = stones.some(
        (stone) => Math.abs(stone.x - candidate.x) + Math.abs(stone.y - candidate.y) < minSpacing
      );
      if (tooClose) continue;
      stones.push({
        x: candidate.x,
        y: candidate.y,
        axis: candidate.axis,
        // Stagger the cycles so the stones breathe out of phase;
        // the first stone starts partway toward opening so a new
        // player sees the mechanism move within seconds.
        clock: stones.length * 5.3 + rng.range(0, 2),
        openAmount: 0,
        phaseName: 'closed',
        holdAjar: false,
        announced: false,
      });
    }
    if (stones.length >= wanted) break;
  }
  for (const stone of stones) {
    stone.openAmount = shiftingStoneOpenAmount(stone.clock);
    stone.phaseName = shiftingStonePhaseName(stone.clock);
  }
  return stones;
}

function shiftingStoneCandidates(maze) {
  const candidates = [];
  for (let y = 1; y < maze.height - 1; y++) {
    for (let x = 1; x < maze.width - 1; x++) {
      if (maze.tiles[y][x] !== 1) continue;
      const floorLeft = maze.tiles[y][x - 1] === 0;
      const floorRight = maze.tiles[y][x + 1] === 0;
      const floorAbove = maze.tiles[y - 1][x] === 0;
      const floorBelow = maze.tiles[y + 1][x] === 0;
      let axis = null;
      if (floorLeft && floorRight && !floorAbove && !floorBelow) axis = 'horizontal';
      if (floorAbove && floorBelow && !floorLeft && !floorRight) axis = 'vertical';
      if (!axis) continue;
      // Keep clear of the start, the gate, and the barred doors so
      // a stone never hands over the exit or crowds another tool.
      if (Math.abs(x - maze.start.x) + Math.abs(y - maze.start.y) < 4) continue;
      if (Math.abs(x - maze.exit.x) + Math.abs(y - maze.exit.y) < 3) continue;
      if (maze.doors.some((door) => Math.abs(door.x - x) + Math.abs(door.y - y) < 3)) continue;
      if (maze.portals.some((portal) => Math.abs(portal.x - x) + Math.abs(portal.y - y) < 3)) continue;
      const saving = shortcutSavingTiles(maze, x, y, axis);
      if (saving < 6) continue;
      candidates.push({ x, y, axis, shortcutSaving: saving });
    }
  }
  return candidates;
}

// How many walking tiles the open stone saves between the two
// corridors it joins, measured with the stone shut.
function shortcutSavingTiles(maze, x, y, axis) {
  const sideA = axis === 'horizontal' ? { x: x - 1, y } : { x, y: y - 1 };
  const sideB = axis === 'horizontal' ? { x: x + 1, y } : { x, y: y + 1 };
  const distances = computeTileDistances(maze.tiles, maze.width, maze.height, sideA, null);
  const walk = distances[sideB.y][sideB.x];
  return walk === -1 ? 0 : walk - 2;
}

// One cycle: shut, grinding open, held open, grinding shut.
export function shiftingStoneOpenAmount(clock) {
  const t = ((clock % STONE_CYCLE_SECONDS) + STONE_CYCLE_SECONDS) % STONE_CYCLE_SECONDS;
  const closedUntil = STONE_CYCLE_SECONDS - STONE_OPENING_SECONDS - STONE_OPEN_SECONDS - STONE_CLOSING_SECONDS;
  if (t < closedUntil) return 0;
  if (t < closedUntil + STONE_OPENING_SECONDS) {
    return smoothStep((t - closedUntil) / STONE_OPENING_SECONDS);
  }
  if (t < closedUntil + STONE_OPENING_SECONDS + STONE_OPEN_SECONDS) return 1;
  const closing = (t - closedUntil - STONE_OPENING_SECONDS - STONE_OPEN_SECONDS) / STONE_CLOSING_SECONDS;
  return 1 - smoothStep(closing);
}

export function shiftingStonePhaseName(clock) {
  const t = ((clock % STONE_CYCLE_SECONDS) + STONE_CYCLE_SECONDS) % STONE_CYCLE_SECONDS;
  const closedUntil = STONE_CYCLE_SECONDS - STONE_OPENING_SECONDS - STONE_OPEN_SECONDS - STONE_CLOSING_SECONDS;
  if (t < closedUntil) return 'closed';
  if (t < closedUntil + STONE_OPENING_SECONDS) return 'opening';
  if (t < closedUntil + STONE_OPENING_SECONDS + STONE_OPEN_SECONDS) return 'open';
  return 'closing';
}

function smoothStep(value) {
  const clamped = Math.max(0, Math.min(1, value));
  return clamped * clamped * (3 - 2 * clamped);
}

export function shiftingStoneAtTile(maze, tileX, tileY) {
  if (!maze.shiftingStones) return null;
  return maze.shiftingStones.find((stone) => stone.x === tileX && stone.y === tileY) || null;
}

export function isShiftingStonePassable(stone) {
  return stone.openAmount >= STONE_PASSABLE_AMOUNT;
}

// Advance every stone's cycle. A stone that is closing — or about
// to — holds its clock while the player is in or beside the gap,
// and dust shakes loose while the slab grinds.
export function updateShiftingStones(state, dt, sound) {
  if (!state.maze || !state.maze.shiftingStones) return;
  for (const stone of state.maze.shiftingStones) {
    if (stone.holdAjar) continue;
    const playerDistance = Math.hypot(
      state.player.x - (stone.x + 0.5),
      state.player.y - (stone.y + 0.5)
    );
    const phase = shiftingStonePhaseName(stone.clock);
    const aboutToClose =
      phase === 'closing' ||
      (phase === 'open' &&
        shiftingStonePhaseName(stone.clock + 0.4) === 'closing');
    if (aboutToClose && playerDistance < STONE_HOLD_RADIUS) {
      // Held by the lantern-bearer's presence: the gap stays open
      // until they step clear, so nobody is ever sealed inside.
      continue;
    }
    const previousPhase = stone.phaseName;
    stone.clock += dt;
    stone.openAmount = shiftingStoneOpenAmount(stone.clock);
    stone.phaseName = shiftingStonePhaseName(stone.clock);
    const grinding = stone.phaseName === 'opening' || stone.phaseName === 'closing';
    if (grinding && playerDistance < 7.5) {
      if (previousPhase !== stone.phaseName) {
        sound.playStoneGrind();
        if (!stone.announced && stone.phaseName === 'opening' && playerDistance < 5) {
          stone.announced = true;
          showMessage(state, 'A shifting stone grinds open — a shortcut, while it lasts.', 2.6);
        }
      }
      if (state.random.nextFloat() < dt * 9) {
        spawnParticleBurst(
          state,
          stone.x + 0.5 + state.random.range(-0.3, 0.3),
          stone.y + 0.5 + state.random.range(-0.3, 0.3),
          'rgba(214, 196, 160, 0.75)',
          2,
          0.55
        );
      }
    }
  }
}

// The slab itself, drawn over the wall tile: a cracked stone block
// that slides into the masonry flank, amber light spilling from the
// widening gap, and chevrons along the passage axis so the shortcut
// direction reads instantly.
export function drawShiftingStones(ctx, state, camera) {
  if (!state.maze.shiftingStones) return;
  const palette = biomePaletteForLevel(state.levelIndex);
  const size = VIEW.tileSize;
  for (const stone of state.maze.shiftingStones) {
    const x = stone.x * size - camera.x;
    const y = stone.y * size - camera.y;
    if (x < -size || x > VIEW.playWidth + size || y < -size || y > VIEW.height + size) continue;
    const open = stone.openAmount;
    const slide = open * (size - 12);
    const slideX = stone.axis === 'vertical' ? slide : 0;
    const slideY = stone.axis === 'horizontal' ? slide : 0;
    const pulse = 0.75 + Math.sin(state.now * 3.4 + stone.x * 1.7 + stone.y) * 0.25;

    // The dark socket the slab leaves behind, floored like a
    // corridor so an open stone reads as walkable ground.
    ctx.fillStyle = palette.floor;
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = 'rgba(' + palette.wallTopRgb + ', 0.14)';
    ctx.fillRect(x + 4, y + 4, size - 8, size - 8);

    // Amber light leaking through the crack, brighter as it widens.
    if (open > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const centreX = x + size / 2;
      const centreY = y + size / 2;
      const leak = ctx.createRadialGradient(centreX, centreY, 2, centreX, centreY, 62);
      leak.addColorStop(0, 'rgba(255, 196, 86,' + (0.5 * open * pulse).toFixed(3) + ')');
      leak.addColorStop(1, 'rgba(255, 160, 40, 0)');
      ctx.fillStyle = leak;
      ctx.fillRect(x - 30, y - 30, size + 60, size + 60);
      ctx.restore();
    }

    // The slab, clipped to its tile so it visibly sinks into the
    // wall instead of floating over the corridor.
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, size, size);
    ctx.clip();
    drawCrackedStoneSlab(ctx, palette, stone, x + slideX, y + slideY, size, pulse);
    ctx.restore();

    // Socket rim: dark outline plus a lit lip on the passage sides.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 1.5, y + 1.5, size - 3, size - 3);
    ctx.fillStyle = 'rgba(255, 196, 86,' + (0.35 + 0.55 * open).toFixed(3) + ')';
    if (stone.axis === 'horizontal') {
      ctx.fillRect(x, y + size - 4, size, 4);
      ctx.fillRect(x, y, size, 3);
    } else {
      ctx.fillRect(x + size - 4, y, 4, size);
      ctx.fillRect(x, y, 3, size);
    }

    drawShiftingStoneChevrons(ctx, stone, x, y, size, pulse);
  }
}

function drawCrackedStoneSlab(ctx, palette, stone, x, y, size, pulse) {
  // Brick courses on the slab face, a shade deeper than the wall
  // tops around it so the moving block stands apart from masonry.
  ctx.fillStyle = palette.wallFront;
  ctx.fillRect(x, y, size, size);
  ctx.fillStyle = 'rgba(' + palette.wallTopRgb + ', 0.38)';
  ctx.fillRect(x, y, size, size - 14);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.lineWidth = 2;
  for (let course = 1; course < 4; course++) {
    ctx.beginPath();
    ctx.moveTo(x, y + course * 16);
    ctx.lineTo(x + size, y + course * 16);
    ctx.stroke();
  }
  const jointOffset = 14 + hashTileCoordinates(stone.x, stone.y, 131) * 20;
  ctx.beginPath();
  ctx.moveTo(x + jointOffset, y);
  ctx.lineTo(x + jointOffset, y + 32);
  ctx.moveTo(x + size - jointOffset, y + 32);
  ctx.lineTo(x + size - jointOffset, y + size);
  ctx.stroke();

  // Iron bands riveted across the slab: this block was built to
  // move, unlike the masonry around it.
  ctx.fillStyle = 'rgba(38, 32, 28, 0.92)';
  ctx.fillRect(x + 3, y + 13, size - 6, 7);
  ctx.fillRect(x + 3, y + size - 20, size - 6, 7);
  ctx.fillStyle = 'rgba(255, 214, 130, 0.85)';
  for (const bandY of [16.5, size - 16.5]) {
    for (const rivetX of [10, size / 2, size - 10]) {
      ctx.beginPath();
      ctx.arc(x + rivetX, y + bandY, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The glowing fissure: a jagged amber crack down the slab face,
  // the mark that tells the player this wall will move.
  const crackX = x + size * (0.38 + hashTileCoordinates(stone.x, stone.y, 133) * 0.24);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(255, 176, 66,' + (0.75 * pulse).toFixed(3) + ')';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(crackX, y + 4);
  ctx.lineTo(crackX - 9, y + 22);
  ctx.lineTo(crackX + 7, y + 38);
  ctx.lineTo(crackX - 5, y + size - 5);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 226, 160, 0.6)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(crackX, y + 4);
  ctx.lineTo(crackX - 9, y + 22);
  ctx.lineTo(crackX + 7, y + 38);
  ctx.lineTo(crackX - 5, y + size - 5);
  ctx.stroke();
  // Branch cracks reaching for the slab edges.
  ctx.strokeStyle = 'rgba(255, 176, 66, 0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(crackX - 9, y + 22);
  ctx.lineTo(crackX - 24, y + 30);
  ctx.moveTo(crackX + 7, y + 38);
  ctx.lineTo(crackX + 22, y + 46);
  ctx.stroke();
  ctx.restore();
  ctx.lineCap = 'butt';

  // Chiselled border so the slab reads as one cut block.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x + 4, y + 4, size - 8, size - 8);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.strokeRect(x + 1, y + 1, size - 2, size - 2);
}

// Twin chevrons pointing along the passage, breathing with the
// crack-light: the shortcut's direction, readable in a thumbnail.
function drawShiftingStoneChevrons(ctx, stone, x, y, size, pulse) {
  const centreX = x + size / 2;
  const centreY = y + size / 2;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(255, 214, 130,' + (0.55 + 0.4 * pulse).toFixed(3) + ')';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const direction of [-1, 1]) {
    ctx.beginPath();
    if (stone.axis === 'horizontal') {
      const tipX = centreX + direction * (size / 2 - 6);
      ctx.moveTo(tipX - direction * 9, centreY - 9);
      ctx.lineTo(tipX, centreY);
      ctx.lineTo(tipX - direction * 9, centreY + 9);
    } else {
      const tipY = centreY + direction * (size / 2 - 6);
      ctx.moveTo(centreX - 9, tipY - direction * 9);
      ctx.lineTo(centreX, tipY);
      ctx.lineTo(centreX + 9, tipY - direction * 9);
    }
    ctx.stroke();
  }
  ctx.restore();
  ctx.lineCap = 'butt';
}

// Minimap ink for explored stones: an amber block split by its
// crack, so a remembered shortcut can be planned around.
export function drawShiftingStoneMapMarkers(ctx, state, originX, originY, cell, exploredKeys) {
  if (!state.maze.shiftingStones) return;
  for (const stone of state.maze.shiftingStones) {
    if (!exploredKeys.has(stone.x + ',' + stone.y)) continue;
    const markerX = originX + stone.x * cell;
    const markerY = originY + stone.y * cell;
    ctx.fillStyle = stone.openAmount >= STONE_PASSABLE_AMOUNT ? '#f59e0b' : '#b45309';
    ctx.fillRect(markerX - 1, markerY - 1, cell + 2, cell + 2);
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(markerX + cell * 0.55, markerY);
    ctx.lineTo(markerX + cell * 0.4, markerY + cell * 0.5);
    ctx.lineTo(markerX + cell * 0.6, markerY + cell);
    ctx.stroke();
  }
}
