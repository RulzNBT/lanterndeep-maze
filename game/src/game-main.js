// Bootstrap and main loop: wires input, sound, state, and rendering
// together and owns mode transitions (title, playing, complete).
import { VIEW, buildLevelStats, createGameState, markExploredAroundPlayer, startLevel, updateLanternDust, updateParticles } from './game-state.js';
import { createInputHandler } from './input-handler.js';
import { createSoundSynth } from './sound-synth.js';
import { fireCompassPulse, placeChalkMark, updatePlayerMovement } from './player-controller.js';
import { updateWispPatrols } from './wisp-patrols.js';
import { renderGameFrame } from './renderer.js';
import { drawLevelCompleteScreen, drawPauseOverlay, drawTitleScreen } from './screens.js';
import { applySceneFromUrl } from './scene-setup.js';
import { LEVEL_DEFINITIONS } from './level-definitions.js';
import { updateShiftingStones } from './shifting-stones.js';
import {
  UPGRADE_DEFINITIONS,
  applyLanternUpgrade,
  createLanternUpgrades,
} from './lantern-upgrades.js';

export function bootLanterndeep() {
  const canvas = document.getElementById('lanterndeep-canvas');
  const ctx = canvas.getContext('2d');
  const state = createGameState();
  const input = createInputHandler(canvas, VIEW.width, VIEW.height);
  const sound = createSoundSynth();
  applySceneFromUrl(state);

  let lastTimestamp = performance.now();

  function frame(timestamp) {
    const dt = Math.min(0.05, Math.max(0, (timestamp - lastTimestamp) / 1000));
    lastTimestamp = timestamp;
    state.now += dt;
    state.mouseX = input.mouse.x;
    state.mouseY = input.mouse.y;

    handleGlobalKeys(state, input, sound);
    handleClicks(state, input, sound);
    updateGame(state, input, sound, dt);
    drawGame(ctx, state);

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

function handleGlobalKeys(state, input, sound) {
  if (input.consumePressed('KeyM')) {
    state.muted = !state.muted;
    sound.resume();
    sound.setMuted(state.muted);
  }
  if (state.mode === 'title' && input.consumePressed('Enter')) {
    sound.resume();
    beginNewDescent(state, sound);
    return;
  }
  if (state.mode === 'complete') {
    handleUpgradeChoiceKeys(state, input, sound);
    return;
  }
  if (state.mode !== 'playing') return;

  if (input.consumePressed('KeyP') || input.consumePressed('Escape')) {
    state.paused = !state.paused;
  }
  if (state.paused) return;
  if (input.consumePressed('Space')) {
    sound.resume();
    placeChalkMark(state, sound);
  }
  if (input.consumePressed('KeyC')) {
    sound.resume();
    fireCompassPulse(state, sound);
  }
  if (input.consumePressed('KeyR')) {
    startLevel(state, state.levelIndex);
  }
}

function handleClicks(state, input, sound) {
  const click = input.takeClick();
  if (!click) return;
  sound.resume();

  // The speaker icon in the panel toggles mute too.
  if (click.x > VIEW.width - 56 && click.y < 56) {
    state.muted = !state.muted;
    sound.setMuted(state.muted);
    return;
  }

  const button = state.buttons.find(
    (candidate) =>
      click.x >= candidate.x &&
      click.x <= candidate.x + candidate.width &&
      click.y >= candidate.y &&
      click.y <= candidate.y + candidate.height
  );
  if (!button) return;
  sound.playButtonClick();
  if (button.id === 'start' || button.id === 'play-again') {
    beginNewDescent(state, sound);
  } else if (button.id.startsWith('upgrade-')) {
    chooseUpgradeAndDescend(state, sound, button.id.slice('upgrade-'.length));
  }
}

function beginNewDescent(state, sound) {
  state.upgrades = createLanternUpgrades();
  state.upgradeSelection = 0;
  state.totalScore = 0;
  state.totalRelics = 0;
  state.totalTime = 0;
  state.totalSteps = 0;
  state.oilRemainingSum = 0;
  state.levelsFinished = 0;
  startLevel(state, 0);
  state.mode = 'playing';
  sound.playCompassPulse();
}

// On the upgrade screen: 1/2/3 choose directly, arrows or A/D move
// the highlight, Enter confirms it. On the victory screen Enter
// starts a fresh run, as before.
function handleUpgradeChoiceKeys(state, input, sound) {
  if (state.lastStats && state.lastStats.isFinalLevel) {
    if (input.consumePressed('Enter')) {
      sound.resume();
      beginNewDescent(state, sound);
    }
    return;
  }
  const count = UPGRADE_DEFINITIONS.length;
  if (input.consumePressed('ArrowLeft') || input.consumePressed('KeyA')) {
    state.upgradeSelection = (state.upgradeSelection + count - 1) % count;
    sound.playButtonClick();
  }
  if (input.consumePressed('ArrowRight') || input.consumePressed('KeyD')) {
    state.upgradeSelection = (state.upgradeSelection + 1) % count;
    sound.playButtonClick();
  }
  for (let index = 0; index < count; index++) {
    if (input.consumePressed('Digit' + (index + 1))) {
      sound.resume();
      chooseUpgradeAndDescend(state, sound, UPGRADE_DEFINITIONS[index].id);
      return;
    }
  }
  if (input.consumePressed('Enter')) {
    sound.resume();
    chooseUpgradeAndDescend(state, sound, UPGRADE_DEFINITIONS[state.upgradeSelection].id);
  }
}

// The chosen upgrade joins the run build first, then the next
// descent starts with it already in effect (extra compass pulses
// included, via startLevel).
function chooseUpgradeAndDescend(state, sound, upgradeId) {
  if (state.levelIndex >= LEVEL_DEFINITIONS.length - 1) return;
  const taken = applyLanternUpgrade(state.upgrades, upgradeId);
  if (!taken) return;
  sound.playUpgradeChime();
  startLevel(state, state.levelIndex + 1);
  state.mode = 'playing';
}

function updateGame(state, input, sound, dt) {
  animateDoors(state, dt);
  updateParticles(state, dt);
  if (!state.paused) updateShiftingStones(state, dt, sound);

  if (state.mode === 'playing' && !state.paused) {
    state.timer += dt;
    updatePlayerMovement(state, input, dt, sound);
    updateWispPatrols(state, dt, sound, true);
    updateLanternDust(state, dt);
    markExploredAroundPlayer(state);
    if (state.reachedExit) {
      finishCurrentLevel(state, sound);
    }
  } else if (state.mode === 'title' || state.mode === 'complete') {
    // The maze stays alive behind the screens.
    updateWispPatrols(state, dt, sound, false);
    updateLanternDust(state, dt);
  }
}

function animateDoors(state, dt) {
  if (!state.maze) return;
  for (const door of state.maze.doors) {
    if (door.open && door.openAmount < 1) {
      door.openAmount = Math.min(1, door.openAmount + dt * 1.6);
    }
  }
}

function finishCurrentLevel(state, sound) {
  state.lastStats = buildLevelStats(state);
  if (!state.statsCounted) {
    state.statsCounted = true;
    state.totalScore += state.lastStats.score;
    state.totalTime += state.lastStats.time;
    state.totalSteps += state.lastStats.steps;
    state.oilRemainingSum += state.lastStats.oilLeft;
    state.totalRelics += state.lastStats.relics;
    state.levelsFinished += 1;
  }
  state.upgradeSelection = 0;
  state.mode = 'complete';
  sound.playFinishFanfare();
}

function drawGame(ctx, state) {
  renderGameFrame(ctx, state);
  if (state.mode === 'title') {
    drawTitleScreen(ctx, state);
  } else if (state.mode === 'complete') {
    drawLevelCompleteScreen(ctx, state);
  } else if (state.paused) {
    drawPauseOverlay(ctx, state);
  } else {
    state.buttons = [];
  }
}

bootLanterndeep();
