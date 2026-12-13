// World renderer: stone walls with bevelled highlights, textured
// floors, the teal exit gate, barred locked doors, pickups, wisps,
// the hooded lantern-bearer, particles, then darkness, beacon, and
// the side panel on top.
import { VIEW, computeCamera } from './game-state.js';
import { biomePaletteForLevel } from './level-definitions.js';
import { hashTileCoordinates } from './seeded-random.js';
import {
  drawCompassPulse,
  drawExitBeacon,
  drawLanternDarkness,
  drawWarmLanternGlow,
} from './lantern-lighting.js';
import { drawParchmentMinimap } from './minimap.js';
import { drawHeadsUpDisplay } from './hud.js';
import { drawRunePortalGlowThroughDarkness, drawRunePortalRings } from './rune-portals.js';
import { drawSunkenRelics } from './sunken-relics.js';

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
      const pos = tileScreenPosition(camera, x, y);
      if (maze.tiles[y][x] === 1) {
        drawStoneWallTile(ctx, maze, palette, biome, x, y, pos.x, pos.y, size);
      } else {
        drawStoneFloorTile(ctx, palette, biome, x, y, pos.x, pos.y, size);
      }
    }
  }
}

// Corridor floor stays near-black and quiet: flat biome floor colour,
// a whisper of per-tile variation, and grid/crack detail thinned by
// roughly a third so the bright wall tops carry the maze structure
// when the frame is shrunk to a contact sheet.
function drawStoneFloorTile(ctx, palette, biome, tileX, tileY, x, y, size) {
  const variation = hashTileCoordinates(tileX, tileY, 3);
  ctx.fillStyle = palette.floor;
  ctx.fillRect(x, y, size, size);
  if (variation > 0.5) {
    ctx.fillStyle = 'rgba(' + palette.wallTopRgb + ', 0.05)';
    ctx.fillRect(x, y, size, size);
  }
  ctx.strokeStyle = 'rgba(' + palette.wallTopRgb + ', 0.17)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);

  // Two faint speckles and the odd hairline crack, both subdued.
  ctx.fillStyle = 'rgba(' + palette.wallTopRgb + ', 0.20)';
  for (let i = 0; i < 2; i++) {
    const sx = x + 8 + hashTileCoordinates(tileX, tileY, 10 + i) * (size - 16);
    const sy = y + 8 + hashTileCoordinates(tileX, tileY, 20 + i) * (size - 16);
    ctx.fillRect(sx, sy, 2.2, 2.2);
  }
  if (variation > 0.78) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    const startX = x + 10 + variation * 24;
    ctx.moveTo(startX, y + 10);
    ctx.lineTo(startX + 10, y + 28);
    ctx.lineTo(startX + 4, y + size - 12);
    ctx.stroke();
  }

  drawFloorBiomeDetail(ctx, palette, biome, tileX, tileY, x, y, size);
}

// Coordinate-hashed micro-detail per biome. Every mark is a whisper
// of alpha over the unchanged base colours, so the wall-top vs
// floor luminance gap — and corridor readability shrunk to a
// contact sheet — stays exactly where it was.
function drawFloorBiomeDetail(ctx, palette, biome, tileX, tileY, x, y, size) {
  if (biome === 0) {
    // Pale stone seams: one light joint line across some slabs.
    if (hashTileCoordinates(tileX, tileY, 51) <= 0.45) return;
    const offset = 14 + hashTileCoordinates(tileX, tileY, 52) * (size - 28);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (hashTileCoordinates(tileX, tileY, 53) > 0.5) {
      ctx.moveTo(x + 6, y + offset);
      ctx.lineTo(x + size - 6, y + offset);
    } else {
      ctx.moveTo(x + offset, y + 6);
      ctx.lineTo(x + offset, y + size - 6);
    }
    ctx.stroke();
  } else if (biome === 1) {
    // Standing water and moss in the sunken halls.
    if (hashTileCoordinates(tileX, tileY, 55) > 0.52) {
      const puddleX = x + 16 + hashTileCoordinates(tileX, tileY, 56) * (size - 32);
      const puddleY = y + 16 + hashTileCoordinates(tileX, tileY, 57) * (size - 32);
      ctx.fillStyle = 'rgba(' + palette.accentRgb + ', 0.10)';
      ctx.beginPath();
      ctx.ellipse(puddleX, puddleY, 13, 7, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(153, 246, 228, 0.16)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(puddleX, puddleY, 13, 7, 0.4, Math.PI * 1.05, Math.PI * 1.75);
      ctx.stroke();
    }
    if (hashTileCoordinates(tileX, tileY, 58) > 0.55) {
      ctx.fillStyle = 'rgba(45, 212, 191, 0.17)';
      for (let i = 0; i < 3; i++) {
        const mossX = x + 7 + hashTileCoordinates(tileX, tileY, 60 + i) * 18;
        const mossY = y + size - 9 - hashTileCoordinates(tileX, tileY, 64 + i) * 12;
        ctx.beginPath();
        ctx.arc(mossX, mossY, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // Hairline crystal veins threading the obsidian floor.
    if (hashTileCoordinates(tileX, tileY, 67) <= 0.48) return;
    const veinX = x + 10 + hashTileCoordinates(tileX, tileY, 68) * 20;
    const jointX = veinX + 12 + hashTileCoordinates(tileX, tileY, 69) * 14;
    const jointY = y + 22 + hashTileCoordinates(tileX, tileY, 70) * 18;
    ctx.strokeStyle = 'rgba(' + palette.accentRgb + ', 0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(veinX, y + 8);
    ctx.lineTo(jointX, jointY);
    ctx.lineTo(jointX + 8, y + size - 9);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.beginPath();
    ctx.arc(jointX, jointY, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// A wall tile is a raised block: bright top face over a darker front
// face. The top face is the lightest large surface in the frame and
// the floor the darkest, so corridors trace themselves in negative
// space even at thumbnail size, in every biome.
function drawStoneWallTile(ctx, maze, palette, biome, tileX, tileY, x, y, size) {
  const variation = hashTileCoordinates(tileX, tileY, 7);
  const frontHeight = 15;

  // Front face fills the tile; the top face sits inset above it.
  ctx.fillStyle = palette.wallFront;
  ctx.fillRect(x, y, size, size);

  const inset = 3;
  ctx.fillStyle = palette.wallTop;
  ctx.fillRect(x + inset, y + inset, size - inset * 2, size - frontHeight - inset);
  // Slight per-block value shift keeps big wall masses from banding.
  if (variation > 0.55) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.fillRect(x + inset, y + inset, size - inset * 2, size - frontHeight - inset);
  } else if (variation < 0.3) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    ctx.fillRect(x + inset, y + inset, size - inset * 2, size - frontHeight - inset);
  }

  // Bevel: lit top/left rim, shadowed right rim and the seam where
  // the top face drops to the front face.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.fillRect(x + inset, y + inset, size - inset * 2, 4);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
  ctx.fillRect(x + inset, y + inset, 4, size - frontHeight - inset);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(x + size - inset - 4, y + inset, 4, size - frontHeight - inset);
  ctx.fillRect(x + inset, y + size - frontHeight - 3, size - inset * 2, 3);

  // One offset brick seam on the front face only.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.lineWidth = 1.6;
  const seamX = x + size * (0.3 + hashTileCoordinates(tileX, tileY, 9) * 0.4);
  ctx.beginPath();
  ctx.moveTo(seamX, y + size - frontHeight);
  ctx.lineTo(seamX, y + size - 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
  ctx.fillRect(x, y + size - 3, size, 3);

  drawWallBiomeDetail(ctx, palette, biome, tileX, tileY, x, y, size, inset, frontHeight);

  // A lit lip where the wall meets open floor below.
  if (tileY + 1 < maze.height && maze.tiles[tileY + 1][tileX] === 0) {
    ctx.fillStyle = 'rgba(' + palette.wallTopRgb + ', 0.55)';
    ctx.fillRect(x, y + size - 2, size, 2);
  }
}

// Wall-top micro-detail per biome, same whisper-alpha rule as the
// floor: seams in the slate halls, moss and damp in the sunken
// gallery, crystal veins in the violet deep. The bright top face
// keeps its exact base colour underneath.
function drawWallBiomeDetail(ctx, palette, biome, tileX, tileY, x, y, size, inset, frontHeight) {
  const topWidth = size - inset * 2;
  const topHeight = size - frontHeight - inset;
  if (biome === 0) {
    if (hashTileCoordinates(tileX, tileY, 71) <= 0.4) return;
    const seamOffset = 12 + hashTileCoordinates(tileX, tileY, 72) * (topWidth - 24);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (hashTileCoordinates(tileX, tileY, 73) > 0.5) {
      ctx.moveTo(x + inset + seamOffset, y + inset + 3);
      ctx.lineTo(x + inset + seamOffset, y + inset + topHeight - 3);
    } else {
      const seamY = y + inset + 8 + hashTileCoordinates(tileX, tileY, 74) * (topHeight - 16);
      ctx.moveTo(x + inset + 3, seamY);
      ctx.lineTo(x + inset + topWidth - 3, seamY);
    }
    ctx.stroke();
  } else if (biome === 1) {
    if (hashTileCoordinates(tileX, tileY, 75) > 0.45) {
      // Moss creeping over one corner of the cap.
      const cornerX = hashTileCoordinates(tileX, tileY, 76) > 0.5 ? x + size - inset - 8 : x + inset + 8;
      ctx.fillStyle = 'rgba(22, 101, 52, 0.30)';
      for (let i = 0; i < 4; i++) {
        const mossX = cornerX + (hashTileCoordinates(tileX, tileY, 77 + i) - 0.5) * 16;
        const mossY = y + inset + 5 + hashTileCoordinates(tileX, tileY, 81 + i) * 14;
        ctx.beginPath();
        ctx.arc(mossX, mossY, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(45, 212, 191, 0.20)';
      ctx.beginPath();
      ctx.arc(cornerX, y + inset + 9, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (hashTileCoordinates(tileX, tileY, 85) > 0.55) {
      // A damp streak weeping down the front face.
      const streakX = x + 10 + hashTileCoordinates(tileX, tileY, 86) * (size - 20);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
      ctx.fillRect(streakX, y + size - frontHeight, 3, frontHeight - 3);
    }
  } else {
    if (hashTileCoordinates(tileX, tileY, 87) <= 0.42) return;
    const veinX = x + inset + 8 + hashTileCoordinates(tileX, tileY, 88) * 18;
    const jointX = veinX + 14 + hashTileCoordinates(tileX, tileY, 89) * 16;
    const jointY = y + inset + 12 + hashTileCoordinates(tileX, tileY, 90) * (topHeight - 22);
    ctx.strokeStyle = 'rgba(' + palette.accentRgb + ', 0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(veinX, y + inset + 4);
    ctx.lineTo(jointX, jointY);
    ctx.lineTo(jointX + 10, y + inset + topHeight - 4);
    ctx.stroke();
    if (hashTileCoordinates(tileX, tileY, 91) > 0.6) {
      // A tiny crystal diamond where the vein forks.
      ctx.fillStyle = 'rgba(' + palette.accentRgb + ', 0.50)';
      ctx.beginPath();
      ctx.moveTo(jointX, jointY - 5);
      ctx.lineTo(jointX + 3.5, jointY);
      ctx.lineTo(jointX, jointY + 5);
      ctx.lineTo(jointX - 3.5, jointY);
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
      const glow = ctx.createRadialGradient(cx, cy - 8, 0, cx, cy - 8, 92 * flicker);
      glow.addColorStop(0, 'rgba(' + palette.accentRgb + ', 0.40)');
      glow.addColorStop(0.5, 'rgba(' + palette.accentRgb + ', 0.16)');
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
