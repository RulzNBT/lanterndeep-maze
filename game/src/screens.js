// Title, level-complete, and pause screens, drawn over the live
// maze so the lantern light and teal beacon stay visible behind them.
import { VIEW, buildRunSummary, formatRaceTime } from './game-state.js';
import { LEVEL_DEFINITIONS } from './level-definitions.js';
import {
  UPGRADE_DEFINITIONS,
  upgradeEffectText,
  upgradeStackLabel,
} from './lantern-upgrades.js';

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
    ['Lantern upgrades', 'Choose 1 of 3 after every gate — choices stack'],
  ];
  ctx.textBaseline = 'middle';
  rows.forEach((row, index) => {
    const rowY = panelY + 22 + index * 24;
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
  // A lighter veil than the title: the biome just descended
  // stays visible framing the panel, so the upgrade choice
  // reads as part of the maze, not a menu pasted over it.
  drawScreenVeil(ctx, 0.34);
  const stats = state.lastStats;
  if (stats.isFinalLevel) {
    drawRunSummaryScreen(ctx, state, stats);
    return;
  }
  // Between descents the bearer rebuilds the lantern: the level
  // stats in one calm strip, then one permanent upgrade chosen
  // from three cards. The choice stacks at later gates and is
  // carried through every level below.
  const panelWidth = 912;
  const panelX = (VIEW.playWidth - panelWidth) / 2;
  const panelY = 30;
  const panelHeight = 660;
  drawSummaryPanel(ctx, panelX, panelY, panelWidth, panelHeight);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#5eead4';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText(
    'LEVEL ' + (stats.levelIndex + 1) + ' OF ' + LEVEL_DEFINITIONS.length + ' COMPLETE',
    VIEW.playWidth / 2,
    panelY + 38
  );
  ctx.fillStyle = '#ffd98a';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText(stats.levelName, VIEW.playWidth / 2, panelY + 82);

  drawLevelStatStrip(ctx, stats, panelX, panelY + 122, panelWidth);

  ctx.strokeStyle = 'rgba(143, 155, 214, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(panelX + 60, panelY + 178);
  ctx.lineTo(panelX + panelWidth - 60, panelY + 178);
  ctx.stroke();

  ctx.fillStyle = '#ffd98a';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.fillText('CHOOSE A LANTERN UPGRADE', VIEW.playWidth / 2, panelY + 212);
  ctx.fillStyle = '#dbe2ff';
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillText(
    'One permanent improvement for every descent below — click a card, or press 1 · 2 · 3',
    VIEW.playWidth / 2,
    panelY + 244
  );

  state.buttons = UPGRADE_DEFINITIONS.map((definition, index) =>
    drawUpgradeCard(ctx, state, definition, index, panelX + 36 + index * 286, panelY + 264)
  );

  const nextLevel = LEVEL_DEFINITIONS[stats.levelIndex + 1];
  ctx.fillStyle = '#5eead4';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(
    'Next descent: Level ' + (stats.levelIndex + 2) + ' — ' + nextLevel.name,
    VIEW.playWidth / 2,
    panelY + 602
  );
  ctx.fillStyle = '#8f9bd6';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText(
    'Keys & doors · Wisps · Chalk · Compass arc · Rune portals · Sunken relics · Shifting stones',
    VIEW.playWidth / 2,
    panelY + 632
  );
}

function drawLevelStatStrip(ctx, stats, panelX, labelY, panelWidth) {
  const columns = [
    ['TIME', formatRaceTime(stats.time)],
    ['STEPS', String(stats.steps)],
    ['OIL LEFT', stats.oilLeft + '%'],
    ['RELICS', stats.relics + ' / 3'],
    ['SCORE', String(stats.score)],
  ];
  const columnWidth = (panelWidth - 120) / columns.length;
  columns.forEach((column, index) => {
    const centreX = panelX + 60 + columnWidth * (index + 0.5);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#8f9bd6';
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.fillText(column[0], centreX, labelY);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 30px ui-monospace, monospace';
    ctx.fillText(column[1], centreX, labelY + 30);
  });
}

function drawUpgradeCard(ctx, state, definition, index, cardX, cardY) {
  const cardWidth = 268;
  const cardHeight = 308;
  const button = {
    id: 'upgrade-' + definition.id,
    x: cardX,
    y: cardY,
    width: cardWidth,
    height: cardHeight,
  };
  const hovered =
    state.mouseX >= cardX &&
    state.mouseX <= cardX + cardWidth &&
    state.mouseY >= cardY &&
    state.mouseY <= cardY + cardHeight;
  const selected = hovered || state.upgradeSelection === index;
  const stacks = state.upgrades[definition.id];
  const centreX = cardX + cardWidth / 2;

  ctx.fillStyle = selected ? 'rgba(30, 36, 72, 0.98)' : 'rgba(18, 22, 48, 0.96)';
  ctx.fillRect(cardX, cardY, cardWidth, cardHeight);
  ctx.strokeStyle = definition.color;
  ctx.globalAlpha = selected ? 1 : 0.5;
  ctx.lineWidth = selected ? 4 : 2;
  ctx.strokeRect(cardX, cardY, cardWidth, cardHeight);
  ctx.globalAlpha = 1;

  // Number badge: the keyboard shortcut, readable at a glance.
  ctx.beginPath();
  ctx.arc(cardX + 30, cardY + 30, 17, 0, Math.PI * 2);
  ctx.fillStyle = definition.color;
  ctx.fill();
  ctx.fillStyle = '#141830';
  ctx.font = '900 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(index + 1), cardX + 30, cardY + 31);

  drawUpgradeIcon(ctx, definition.id, centreX, cardY + 72, definition.color);

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText(definition.name, centreX, cardY + 134);
  ctx.fillStyle = definition.color;
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(definition.effect, centreX, cardY + 166);

  ctx.fillStyle = '#dbe2ff';
  ctx.font = '600 17px system-ui, sans-serif';
  definition.lines.forEach((line, lineIndex) => {
    ctx.fillText(line, centreX, cardY + 198 + lineIndex * 24);
  });

  // The measurable step this choice makes, then the stack pips.
  ctx.fillStyle = '#aeb8e8';
  ctx.font = '700 16px ui-monospace, monospace';
  ctx.fillText(
    upgradeEffectText(definition.id, stacks) +
      '  →  ' +
      upgradeEffectText(definition.id, stacks + 1).split(' ').slice(-1)[0],
    centreX,
    cardY + 256
  );
  for (let pip = 0; pip < 5; pip++) {
    ctx.beginPath();
    ctx.arc(centreX - 88 + pip * 20, cardY + 284, 6, 0, Math.PI * 2);
    if (pip < stacks) {
      ctx.fillStyle = definition.color;
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(174, 184, 232, 0.6)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#8f9bd6';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('OWNED ' + upgradeStackLabel(stacks), centreX + 8, cardY + 285);
  ctx.textAlign = 'center';
  return button;
}

function drawUpgradeIcon(ctx, upgradeId, centreX, centreY, color) {
  ctx.save();
  ctx.translate(centreX, centreY);
  if (upgradeId === 'light') {
    // A lantern with rays: wider flame, wider light.
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    for (let ray = 0; ray < 8; ray++) {
      const angle = (ray / 8) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 34, Math.sin(angle) * 34);
      ctx.lineTo(Math.cos(angle) * 44, Math.sin(angle) * 44);
      ctx.stroke();
    }
    ctx.strokeRect(-17, -26, 34, 52);
    ctx.beginPath();
    ctx.moveTo(-10, -26);
    ctx.lineTo(0, -38);
    ctx.lineTo(10, -26);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.quadraticCurveTo(11, 2, 0, 16);
    ctx.quadraticCurveTo(-11, 2, 0, -14);
    ctx.fillStyle = color;
    ctx.fill();
  } else if (upgradeId === 'oil') {
    // One deep amber drop.
    ctx.beginPath();
    ctx.moveTo(0, -40);
    ctx.quadraticCurveTo(26, -2, 26, 14);
    ctx.quadraticCurveTo(26, 40, 0, 40);
    ctx.quadraticCurveTo(-26, 40, -26, 14);
    ctx.quadraticCurveTo(-26, -2, 0, -40);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-9, 16, 6, 12, 0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fill();
  } else {
    // A compass rose: sure needle, sure feet.
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (let tick = 0; tick < 4; tick++) {
      const angle = (tick / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * 30, Math.sin(angle) * 30);
      ctx.lineTo(Math.cos(angle) * 38, Math.sin(angle) * 38);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(9, 6);
    ctx.lineTo(-9, 6);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 28);
    ctx.lineTo(9, -6);
    ctx.lineTo(-9, -6);
    ctx.closePath();
    ctx.fillStyle = '#f87171';
    ctx.fill();
  }
  ctx.restore();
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
    ['Lantern build', summary.build],
    ['Total score', String(summary.totalScore)],
  ];
  drawStatRows(ctx, rows, panelX, panelY + 278, panelWidth, 40);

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
  ctx.fillStyle = 'rgba(13, 16, 38, 0.90)';
  ctx.fillRect(panelX, panelY, panelWidth, panelHeight);
  ctx.strokeStyle = 'rgba(94, 234, 212, 0.7)';
  ctx.lineWidth = 3;
  ctx.strokeRect(panelX, panelY, panelWidth, panelHeight);
}

function drawStatRows(ctx, rows, panelX, firstRowY, panelWidth, rowStep) {
  const step = rowStep || 46;
  rows.forEach((row, index) => {
    const rowY = firstRowY + index * step;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#aeb8e8';
    ctx.font = '700 23px system-ui, sans-serif';
    ctx.fillText(row[0], panelX + 90, rowY);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    // Long values (the lantern build) step down a size so they
    // never collide with their label.
    ctx.font = row[1].length > 12 ? '800 21px ui-monospace, monospace' : '800 28px ui-monospace, monospace';
    ctx.fillText(row[1], panelX + panelWidth - 90, rowY);
    if (index < rows.length - 1) {
      ctx.strokeStyle = 'rgba(143, 155, 214, 0.28)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(panelX + 90, rowY + step / 2);
      ctx.lineTo(panelX + panelWidth - 90, rowY + step / 2);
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
