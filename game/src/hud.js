// Side panel HUD: level, race timer, steps, oil meter, and the
// key / chalk / compass counts, all drawn big enough to read when
// the frame is shrunk to a thumbnail.
import { VIEW, formatRaceTime } from './game-state.js';
import { LEVEL_DEFINITIONS, biomePaletteForLevel } from './level-definitions.js';
import { RELICS_PER_LEVEL } from './sunken-relics.js';
import { lanternBuildSummary } from './lantern-upgrades.js';

export function drawHeadsUpDisplay(ctx, state) {
  const panelX = VIEW.panelX;
  const panelGradient = ctx.createLinearGradient(panelX, 0, VIEW.width, 0);
  panelGradient.addColorStop(0, '#171b33');
  panelGradient.addColorStop(1, '#101327');
  ctx.fillStyle = panelGradient;
  ctx.fillRect(panelX, 0, VIEW.panelWidth, VIEW.height);
  const palette = biomePaletteForLevel(state.levelIndex);
  ctx.fillStyle = 'rgba(' + palette.accentRgb + ', 0.65)';
  ctx.fillRect(panelX, 0, 3, VIEW.height);

  const centreX = panelX + VIEW.panelWidth / 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd98a';
  ctx.font = '800 25px system-ui, sans-serif';
  ctx.fillText('LANTERNDEEP', centreX - 12, 30);
  drawMuteIcon(ctx, state, VIEW.width - 34, 30);

  drawLevelAndTimer(ctx, state, centreX);
  drawOilMeter(ctx, state, panelX);
  drawToolCounts(ctx, state, panelX);
  drawLanternBuild(ctx, state, centreX);
  drawControlHints(ctx, centreX);
}

function drawLevelAndTimer(ctx, state, centreX) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#aeb8e8';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(
    'LEVEL ' + (state.levelIndex + 1) + ' / ' + LEVEL_DEFINITIONS.length,
    centreX,
    338
  );
  ctx.fillStyle = '#f3f0ff';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(state.level.name, centreX, 364);

  ctx.fillStyle = '#8f9bd6';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('TIME', centreX - 68, 398);
  ctx.fillText('STEPS', centreX + 82, 398);

  // 32px monospace keeps mm:ss.d (~134px wide) inside the 300px
  // panel with a clear margin from the left border.
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 32px ui-monospace, monospace';
  ctx.fillText(formatRaceTime(state.timer), centreX - 68, 430);
  ctx.fillText(String(state.steps), centreX + 82, 430);
}

function drawOilMeter(ctx, state, panelX) {
  const barX = panelX + 20;
  const barY = 478;
  const barWidth = VIEW.panelWidth - 40;
  const barHeight = 24;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd98a';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillText('LANTERN OIL', barX, 462);
  ctx.textAlign = 'right';
  ctx.fillStyle = state.oil <= 18 ? '#ff8a7a' : '#ffffff';
  ctx.font = '800 19px ui-monospace, monospace';
  ctx.fillText(Math.round(state.oil) + '%', barX + barWidth, 462);

  ctx.fillStyle = '#262b4a';
  ctx.fillRect(barX, barY, barWidth, barHeight);
  const fillWidth = (barWidth - 4) * Math.max(0, Math.min(1, state.oil / 100));
  if (fillWidth > 0) {
    const oilGradient = ctx.createLinearGradient(barX, 0, barX + barWidth, 0);
    if (state.oil <= 18) {
      const pulse = 0.65 + Math.sin(state.now * 7) * 0.35;
      oilGradient.addColorStop(0, 'rgba(220, 70, 45,' + pulse.toFixed(2) + ')');
      oilGradient.addColorStop(1, '#f59e0b');
    } else {
      oilGradient.addColorStop(0, '#d97706');
      oilGradient.addColorStop(1, '#fbbf24');
    }
    ctx.fillStyle = oilGradient;
    ctx.fillRect(barX + 2, barY + 2, fillWidth, barHeight - 4);
  }
  ctx.strokeStyle = 'rgba(255, 217, 138, 0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(barX, barY, barWidth, barHeight);
}

function drawToolCounts(ctx, state, panelX) {
  const tools = [
    { label: 'KEYS', count: '×' + state.keysHeld, draw: drawKeyIcon },
    { label: 'CHALK', count: '×' + state.chalkLeft, draw: drawChalkIcon },
    { label: 'COMPASS', count: '×' + state.compassLeft, draw: drawCompassIcon },
    {
      label: 'RELICS',
      count: state.relicsCollected + '/' + RELICS_PER_LEVEL,
      draw: drawRelicIcon,
    },
  ];
  const boxWidth = 61;
  const gap = 5;
  const startX = panelX + 20;
  const boxY = 522;
  tools.forEach((tool, index) => {
    const boxX = startX + index * (boxWidth + gap);
    ctx.fillStyle = 'rgba(38, 43, 74, 0.85)';
    ctx.fillRect(boxX, boxY, boxWidth, 72);
    ctx.strokeStyle = 'rgba(143, 155, 214, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(boxX, boxY, boxWidth, 72);
    tool.draw(ctx, boxX + 17, boxY + 28);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 23px ui-monospace, monospace';
    ctx.fillText(tool.count, boxX + 42, boxY + 30);
    ctx.fillStyle = '#aeb8e8';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText(tool.label, boxX + boxWidth / 2, boxY + 60);
  });
}

function drawKeyIcon(ctx, x, y) {
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x - 6, y - 6, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 13, y + 13);
  ctx.moveTo(x + 8, y + 8);
  ctx.lineTo(x + 14, y + 3);
  ctx.moveTo(x + 12, y + 12);
  ctx.lineTo(x + 18, y + 7);
  ctx.stroke();
}

function drawRelicIcon(ctx, x, y) {
  ctx.beginPath();
  ctx.moveTo(x, y - 15);
  ctx.lineTo(x + 10, y - 3);
  ctx.lineTo(x, y + 15);
  ctx.lineTo(x - 10, y - 3);
  ctx.closePath();
  ctx.fillStyle = '#facc15';
  ctx.fill();
  ctx.strokeStyle = '#713f12';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(113, 63, 18, 0.8)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(x - 10, y - 3);
  ctx.lineTo(x + 10, y - 3);
  ctx.moveTo(x, y - 15);
  ctx.lineTo(x, y + 15);
  ctx.stroke();
}

function drawChalkIcon(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-14, -5, 28, 10);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(8, -5, 6, 10);
  ctx.restore();
}

function drawCompassIcon(ctx, x, y) {
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(x, y, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2dd4bf';
  ctx.beginPath();
  ctx.moveTo(x, y - 11);
  ctx.lineTo(x + 4, y + 3);
  ctx.lineTo(x - 4, y + 3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f87171';
  ctx.beginPath();
  ctx.moveTo(x, y + 11);
  ctx.lineTo(x + 4, y - 1);
  ctx.lineTo(x - 4, y - 1);
  ctx.closePath();
  ctx.fill();
}

function drawMuteIcon(ctx, state, x, y) {
  ctx.fillStyle = '#ffd98a';
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 5);
  ctx.lineTo(x - 5, y - 5);
  ctx.lineTo(x + 3, y - 12);
  ctx.lineTo(x + 3, y + 12);
  ctx.lineTo(x - 5, y + 5);
  ctx.lineTo(x - 12, y + 5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = state.muted ? '#ff8a7a' : '#2dd4bf';
  ctx.lineWidth = 3;
  ctx.beginPath();
  if (state.muted) {
    ctx.moveTo(x + 7, y - 8);
    ctx.lineTo(x + 16, y + 8);
    ctx.moveTo(x + 16, y - 8);
    ctx.lineTo(x + 7, y + 8);
  } else {
    ctx.arc(x + 4, y, 9, -0.9, 0.9);
    ctx.moveTo(x + 10, y - 12);
    ctx.arc(x + 4, y, 14, -0.9, 0.9);
  }
  ctx.stroke();
}

// The run-long build in one calm panel line — proof of the choices
// made at earlier gates, without touching the gameplay frame.
function drawLanternBuild(ctx, state, centreX) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd98a';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('BUILD  ' + lanternBuildSummary(state.upgrades), centreX, 612);
}

function drawControlHints(ctx, centreX) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7e89bd';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('WASD / arrows / mouse · SHIFT hurry', centreX, 626);
  ctx.fillText('SPACE chalk · C compass · P pause', centreX, 650);
  ctx.fillText('M mute · R restart level', centreX, 674);
  ctx.fillStyle = '#5eead4';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillText('Reach the teal gate before the oil dies', centreX, 700);
}
