// Title, level-complete, and pause screens, drawn over the live
// maze so the lantern light and teal beacon stay visible behind them.
import { VIEW, buildRunSummary, formatRaceTime } from './game-state.js';
import { LEVEL_DEFINITIONS } from './level-definitions.js';

export function drawTitleScreen(ctx, state) {
  drawScreenVeil(ctx, 0.62);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const centreX = VIEW.playWidth / 2;
  ctx.fillStyle = '#5eead4';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText('S I X   D E S C E N T S   ·   O N E   L A N T E R N', centreX, 92);

  ctx.fillStyle = '#ffd98a';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillText('LANTERNDEEP', centreX, 168);

  ctx.fillStyle = '#e6e9ff';
  ctx.font = '600 25px system-ui, sans-serif';
  ctx.fillText('Carry your lantern through the stone dark to the teal gate —', centreX, 232);
  ctx.fillText('before the oil runs out.', centreX, 264);

  drawHowToPlayPanel(ctx, state);

  const button = { id: 'start', x: centreX - 170, y: 558, width: 340, height: 62 };
  state.buttons = [button];
  drawScreenButton(ctx, state, button, 'BEGIN THE DESCENT');

  ctx.fillStyle = 'rgba(10, 12, 30, 0.82)';
  ctx.fillRect(centreX - 92, 630, 184, 32);
  ctx.fillStyle = '#dbe2ff';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('or press ENTER', centreX, 646);
}

function drawHowToPlayPanel(ctx, state) {
  // Centred in the gameplay viewport only: the panel ends well clear
  // of the HUD panel instead of sliding underneath it.
  const panelWidth = 780;
  const panelX = (VIEW.playWidth - panelWidth) / 2;
  const panelY = 284;
  const panelHeight = 262;
  ctx.fillStyle = 'rgba(13, 16, 38, 0.88)';
  ctx.fillRect(panelX, panelY, panelWidth, panelHeight);
  ctx.strokeStyle = 'rgba(255, 217, 138, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(panelX, panelY, panelWidth, panelHeight);

  const rows = [
    ['Move', 'WASD, arrows, or mouse · SHIFT hurries, burns oil'],
    ['Goal', 'Reach the glowing teal gate on every level'],
    ['Keys & doors', 'Brass keys open barred gates blocking the route'],
    ['Wisps', 'A violet sting costs +10s and splashes oil away'],
    ['Tools', 'SPACE chalk · C compass arc to the gate'],
    ['Rune portals', 'Magenta rings fold the dark — step in, step out far away'],
    ['Sunken relics', 'Gold diamonds in dead ends: bonus oil, better rank'],
    ['Shifting stones', 'Cracked amber walls grind open — timed shortcuts'],
    ['Oil', 'Empty oil dims and slows you — the run goes on'],
  ];
  ctx.textBaseline = 'middle';
  rows.forEach((row, index) => {
    const rowY = panelY + 24 + index * 27;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd98a';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(row[0], panelX + 190, rowY);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#eef0ff';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(row[1], panelX + 214, rowY);
  });
}

export function drawLevelCompleteScreen(ctx, state) {
  drawScreenVeil(ctx, 0.58);
  const stats = state.lastStats;
  if (stats.isFinalLevel) {
    drawRunSummaryScreen(ctx, state, stats);
    return;
  }
  const panelWidth = 680;
  const panelX = (VIEW.playWidth - panelWidth) / 2;
  const panelY = 72;
  const panelHeight = 576;
  drawSummaryPanel(ctx, panelX, panelY, panelWidth, panelHeight);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5eead4';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(
    'LEVEL ' + (stats.levelIndex + 1) + ' OF ' + LEVEL_DEFINITIONS.length + ' COMPLETE',
    VIEW.playWidth / 2,
    panelY + 44
  );
  ctx.fillStyle = '#ffd98a';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(stats.levelName, VIEW.playWidth / 2, panelY + 98);

  const rows = [
    ['Time', formatRaceTime(stats.time)],
    ['Steps', String(stats.steps)],
    ['Oil remaining', stats.oilLeft + '%'],
    ['Chalk used', String(stats.chalkUsed)],
    ['Sunken relics', stats.relics + ' / 3'],
    ['Level score', String(stats.score)],
  ];
  drawStatRows(ctx, rows, panelX, panelY + 162, panelWidth);

  const button = {
    id: 'next-level',
    x: VIEW.playWidth / 2 - 180,
    y: panelY + panelHeight - 92,
    width: 360,
    height: 62,
  };
  state.buttons = [button];
  drawScreenButton(ctx, state, button, 'NEXT LEVEL →');
  drawEnterHint(ctx, panelY + panelHeight - 14);
}

// Victory: the whole run on one screen — total time, total steps,
// average oil kept across the six descents, total score, and a big
// letter rank. Play Again (click or Enter) resets the run.
function drawRunSummaryScreen(ctx, state, stats) {
  const summary = buildRunSummary(state);
  const panelWidth = 720;
  const panelX = (VIEW.playWidth - panelWidth) / 2;
  const panelY = 64;
  const panelHeight = 592;
  drawSummaryPanel(ctx, panelX, panelY, panelWidth, panelHeight);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5eead4';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText('THE LAST GATE OPENS · RUN COMPLETE', VIEW.playWidth / 2, panelY + 42);
  ctx.fillStyle = '#ffd98a';
  ctx.font = '900 45px system-ui, sans-serif';
  ctx.fillText('LANTERNDEEP CONQUERED', VIEW.playWidth / 2, panelY + 96);

  drawRankBadge(ctx, summary.rank, VIEW.playWidth / 2, panelY + 212);

  const rows = [
    ['Total time', formatRaceTime(summary.totalTime)],
    ['Total steps', String(summary.totalSteps)],
    ['Average oil remaining', summary.averageOil + '%'],
    ['Sunken relics recovered', summary.totalRelics + ' / 18'],
    ['Total score', String(summary.totalScore)],
  ];
  drawStatRows(ctx, rows, panelX, panelY + 286, panelWidth);

  const button = {
    id: 'play-again',
    x: VIEW.playWidth / 2 - 180,
    y: panelY + panelHeight - 94,
    width: 360,
    height: 62,
  };
  state.buttons = [button];
  drawScreenButton(ctx, state, button, 'PLAY AGAIN');
  drawEnterHint(ctx, panelY + panelHeight - 16);
}

function drawRankBadge(ctx, rank, centreX, centreY) {
  const rankColors = { S: '#fbbf24', A: '#2dd4bf', B: '#38bdf8', C: '#a78bfa' };
  const color = rankColors[rank] || '#fbbf24';
  const glow = ctx.createRadialGradient(centreX, centreY, 0, centreX, centreY, 96);
  glow.addColorStop(0, 'rgba(251, 191, 36, 0.30)');
  glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = glow;
  ctx.fillRect(centreX - 96, centreY - 96, 192, 192);
  ctx.restore();

  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(centreX, centreY, 58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(centreX, centreY, 49, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.font = '900 74px system-ui, sans-serif';
  ctx.fillText(rank, centreX, centreY + 4);
  // The label crowns the badge from above, clear of the title
  // overhead and the stats table below.
  ctx.fillStyle = '#aeb8e8';
  ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('R U N   R A N K', centreX, centreY - 80);
}

function drawSummaryPanel(ctx, panelX, panelY, panelWidth, panelHeight) {
  ctx.fillStyle = 'rgba(13, 16, 38, 0.94)';
  ctx.fillRect(panelX, panelY, panelWidth, panelHeight);
  ctx.strokeStyle = 'rgba(94, 234, 212, 0.7)';
  ctx.lineWidth = 3;
  ctx.strokeRect(panelX, panelY, panelWidth, panelHeight);
}

function drawStatRows(ctx, rows, panelX, firstRowY, panelWidth) {
  rows.forEach((row, index) => {
    const rowY = firstRowY + index * 46;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#aeb8e8';
    ctx.font = '700 23px system-ui, sans-serif';
    ctx.fillText(row[0], panelX + 90, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px ui-monospace, monospace';
    ctx.fillText(row[1], panelX + panelWidth - 90, rowY);
    if (index < rows.length - 1) {
      ctx.strokeStyle = 'rgba(143, 155, 214, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(panelX + 90, rowY + 23);
      ctx.lineTo(panelX + panelWidth - 90, rowY + 23);
      ctx.stroke();
    }
  });
}

function drawEnterHint(ctx, y) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#aeb8e8';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('or press ENTER', VIEW.playWidth / 2, y);
}

export function drawPauseOverlay(ctx, state) {
  drawScreenVeil(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd98a';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.playWidth / 2, VIEW.height / 2 - 30);
  ctx.fillStyle = '#e6e9ff';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText('Press P to keep descending', VIEW.playWidth / 2, VIEW.height / 2 + 30);
  state.buttons = [];
}

function drawScreenVeil(ctx, alpha) {
  const gradient = ctx.createRadialGradient(
    VIEW.width / 2, VIEW.height / 2, 120,
    VIEW.width / 2, VIEW.height / 2, 760
  );
  gradient.addColorStop(0, 'rgba(5, 7, 20,' + (alpha * 0.72).toFixed(3) + ')');
  gradient.addColorStop(1, 'rgba(3, 4, 14,' + alpha.toFixed(3) + ')');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawScreenButton(ctx, state, button, label) {
  const hovered =
    state.mouseX >= button.x &&
    state.mouseX <= button.x + button.width &&
    state.mouseY >= button.y &&
    state.mouseY <= button.y + button.height;
  const gradient = ctx.createLinearGradient(0, button.y, 0, button.y + button.height);
  gradient.addColorStop(0, hovered ? '#fbbf24' : '#d97706');
  gradient.addColorStop(1, hovered ? '#d97706' : '#92400e');
  ctx.fillStyle = gradient;
  ctx.fillRect(button.x, button.y, button.width, button.height);
  ctx.strokeStyle = '#ffe9b0';
  ctx.lineWidth = 3;
  ctx.strokeRect(button.x, button.y, button.width, button.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#2a1602';
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillText(label, button.x + button.width / 2, button.y + button.height / 2 + 1);
}
