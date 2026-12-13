// Lantern light and darkness: a warm amber glow around the player, a
// radial darkness overlay that swallows the maze beyond it, and the
// teal exit beacon whose pillar stays faintly visible through the
// dark so the goal is always findable.
import { VIEW, lightRadiusPixels } from './game-state.js';
import { biomePaletteForLevel } from './level-definitions.js';

export function flickeringLightRadius(state) {
  const flicker = 1 + Math.sin(state.now * 9.3) * 0.018 + Math.sin(state.now * 23.7) * 0.012;
  return lightRadiusPixels(state) * flicker;
}

export function drawWarmLanternGlow(ctx, state) {
  const palette = biomePaletteForLevel(state.levelIndex);
  const radius = flickeringLightRadius(state);
  const playerX = state.player.x * VIEW.tileSize - state.camera.x;
  const playerY = state.player.y * VIEW.tileSize - state.camera.y;
  const gradient = ctx.createRadialGradient(playerX, playerY, 0, playerX, playerY, radius * 1.25);
  gradient.addColorStop(0, 'rgba(' + palette.lanternRgb + ', 0.38)');
  gradient.addColorStop(0.45, 'rgba(' + palette.lanternRgb + ', 0.16)');
  gradient.addColorStop(1, 'rgba(' + palette.lanternRgb + ', 0)');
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
  const gradient = ctx.createRadialGradient(playerX, playerY, radius * 0.32, playerX, playerY, radius * 2.9);
  // Soft darkness: max alpha 0.32, so the connected masonry and
  // slab floors stay legible across the whole frame — the maze
  // structure is the picture — while the lantern pool still reads
  // as the warm light the bearer carries through it.
  gradient.addColorStop(0, 'rgba(3, 5, 16, 0)');
  gradient.addColorStop(0.42, 'rgba(3, 5, 16, 0.02)');
  gradient.addColorStop(0.72, 'rgba(3, 5, 16, 0.13)');
  gradient.addColorStop(1, 'rgba(2, 3, 12, 0.32)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.playWidth, VIEW.height);
}

// A warm vignette hugging the frame edges, tinted like lantern
// light on stone: it focuses the eye on the bearer and the gate
// without swallowing the maze structure at the corners.
export function drawWarmLanternVignette(ctx, state) {
  const playerX = state.player.x * VIEW.tileSize - state.camera.x;
  const playerY = state.player.y * VIEW.tileSize - state.camera.y;
  const gradient = ctx.createRadialGradient(
    playerX, playerY, VIEW.height * 0.42,
    playerX, playerY, VIEW.height * 0.95
  );
  gradient.addColorStop(0, 'rgba(64, 36, 8, 0)');
  gradient.addColorStop(0.75, 'rgba(64, 36, 8, 0.05)');
  gradient.addColorStop(1, 'rgba(43, 22, 5, 0.16)');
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

// Compass pulse: a real arc of light thrown from the lantern to the
// teal gate. A quadratic curve bows over the walls between player and
// gate (clamped to a long throw with an arrowhead when the gate is
// off-screen), drawn in three passes — wide halo, teal body, white
// core — with motes streaming along it toward the gate and rings
// blooming at both ends. Fades in fast, holds, then burns out.
export function drawCompassPulse(ctx, state) {
  if (state.now >= state.compassPulseUntil) return;
  const palette = biomePaletteForLevel(state.levelIndex);
  const remaining = state.compassPulseUntil - state.now;
  const elapsed = 2.6 - remaining;
  const fadeIn = Math.min(1, elapsed / 0.18);
  const fadeOut = Math.min(1, remaining / 0.7);
  const alpha = Math.min(fadeIn, fadeOut);

  const playerX = state.player.x * VIEW.tileSize - state.camera.x;
  const playerY = state.player.y * VIEW.tileSize - state.camera.y;
  const exit = state.maze.exit;
  const gateX = (exit.x + 0.5) * VIEW.tileSize - state.camera.x;
  const gateY = (exit.y + 0.5) * VIEW.tileSize - state.camera.y;
  const dx = gateX - playerX;
  const dy = gateY - playerY;
  const gateDistance = Math.hypot(dx, dy) || 1;
  const gateOnScreen =
    gateX > 30 && gateX < VIEW.playWidth - 30 && gateY > 30 && gateY < VIEW.height - 30;
  // The arc lands on the gate when it is visible; otherwise it throws
  // 540px toward it and ends in an arrowhead.
  const throwLength = gateOnScreen ? gateDistance : Math.min(gateDistance, 540);
  const endX = playerX + (dx / gateDistance) * throwLength;
  const endY = playerY + (dy / gateDistance) * throwLength;
  // Control point bowed perpendicular to the throw, arcing upward.
  const bow = Math.min(190, throwLength * 0.30);
  const perpX = -dy / gateDistance;
  const perpY = dx / gateDistance;
  const bowSign = perpY < 0 ? 1 : -1;
  const ctrlX = (playerX + endX) / 2 + perpX * bow * bowSign;
  const ctrlY = (playerY + endY) / 2 + perpY * bow * bowSign - bow * 0.35;

  const pointAt = (t) => {
    const u = 1 - t;
    return {
      x: u * u * playerX + 2 * u * t * ctrlX + t * t * endX,
      y: u * u * playerY + 2 * u * t * ctrlY + t * t * endY,
    };
  };

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';

  // Halo, body, core.
  const passes = [
    { width: 17, color: 'rgba(' + palette.gateRgb + ',' + (0.20 * alpha).toFixed(3) + ')' },
    { width: 7.5, color: 'rgba(' + palette.gateRgb + ',' + (0.72 * alpha).toFixed(3) + ')' },
    { width: 2.8, color: 'rgba(236, 253, 245,' + (0.95 * alpha).toFixed(3) + ')' },
  ];
  for (const pass of passes) {
    ctx.strokeStyle = pass.color;
    ctx.lineWidth = pass.width;
    ctx.beginPath();
    ctx.moveTo(playerX, playerY);
    ctx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
    ctx.stroke();
  }

  // Motes streaming along the arc toward the gate.
  for (let i = 0; i < 9; i++) {
    const t = (state.now * 0.55 + i / 9) % 1;
    const point = pointAt(t);
    const moteAlpha = Math.sin(t * Math.PI) * alpha;
    ctx.fillStyle = 'rgba(153, 246, 228,' + (0.9 * moteAlpha).toFixed(3) + ')';
    ctx.beginPath();
    ctx.arc(point.x, point.y, 3.4 + Math.sin(t * Math.PI) * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Blooming ring at the lantern where the pulse was spent.
  const ringT = Math.min(1, elapsed / 0.9);
  ctx.strokeStyle = 'rgba(' + palette.gateRgb + ',' + (0.65 * alpha * (1 - ringT * 0.6)).toFixed(3) + ')';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(playerX, playerY, 26 + ringT * 54, 0, Math.PI * 2);
  ctx.stroke();

  if (gateOnScreen) {
    // Ring + glow crown on the gate itself.
    const crown = 34 + Math.sin(state.now * 7) * 5;
    ctx.strokeStyle = 'rgba(153, 246, 228,' + (0.9 * alpha).toFixed(3) + ')';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(gateX, gateY, crown, 0, Math.PI * 2);
    ctx.stroke();
    const glow = ctx.createRadialGradient(gateX, gateY, 0, gateX, gateY, 96);
    glow.addColorStop(0, 'rgba(' + palette.gateRgb + ',' + (0.5 * alpha).toFixed(3) + ')');
    glow.addColorStop(1, 'rgba(' + palette.gateRgb + ', 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(gateX - 96, gateY - 96, 192, 192);
  } else {
    // Arrowhead at the end of the throw, aligned to the curve tangent.
    const nearEnd = pointAt(0.96);
    const tangent = Math.atan2(endY - nearEnd.y, endX - nearEnd.x);
    ctx.translate(endX, endY);
    ctx.rotate(tangent);
    ctx.fillStyle = 'rgba(94, 234, 212,' + alpha.toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(30, 0);
    ctx.lineTo(-14, -18);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-14, 18);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
