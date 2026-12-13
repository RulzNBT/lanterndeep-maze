// Paired rune portals: magenta rings carved into corridor floors
// from the second descent on. Stepping into one ring folds the dark
// and sets the lantern-bearer down at its twin, far across the
// maze — an optional shortcut that changes the route, never a
// requirement: every level stays solvable on foot alone, and the
// rings never sit on the start, gate, keys, doors, bottles, or
// wisp spawns. A short cooldown after each crossing stops the
// player bouncing straight back through.
import { VIEW, showMessage, spawnParticleBurst } from './game-state.js';
import { computeTileDistances } from './maze-generator.js';

const PORTAL_TRIGGER_RADIUS = 0.42;
const PORTAL_COOLDOWN_SECONDS = 1.4;

// Place this level's portal pairs on corridor tiles (never dead
// ends) that sit far apart in walking distance, so a crossing is a
// genuine shortcut. Deterministic: the caller passes the level's
// seeded rng and the set of already-reserved tiles.
export function placePairedRunePortals(maze, level, taken, rng) {
  const pairCount = level.portalPairs || 0;
  if (pairCount === 0) return [];
  const candidates = corridorCandidates(maze, taken);
  const shuffled = rng.shuffle(candidates);
  const portals = [];
  for (let pair = 0; pair < pairCount; pair++) {
    const first = pickFirstPortalTile(shuffled, portals, maze);
    if (!first) break;
    const second = pickTwinPortalTile(shuffled, portals, maze, first);
    if (!second) break;
    portals.push(
      { x: first.x, y: first.y, pair, twinIndex: portals.length + 1, phase: rng.range(0, Math.PI * 2) },
      { x: second.x, y: second.y, pair, twinIndex: portals.length, phase: rng.range(0, Math.PI * 2) }
    );
    taken.add(first.x + ',' + first.y);
    taken.add(second.x + ',' + second.y);
  }
  return portals;
}

function corridorCandidates(maze, taken) {
  const candidates = [];
  for (let y = 1; y < maze.height - 1; y++) {
    for (let x = 1; x < maze.width - 1; x++) {
      if (maze.tiles[y][x] !== 0) continue;
      if (taken.has(x + ',' + y)) continue;
      if (openNeighbourCount(maze, x, y) < 2) continue;
      // Keep clear of the start and the gate so a ring never hands
      // over the exit or ambushes the first step.
      if (Math.abs(x - maze.start.x) + Math.abs(y - maze.start.y) < 3) continue;
      if (Math.abs(x - maze.exit.x) + Math.abs(y - maze.exit.y) < 3) continue;
      candidates.push({ x, y });
    }
  }
  return candidates;
}

function openNeighbourCount(maze, x, y) {
  let count = 0;
  if (maze.tiles[y][x + 1] === 0) count++;
  if (maze.tiles[y][x - 1] === 0) count++;
  if (maze.tiles[y + 1][x] === 0) count++;
  if (maze.tiles[y - 1][x] === 0) count++;
  return count;
}

function spacedFromPlacedPortals(tile, portals, minSpacing) {
  return portals.every(
    (portal) => Math.abs(portal.x - tile.x) + Math.abs(portal.y - tile.y) >= minSpacing
  );
}

// The near ring sits in the first half of the walk from the start,
// where a tired player can actually find and use it.
function pickFirstPortalTile(shuffled, portals, maze) {
  const fromStart = computeTileDistances(maze.tiles, maze.width, maze.height, maze.start, null);
  const nearBand = shuffled.filter((tile) => {
    const distance = fromStart[tile.y][tile.x];
    return (
      distance >= maze.maxDistance * 0.15 &&
      distance <= maze.maxDistance * 0.6 &&
      spacedFromPlacedPortals(tile, portals, 6)
    );
  });
  if (nearBand.length > 0) return nearBand[0];
  return shuffled.find((tile) => spacedFromPlacedPortals(tile, portals, 6)) || null;
}

// The twin is the reachable corridor tile farthest in walking
// distance from the first ring, with a minimum separation so the
// shortcut always means something.
function pickTwinPortalTile(shuffled, portals, maze, first) {
  const fromFirst = computeTileDistances(maze.tiles, maze.width, maze.height, first, null);
  const minSeparation = Math.max(12, Math.floor(maze.maxDistance * 0.4));
  let best = null;
  let bestDistance = -1;
  for (const tile of shuffled) {
    if (tile.x === first.x && tile.y === first.y) continue;
    // Far in walking distance and far on the map: two rings a
    // corridor apart would read as one, however long the walk is.
    if (Math.abs(tile.x - first.x) + Math.abs(tile.y - first.y) < 7) continue;
    if (!spacedFromPlacedPortals(tile, portals, 6)) continue;
    const distance = fromFirst[tile.y][tile.x];
    if (distance < minSeparation) continue;
    if (distance > bestDistance) {
      bestDistance = distance;
      best = tile;
    }
  }
  return best;
}

// Stepping into a ring: burst of violet sparks at both ends, a
// warped chime, and the player reappears at the twin with still
// feet and a cooldown before either ring will take them again.
export function updateRunePortalTravel(state, sound) {
  if (state.now < state.portalCooldownUntil) return;
  const player = state.player;
  for (const portal of state.maze.portals) {
    const distance = Math.hypot(player.x - (portal.x + 0.5), player.y - (portal.y + 0.5));
    if (distance > PORTAL_TRIGGER_RADIUS) continue;
    const twin = state.maze.portals[portal.twinIndex];
    spawnParticleBurst(state, portal.x + 0.5, portal.y + 0.5, 'rgba(232, 121, 249, 0.95)', 30, 2.8);
    player.x = twin.x + 0.5;
    player.y = twin.y + 0.5;
    player.vx = 0;
    player.vy = 0;
    state.portalCooldownUntil = state.now + PORTAL_COOLDOWN_SECONDS;
    spawnParticleBurst(state, twin.x + 0.5, twin.y + 0.5, 'rgba(192, 132, 252, 0.95)', 30, 2.8);
    sound.playPortalWarp();
    showMessage(state, 'The rune ring folds the dark — you step out elsewhere.', 2.2);
    return;
  }
}

// The rings themselves: a slowly turning circle of rune glyphs
// around a violet pool, drawn on the floor under everything else.
export function drawRunePortalRings(ctx, state, camera) {
  for (const portal of state.maze.portals) {
    const centreX = (portal.x + 0.5) * VIEW.tileSize - camera.x;
    const centreY = (portal.y + 0.5) * VIEW.tileSize - camera.y;
    if (centreX < -70 || centreX > VIEW.playWidth + 70) continue;
    if (centreY < -70 || centreY > VIEW.height + 70) continue;
    const pulse = 0.85 + Math.sin(state.now * 2.8 + portal.phase) * 0.15;

    // Swirling violet pool inside the ring.
    const pool = ctx.createRadialGradient(centreX, centreY, 2, centreX, centreY, 19);
    pool.addColorStop(0, 'rgba(250, 208, 255, 0.78)');
    pool.addColorStop(0.35, 'rgba(217, 70, 239, 0.62)');
    pool.addColorStop(0.75, 'rgba(124, 58, 237, 0.38)');
    pool.addColorStop(1, 'rgba(76, 29, 149, 0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(centreX, centreY, 20 * pulse, 16 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark rim so the ring reads against bright wall tops too.
    // A slim double ring — dark rim, magenta thread, pale inner
    // line — elegant enough to sit inside the masonry picture
    // without shouting over it.
    ctx.strokeStyle = 'rgba(46, 16, 101, 0.85)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(centreX, centreY, 20, 16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(centreX, centreY, 20, 16, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(245, 208, 254, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(centreX, centreY, 15.5, 12, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Rune glyphs riding the ring, turning slowly; each twin pair
    // shares a glyph count so the pairing can be read at a glance.
    const glyphCount = portal.pair === 0 ? 8 : 6;
    const turn = state.now * 0.45 + portal.phase;
    ctx.fillStyle = '#fdf4ff';
    ctx.strokeStyle = '#fdf4ff';
    for (let i = 0; i < glyphCount; i++) {
      const angle = turn + (i / glyphCount) * Math.PI * 2;
      const glyphX = centreX + Math.cos(angle) * 20;
      const glyphY = centreY + Math.sin(angle) * 16;
      drawRuneGlyph(ctx, glyphX, glyphY, angle + Math.PI / 2, i % 3);
    }

    // Sparks spiralling up out of the pool.
    ctx.fillStyle = 'rgba(240, 171, 252, 0.95)';
    for (let i = 0; i < 6; i++) {
      const cycle = (state.now * 0.7 + i / 6 + portal.phase) % 1;
      const angle = turn * 2 + i * 1.05;
      const sparkX = centreX + Math.cos(angle) * 11 * (1 - cycle * 0.5);
      const sparkY = centreY - cycle * 30;
      ctx.globalAlpha = 1 - cycle;
      ctx.beginPath();
      ctx.arc(sparkX, sparkY, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function drawRuneGlyph(ctx, x, y, angle, kind) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(0.78, 0.78);
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (kind === 0) {
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 6);
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, -1);
    ctx.moveTo(0, 0);
    ctx.lineTo(4.5, 5);
  } else if (kind === 1) {
    ctx.moveTo(-4, 5);
    ctx.lineTo(0, -6);
    ctx.lineTo(4, 5);
    ctx.moveTo(-2.4, 0);
    ctx.lineTo(2.4, 0);
  } else {
    ctx.moveTo(0, -6);
    ctx.lineTo(4.5, 0);
    ctx.lineTo(0, 6);
    ctx.lineTo(-4.5, 0);
    ctx.closePath();
  }
  ctx.stroke();
  ctx.restore();
  ctx.lineCap = 'butt';
}

// Drawn after the darkness, like the gate beacon: a magenta bloom
// so a ring is findable through the dark from across the frame.
export function drawRunePortalGlowThroughDarkness(ctx, state, camera) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const portal of state.maze.portals) {
    const centreX = (portal.x + 0.5) * VIEW.tileSize - camera.x;
    const centreY = (portal.y + 0.5) * VIEW.tileSize - camera.y;
    if (centreX < -110 || centreX > VIEW.playWidth + 110) continue;
    if (centreY < -110 || centreY > VIEW.height + 110) continue;
    const pulse = 0.8 + Math.sin(state.now * 2.8 + portal.phase) * 0.2;
    const glow = ctx.createRadialGradient(centreX, centreY, 0, centreX, centreY, 58);
    glow.addColorStop(0, 'rgba(232, 121, 249,' + (0.20 * pulse).toFixed(3) + ')');
    glow.addColorStop(0.45, 'rgba(168, 85, 247, 0.08)');
    glow.addColorStop(1, 'rgba(147, 51, 234, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(centreX - 58, centreY - 58, 116, 116);
    // Bright core ring re-struck over the darkness.
    ctx.strokeStyle = 'rgba(245, 208, 254, 0.6)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(centreX, centreY, 20, 16, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
