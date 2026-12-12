// Lantern light and darkness: a warm amber glow around the player, a
// radial darkness overlay that swallows the maze beyond it, and the
// teal exit beacon whose pillar stays faintly visible through the
// dark so the goal is always findable.
import { VIEW, lightRadiusPixels } from './game-state.js';

export function flickeringLightRadius(state) {
  const flicker = 1 + Math.sin(state.now * 9.3) * 0.018 + Math.sin(state.now * 23.7) * 0.012;
  return lightRadiusPixels(state) * flicker;
}

export function drawWarmLanternGlow(ctx, state) {
  const radius = flickeringLightRadius(state);
  const playerX = state.player.x * VIEW.tileSize - state.camera.x;
  const playerY = state.player.y * VIEW.tileSize - state.camera.y;
  const gradient = ctx.createRadialGradient(playerX, playerY, 0, playerX, playerY, radius * 1.25);
  gradient.addColorStop(0, 'rgba(255, 190, 92, 0.34)');
  gradient.addColorStop(0.45, 'rgba(255, 150, 55, 0.16)');
  gradient.addColorStop(1, 'rgba(255, 130, 40, 0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.playWidth, VIEW.height);
  ctx.restore();
}

export function drawLanternDarkness(ctx, state) {
  const radius = flickeringLightRadius(state);
  const playerX = state.player.x * VIEW.tileSize - state.camera.x;
  const playerY = state.player.y * VIEW.tileSize - state.camera.y;
  const gradient = ctx.createRadialGradient(playerX, playerY, radius * 0.32, playerX, playerY, radius * 2.35);
  // Ambient floor stays readable: max alpha 0.60 over brighter stone
  // keeps distant wall structure legible even shrunk to a contact
  // sheet, while the lantern pool still reads as the light source.
  gradient.addColorStop(0, 'rgba(3, 5, 16, 0)');
  gradient.addColorStop(0.42, 'rgba(3, 5, 16, 0.05)');
  gradient.addColorStop(0.72, 'rgba(3, 5, 16, 0.32)');
  gradient.addColorStop(1, 'rgba(2, 3, 12, 0.60)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.playWidth, VIEW.height);
}

// Drawn after the darkness: the beacon pillar and glow bleed through,
// and when the gate is off-screen a teal marker clings to the screen
// edge pointing the way.
export function drawExitBeacon(ctx, state) {
  const exit = state.maze.exit;
  const exitX = (exit.x + 0.5) * VIEW.tileSize - state.camera.x;
  const exitY = (exit.y + 0.5) * VIEW.tileSize - state.camera.y;
  const pulse = 0.75 + Math.sin(state.now * 2.6) * 0.25;
  const onScreen = exitX > -70 && exitX < VIEW.playWidth + 70 && exitY > -70 && exitY < VIEW.height + 70;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (onScreen) {
    const pillar = ctx.createLinearGradient(0, exitY - 340, 0, exitY + 30);
    pillar.addColorStop(0, 'rgba(45, 212, 191, 0)');
    pillar.addColorStop(1, 'rgba(45, 212, 191,' + (0.34 * pulse).toFixed(3) + ')');
    ctx.fillStyle = pillar;
    ctx.fillRect(exitX - 26, exitY - 340, 52, 370);

    const glow = ctx.createRadialGradient(exitX, exitY, 0, exitX, exitY, 150);
    glow.addColorStop(0, 'rgba(120, 255, 230,' + (0.5 * pulse).toFixed(3) + ')');
    glow.addColorStop(0.4, 'rgba(45, 212, 191, 0.22)');
    glow.addColorStop(1, 'rgba(45, 212, 191, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(exitX - 150, exitY - 150, 300, 300);
  } else {
    const edgeX = Math.max(42, Math.min(VIEW.playWidth - 42, exitX));
    const edgeY = Math.max(42, Math.min(VIEW.height - 42, exitY));
    const glow = ctx.createRadialGradient(edgeX, edgeY, 0, edgeX, edgeY, 86);
    glow.addColorStop(0, 'rgba(120, 255, 230,' + (0.55 * pulse).toFixed(3) + ')');
    glow.addColorStop(1, 'rgba(45, 212, 191, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(edgeX - 86, edgeY - 86, 172, 172);
  }
  ctx.restore();

  if (!onScreen) {
    const edgeX = Math.max(42, Math.min(VIEW.playWidth - 42, exitX));
    const edgeY = Math.max(42, Math.min(VIEW.height - 42, exitY));
    const angle = Math.atan2(exitY - edgeY, exitX - edgeX);
    ctx.save();
    ctx.translate(edgeX, edgeY);
    ctx.rotate(angle);
    ctx.fillStyle = '#2dd4bf';
    ctx.strokeStyle = 'rgba(4, 40, 36, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-8, -13);
    ctx.lineTo(-3, 0);
    ctx.lineTo(-8, 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

// A brief burning line from the player toward the gate when a compass
// pulse is spent.
export function drawCompassPulse(ctx, state) {
  if (state.now >= state.compassPulseUntil) return;
  const remaining = state.compassPulseUntil - state.now;
  const alpha = Math.min(1, remaining / 0.8);
  const playerX = state.player.x * VIEW.tileSize - state.camera.x;
  const playerY = state.player.y * VIEW.tileSize - state.camera.y;
  const exit = state.maze.exit;
  const exitX = (exit.x + 0.5) * VIEW.tileSize - state.camera.x;
  const exitY = (exit.y + 0.5) * VIEW.tileSize - state.camera.y;
  const angle = Math.atan2(exitY - playerY, exitX - playerX);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(45, 212, 191,' + (0.75 * alpha).toFixed(3) + ')';
  ctx.lineWidth = 5;
  ctx.setLineDash([16, 12]);
  ctx.lineDashOffset = -state.now * 90;
  ctx.beginPath();
  ctx.moveTo(playerX, playerY);
  ctx.lineTo(playerX + Math.cos(angle) * 300, playerY + Math.sin(angle) * 300);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.translate(playerX + Math.cos(angle) * 322, playerY + Math.sin(angle) * 322);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(94, 234, 212,' + alpha.toFixed(3) + ')';
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(-12, -16);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-12, 16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
