// Lantern upgrades: the run-long build. After every gate but the
// last, the bearer chooses one of three permanent improvements and
// carries it through every deeper descent, so two runs through the
// same six mazes can be built very differently — a wide, bright
// flame, a thrifty reservoir, or swift feet with a sure compass.
// Choices stack: the same upgrade can be taken again at the next
// gate and its effect compounds. Nothing here touches the maze
// itself, so solvability never depends on the build chosen.

export const UPGRADE_DEFINITIONS = [
  {
    id: 'light',
    name: 'BRIGHT LENS',
    shortName: 'Light',
    effect: '+18% light radius',
    lines: ['Wider flame, wider map.', 'Fewer surprises in the dark.'],
    color: '#ffd98a',
  },
  {
    id: 'oil',
    name: 'DEEP RESERVOIR',
    shortName: 'Oil',
    effect: '−18% oil burn',
    lines: ['A slower wick, a deeper tank.', 'The dark waits longer for you.'],
    color: '#f59e0b',
  },
  {
    id: 'swift',
    name: 'SWIFT COMPASS',
    shortName: 'Swift',
    effect: '+9% speed · +1 compass',
    lines: ['Sure feet, sure needle.', 'Extra compass every descent.'],
    color: '#5eead4',
  },
];

export function createLanternUpgrades() {
  return { light: 0, oil: 0, swift: 0 };
}

export function totalUpgrades(upgrades) {
  return upgrades.light + upgrades.oil + upgrades.swift;
}

// Apply one chosen upgrade to the run build. Returns the definition
// taken, or null for an unknown id (a misclick can never corrupt
// the build).
export function applyLanternUpgrade(upgrades, upgradeId) {
  const definition = UPGRADE_DEFINITIONS.find((candidate) => candidate.id === upgradeId);
  if (!definition) return null;
  upgrades[definition.id] += 1;
  return definition;
}

// --- Measurable effects, one pure function per system touched. ---

// Wider flame: each lens widens the lantern radius by 18% of base.
export function lightRadiusMultiplier(upgrades) {
  return 1 + 0.18 * upgrades.light;
}

// Thrifty wick: each reservoir multiplies the burn rate by 0.82.
export function oilBurnMultiplier(upgrades) {
  return Math.pow(0.82, upgrades.oil);
}

// Sure feet: each swift stack adds 9% of base speed.
export function moveSpeedMultiplier(upgrades) {
  return 1 + 0.09 * upgrades.swift;
}

// Sure needle: one extra compass pulse per swift stack, every level,
// and each pulse burns a little longer.
export function compassBonusPulses(upgrades) {
  return upgrades.swift;
}

export function compassPulseSeconds(upgrades) {
  return 2.6 + 0.6 * upgrades.swift;
}

// Human-readable effect at a given stack count, for the choice cards
// ("×1.18 → ×1.36") and the run summary.
export function upgradeEffectText(upgradeId, stacks) {
  if (upgradeId === 'light') {
    return 'radius ×' + (1 + 0.18 * stacks).toFixed(2);
  }
  if (upgradeId === 'oil') {
    return 'burn ×' + Math.pow(0.82, stacks).toFixed(2);
  }
  return 'speed ×' + (1 + 0.09 * stacks).toFixed(2);
}

const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V'];

export function upgradeStackLabel(stacks) {
  return ROMAN[Math.min(stacks, ROMAN.length - 1)];
}

// One calm line naming the whole build, for the HUD panel and the
// victory summary: "Light II · Oil I · Swift II".
export function lanternBuildSummary(upgrades) {
  if (totalUpgrades(upgrades) === 0) return 'choose after Level 1';
  return UPGRADE_DEFINITIONS.map(
    (definition) => definition.shortName + ' ' + upgradeStackLabel(upgrades[definition.id])
  ).join(' · ');
}
