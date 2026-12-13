// World renderer: connected stone masonry with continuous brick
// courses, worn slab floors, shifting stones, the teal exit gate,
// barred locked doors, pickups, wisps, the hooded lantern-bearer,
// particles, then soft darkness, beacon, and the side panel.
import { VIEW, computeCamera } from './game-state.js';
import { biomePaletteForLevel } from './level-definitions.js';
import { hashTileCoordinates } from './seeded-random.js';
import {
  drawCompassPulse,
  drawExitBeacon,
  drawLanternDarkness,
  drawWarmLanternGlow,
  drawWarmLanternVignette,
} from './lantern-lighting.js';
import { drawParchmentMinimap } from './minimap.js';
import { drawHeadsUpDisplay } from './hud.js';
import { drawRunePortalGlowThroughDarkness, drawRunePortalRings } from './rune-portals.js';
import { drawSunkenRelics } from './sunken-relics.js';
import { drawShiftingStones } from './shifting-stones.js';

export function renderGameFrame(ctx, state) {
  const camera = computeCamera(state);
  const palette = biomePaletteForLevel(state.levelIndex);
  ctx.fillStyle = '#070912';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, VIEW.playWidth, VIEW.height);
  ctx.clip();
  ctx.fillStyle = palette.floor;
  ctx.fillRect(0, 0, VIEW.playWidth, VIEW.height);

  drawMazeTiles(ctx, state, camera);
  drawShiftingStones(ctx, state, camera);
  drawRunePortalRings(ctx, state, camera);
  drawChalkMarks(ctx, state, camera);
  drawExitGate(ctx, state, camera);
  drawLockedDoors(ctx, state, camera);
  drawPickups(ctx, state, camera);
  drawSunkenRelics(ctx, state, camera);
  drawWisps(ctx, state, camera);
  drawPlayer(ctx, state, camera);
  drawParticles(ctx, state, camera);
  drawWarmLanternGlow(ctx, state);
  drawLanternDarkness(ctx, state);
  drawWarmLanternVignette(ctx, state);
  drawWallTorches(ctx, state, camera);
  drawRunePortalGlowThroughDarkness(ctx, state, camera);
  drawExitBeacon(ctx, state);
  drawCompassPulse(ctx, state);
  drawStingFlash(ctx, state);
  drawMessageBanner(ctx, state);
  ctx.restore();

  drawHeadsUpDisplay(ctx, state);
  drawParchmentMinimap(ctx, state, {
    x: VIEW.panelX + 18,
    y: 52,
    width: VIEW.panelWidth - 36,
    height: 262,
  });
}

function tileScreenPosition(camera, tileX, tileY) {
  return {
    x: tileX * VIEW.tileSize - camera.x,
    y: tileY * VIEW.tileSize - camera.y,
  };
}

// The maze is drawn in two passes — stone-slab floors first, then
// the connected masonry over them — so wall shadows fall on the
// corridor and neighbouring wall tiles merge into one stone mass
// instead of floating as separate blocks.
function drawMazeTiles(ctx, state, camera) {
  const maze = state.maze;
  const palette = biomePaletteForLevel(state.levelIndex);
  const biome = Math.min(2, Math.floor(state.levelIndex / 2));
  const size = VIEW.tileSize;
  const minX = Math.max(0, Math.floor(camera.x / size));
  const maxX = Math.min(maze.width - 1, Math.ceil((camera.x + VIEW.playWidth) / size));
  const minY = Math.max(0, Math.floor(camera.y / size));
  const maxY = Math.min(maze.height - 1, Math.ceil((camera.y + VIEW.height) / size));

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (maze.tiles[y][x] !== 0) continue;
      const pos = tileScreenPosition(camera, x, y);
      drawStoneSlabFloorTile(ctx, maze, palette, biome, x, y, pos.x, pos.y, size);
    }
  }
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (maze.tiles[y][x] !== 1) continue;
      const pos = tileScreenPosition(camera, x, y);
      drawConnectedMasonryWallTile(ctx, maze, palette, biome, x, y, pos.x, pos.y, size);
    }
  }
}

function isWallAt(maze, x, y) {
  return x < 0 || y < 0 || x >= maze.width || y >= maze.height || maze.tiles[y][x] === 1;
}

// Corridor floor as worn stone slabs: four slabs per tile with
// global seams, per-slab value shifts, speckle, rubble, and cracks.
// The base stays deep and dark against the bright masonry, but the
// surface is visibly stone everywhere — never a black void.
function drawStoneSlabFloorTile(ctx, maze, palette, biome, tileX, tileY, x, y, size) {
  ctx.fillStyle = palette.floor;
  ctx.fillRect(x, y, size, size);

  const slab = size / 2;
  for (let slabY = 0; slabY < 2; slabY++) {
    for (let slabX = 0; slabX < 2; slabX++) {
      const variation = hashTileCoordinates(tileX * 2 + slabX, tileY * 2 + slabY, 3);
      if (variation > 0.62) {
        ctx.fillStyle = 'rgba(' + palette.wallTopRgb + ', 0.10)';
        ctx.fillRect(x + slabX * slab, y + slabY * slab, slab, slab);
      } else if (variation < 0.3) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
        ctx.fillRect(x + slabX * slab, y + slabY * slab, slab, slab);
      }
    }
  }

  // Slab seams run on global coordinates, so the floor grid is
  // continuous across tiles: dark joint, faint lit arris below it.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.fillRect(x + slab - 1, y, 2, size);
  ctx.fillRect(x, y + slab - 1, size, 2);
  ctx.fillRect(x - 1, y, 2, size);
  ctx.fillRect(x, y - 1, size, 2);
  ctx.fillStyle = 'rgba(' + palette.wallTopRgb + ', 0.13)';
  ctx.fillRect(x + slab + 1, y, 1.5, size);
  ctx.fillRect(x, y + slab + 1, size, 1.5);

  // Speckle and grit scattered deterministically over the slabs.
  for (let i = 0; i < 6; i++) {
    const sx = x + 5 + hashTileCoordinates(tileX, tileY, 10 + i) * (size - 10);
    const sy = y + 5 + hashTileCoordinates(tileX, tileY, 20 + i) * (size - 10);
    ctx.fillStyle = i % 2 === 0
      ? 'rgba(' + palette.wallTopRgb + ', 0.28)'
      : 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(sx, sy, 2.4, 2.4);
  }

  // Rubble: small fallen chips clustered in some corridor tiles.
  if (hashTileCoordinates(tileX, tileY, 31) > 0.76) {
    for (let i = 0; i < 4; i++) {
      const rubbleX = x + 10 + hashTileCoordinates(tileX, tileY, 32 + i) * (size - 20);
      const rubbleY = y + 10 + hashTileCoordinates(tileX, tileY, 36 + i) * (size - 20);
      const reach = 2.5 + hashTileCoordinates(tileX, tileY, 40 + i) * 3;
      ctx.fillStyle = 'rgba(' + palette.wallTopRgb + ', 0.26)';
      ctx.beginPath();
      ctx.moveTo(rubbleX - reach, rubbleY + reach * 0.5);
      ctx.lineTo(rubbleX - reach * 0.3, rubbleY - reach * 0.6);
      ctx.lineTo(rubbleX + reach, rubbleY - reach * 0.2);
      ctx.lineTo(rubbleX + reach * 0.6, rubbleY + reach * 0.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.fillRect(rubbleX - reach, rubbleY + reach * 0.7, reach * 1.8, 2);
    }
  }

  // Hairline cracks wandering across the slabs.
  if (hashTileCoordinates(tileX, tileY, 44) > 0.62) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    let crackX = x + 8 + hashTileCoordinates(tileX, tileY, 45) * 20;
    ctx.moveTo(crackX, y + 6);
    crackX += 12;
    ctx.lineTo(crackX, y + 24);
    crackX -= 8;
    ctx.lineTo(crackX, y + 42);
    ctx.lineTo(crackX + 10, y + size - 7);
    ctx.stroke();
  }

  drawFloorBiomeDetail(ctx, palette, biome, tileX, tileY, x, y, size);
  drawWallShadowOnFloor(ctx, maze, tileX, tileY, x, y, size);
}

// The masonry throws a soft shadow into the corridor: deepest under
// a wall to the north (below its front face), a thinner shade along
// a wall to the west. This is what seats the walls on the floor.
function drawWallShadowOnFloor(ctx, maze, tileX, tileY, x, y, size) {
  if (isWallAt(maze, tileX, tileY - 1)) {
    const shadow = ctx.createLinearGradient(0, y, 0, y + 24);
    shadow.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
    shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shadow;
    ctx.fillRect(x, y, size, 24);
  }
  if (isWallAt(maze, tileX - 1, tileY)) {
    const shadow = ctx.createLinearGradient(x, 0, x + 15, 0);
    shadow.addColorStop(0, 'rgba(0, 0, 0, 0.36)');
    shadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shadow;
    ctx.fillRect(x, y, 15, size);
  }
}

// Per-biome floor dressing, strong enough to read as place, quiet
// enough to keep the corridor darker than the masonry: pale seams
// and dust in the slate halls, puddles and moss in the sunken
// gallery, crystal veins and shards in the violet deep.
function drawFloorBiomeDetail(ctx, palette, biome, tileX, tileY, x, y, size) {
  if (biome === 0) {
    if (hashTileCoordinates(tileX, tileY, 51) > 0.5) {
      const offset = 12 + hashTileCoordinates(tileX, tileY, 52) * (size - 24);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      if (hashTileCoordinates(tileX, tileY, 53) > 0.5) {
        ctx.moveTo(x + 5, y + offset);
        ctx.lineTo(x + size - 5, y + offset);
      } else {
        ctx.moveTo(x + offset, y + 5);
        ctx.lineTo(x + offset, y + size - 5);
      }
      ctx.stroke();
    }
    if (hashTileCoordinates(tileX, tileY, 54) > 0.66) {
      ctx.fillStyle = 'rgba(226, 214, 184, 0.13)';
      ctx.beginPath();
      ctx.ellipse(
        x + 18 + hashTileCoordinates(tileX, tileY, 55) * (size - 36),
        y + 18 + hashTileCoordinates(tileX, tileY, 56) * (size - 36),
        15, 8, 0.5, 0, Math.PI * 2
      );
      ctx.fill();
    }
  } else if (biome === 1) {
    if (hashTileCoordinates(tileX, tileY, 57) > 0.56) {
      const puddleX = x + 18 + hashTileCoordinates(tileX, tileY, 58) * (size - 36);
      const puddleY = y + 18 + hashTileCoordinates(tileX, tileY, 59) * (size - 36);
      ctx.fillStyle = 'rgba(' + palette.accentRgb + ', 0.23)';
      ctx.beginPath();
      ctx.ellipse(puddleX, puddleY, 17, 9.5, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(153, 246, 228, 0.34)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(puddleX, puddleY, 17, 9.5, 0.4, Math.PI * 1.02, Math.PI * 1.78);
      ctx.stroke();
      ctx.fillStyle = 'rgba(220, 252, 245, 0.5)';
      ctx.fillRect(puddleX - 7, puddleY - 3, 9, 2);
    }
    if (hashTileCoordinates(tileX, tileY, 60) > 0.45) {
      for (let i = 0; i < 5; i++) {
        const mossX = x + 6 + hashTileCoordinates(tileX, tileY, 61 + i) * 24;
        const mossY = y + size - 7 - hashTileCoordinates(tileX, tileY, 66 + i) * 16;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(34, 150, 110, 0.4)' : 'rgba(45, 212, 191, 0.3)';
        ctx.beginPath();
        ctx.arc(mossX, mossY, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    if (hashTileCoordinates(tileX, tileY, 71) > 0.42) {
      const veinX = x + 10 + hashTileCoordinates(tileX, tileY, 72) * 20;
      const jointX = veinX + 14 + hashTileCoordinates(tileX, tileY, 73) * 14;
      const jointY = y + 22 + hashTileCoordinates(tileX, tileY, 74) * 18;
      ctx.strokeStyle = 'rgba(' + palette.accentRgb + ', 0.36)';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(veinX, y + 7);
      ctx.lineTo(jointX, jointY);
      ctx.lineTo(jointX + 9, y + size - 8);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(jointX, jointY, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (hashTileCoordinates(tileX, tileY, 75) > 0.8) {
      // A crystal shard cluster sprouting from a slab seam.
      const shardX = x + 16 + hashTileCoordinates(tileX, tileY, 76) * (size - 32);
      const shardY = y + size - 12;
      ctx.fillStyle = 'rgba(' + palette.accentRgb + ', 0.45)';
      for (const lean of [-5, 0, 5]) {
        ctx.beginPath();
        ctx.moveTo(shardX + lean - 2.4, shardY);
        ctx.lineTo(shardX + lean * 1.4, shardY - 15 + Math.abs(lean));
        ctx.lineTo(shardX + lean + 2.4, shardY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.fillRect(shardX - 1, shardY - 17, 2, 7);
    }
  }
}

// One tile of connected masonry. The top face fills the whole tile
// and brick courses run on global coordinates, so adjacent wall
// tiles read as a single stone mass with continuous courses — no
// inset, no gap, no floating blocks. Only edges that face open
// floor get a rim: a lit lip to the north, a shaded side to the
// east, and a true front face with its own brickwork to the south,
// which is what gives the maze its depth.
function drawConnectedMasonryWallTile(ctx, maze, palette, biome, tileX, tileY, x, y, size) {
  const wallNorth = isWallAt(maze, tileX, tileY - 1);
  const wallSouth = isWallAt(maze, tileX, tileY + 1);
  const wallWest = isWallAt(maze, tileX - 1, tileY);
  const wallEast = isWallAt(maze, tileX + 1, tileY);
  const frontHeight = wallSouth ? 0 : 16;
  const topHeight = size - frontHeight;
  const variation = hashTileCoordinates(tileX, tileY, 7);

  ctx.fillStyle = palette.wallTop;
  ctx.fillRect(x, y, size, size);
  if (variation > 0.58) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(x, y, size, topHeight);
  } else if (variation < 0.3) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
    ctx.fillRect(x, y, size, topHeight);
  }

  drawMasonryBrickCourses(ctx, tileX, tileY, x, y, size, topHeight);
  drawWallStoneTexture(ctx, palette, tileX, tileY, x, y, size, topHeight);
  drawWallBiomeDetail(ctx, palette, biome, tileX, tileY, x, y, size, topHeight);

  // South front face: darker brickwork dropping to the corridor,
  // with a shadow seam under the top face and a dark foot.
  if (frontHeight > 0) {
    const frontY = y + topHeight;
    const frontGradient = ctx.createLinearGradient(0, frontY, 0, y + size);
    frontGradient.addColorStop(0, palette.wallFront);
    frontGradient.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
    ctx.fillStyle = palette.wallFront;
    ctx.fillRect(x, frontY, size, frontHeight);
    ctx.fillStyle = frontGradient;
    ctx.fillRect(x, frontY, size, frontHeight);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(x, frontY, size, 3);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.fillRect(x, frontY - 2.5, size, 2.5);
    // Front-face joints on the same global brick grid.
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.lineWidth = 2;
    const jointOffset = ((tileY * 4 + 3) % 2) * 16;
    for (let jointX = jointOffset; jointX <= size; jointX += 32) {
      ctx.beginPath();
      ctx.moveTo(x + jointX, frontY + 3);
      ctx.lineTo(x + jointX, y + size - 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(x, y + size - 3, size, 3);
  }

  // Exposed rims. Edges against more masonry get nothing at all —
  // that silence is what makes the mass continuous.
  if (!wallNorth) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.fillRect(x, y, size, 4);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fillRect(x, y + 4, size, 2);
  }
  if (!wallWest) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fillRect(x, y, 5, topHeight);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(x, y, 2, size);
  }
  if (!wallEast) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.fillRect(x + size - 6, y, 6, topHeight);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x + size - 2, y, 2, size);
  }
  if (!wallSouth) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(x, y + size - 2, size, 2);
  }
}

// Brick courses on global coordinates: 16px courses with staggered
// 32px joints, identical in every tile, so the pattern flows across
// tile boundaries through the whole wall mass.
function drawMasonryBrickCourses(ctx, tileX, tileY, x, y, size, topHeight) {
  const courseHeight = 16;
  for (let course = 0; course * courseHeight < topHeight; course++) {
    const courseY = y + course * courseHeight;
    if (course > 0) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(x, courseY - 1, size, 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.13)';
      ctx.fillRect(x, courseY + 1, size, 1.5);
    }
    const globalCourse = tileY * (size / courseHeight) + course;
    const jointOffset = (globalCourse % 2) * 16;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.19)';
    for (let jointX = jointOffset; jointX < size; jointX += 32) {
      if (jointX === 0) continue;
      ctx.fillRect(x + jointX - 1, courseY + 1, 2, courseHeight - 2);
    }
    // One brick in some courses catches the light differently.
    const litBrick = hashTileCoordinates(tileX, tileY, 90 + course);
    if (litBrick > 0.55) {
      const brickX = jointOffset + (litBrick > 0.8 ? 32 : 0);
      if (brickX < size) {
        ctx.fillStyle = litBrick > 0.8
          ? 'rgba(255, 255, 255, 0.09)'
          : 'rgba(0, 0, 0, 0.09)';
        ctx.fillRect(x + brickX, courseY, Math.min(32, size - brickX), courseHeight);
      }
    }
  }
}

// Deterministic stone grain over the masonry: speckle, the odd
// crack, and a chipped corner now and then — texture that survives
// shrinking because it is contrast, not detail density.
function drawWallStoneTexture(ctx, palette, tileX, tileY, x, y, size, topHeight) {
  for (let i = 0; i < 5; i++) {
    const sx = x + 6 + hashTileCoordinates(tileX, tileY, 100 + i) * (size - 12);
    const sy = y + 5 + hashTileCoordinates(tileX, tileY, 106 + i) * Math.max(8, topHeight - 10);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.20)' : 'rgba(0, 0, 0, 0.24)';
    ctx.fillRect(sx, sy, 2.6, 2.6);
  }
  if (hashTileCoordinates(tileX, tileY, 112) > 0.72) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    let crackX = x + 12 + hashTileCoordinates(tileX, tileY, 113) * 30;
    ctx.moveTo(crackX, y + 4);
    crackX -= 8;
    ctx.lineTo(crackX, y + topHeight * 0.45);
    crackX += 11;
    ctx.lineTo(crackX, y + topHeight - 5);
    ctx.stroke();
  }
  if (hashTileCoordinates(tileX, tileY, 114) > 0.8) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.moveTo(x + size, y);
    ctx.lineTo(x + size - 13, y);
    ctx.lineTo(x + size, y + 11);
    ctx.closePath();
    ctx.fill();
  }
}

// Wall-top dressing per biome over the connected masonry: pale
// seams in the slate halls, moss and damp in the sunken gallery,
// crystal veins in the violet deep.
function drawWallBiomeDetail(ctx, palette, biome, tileX, tileY, x, y, size, topHeight) {
  if (biome === 0) {
    if (hashTileCoordinates(tileX, tileY, 71) <= 0.45) return;
    const seamOffset = 14 + hashTileCoordinates(tileX, tileY, 72) * (size - 28);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (hashTileCoordinates(tileX, tileY, 73) > 0.5) {
      ctx.moveTo(x + seamOffset, y + 4);
      ctx.lineTo(x + seamOffset, y + topHeight - 4);
    } else {
      const seamY = y + 10 + hashTileCoordinates(tileX, tileY, 74) * Math.max(8, topHeight - 20);
      ctx.moveTo(x + 4, seamY);
      ctx.lineTo(x + size - 4, seamY);
    }
    ctx.stroke();
  } else if (biome === 1) {
    if (hashTileCoordinates(tileX, tileY, 75) > 0.42) {
      const cornerX = hashTileCoordinates(tileX, tileY, 76) > 0.5 ? x + size - 10 : x + 10;
      for (let i = 0; i < 5; i++) {
        const mossX = cornerX + (hashTileCoordinates(tileX, tileY, 77 + i) - 0.5) * 20;
        const mossY = y + 6 + hashTileCoordinates(tileX, tileY, 82 + i) * 16;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(22, 101, 52, 0.38)' : 'rgba(45, 212, 191, 0.26)';
        ctx.beginPath();
        ctx.arc(mossX, mossY, 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (hashTileCoordinates(tileX, tileY, 87) > 0.55 && topHeight < size) {
      const streakX = x + 10 + hashTileCoordinates(tileX, tileY, 88) * (size - 20);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(streakX, y + topHeight, 3.5, size - topHeight - 3);
    }
  } else {
    if (hashTileCoordinates(tileX, tileY, 87) <= 0.45) return;
    const veinX = x + 10 + hashTileCoordinates(tileX, tileY, 88) * 20;
    const jointX = veinX + 16 + hashTileCoordinates(tileX, tileY, 89) * 16;
    const jointY = y + 14 + hashTileCoordinates(tileX, tileY, 90) * Math.max(8, topHeight - 26);
    ctx.strokeStyle = 'rgba(' + palette.accentRgb + ', 0.4)';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(veinX, y + 4);
    ctx.lineTo(jointX, jointY);
    ctx.lineTo(jointX + 10, y + topHeight - 4);
    ctx.stroke();
    if (hashTileCoordinates(tileX, tileY, 91) > 0.58) {
      ctx.fillStyle = 'rgba(' + palette.accentRgb + ', 0.6)';
      ctx.beginPath();
      ctx.moveTo(jointX, jointY - 6);
      ctx.lineTo(jointX + 4, jointY);
      ctx.lineTo(jointX, jointY + 6);
      ctx.lineTo(jointX - 4, jointY);
      ctx.closePath();
      ctx.fill();
    }
  }
}

// Wall torches: deterministic sconces on some walls facing open
// floor, drawn after the darkness so corridors carry visible warm
// landmarks across the whole frame, not only inside the lantern pool.
function drawWallTorches(ctx, state, camera) {
  const maze = state.maze;
  const palette = biomePaletteForLevel(state.levelIndex);
  const size = VIEW.tileSize;
  const minX = Math.max(0, Math.floor(camera.x / size));
  const maxX = Math.min(maze.width - 1, Math.ceil((camera.x + VIEW.playWidth) / size));
  const minY = Math.max(0, Math.floor(camera.y / size));
  const maxY = Math.min(maze.height - 1, Math.ceil((camera.y + VIEW.height) / size));
  ctx.save();
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (maze.tiles[y][x] !== 1) continue;
      if (y + 1 >= maze.height || maze.tiles[y + 1][x] !== 0) continue;
      if (hashTileCoordinates(x, y, 41) > 0.16) continue;
      const pos = tileScreenPosition(camera, x, y);
      const cx = pos.x + size / 2;
      const cy = pos.y + size - 14;
      const flicker = 1 + Math.sin(state.now * 11 + x * 3.1 + y * 1.7) * 0.12;
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(cx, cy - 8, 0, cx, cy - 8, 74 * flicker);
      glow.addColorStop(0, 'rgba(' + palette.accentRgb + ', 0.30)');
      glow.addColorStop(0.5, 'rgba(' + palette.accentRgb + ', 0.11)');
      glow.addColorStop(1, 'rgba(' + palette.accentRgb + ', 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 96, cy - 104, 192, 192);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#3a2a18';
      ctx.fillRect(cx - 3, cy, 6, 12);
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(cx - 6, cy - 4, 12, 6);
      ctx.fillStyle = palette.accent;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 24 * flicker);
      ctx.quadraticCurveTo(cx + 8, cy - 10, cx + 5, cy - 3);
      ctx.quadraticCurveTo(cx, cy + 1, cx - 5, cy - 3);
      ctx.quadraticCurveTo(cx - 8, cy - 10, cx, cy - 24 * flicker);
      ctx.fill();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 15 * flicker);
      ctx.quadraticCurveTo(cx + 4, cy - 8, cx + 2.5, cy - 3);
      ctx.quadraticCurveTo(cx, cy, cx - 2.5, cy - 3);
      ctx.quadraticCurveTo(cx - 4, cy - 8, cx, cy - 15 * flicker);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawChalkMarks(ctx, state, camera) {
  ctx.strokeStyle = 'rgba(250, 250, 245, 0.92)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const mark of state.chalkMarks) {
    const parts = mark.split(',');
    const pos = tileScreenPosition(camera, Number(parts[0]), Number(parts[1]));
    const centreX = pos.x + VIEW.tileSize / 2;
    const centreY = pos.y + VIEW.tileSize / 2;
    ctx.beginPath();
    ctx.moveTo(centreX - 15, centreY - 15);
    ctx.lineTo(centreX + 15, centreY + 15);
    ctx.moveTo(centreX + 15, centreY - 15);
    ctx.lineTo(centreX - 15, centreY + 15);
    ctx.stroke();
  }
  ctx.lineCap = 'butt';
}

function drawExitGate(ctx, state, camera) {
  const palette = biomePaletteForLevel(state.levelIndex);
  const exit = state.maze.exit;
  const pos = tileScreenPosition(camera, exit.x, exit.y);
  const size = VIEW.tileSize;
  const centreX = pos.x + size / 2;
  const pulse = 0.8 + Math.sin(state.now * 3.1) * 0.2;

  // Glowing teal doorway with an arched top.
  const doorGradient = ctx.createLinearGradient(0, pos.y, 0, pos.y + size);
  doorGradient.addColorStop(0, 'rgba(' + palette.gateRgb + ',' + (0.95 * pulse).toFixed(2) + ')');
  doorGradient.addColorStop(1, 'rgba(' + palette.gateRgb + ', 0.72)');
  ctx.fillStyle = doorGradient;
  ctx.beginPath();
  ctx.moveTo(pos.x + 10, pos.y + size);
  ctx.lineTo(pos.x + 10, pos.y + 24);
  ctx.arc(centreX, pos.y + 24, size / 2 - 10, Math.PI, 0);
  ctx.lineTo(pos.x + size - 10, pos.y + size);
  ctx.closePath();
  ctx.fill();

  // Bright inner arch so the gate pops against every biome floor.
  ctx.fillStyle = 'rgba(204, 251, 241,' + (0.5 * pulse).toFixed(2) + ')';
  ctx.beginPath();
  ctx.moveTo(pos.x + 19, pos.y + size);
  ctx.lineTo(pos.x + 19, pos.y + 28);
  ctx.arc(centreX, pos.y + 28, size / 2 - 19, Math.PI, 0);
  ctx.lineTo(pos.x + size - 19, pos.y + size);
  ctx.closePath();
  ctx.fill();

  // Stone posts and lintel runes.
  ctx.fillStyle = '#134e4a';
  ctx.fillRect(pos.x + 3, pos.y + 14, 9, size - 14);
  ctx.fillRect(pos.x + size - 12, pos.y + 14, 9, size - 14);
  ctx.fillStyle = '#5eead4';
  for (let i = 0; i < 3; i++) {
    const runeX = centreX - 16 + i * 16;
    ctx.beginPath();
    ctx.arc(runeX, pos.y + 13, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(204, 251, 241, 0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(pos.x + 10, pos.y + size);
  ctx.lineTo(pos.x + 10, pos.y + 24);
  ctx.arc(centreX, pos.y + 24, size / 2 - 10, Math.PI, 0);
  ctx.lineTo(pos.x + size - 10, pos.y + size);
  ctx.stroke();

  // Rising teal sparks, positioned deterministically from time.
  ctx.fillStyle = 'rgba(' + palette.gateRgb + ', 0.9)';
  for (let i = 0; i < 7; i++) {
    const cycle = (state.now * 0.55 + i / 7) % 1;
    const sparkX = centreX + Math.sin(i * 2.4 + state.now * 2) * 17;
    const sparkY = pos.y + size - cycle * (size + 26);
    ctx.globalAlpha = 1 - cycle;
    ctx.beginPath();
    ctx.arc(sparkX, sparkY, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLockedDoors(ctx, state, camera) {
  const size = VIEW.tileSize;
  for (const door of state.maze.doors) {
    const pos = tileScreenPosition(camera, door.x, door.y);
    const lift = door.openAmount * (size - 6);

    ctx.fillStyle = '#3a2a18';
    ctx.fillRect(pos.x + 2, pos.y + 2, size - 4, size - 4);
    ctx.strokeStyle = '#c99a4a';
    ctx.lineWidth = 4;
    ctx.strokeRect(pos.x + 4, pos.y + 4, size - 8, size - 8);

    // Vertical bars that grind upward as the gate opens.
    ctx.save();
    ctx.beginPath();
    ctx.rect(pos.x + 4, pos.y + 4, size - 8, size - 8);
    ctx.clip();
    ctx.fillStyle = '#8a5a2b';
    for (let i = 0; i < 5; i++) {
      const barX = pos.x + 10 + i * 11;
      ctx.fillRect(barX, pos.y + 4 - lift, 6, size - 8);
      ctx.fillStyle = '#d9a84e';
      ctx.fillRect(barX, pos.y + 4 - lift, 2, size - 8);
      ctx.fillStyle = '#8a5a2b';
    }
    ctx.fillStyle = '#6e4520';
    ctx.fillRect(pos.x + 4, pos.y + 16 - lift, size - 8, 7);
    ctx.fillRect(pos.x + 4, pos.y + size - 23 - lift, size - 8, 7);
    ctx.restore();

    if (!door.open) {
      // Brass keyhole plate, big enough to read at thumbnail size.
      const centreX = pos.x + size / 2;
      const centreY = pos.y + size / 2;
      ctx.fillStyle = '#f2c14e';
      ctx.strokeStyle = '#7c4a12';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(centreX, centreY, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2a1a08';
      ctx.beginPath();
      ctx.arc(centreX, centreY - 3, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(centreX - 2.6, centreY - 1, 5.2, 9);
    }
  }
}

function drawPickups(ctx, state, camera) {
  const size = VIEW.tileSize;
  for (const key of state.maze.keys) {
    if (key.taken) continue;
    const pos = tileScreenPosition(camera, key.x, key.y);
    const bob = Math.sin(state.now * 2.6 + key.phase) * 4;
    const centreX = pos.x + size / 2;
    const centreY = pos.y + size / 2 + bob;
    drawPickupGlow(ctx, centreX, centreY, 'rgba(251, 191, 36, 0.30)');
    ctx.save();
    ctx.translate(centreX, centreY);
    ctx.rotate(-0.7 + Math.sin(state.now * 1.8 + key.phase) * 0.12);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(-11, 0, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(20, 0);
    ctx.moveTo(13, 0);
    ctx.lineTo(13, 10);
    ctx.moveTo(20, 0);
    ctx.lineTo(20, 12);
    ctx.stroke();
    ctx.restore();
  }

  for (const bottle of state.maze.oilBottles) {
    if (bottle.taken) continue;
    const pos = tileScreenPosition(camera, bottle.x, bottle.y);
    const bob = Math.sin(state.now * 2.2 + bottle.phase) * 3.5;
    const centreX = pos.x + size / 2;
    const centreY = pos.y + size / 2 + bob;
    drawPickupGlow(ctx, centreX, centreY, 'rgba(255, 150, 50, 0.32)');
    // Flask: cork, neck, round amber body.
    ctx.fillStyle = '#b07a3f';
    ctx.fillRect(centreX - 5, centreY - 24, 10, 9);
    ctx.fillStyle = '#9adbe8';
    ctx.fillRect(centreX - 6, centreY - 16, 12, 10);
    const bodyGradient = ctx.createRadialGradient(
      centreX - 5, centreY + 2, 3, centreX, centreY + 6, 19
    );
    bodyGradient.addColorStop(0, '#ffd98a');
    bodyGradient.addColorStop(1, '#d97706');
    ctx.fillStyle = bodyGradient;
    ctx.beginPath();
    ctx.arc(centreX, centreY + 7, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(220, 245, 255, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.beginPath();
    ctx.arc(centreX - 6, centreY + 1, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPickupGlow(ctx, centreX, centreY, color) {
  const gradient = ctx.createRadialGradient(centreX, centreY, 0, centreX, centreY, 42);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = gradient;
  ctx.fillRect(centreX - 42, centreY - 42, 84, 84);
  ctx.restore();
}

function drawWisps(ctx, state, camera) {
  for (const wisp of state.wisps) {
    const centreX = wisp.x * VIEW.tileSize - camera.x;
    const centreY = wisp.y * VIEW.tileSize - camera.y + Math.sin(wisp.phase) * 5;
    const pulse = 1 + Math.sin(wisp.phase * 1.7) * 0.14;

    const glow = ctx.createRadialGradient(centreX, centreY, 0, centreX, centreY, 58 * pulse);
    glow.addColorStop(0, 'rgba(196, 181, 253, 0.75)');
    glow.addColorStop(0.35, 'rgba(139, 92, 246, 0.42)');
    glow.addColorStop(1, 'rgba(109, 40, 217, 0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = glow;
    ctx.fillRect(centreX - 62, centreY - 62, 124, 124);
    ctx.restore();

    // Teardrop body with a trailing tail.
    ctx.fillStyle = 'rgba(167, 139, 250, 0.92)';
    ctx.strokeStyle = 'rgba(30, 10, 60, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(centreX, centreY - 4, 17 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(centreX - 12, centreY + 6);
    ctx.quadraticCurveTo(centreX, centreY + 34 + Math.sin(wisp.phase * 2.3) * 6, centreX + 12, centreY + 6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f5f3ff';
    ctx.beginPath();
    ctx.arc(centreX, centreY - 6, 9.5 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Two dark eyes make the wisp read as a creature, not a lamp.
    const lookX = Math.max(-3, Math.min(3, (state.player.x - wisp.x) * 2));
    ctx.fillStyle = '#2e1065';
    ctx.beginPath();
    ctx.arc(centreX - 4.5 + lookX, centreY - 7, 2.5, 0, Math.PI * 2);
    ctx.arc(centreX + 4.5 + lookX, centreY - 7, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The lantern-bearer: a hooded figure whose cloak hem ripples as
// they walk, scarf trailing against the direction of travel, boots
// stepping under the hem, and the lantern swinging like a pendulum
// from the outstretched hand. The silhouette stays inside one tile
// and the amber lantern against the rust cloak reads at thumbnail
// size in every biome.
function drawPlayer(ctx, state, camera) {
  const palette = biomePaletteForLevel(state.levelIndex);
  const player = state.player;
  const groundX = player.x * VIEW.tileSize - camera.x;
  const groundY = player.y * VIEW.tileSize - camera.y;
  const stride = player.moving ? Math.sin(player.stepPhase) : 0;
  const bob = player.moving
    ? Math.abs(Math.cos(player.stepPhase)) * 3.5
    : Math.sin(state.now * 2) * 1.2;
  const centreX = groundX;
  const centreY = groundY - bob;
  const facing = player.facing;
  // Lean into the walk; the hem and scarf trail behind.
  const lean = player.moving ? Math.max(-1, Math.min(1, player.vx / 3.45)) * 3 : 0;
  const hemSway = player.moving ? Math.sin(player.stepPhase * 1.0) * 4 : Math.sin(state.now * 1.6) * 1.4;
  const trail = player.moving ? -Math.max(-1, Math.min(1, player.vx / 3.45)) * 7 : 0;

  // The bearer is drawn a third larger than a tile's measure so
  // the figure and lantern read instantly, even shrunk.
  ctx.save();
  ctx.translate(groundX, groundY + 26);
  ctx.scale(1.32, 1.32);
  ctx.translate(-groundX, -(groundY + 26));

  // Soft double shadow: wide faint pool, tighter core.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
  ctx.beginPath();
  ctx.ellipse(groundX, groundY + 25, 25, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(groundX, groundY + 24, 17, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boots stepping out from under the hem, alternating with stride.
  ctx.fillStyle = '#2a1608';
  const bootLiftA = player.moving ? Math.max(0, stride) * 5 : 0;
  const bootLiftB = player.moving ? Math.max(0, -stride) * 5 : 0;
  ctx.beginPath();
  ctx.ellipse(centreX - 8 + stride * 4, groundY + 24 - bootLiftA, 7, 4.2, 0, 0, Math.PI * 2);
  ctx.ellipse(centreX + 8 - stride * 4, groundY + 24 - bootLiftB, 7, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cloak with a rippling hem: three scallops whose phase runs
  // with the stride, the whole skirt trailing against travel.
  const cloakGradient = ctx.createLinearGradient(0, centreY - 32, 0, centreY + 30);
  cloakGradient.addColorStop(0, '#8a4a24');
  cloakGradient.addColorStop(0.55, '#6b3418');
  cloakGradient.addColorStop(1, '#42200e');
  ctx.fillStyle = cloakGradient;
  ctx.beginPath();
  ctx.moveTo(centreX + lean, centreY - 31);
  ctx.quadraticCurveTo(centreX + 23, centreY - 8, centreX + 20 + trail * 0.4, centreY + 22);
  for (let i = 0; i <= 4; i++) {
    const hemX = centreX + 20 + trail - i * 10;
    const hemY = centreY + 27 + Math.sin(player.stepPhase * 1.4 + i * 1.7) * (player.moving ? 3.2 : 1.1) + hemSway * (i / 4 - 0.5);
    ctx.quadraticCurveTo(hemX + 5, hemY + 4.5, hemX, hemY);
  }
  ctx.quadraticCurveTo(centreX - 23, centreY - 8, centreX + lean, centreY - 31);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 190, 110, 0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Golden trim down the cloak opening and a belt with a buckle.
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.8)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(centreX + lean + facing * 3, centreY - 12);
  ctx.quadraticCurveTo(centreX + facing * 6, centreY + 8, centreX + facing * 4 + trail * 0.5, centreY + 25);
  ctx.stroke();
  ctx.fillStyle = '#2a1608';
  ctx.fillRect(centreX - 13, centreY + 3, 26, 6);
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(centreX - 3.5, centreY + 3.8, 7, 4.4);

  // Scarf streaming behind the hood, waving with the stride.
  const scarfWave = Math.sin((player.moving ? player.stepPhase * 1.3 : state.now * 2.2)) * 4;
  ctx.fillStyle = '#0f766e';
  ctx.beginPath();
  ctx.moveTo(centreX + lean - facing * 6, centreY - 16);
  ctx.quadraticCurveTo(
    centreX - facing * 24 + trail, centreY - 13 + scarfWave,
    centreX - facing * 31 + trail * 1.4, centreY - 4 + scarfWave * 1.5
  );
  ctx.quadraticCurveTo(
    centreX - facing * 22 + trail, centreY - 6 + scarfWave,
    centreX - facing * 7, centreY - 9
  );
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(94, 234, 212, 0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Pointed hood, shadowed face, eyes glancing toward travel.
  ctx.fillStyle = '#5d2f16';
  ctx.beginPath();
  ctx.moveTo(centreX + lean - 15, centreY - 12);
  ctx.quadraticCurveTo(centreX + lean - 14, centreY - 30, centreX + lean - facing * 3, centreY - 38);
  ctx.quadraticCurveTo(centreX + lean + 13, centreY - 32, centreX + lean + 15, centreY - 12);
  ctx.quadraticCurveTo(centreX + lean, centreY - 6, centreX + lean - 15, centreY - 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 190, 110, 0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#1d1008';
  ctx.beginPath();
  ctx.ellipse(centreX + lean + facing * 2.5, centreY - 17, 9.5, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const lookX = Math.max(-2.5, Math.min(2.5, player.vx * 1.1));
  const lookY = Math.max(-1.8, Math.min(1.8, player.vy * 0.8));
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.arc(centreX + lean + facing * 4.5 - 3.6 + lookX, centreY - 18 + lookY, 2, 0, Math.PI * 2);
  ctx.arc(centreX + lean + facing * 4.5 + 3.6 + lookX, centreY - 18 + lookY, 2, 0, Math.PI * 2);
  ctx.fill();

  // The lantern swings from the outstretched hand like a pendulum,
  // counter-phase to the stride, wider the faster the walk.
  const swingAngle = player.moving
    ? Math.sin(player.stepPhase) * 0.42
    : Math.sin(state.now * 1.7) * 0.1;
  const handX = centreX + facing * 15;
  const handY = centreY - 4;
  const lanternX = handX + facing * 13 + Math.sin(swingAngle) * 15;
  const lanternY = handY + 13 + Math.cos(swingAngle) * 4;
  ctx.strokeStyle = '#4a2412';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(centreX + facing * 8, centreY - 8);
  ctx.lineTo(handX, handY);
  ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#2b1c0c';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(lanternX, lanternY - 14);
  ctx.stroke();

  const flame = state.oil > 0 ? 1 : 0.35;
  const lanternGlow = ctx.createRadialGradient(lanternX, lanternY, 0, lanternX, lanternY, 46 * flame);
  lanternGlow.addColorStop(0, 'rgba(' + palette.lanternRgb + ', 0.95)');
  lanternGlow.addColorStop(0.4, 'rgba(' + palette.lanternRgb + ', 0.45)');
  lanternGlow.addColorStop(1, 'rgba(' + palette.lanternRgb + ', 0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = lanternGlow;
  ctx.fillRect(lanternX - 48, lanternY - 48, 96, 96);
  ctx.restore();

  // Lantern cage, tilted with the swing.
  ctx.save();
  ctx.translate(lanternX, lanternY);
  ctx.rotate(swingAngle * 0.55);
  ctx.strokeStyle = '#2b1c0c';
  ctx.lineWidth = 3;
  ctx.strokeRect(-9, -13, 18, 26);
  ctx.fillStyle = state.oil > 0 ? palette.lantern : '#8a6a3b';
  ctx.fillRect(-6, -9, 12, 18);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.ellipse(0, 0, 3.6 * flame + 1, 6.5 * flame + 1.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2b1c0c';
  ctx.fillRect(-11, -17, 22, 5);
  ctx.fillRect(-8, 13, 16, 4);
  ctx.restore();
  ctx.restore();
}

function drawParticles(ctx, state, camera) {
  for (const particle of state.particles) {
    const alpha = 1 - particle.life / particle.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(
      particle.x * VIEW.tileSize - camera.x,
      particle.y * VIEW.tileSize - camera.y,
      particle.size,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();
  }
}

function drawStingFlash(ctx, state) {
  if (state.now < state.flashUntil) {
    const alpha = ((state.flashUntil - state.now) / 0.38) * 0.34;
    ctx.fillStyle = 'rgba(150, 90, 255,' + alpha.toFixed(3) + ')';
    ctx.fillRect(0, 0, VIEW.playWidth, VIEW.height);
    return;
  }
  // A violet creep at the screen edges warns that a wisp is close,
  // even when it is still outside the lantern light.
  let nearest = Infinity;
  for (const wisp of state.wisps) {
    const distance = Math.hypot(state.player.x - wisp.x, state.player.y - wisp.y);
    if (distance < nearest) nearest = distance;
  }
  if (nearest >= 3.2) return;
  const strength = (1 - nearest / 3.2) * (0.16 + Math.sin(state.now * 6) * 0.05);
  const vignette = ctx.createRadialGradient(
    VIEW.playWidth / 2, VIEW.height / 2, VIEW.height * 0.34,
    VIEW.playWidth / 2, VIEW.height / 2, VIEW.height * 0.78
  );
  vignette.addColorStop(0, 'rgba(139, 92, 246, 0)');
  vignette.addColorStop(1, 'rgba(139, 92, 246,' + Math.max(0, strength).toFixed(3) + ')');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, VIEW.playWidth, VIEW.height);
}

function drawMessageBanner(ctx, state) {
  if (!state.message || state.now >= state.messageUntil) return;
  ctx.font = '700 22px system-ui, sans-serif';
  const textWidth = ctx.measureText(state.message).width;
  const boxWidth = textWidth + 44;
  const boxX = (VIEW.playWidth - boxWidth) / 2;
  const boxY = VIEW.height - 66;
  ctx.fillStyle = 'rgba(10, 12, 30, 0.88)';
  ctx.fillRect(boxX, boxY, boxWidth, 44);
  ctx.strokeStyle = 'rgba(255, 217, 138, 0.75)';
  ctx.lineWidth = 2;
  ctx.strokeRect(boxX, boxY, boxWidth, 44);
  ctx.fillStyle = '#fff7e0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.message, VIEW.playWidth / 2, boxY + 23);
}
