// Sunken relics: three gold diamonds sunk into the dead ends of
// every level, waiting for the player who explores instead of
// beelining. Each one is optional — taking it pours bonus oil into
// the lantern and is recorded on the HUD, the level summary, and
// the final run rank — so a wrong turn can pay for itself.
import { VIEW, showMessage, spawnParticleBurst } from './game-state.js';

export const RELICS_PER_LEVEL = 3;
export const RELIC_OIL_BONUS = 16;

// Place the relics in reachable dead ends (one open neighbour),
// spread apart and away from the start, never on a reserved tile.
// Deterministic: the caller passes the level's seeded rng.
export function placeSunkenRelicsInDeadEnds(maze, taken, rng) {
  const deadEnds = [];
  const corridors = [];
  for (let y = 1; y < maze.height - 1; y++) {
    for (let x = 1; x < maze.width - 1; x++) {
      if (maze.tiles[y][x] !== 0) continue;
      if (taken.has(x + ',' + y)) continue;
      if (Math.abs(x - maze.start.x) + Math.abs(y - maze.start.y) < 4) continue;
      const neighbours = openNeighbourCount(maze, x, y);
      if (neighbours === 1) deadEnds.push({ x, y });
      else if (neighbours >= 2) corridors.push({ x, y });
    }
  }
  const shuffledDeadEnds = rng.shuffle(deadEnds);
  const placed = [];
  for (const minSpacing of [6, 4, 2, 0]) {
    for (const tile of shuffledDeadEnds) {
      if (placed.length >= RELICS_PER_LEVEL) break;
      if (placed.some((relic) => relic.x === tile.x && relic.y === tile.y)) continue;
      const tooClose = placed.some(
        (relic) => Math.abs(relic.x - tile.x) + Math.abs(relic.y - tile.y) < minSpacing
      );
      if (tooClose) continue;
      placed.push(tile);
    }
    if (placed.length >= RELICS_PER_LEVEL) break;
  }
  // Fallback only if a maze somehow runs short of dead ends: the
  // relic still lands on reachable floor rather than vanishing.
  if (placed.length < RELICS_PER_LEVEL) {
    for (const tile of rng.shuffle(corridors)) {
      if (placed.length >= RELICS_PER_LEVEL) break;
      placed.push(tile);
    }
  }
  return placed.map((tile) => {
    taken.add(tile.x + ',' + tile.y);
    return { x: tile.x, y: tile.y, taken: false, phase: rng.range(0, Math.PI * 2) };
  });
}

function openNeighbourCount(maze, x, y) {
  let count = 0;
  if (maze.tiles[y][x + 1] === 0) count++;
  if (maze.tiles[y][x - 1] === 0) count++;
  if (maze.tiles[y + 1][x] === 0) count++;
  if (maze.tiles[y - 1][x] === 0) count++;
  return count;
}

// Walking over a relic: bonus oil, a gold burst, and the count
// climbs on the HUD and into the run totals.
export function checkSunkenRelicPickups(state, sound) {
  const player = state.player;
  for (const relic of state.maze.relics) {
    if (relic.taken) continue;
    if (Math.hypot(player.x - (relic.x + 0.5), player.y - (relic.y + 0.5)) >= 0.58) continue;
    relic.taken = true;
    state.relicsCollected++;
    state.oil = Math.min(100, state.oil + RELIC_OIL_BONUS);
    state.oilEmptyWarned = false;
    sound.playRelicChime();
    spawnParticleBurst(state, relic.x + 0.5, relic.y + 0.5, 'rgba(253, 224, 71, 0.95)', 26, 2.6);
    showMessage(
      state,
      'Sunken relic recovered (' + state.relicsCollected + '/' + RELICS_PER_LEVEL + ') — oil +' + RELIC_OIL_BONUS + '.',
      2.4
    );
  }
}

// A faceted gold diamond on a dark plinth, glinting — deliberately
// unlike the brass key's ring-and-teeth and the oil flask's round
// amber body, so all three pickups read apart at thumbnail size.
export function drawSunkenRelics(ctx, state, camera) {
  const size = VIEW.tileSize;
  for (const relic of state.maze.relics) {
    if (relic.taken) continue;
    const centreX = (relic.x + 0.5) * size - camera.x;
    const centreY = (relic.y + 0.5) * size - camera.y;
    if (centreX < -60 || centreX > VIEW.playWidth + 60) continue;
    if (centreY < -60 || centreY > VIEW.height + 60) continue;
    const bob = Math.sin(state.now * 2.4 + relic.phase) * 3.5;
    const gemY = centreY - 4 + bob;

    const glow = ctx.createRadialGradient(centreX, gemY, 0, centreX, gemY, 46);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
    glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = glow;
    ctx.fillRect(centreX - 46, gemY - 46, 92, 92);
    ctx.restore();

    // Stone plinth the relic is sunk into.
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.ellipse(centreX, centreY + 20, 20, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(centreX, centreY + 20, 20, 7, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Faceted diamond: bright crown, deep gold pavilion.
    ctx.beginPath();
    ctx.moveTo(centreX, gemY - 22);
    ctx.lineTo(centreX + 15, gemY - 4);
    ctx.lineTo(centreX, gemY + 20);
    ctx.lineTo(centreX - 15, gemY - 4);
    ctx.closePath();
    const gemGradient = ctx.createLinearGradient(centreX - 15, gemY - 22, centreX + 15, gemY + 20);
    gemGradient.addColorStop(0, '#fef9c3');
    gemGradient.addColorStop(0.45, '#facc15');
    gemGradient.addColorStop(1, '#b45309');
    ctx.fillStyle = gemGradient;
    ctx.fill();
    ctx.strokeStyle = '#713f12';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Facet lines.
    ctx.strokeStyle = 'rgba(113, 63, 18, 0.75)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(centreX - 15, gemY - 4);
    ctx.lineTo(centreX + 15, gemY - 4);
    ctx.moveTo(centreX, gemY - 22);
    ctx.lineTo(centreX, gemY + 20);
    ctx.moveTo(centreX - 15, gemY - 4);
    ctx.lineTo(centreX, gemY + 20);
    ctx.moveTo(centreX + 15, gemY - 4);
    ctx.lineTo(centreX, gemY + 20);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.moveTo(centreX - 7, gemY - 13);
    ctx.lineTo(centreX - 2, gemY - 16);
    ctx.lineTo(centreX - 3, gemY - 7);
    ctx.closePath();
    ctx.fill();

    // Four-point glint that flashes as the gem turns in the light.
    const glint = Math.max(0, Math.sin(state.now * 3.4 + relic.phase * 2));
    if (glint > 0.55) {
      const reach = 10 + glint * 12;
      const glintX = centreX + 9;
      const glintY = gemY - 12;
      ctx.strokeStyle = 'rgba(255, 255, 255,' + (glint * 0.95).toFixed(2) + ')';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(glintX - reach, glintY);
      ctx.lineTo(glintX + reach, glintY);
      ctx.moveTo(glintX, glintY - reach);
      ctx.lineTo(glintX, glintY + reach);
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
  }
}
