// Parchment minimap with fog of war: only tiles the lantern has
// touched are inked in, so the map visibly fills as the player
// explores. Chalk marks, the player, and the gate are plotted on it.
import { tileKey } from './game-state.js';
import { drawShiftingStoneMapMarkers } from './shifting-stones.js';

export function drawParchmentMinimap(ctx, state, rect) {
  const maze = state.maze;
  drawParchmentSheet(ctx, state, rect);

  const innerX = rect.x + 12;
  const innerY = rect.y + 30;
  const innerWidth = rect.width - 24;
  const innerHeight = rect.height - 42;
  const cell = Math.min(innerWidth / maze.width, innerHeight / maze.height);
  const mapWidth = cell * maze.width;
  const mapHeight = cell * maze.height;
  const originX = innerX + (innerWidth - mapWidth) / 2;
  const originY = innerY + (innerHeight - mapHeight) / 2;

  // Unexplored parchment stays blank and darker than inked ground.
  ctx.fillStyle = '#cdb27e';
  ctx.fillRect(originX, originY, mapWidth, mapHeight);

  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      if (!state.explored.has(tileKey(x, y))) continue;
      ctx.fillStyle = maze.tiles[y][x] === 1 ? '#6b4a2f' : '#f6e8c2';
      ctx.fillRect(originX + x * cell, originY + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }

  for (const door of maze.doors) {
    if (!state.explored.has(tileKey(door.x, door.y))) continue;
    ctx.fillStyle = door.open ? '#a8c686' : '#c0392b';
    ctx.fillRect(originX + door.x * cell - 1, originY + door.y * cell - 1, cell + 2, cell + 2);
  }

  for (const mark of state.chalkMarks) {
    const parts = mark.split(',');
    const markX = Number(parts[0]);
    const markY = Number(parts[1]);
    const centreX = originX + (markX + 0.5) * cell;
    const centreY = originY + (markY + 0.5) * cell;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(centreX - cell * 0.34, centreY - cell * 0.34);
    ctx.lineTo(centreX + cell * 0.34, centreY + cell * 0.34);
    ctx.moveTo(centreX + cell * 0.34, centreY - cell * 0.34);
    ctx.lineTo(centreX - cell * 0.34, centreY + cell * 0.34);
    ctx.stroke();
  }

  drawShiftingStoneMapMarkers(ctx, state, originX, originY, cell, state.explored);
  drawPortalMarkers(ctx, state, originX, originY, cell);
  drawRelicMarkers(ctx, state, originX, originY, cell);
  drawGateMarker(ctx, state, originX, originY, cell);
  drawPlayerMarker(ctx, state, originX, originY, cell);

  ctx.strokeStyle = 'rgba(90, 62, 32, 0.75)';
  ctx.lineWidth = 2;
  ctx.strokeRect(originX, originY, mapWidth, mapHeight);
}

function drawParchmentSheet(ctx, state, rect) {
  ctx.fillStyle = '#e8d5a8';
  ctx.fillRect(rect.x, rect.y, rect.width, rect.height);
  ctx.strokeStyle = '#8a6a3b';
  ctx.lineWidth = 3;
  ctx.strokeRect(rect.x + 1.5, rect.y + 1.5, rect.width - 3, rect.height - 3);
  ctx.strokeStyle = 'rgba(138, 106, 59, 0.45)';
  ctx.lineWidth = 1;
  ctx.strokeRect(rect.x + 7, rect.y + 7, rect.width - 14, rect.height - 14);

  ctx.fillStyle = '#5a3e20';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const exploredPercent = Math.round(
    (state.explored.size / (state.maze.width * state.maze.height)) * 100
  );
  ctx.fillText('EXPLORED MAP', rect.x + 14, rect.y + 17);
  ctx.textAlign = 'right';
  ctx.fillText(exploredPercent + '%  ·  N ↑', rect.x + rect.width - 14, rect.y + 17);
}

// Portal rings are plotted whether explored or not — like the
// gate, their magic is meant to be findable — as magenta rings.
function drawPortalMarkers(ctx, state, originX, originY, cell) {
  for (const portal of state.maze.portals) {
    const centreX = originX + (portal.x + 0.5) * cell;
    const centreY = originY + (portal.y + 0.5) * cell;
    const radius = Math.max(5, cell * 0.6);
    ctx.fillStyle = '#d946ef';
    ctx.strokeStyle = '#701a75';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(centreX, centreY, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fdf4ff';
    ctx.beginPath();
    ctx.arc(centreX, centreY, radius * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Relics stay honest fog-of-war: a gold diamond is inked only
// once the lantern has actually touched its dead end.
function drawRelicMarkers(ctx, state, originX, originY, cell) {
  for (const relic of state.maze.relics) {
    if (relic.taken) continue;
    if (!state.explored.has(tileKey(relic.x, relic.y))) continue;
    const centreX = originX + (relic.x + 0.5) * cell;
    const centreY = originY + (relic.y + 0.5) * cell;
    const reach = Math.max(5.5, cell * 0.62);
    ctx.beginPath();
    ctx.moveTo(centreX, centreY - reach);
    ctx.lineTo(centreX + reach * 0.72, centreY);
    ctx.lineTo(centreX, centreY + reach);
    ctx.lineTo(centreX - reach * 0.72, centreY);
    ctx.closePath();
    ctx.fillStyle = '#eab308';
    ctx.fill();
    ctx.strokeStyle = '#713f12';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
}

function drawGateMarker(ctx, state, originX, originY, cell) {
  const exit = state.maze.exit;
  const explored = state.explored.has(tileKey(exit.x, exit.y));
  const centreX = originX + (exit.x + 0.5) * cell;
  const centreY = originY + (exit.y + 0.5) * cell;
  const radius = Math.max(5, cell * 0.62) * (1 + Math.sin(state.now * 3) * 0.12);
  ctx.save();
  ctx.globalAlpha = explored ? 1 : 0.45;
  ctx.fillStyle = '#0d9488';
  ctx.beginPath();
  ctx.arc(centreX, centreY, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#99f6e4';
  ctx.beginPath();
  ctx.arc(centreX, centreY, radius * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPlayerMarker(ctx, state, originX, originY, cell) {
  const centreX = originX + state.player.x * cell;
  const centreY = originY + state.player.y * cell;
  const radius = Math.max(5.5, cell * 0.66);
  ctx.fillStyle = '#f59e0b';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(centreX, centreY, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7c2d12';
  ctx.beginPath();
  ctx.arc(centreX, centreY, radius * 0.36, 0, Math.PI * 2);
  ctx.fill();
}
