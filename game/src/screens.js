// Title, level-complete, and pause screens, drawn over the live
// maze so the lantern light and teal beacon stay visible behind them.
import { VIEW, formatRaceTime } from './game-state.js';
import { LEVEL_DEFINITIONS } from './level-definitions.js';

export function drawTitleScreen(ctx, state) {
  drawScreenVeil(ctx, 0.62);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#5eead4';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText('S I X   D E S C E N T S   ·   O N E   L A N T E R N', VIEW.width / 2, 92);

  ctx.fillStyle = '#ffd98a';
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.fillText('LANTERNDEEP', VIEW.width / 2, 168);

  ctx.fillStyle = '#e6e9ff';
  ctx.font = '600 25px system-ui, sans-serif';
  ctx.fillText('Carry your lantern through the stone dark to the teal gate —', VIEW.width / 2, 232);
  ctx.fillText('before the oil runs out.', VIEW.width / 2, 264);

  drawHowToPlayPanel(ctx, state);

  const button = { id: 'start', x: VIEW.width / 2 - 170, y: 566, width: 340, height: 64 };
  state.buttons = [button];
  drawScreenButton(ctx, state, button, 'BEGIN THE DESCENT');

  ctx.fillStyle = '#aeb8e8';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('or press ENTER', VIEW.width / 2, 662);
}

function drawHowToPlayPanel(ctx, state) {
  const panelX = VIEW.width / 2 - 430;
  const panelY = 300;
  const panelWidth = 860;
  const panelHeight = 238;
  ctx.fillStyle = 'rgba(13, 16, 38, 0.88)';
  ctx.fillRect(panelX, panelY, panelWidth, panelHeight);
  ctx.strokeStyle = 'rgba(255, 217, 138, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(panelX, panelY, panelWidth, panelHeight);

  const rows = [
    ['Move', 'WASD, arrows, or hold mouse · SHIFT hurries but burns oil'],
    ['Goal', 'Reach the glowing teal gate on every level'],
    ['Keys & doors', 'Brass keys open barred gates that block the route'],
    ['Wisps', 'A violet sting costs +10 seconds and splashes oil away'],
    ['Tools', 'SPACE chalk marks dead ends · C compass pulse points to the gate'],
    ['Oil', 'Empty oil dims and slows you — run goes on'],
  ];
  ctx.textBaseline = 'middle';
  rows.forEach((row, index) => {
    const rowY = panelY + 34 + index * 35;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd98a';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(row[0], panelX + 205, rowY);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#eef0ff';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(row[1], panelX + 228, rowY);
  });
}

export function drawLevelCompleteScreen(ctx, state) {
  drawScreenVeil(ctx, 0.58);
  const stats = state.lastStats;
  const panelX = VIEW.width / 2 - 340;
  const panelY = 96;
  const panelWidth = 680;
  const panelHeight = 528;
  ctx.fillStyle = 'rgba(13, 16, 38, 0.94)';
  ctx.fillRect(panelX, panelY, panelWidth, panelHeight);
  ctx.strokeStyle = 'rgba(94, 234, 212, 0.7)';
  ctx.lineWidth = 3;
  ctx.strokeRect(panelX, panelY, panelWidth, panelHeight);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5eead4';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(
    stats.isFinalLevel ? 'THE LAST GATE OPENS' : 'LEVEL ' + (stats.levelIndex + 1) + ' OF ' + LEVEL_DEFINITIONS.length + ' COMPLETE',
    VIEW.width / 2,
    panelY + 44
  );
  ctx.fillStyle = '#ffd98a';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillText(stats.isFinalLevel ? 'LANTERNDEEP CONQUERED' : stats.levelName, VIEW.width / 2, panelY + 98);

  const rows = [
    ['Time', formatRaceTime(stats.time)],
    ['Steps', String(stats.steps)],
    ['Oil remaining', stats.oilLeft + '%'],
    ['Chalk used', String(stats.chalkUsed)],
    ['Level score', String(stats.score)],
  ];
  if (stats.isFinalLevel) {
    rows.push(['Total time', formatRaceTime(state.totalTime)]);
    rows.push(['Total score', String(state.totalScore)]);
  }
  rows.forEach((row, index) => {
    const rowY = panelY + 168 + index * 42;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#aeb8e8';
    ctx.font = '700 23px system-ui, sans-serif';
    ctx.fillText(row[0], panelX + 90, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 27px ui-monospace, monospace';
    ctx.fillText(row[1], panelX + panelWidth - 90, rowY);
    if (index < rows.length - 1) {
      ctx.strokeStyle = 'rgba(143, 155, 214, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(panelX + 90, rowY + 21);
      ctx.lineTo(panelX + panelWidth - 90, rowY + 21);
      ctx.stroke();
    }
  });

  const button = {
    id: stats.isFinalLevel ? 'play-again' : 'next-level',
    x: VIEW.width / 2 - 180,
    y: panelY + panelHeight - 92,
    width: 360,
    height: 62,
  };
  state.buttons = [button];
  drawScreenButton(ctx, state, button, stats.isFinalLevel ? 'DESCEND AGAIN' : 'NEXT LEVEL →');

  ctx.textAlign = 'center';
  ctx.fillStyle = '#aeb8e8';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('or press ENTER', VIEW.width / 2, panelY + panelHeight - 14);
}

export function drawPauseOverlay(ctx, state) {
  drawScreenVeil(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd98a';
  ctx.font = '900 64px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 30);
  ctx.fillStyle = '#e6e9ff';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText('Press P to keep descending', VIEW.width / 2, VIEW.height / 2 + 30);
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
