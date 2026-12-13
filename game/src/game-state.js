// Central game state: one object every system reads and updates, plus
// level setup, exploration tracking, particles, and scoring.
import { LEVEL_DEFINITIONS } from './level-definitions.js';
import { generateMazeWithSeed } from './maze-generator.js';
import { createSeededRandom } from './seeded-random.js';
import { createWispsForLevel } from './wisp-patrols.js';
import {
  compassBonusPulses,
  createLanternUpgrades,
  lanternBuildSummary,
  lightRadiusMultiplier,
} from './lantern-upgrades.js';

export function createGameState() {
  return {
    mode: 'title',
    paused: false,
    levelIndex: 0,
    level: LEVEL_DEFINITIONS[0],
    maze: null,
    player: { x: 1.5, y: 1.5, vx: 0, vy: 0, facing: 1, moving: false, stepPhase: 0 },
    camera: { x: 0, y: 0 },
    keysHeld: 0,
    relicsCollected: 0,
    portalCooldownUntil: 0,
    chalkLeft: 0,
    chalkUsed: 0,
    compassLeft: 0,
    oil: 100,
    oilEmptyWarned: false,
    timer: 0,
    steps: 0,
    distanceSinceStep: 0,
    explored: new Set(),
    chalkMarks: new Set(),
    wisps: [],
    particles: [],
    message: '',
    messageUntil: 0,
    now: 0,
    flashUntil: 0,
    stingCooldownUntil: 0,
    compassPulseUntil: 0,
    doorMessageCooldownUntil: 0,
    muted: false,
    buttons: [],
    mouseX: 0,
    mouseY: 0,
    totalScore: 0,
    totalRelics: 0,
    totalTime: 0,
    totalSteps: 0,
    oilRemainingSum: 0,
    levelsFinished: 0,
    upgrades: createLanternUpgrades(),
    upgradeSelection: 0,
    lastStats: null,
    statsCounted: false,
    reachedExit: false,
    dustTimer: 0,
    random: createSeededRandom(1),
  };
}

// Logical canvas layout: 980px of world view plus a 300px side panel
// holding the parchment minimap and the HUD.
export const VIEW = {
  width: 1280,
  height: 720,
  playWidth: 980,
  panelX: 980,
  panelWidth: 300,
  tileSize: 64,
};

export function tileKey(x, y) {
  return x + ',' + y;
}

export function startLevel(state, levelIndex) {
  state.levelIndex = levelIndex;
  state.level = LEVEL_DEFINITIONS[levelIndex];
  state.maze = generateMazeWithSeed(state.level);
  state.random = createSeededRandom(state.level.seed + 977);
  state.player = {
    x: state.maze.start.x + 0.5,
    y: state.maze.start.y + 0.5,
    vx: 0,
    vy: 0,
    facing: 1,
    moving: false,
    stepPhase: 0,
  };
  state.keysHeld = 0;
  state.relicsCollected = 0;
  state.portalCooldownUntil = 0;
  state.chalkLeft = state.level.chalk;
  state.chalkUsed = 0;
  // Swift Compass stacks grant their extra pulses on every descent,
  // including a restarted one — the build is run-long, not per-level.
  state.compassLeft = state.level.compass + compassBonusPulses(state.upgrades);
  state.oil = 100;
  state.oilEmptyWarned = false;
  state.timer = 0;
  state.steps = 0;
  state.distanceSinceStep = 0;
  state.explored = new Set();
  state.chalkMarks = new Set();
  state.wisps = createWispsForLevel(state.maze, state.level);
  state.particles = [];
  state.message = '';
  state.messageUntil = 0;
  state.flashUntil = 0;
  state.stingCooldownUntil = 0;
  state.compassPulseUntil = 0;
  state.doorMessageCooldownUntil = 0;
  state.paused = false;
  state.reachedExit = false;
  state.statsCounted = false;
  markExploredAroundPlayer(state);
}

export function lightRadiusPixels(state) {
  const base = state.level.lightRadius * lightRadiusMultiplier(state.upgrades);
  if (state.oil <= 0) return base * 0.34;
  return base * (0.48 + 0.52 * (state.oil / 100));
}

export function computeCamera(state) {
  const worldWidth = state.maze.width * VIEW.tileSize;
  const worldHeight = state.maze.height * VIEW.tileSize;
  const playerPixelX = state.player.x * VIEW.tileSize;
  const playerPixelY = state.player.y * VIEW.tileSize;
  let x = playerPixelX - VIEW.playWidth / 2;
  let y = playerPixelY - VIEW.height / 2;
  if (worldWidth <= VIEW.playWidth) {
    x = (worldWidth - VIEW.playWidth) / 2;
  } else {
    x = Math.max(0, Math.min(worldWidth - VIEW.playWidth, x));
  }
  if (worldHeight <= VIEW.height) {
    y = (worldHeight - VIEW.height) / 2;
  } else {
    y = Math.max(0, Math.min(worldHeight - VIEW.height, y));
  }
  state.camera = { x, y };
  return state.camera;
}

// The minimap fills in with every tile the lantern light has touched.
export function markExploredAroundPlayer(state) {
  const radiusTiles = Math.max(2, Math.round(lightRadiusPixels(state) / VIEW.tileSize));
  const centreX = Math.floor(state.player.x);
  const centreY = Math.floor(state.player.y);
  for (let y = centreY - radiusTiles; y <= centreY + radiusTiles; y++) {
    for (let x = centreX - radiusTiles; x <= centreX + radiusTiles; x++) {
      if (x < 0 || y < 0 || x >= state.maze.width || y >= state.maze.height) continue;
      const dx = x + 0.5 - state.player.x;
      const dy = y + 0.5 - state.player.y;
      if (dx * dx + dy * dy <= radiusTiles * radiusTiles * 0.85) {
        state.explored.add(tileKey(x, y));
      }
    }
  }
}

export function showMessage(state, text, seconds) {
  state.message = text;
  state.messageUntil = state.now + (seconds || 2.4);
}

export function spawnParticleBurst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = state.random.range(0, Math.PI * 2);
    const velocity = state.random.range(speed * 0.3, speed);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity - 0.4,
      life: 0,
      maxLife: state.random.range(0.45, 1.0),
      size: state.random.range(2, 4.5),
      color,
    });
  }
}

export function updateParticles(state, dt) {
  for (const particle of state.particles) {
    particle.life += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= Math.exp(-2.2 * dt);
    particle.vy = particle.vy * Math.exp(-2.2 * dt) - 0.25 * dt;
  }
  state.particles = state.particles.filter((particle) => particle.life < particle.maxLife);
}

// Ambient dust drifting inside the lantern light.
export function updateLanternDust(state, dt) {
  state.dustTimer -= dt;
  if (state.dustTimer > 0) return;
  state.dustTimer = 0.12;
  const radiusTiles = lightRadiusPixels(state) / VIEW.tileSize;
  const angle = state.random.range(0, Math.PI * 2);
  const distance = state.random.range(0.2, radiusTiles * 0.85);
  state.particles.push({
    x: state.player.x + Math.cos(angle) * distance,
    y: state.player.y + Math.sin(angle) * distance,
    vx: state.random.range(-0.08, 0.08),
    vy: state.random.range(-0.14, -0.03),
    life: 0,
    maxLife: state.random.range(1.4, 2.6),
    size: state.random.range(1.2, 2.6),
    color: 'rgba(255, 214, 150, 0.55)',
  });
}

export function buildLevelStats(state) {
  const score = Math.max(
    100,
    Math.round(
      900 +
        state.levelIndex * 300 +
        state.oil * 6 +
        state.chalkLeft * 25 +
        state.relicsCollected * 150 -
        state.timer * 2.2 -
        state.steps * 0.6
    )
  );
  return {
    levelIndex: state.levelIndex,
    levelName: state.level.name,
    time: state.timer,
    steps: state.steps,
    oilLeft: Math.round(state.oil),
    chalkUsed: state.chalkUsed,
    relics: state.relicsCollected,
    score,
    isFinalLevel: state.levelIndex >= LEVEL_DEFINITIONS.length - 1,
  };
}

export function formatRaceTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds - minutes * 60;
  const secondsText = seconds < 10 ? '0' + seconds.toFixed(1) : seconds.toFixed(1);
  const minutesText = minutes < 10 ? '0' + minutes : String(minutes);
  return minutesText + ':' + secondsText;
}

// Run summary for the victory screen: totals across all six descents
// and a letter rank. The rank blends average oil kept, pace, and
// economy of steps, so a fast, thrifty, lantern-rich run earns the S.
export function buildRunSummary(state) {
  const levels = Math.max(1, state.levelsFinished);
  const averageOil = state.oilRemainingSum / levels;
  const pacePoints = Math.max(0, 90 - state.totalTime / 15);
  const economyPoints = Math.max(0, 70 - state.totalSteps / 80);
  // Relics reward the explorer: each recovered diamond is worth
  // a little over a rank point, so a thorough run can lift a
  // borderline grade but never carry a sloppy one alone.
  const relicPoints = state.totalRelics * 1.2;
  const rankPoints = averageOil + pacePoints + economyPoints + relicPoints;
  const rank = rankPoints >= 125 ? 'S' : rankPoints >= 95 ? 'A' : rankPoints >= 65 ? 'B' : 'C';
  return {
    totalTime: state.totalTime,
    totalSteps: state.totalSteps,
    averageOil: Math.round(averageOil),
    totalScore: state.totalScore,
    totalRelics: state.totalRelics,
    build: lanternBuildSummary(state.upgrades),
    rank,
  };
}
