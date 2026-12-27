import type { DifficultyTier, GameId, LevelDefinitionBase } from '../types/arcade';

export const TOTAL_LEVELS_PER_GAME = 100;

/**
 * Deterministic Mulberry32 PRNG so every level (1..100) has a reproducible,
 * genuinely unique layout, pattern, and progression curve.
 */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDifficultyForLevel(level: number): DifficultyTier {
  if (level % 10 === 0) return 'Boss';
  if (level <= 15) return 'Beginner';
  if (level <= 35) return 'Standard';
  if (level <= 60) return 'Challenging';
  if (level <= 85) return 'Hard';
  return 'Expert';
}

function baseRewards(level: number, isBoss: boolean) {
  const xpReward = Math.round(35 + level * 2.5 + (isBoss ? 120 : 0));
  const coinReward = Math.round(18 + level * 1.2 + (isBoss ? 80 : 0));
  const milestoneBonusCoins = isBoss ? 100 + Math.floor(level / 10) * 35 : 0;
  const milestoneBonusXp = isBoss ? 150 + Math.floor(level / 10) * 50 : 0;
  return { xpReward, coinReward, milestoneBonusCoins, milestoneBonusXp };
}

// ============================================================================
// 1. SNAKE CLASSIC — 100 LEVELS
// ============================================================================
export type SnakeObjectiveType =
  | 'eat-food'
  | 'target-score'
  | 'timed-eat'
  | 'bonus-hunt'
  | 'combo-challenge'
  | 'boss-survival';

export interface SnakeClassicLevelConfig extends LevelDefinitionBase {
  gridSize: 14 | 18 | 20 | 24;
  baseTickMs: number;
  wrapWalls: boolean;
  objectiveType: SnakeObjectiveType;
  targetFood: number;
  targetScore: number;
  targetBonus: number;
  timeLimitSec: number | null;
  obstacleCount: number;
  movingObstacles: number;
  lcdPalette: 'classic-olive' | 'pocket-amber' | 'ice-matrix' | 'emerald-pro';
  seed: number;
}

export function getSnakeClassicLevel(levelInput: number): SnakeClassicLevelConfig {
  const level = Math.max(1, Math.min(TOTAL_LEVELS_PER_GAME, Math.floor(levelInput)));
  const isBoss = level % 10 === 0;
  const rng = createSeededRng(1000 + level * 73);
  const palettes: SnakeClassicLevelConfig['lcdPalette'][] = [
    'classic-olive',
    'pocket-amber',
    'ice-matrix',
    'emerald-pro',
  ];
  const paletteNames = ['Classic Olive LCD', 'Amber Handheld', 'Ice Dot-Matrix', 'Emerald Pro LCD'];
  const pIdx = Math.floor((level - 1) / 25) % palettes.length;

  const gridSize: 14 | 18 | 20 | 24 =
    level <= 10 ? 14 : level <= 35 ? 18 : level <= 70 ? 20 : 24;
  const baseTickMs = Math.max(70, Math.round(158 - level * 0.82 - (isBoss ? 10 : 0)));
  const wrapWalls = !isBoss && level <= 25 && level % 4 === 0;

  let objectiveType: SnakeObjectiveType;
  if (isBoss) {
    objectiveType = 'boss-survival';
  } else {
    const cycle: SnakeObjectiveType[] = [
      'eat-food',
      'target-score',
      'timed-eat',
      'bonus-hunt',
      'combo-challenge',
    ];
    objectiveType = cycle[(level - 1) % cycle.length];
  }

  const targetFood = isBoss
    ? Math.min(26, 10 + Math.floor(level / 8))
    : Math.min(24, 5 + Math.floor(level / 6) + Math.floor(rng() * 3));
  const targetScore = isBoss
    ? 200 + level * 8
    : 70 + level * 5;
  const targetBonus = Math.min(5, 1 + Math.floor(level / 28));
  const timeLimitSec =
    objectiveType === 'timed-eat' || isBoss
      ? Math.max(38, Math.round(52 + targetFood * 2.4 - level * 0.18))
      : null;

  const obstacleCount =
    level < 5 ? 0 : isBoss ? Math.min(18, 6 + Math.floor(level / 8)) : Math.min(14, Math.floor(level / 8));
  const movingObstacles = isBoss && level >= 20 ? Math.min(3, Math.floor(level / 30) + 1) : level >= 45 && level % 5 === 0 ? 1 : 0;

  let objectiveText = '';
  if (objectiveType === 'eat-food') objectiveText = `Eat ${targetFood} pixel fruit${obstacleCount > 0 ? ' while dodging blocks' : ''}`;
  else if (objectiveType === 'target-score') objectiveText = `Reach ${targetScore} points (grab coins & bonus bugs)`;
  else if (objectiveType === 'timed-eat') objectiveText = `Eat ${targetFood} fruit within ${timeLimitSec}s`;
  else if (objectiveType === 'bonus-hunt') objectiveText = `Eat ${targetFood} fruit & ${targetBonus} golden bonus bug(s)`;
  else if (objectiveType === 'combo-challenge') objectiveText = `Eat ${targetFood} fruit & reach ${targetScore} pts with combos`;
  else objectiveText = `BOSS GAUNTLET: Eat ${targetFood} fruit in ${timeLimitSec}s (${movingObstacles > 0 ? 'moving hazards!' : 'high speed!'})`;

  const rewards = baseRewards(level, isBoss);
  return {
    level,
    gameId: 'snake-classic',
    title: isBoss ? `Classic Boss Trial ${level}` : `Pocket Stage ${level}`,
    objectiveText,
    difficulty: getDifficultyForLevel(level),
    isBossOrSpecial: isBoss,
    themeName: paletteNames[pIdx],
    gridSize,
    baseTickMs,
    wrapWalls,
    objectiveType,
    targetFood,
    targetScore,
    targetBonus,
    timeLimitSec,
    obstacleCount,
    movingObstacles,
    lcdPalette: palettes[pIdx],
    seed: 1000 + level * 73,
    ...rewards,
  };
}

// ============================================================================
// 2. SNAKE NEON — 100 LEVELS
// ============================================================================
export type NeonArenaPattern =
  | 'cyber-grid'
  | 'twin-gates'
  | 'prism-fortress'
  | 'crossfire'
  | 'laser-corridor'
  | 'reactor-ring';

export interface SnakeNeonLevelConfig extends LevelDefinitionBase {
  gridSize: number;
  arenaPattern: NeonArenaPattern;
  baseTickMs: number;
  targetOrbs: number;
  targetScore: number;
  targetSpecials: number;
  timeLimitSec: number | null;
  movingLasers: number;
  wrapEdges: boolean;
  seed: number;
}

export function getSnakeNeonLevel(levelInput: number): SnakeNeonLevelConfig {
  const level = Math.max(1, Math.min(TOTAL_LEVELS_PER_GAME, Math.floor(levelInput)));
  const isBoss = level % 10 === 0;
  const arenas: NeonArenaPattern[] = [
    'cyber-grid',
    'twin-gates',
    'prism-fortress',
    'crossfire',
    'laser-corridor',
    'reactor-ring',
  ];
  const arenaLabels = ['Cyber Grid', 'Twin Gates', 'Prism Fortress', 'Crossfire', 'Laser Corridor', 'Reactor Ring'];
  const arenaIdx = isBoss ? ((level / 10) % 4) + 2 : (level - 1) % arenas.length;
  const arenaPattern = arenas[arenaIdx];

  const targetOrbs = isBoss ? Math.min(26, 12 + Math.floor(level / 8)) : Math.min(22, 6 + Math.floor(level / 6));
  const targetScore = isBoss ? 320 + level * 14 : 120 + level * 9;
  const targetSpecials = level % 3 === 0 || isBoss ? Math.min(4, 1 + Math.floor(level / 30)) : 0;
  const timeLimitSec =
    isBoss || level % 4 === 0 ? Math.max(40, Math.round(54 + targetOrbs * 2.1 - level * 0.14)) : null;
  const movingLasers = isBoss ? Math.min(4, 1 + Math.floor(level / 25)) : level >= 25 && level % 3 === 0 ? Math.min(2, Math.floor(level / 40) + 1) : 0;
  const baseTickMs = Math.max(58, Math.round(126 - level * 0.62 - (isBoss ? 8 : 0)));

  let objectiveText = '';
  if (isBoss) {
    objectiveText = `CYBER BOSS: Collect ${targetOrbs} orbs & ${targetSpecials} special(s) in ${timeLimitSec}s`;
  } else if (timeLimitSec) {
    objectiveText = `Timed Neon Rush: Collect ${targetOrbs} orbs in ${timeLimitSec}s`;
  } else if (targetSpecials > 0) {
    objectiveText = `Collect ${targetOrbs} orbs & ${targetSpecials} glowing special orb(s)`;
  } else {
    objectiveText = `Reach ${targetScore} points & eat ${targetOrbs} cyber orbs`;
  }

  const rewards = baseRewards(level, isBoss);
  return {
    level,
    gameId: 'snake-neon',
    title: isBoss ? `Neon Overdrive Boss ${level}` : `Cyber Sector ${level}`,
    objectiveText,
    difficulty: getDifficultyForLevel(level),
    isBossOrSpecial: isBoss,
    themeName: arenaLabels[arenaIdx],
    gridSize: 22,
    arenaPattern,
    baseTickMs,
    targetOrbs,
    targetScore,
    targetSpecials,
    timeLimitSec,
    movingLasers,
    wrapEdges: arenaPattern === 'cyber-grid',
    seed: 2000 + level * 89,
    ...rewards,
  };
}

// ============================================================================
// 3. SPACE DEFENDER — 100 MISSIONS
// ============================================================================
export type SpaceMissionKind = 'assault' | 'asteroid-field' | 'swarm-blitz' | 'boss-encounter';

export interface SpaceDefenderLevelConfig extends LevelDefinitionBase {
  missionKind: SpaceMissionKind;
  wavesInMission: number;
  enemyHpScale: number;
  enemySpeedScale: number;
  enemyFireRateScale: number;
  asteroidCount: number;
  hasBoss: boolean;
  bossHp: number;
  bossTitle: string;
  sectorTint: string;
  seed: number;
}

export function getSpaceDefenderLevel(levelInput: number): SpaceDefenderLevelConfig {
  const level = Math.max(1, Math.min(TOTAL_LEVELS_PER_GAME, Math.floor(levelInput)));
  const isBoss = level % 10 === 0;
  const tints = ['#040712', '#0a051a', '#041214', '#140612', '#0d0c05'];
  const sectorNames = ['Orion Belt', 'Nebula Drift', 'Cryo Void', 'Crimson Rift', 'Solar Core'];
  const sIdx = Math.floor((level - 1) / 20) % tints.length;

  const missionKind: SpaceMissionKind = isBoss
    ? 'boss-encounter'
    : level % 4 === 0
      ? 'asteroid-field'
      : level % 3 === 0
        ? 'swarm-blitz'
        : 'assault';

  const wavesInMission = isBoss ? 2 : Math.min(4, 1 + Math.floor(level / 30) + (level >= 8 ? 1 : 0));
  const bossTitles = [
    'Scout Dreadnought',
    'Plasma Carrier',
    'Twin-Core Cruiser',
    'Void Marauder',
    'Nova Behemoth',
    'Hyperion Battleship',
    'Omega Ravager',
    'Eclipse Sovereign',
    'Astral Leviathan',
    'GALACTIC EMPEROR',
  ];
  const bossTitle = bossTitles[Math.min(bossTitles.length - 1, Math.floor(level / 10) - 1)] ?? 'Sector Boss';
  const bossHp = 26 + level * 1.4;
  const asteroidCount = missionKind === 'asteroid-field' ? Math.min(14, 5 + Math.floor(level / 10)) : level >= 35 && level % 5 === 0 ? 4 : 0;

  let objectiveText = '';
  if (isBoss) objectiveText = `BOSS MISSION: Clear escort wave & destroy ${bossTitle}`;
  else if (missionKind === 'asteroid-field') objectiveText = `Navigate asteroid field & clear ${wavesInMission} enemy wave(s)`;
  else if (missionKind === 'swarm-blitz') objectiveText = `Defeat fast interceptor swarm (${wavesInMission} waves)`;
  else objectiveText = `Destroy all alien formations (${wavesInMission} wave${wavesInMission > 1 ? 's' : ''})`;

  const rewards = baseRewards(level, isBoss);
  return {
    level,
    gameId: 'space-defender',
    title: isBoss ? `Boss: ${bossTitle}` : `Mission ${level} • ${sectorNames[sIdx]}`,
    objectiveText,
    difficulty: getDifficultyForLevel(level),
    isBossOrSpecial: isBoss,
    themeName: sectorNames[sIdx],
    missionKind,
    wavesInMission,
    enemyHpScale: 1 + Math.floor(level / 25) * 0.5,
    enemySpeedScale: Math.min(2.1, 1 + level * 0.01),
    enemyFireRateScale: Math.min(2.2, 1 + level * 0.011),
    asteroidCount,
    hasBoss: isBoss,
    bossHp: Math.round(bossHp),
    bossTitle,
    sectorTint: tints[sIdx],
    seed: 3000 + level * 101,
    ...rewards,
  };
}

// ============================================================================
// 4. BRICK BREAKER — 100 LEVELS
// ============================================================================
export type BrickObjectiveType = 'clear-all' | 'target-gold' | 'timed-clear' | 'boss-core';
export type BrickEnvTheme = 'cyber-grid' | 'deep-space' | 'solar-forge' | 'emerald-matrix' | 'royal-vault';

export interface BrickBreakerLevelConfig extends LevelDefinitionBase {
  formationIndex: number;
  envTheme: BrickEnvTheme;
  objectiveType: BrickObjectiveType;
  ballBaseSpeed: number;
  lives: number;
  timeLimitSec: number | null;
  hasMovingBricks: boolean;
  hasSteelBumpers: boolean;
  seed: number;
}

export function getBrickBreakerLevel(levelInput: number): BrickBreakerLevelConfig {
  const level = Math.max(1, Math.min(TOTAL_LEVELS_PER_GAME, Math.floor(levelInput)));
  const isBoss = level % 10 === 0;
  const envs: BrickEnvTheme[] = ['cyber-grid', 'deep-space', 'solar-forge', 'emerald-matrix', 'royal-vault'];
  const envLabels = ['Cyber Grid', 'Deep Space', 'Solar Forge', 'Emerald Matrix', 'Royal Vault'];
  const eIdx = Math.floor((level - 1) / 20) % envs.length;

  const objectiveType: BrickObjectiveType = isBoss
    ? 'boss-core'
    : level % 5 === 0
      ? 'timed-clear'
      : level % 3 === 0
        ? 'target-gold'
        : 'clear-all';

  const timeLimitSec =
    objectiveType === 'timed-clear' || isBoss ? Math.max(65, 115 - Math.floor(level * 0.35)) : null;
  const hasMovingBricks = isBoss || (level >= 12 && level % 4 === 0);
  const hasSteelBumpers = isBoss || (level >= 15 && level % 3 === 0);
  const lives = level >= 70 && !isBoss && level % 7 === 0 ? 2 : 3;

  let objectiveText = '';
  if (objectiveType === 'boss-core') objectiveText = `BOSS REACTOR: Shatter all armored & moving core bricks in ${timeLimitSec}s`;
  else if (objectiveType === 'target-gold') objectiveText = `Destroy all glowing GOLD target bricks (or clear stage)`;
  else if (objectiveType === 'timed-clear') objectiveText = `Clear all breakable bricks within ${timeLimitSec}s`;
  else objectiveText = `Shatter all breakable bricks${hasMovingBricks ? ' (moving rows!)' : ''}`;

  const rewards = baseRewards(level, isBoss);
  return {
    level,
    gameId: 'brick-breaker',
    title: isBoss ? `Reactor Boss Stage ${level}` : `Prism Stage ${level}`,
    objectiveText,
    difficulty: getDifficultyForLevel(level),
    isBossOrSpecial: isBoss,
    themeName: envLabels[eIdx],
    formationIndex: (level - 1) % 12,
    envTheme: envs[eIdx],
    objectiveType,
    ballBaseSpeed: Math.min(7.4, 4.9 + level * 0.022),
    lives,
    timeLimitSec,
    hasMovingBricks,
    hasSteelBumpers,
    seed: 4000 + level * 113,
    ...rewards,
  };
}

// ============================================================================
// 5. PONG DUEL — 100 CHALLENGES & TOURNAMENT TIERS
// ============================================================================
export type PongSpecialBall = 'standard' | 'curve-spin' | 'turbo-rally' | 'ghost-pulse';
export type PongArenaTheme = 'neon-court' | 'cyber-ice' | 'solar-gold' | 'emerald-grid' | 'void-arena';

export interface PongDuelLevelConfig extends LevelDefinitionBase {
  aiSpeed: number;
  aiDeadzone: number;
  scoreLimit: number;
  ballBaseSpeed: number;
  specialBall: PongSpecialBall;
  arenaTheme: PongArenaTheme;
  targetRally: number | null;
  opponentName: string;
  playerPaddleH: number;
}

export function getPongDuelLevel(levelInput: number): PongDuelLevelConfig {
  const level = Math.max(1, Math.min(TOTAL_LEVELS_PER_GAME, Math.floor(levelInput)));
  const isBoss = level % 10 === 0;
  const themes: PongArenaTheme[] = ['neon-court', 'cyber-ice', 'solar-gold', 'emerald-grid', 'void-arena'];
  const themeNames = ['Neon Court', 'Cyber Ice', 'Solar Gold', 'Emerald Grid', 'Void Arena'];
  const tIdx = Math.floor((level - 1) / 20) % themes.length;

  const opponents = [
    'Spark Bot',
    'Vector AI',
    'Pulse Striker',
    'Cobalt Ace',
    'Prism Sentinel',
    'Vortex Pro',
    'Apex Phantom',
    'Hyperion AI',
    'Quantum Master',
    'ARCADE GRANDMASTER',
  ];
  const opponentName = opponents[Math.min(opponents.length - 1, Math.floor((level - 1) / 10))];

  const specialBall: PongSpecialBall = isBoss
    ? level % 20 === 0
      ? 'turbo-rally'
      : 'curve-spin'
    : level >= 15 && level % 6 === 0
      ? 'ghost-pulse'
      : level >= 10 && level % 4 === 0
        ? 'curve-spin'
        : level >= 8 && level % 5 === 0
          ? 'turbo-rally'
          : 'standard';

  const scoreLimit = isBoss ? 5 : level <= 20 ? 3 : level <= 60 ? 4 : 5;
  const targetRally = !isBoss && level % 7 === 0 ? Math.min(12, 4 + Math.floor(level / 14)) : null;
  const aiSpeed = Math.min(6.4, 2.7 + level * 0.036 + (isBoss ? 0.45 : 0));
  const aiDeadzone = Math.max(4, Math.round(22 - level * 0.17));
  const ballBaseSpeed = Math.min(7.2, 4.7 + level * 0.022);
  const playerPaddleH = Math.max(54, Math.round(78 - level * 0.2));

  let objectiveText = '';
  if (isBoss) objectiveText = `TOURNAMENT FINALS: Defeat ${opponentName} (First to ${scoreLimit}, ${specialBall})`;
  else if (targetRally) objectiveText = `Win match to ${scoreLimit} OR achieve a ${targetRally}-hit rally streak`;
  else if (specialBall !== 'standard') objectiveText = `Defeat ${opponentName} to ${scoreLimit} (${specialBall} ball!)`;
  else objectiveText = `Defeat ${opponentName} in a match to ${scoreLimit} points`;

  const rewards = baseRewards(level, isBoss);
  return {
    level,
    gameId: 'pong-duel',
    title: isBoss ? `Cup Final ${level}: ${opponentName}` : `Duel Tier ${level}`,
    objectiveText,
    difficulty: getDifficultyForLevel(level),
    isBossOrSpecial: isBoss,
    themeName: themeNames[tIdx],
    aiSpeed,
    aiDeadzone,
    scoreLimit,
    ballBaseSpeed,
    specialBall,
    arenaTheme: themes[tIdx],
    targetRally,
    opponentName,
    playerPaddleH,
    ...rewards,
  };
}

// ============================================================================
// 6. ROAD RUSH — 100 STAGES
// ============================================================================
export type RoadEnvTheme = 'neon-highway' | 'desert-canyon' | 'midnight-rain' | 'cyber-tunnel' | 'alpine-dusk';
export type RoadObjectiveType = 'distance' | 'coins' | 'near-miss' | 'time-trial' | 'boss-sprint';

export interface RoadRushLevelConfig extends LevelDefinitionBase {
  envTheme: RoadEnvTheme;
  objectiveType: RoadObjectiveType;
  targetDistance: number;
  targetCoins: number;
  targetNearMisses: number;
  timeLimitSec: number | null;
  baseSpeed: number;
  trafficDensity: number; // spawn interval ticks (lower = denser)
  laneChangers: boolean;
  seed: number;
}

export function getRoadRushLevel(levelInput: number): RoadRushLevelConfig {
  const level = Math.max(1, Math.min(TOTAL_LEVELS_PER_GAME, Math.floor(levelInput)));
  const isBoss = level % 10 === 0;
  const envs: RoadEnvTheme[] = ['neon-highway', 'desert-canyon', 'midnight-rain', 'cyber-tunnel', 'alpine-dusk'];
  const envLabels = ['Neon Highway', 'Desert Canyon', 'Midnight Rain', 'Cyber Tunnel', 'Alpine Dusk'];
  const eIdx = Math.floor((level - 1) / 20) % envs.length;

  const objectiveType: RoadObjectiveType = isBoss
    ? 'boss-sprint'
    : level % 4 === 0
      ? 'near-miss'
      : level % 3 === 0
        ? 'coins'
        : level % 5 === 0
          ? 'time-trial'
          : 'distance';

  const targetDistance = isBoss ? 650 + level * 14 : 350 + level * 11;
  const targetCoins = Math.min(28, 5 + Math.floor(level / 4));
  const targetNearMisses = Math.min(16, 3 + Math.floor(level / 8));
  const baseSpeed = Math.min(10.8, 5.2 + level * 0.052);
  const timeLimitSec =
    objectiveType === 'time-trial' || isBoss
      ? Math.max(28, Math.round(targetDistance / (baseSpeed * 11) + 14))
      : null;
  const trafficDensity = Math.max(22, Math.round(58 - level * 0.34));
  const laneChangers = isBoss || level >= 18;

  let objectiveText = '';
  if (objectiveType === 'boss-sprint') objectiveText = `BOSS HIGHWAY: Reach ${targetDistance}m in ${timeLimitSec}s (weaving traffic!)`;
  else if (objectiveType === 'coins') objectiveText = `Collect ${targetCoins} highway coins safely`;
  else if (objectiveType === 'near-miss') objectiveText = `Pull off ${targetNearMisses} clean near-misses`;
  else if (objectiveType === 'time-trial') objectiveText = `Time Trial: Drive ${targetDistance}m before ${timeLimitSec}s runs out`;
  else objectiveText = `Drive ${targetDistance}m across ${envLabels[eIdx]}`;

  const rewards = baseRewards(level, isBoss);
  return {
    level,
    gameId: 'road-rush',
    title: isBoss ? `Apex Gauntlet ${level}` : `Highway Stage ${level}`,
    objectiveText,
    difficulty: getDifficultyForLevel(level),
    isBossOrSpecial: isBoss,
    themeName: envLabels[eIdx],
    envTheme: envs[eIdx],
    objectiveType,
    targetDistance,
    targetCoins,
    targetNearMisses,
    timeLimitSec,
    baseSpeed,
    trafficDensity,
    laneChangers,
    seed: 6000 + level * 131,
    ...rewards,
  };
}

// ============================================================================
// 7. MAZE ESCAPE — 100 UNIQUE MAZES
// ============================================================================
export interface MazeEscapeLevelConfig extends LevelDefinitionBase {
  size: number; // odd 9..23
  seed: number;
  timeLimitSec: number;
  droneCount: number;
  trapCount: number;
  gemCount: number;
  requireAllGems: boolean;
  hasTreasureChest: boolean;
  droneTickMs: number;
  mazeTheme: 'cyber-vault' | 'emerald-ruins' | 'crimson-core' | 'solar-temple' | 'obsidian-lab';
}

export function getMazeEscapeLevel(levelInput: number): MazeEscapeLevelConfig {
  const level = Math.max(1, Math.min(TOTAL_LEVELS_PER_GAME, Math.floor(levelInput)));
  const isBoss = level % 10 === 0;
  const themes: MazeEscapeLevelConfig['mazeTheme'][] = [
    'cyber-vault',
    'emerald-ruins',
    'crimson-core',
    'solar-temple',
    'obsidian-lab',
  ];
  const themeNames = ['Cyber Vault', 'Emerald Ruins', 'Crimson Core', 'Solar Temple', 'Obsidian Lab'];
  const tIdx = Math.floor((level - 1) / 20) % themes.length;

  // Odd grid sizes scaling progressively from 9x9 up to 23x23
  const sizeStep = Math.min(7, Math.floor((level - 1) / 14));
  const size = 9 + sizeStep * 2; // 9, 11, 13, 15, 17, 19, 21, 23
  const droneCount = level < 3 ? 0 : Math.min(6, 1 + Math.floor(level / 18) + (isBoss ? 1 : 0));
  const trapCount = level < 6 ? 0 : Math.min(6, Math.floor(level / 16) + (isBoss ? 2 : 0));
  const gemCount = Math.min(9, 2 + Math.floor(level / 12));
  const requireAllGems = isBoss || (level >= 15 && level % 5 === 0);
  const hasTreasureChest = isBoss || level % 3 === 0;
  const timeLimitSec = Math.round(35 + size * 2.8 + (isBoss ? 12 : 0));
  const droneTickMs = Math.max(240, Math.round(540 - level * 2.6));

  const objectiveText = requireAllGems
    ? `Collect ALL ${gemCount} gems + Gold Key to unlock Exit in ${timeLimitSec}s`
    : `Grab Gold Key, evade ${droneCount} drone(s)${trapCount > 0 ? ` & ${trapCount} laser trap(s)` : ''}, reach Exit in ${timeLimitSec}s`;

  const rewards = baseRewards(level, isBoss);
  return {
    level,
    gameId: 'maze-escape',
    title: isBoss ? `Master Labyrinth ${level}` : `Maze Sector ${level}`,
    objectiveText,
    difficulty: getDifficultyForLevel(level),
    isBossOrSpecial: isBoss,
    themeName: themeNames[tIdx],
    size,
    seed: 7000 + level * 197,
    timeLimitSec,
    droneCount,
    trapCount,
    gemCount,
    requireAllGems,
    hasTreasureChest,
    droneTickMs,
    mazeTheme: themes[tIdx],
    ...rewards,
  };
}

// ============================================================================
// 8. MEMORY MASTER — 100 LEVELS
// ============================================================================
export type MemoryThemeId = 'arcade' | 'cosmic' | 'gems' | 'cyber-fauna' | 'retro-tech' | 'mythic';

export interface MemoryMasterLevelConfig extends LevelDefinitionBase {
  cols: number;
  rows: number;
  pairs: number;
  timeLimitSec: number;
  moveLimit: number | null;
  minStreakTarget: number;
  cardTheme: MemoryThemeId;
  seed: number;
}

export function getMemoryMasterLevel(levelInput: number): MemoryMasterLevelConfig {
  const level = Math.max(1, Math.min(TOTAL_LEVELS_PER_GAME, Math.floor(levelInput)));
  const isBoss = level % 10 === 0;
  const themes: MemoryThemeId[] = ['arcade', 'cosmic', 'gems', 'cyber-fauna', 'retro-tech', 'mythic'];
  const themeNames = ['Arcade Classics', 'Cosmic Fleet', 'Neon Gems', 'Cyber Fauna', 'Retro Tech', 'Mythic Relics'];
  const tIdx = (level - 1) % themes.length;

  let cols = 4;
  let rows = 3;
  if (level <= 8) {
    cols = 4;
    rows = 2; // 4 pairs (8 cards)
  } else if (level <= 25) {
    cols = 4;
    rows = 3; // 6 pairs (12 cards)
  } else if (level <= 55) {
    cols = 4;
    rows = 4; // 8 pairs (16 cards)
  } else if (level <= 80) {
    cols = 5;
    rows = 4; // 10 pairs (20 cards)
  } else {
    cols = 6;
    rows = 4; // 12 pairs (24 cards)
  }

  const pairs = (cols * rows) / 2;
  const timeLimitSec = Math.max(
    pairs * 4 + 14,
    Math.round(pairs * 8.5 - level * 0.25 + (isBoss ? -6 : 0))
  );
  const moveLimit =
    isBoss || level % 4 === 0 ? Math.round(pairs * 2.1 + Math.max(3, 8 - Math.floor(level / 20))) : null;
  const minStreakTarget = isBoss ? 3 : level % 5 === 0 ? 2 : 0;

  let objectiveText = '';
  if (isBoss) objectiveText = `MIND TRIAL: Match ${pairs} pairs in ${timeLimitSec}s & max ${moveLimit} moves`;
  else if (moveLimit) objectiveText = `Match ${pairs} pairs within ${moveLimit} moves & ${timeLimitSec}s`;
  else if (minStreakTarget > 0) objectiveText = `Match ${pairs} pairs & hit a ${minStreakTarget}× combo streak`;
  else objectiveText = `Match all ${pairs} ${themeNames[tIdx]} pairs before ${timeLimitSec}s`;

  const rewards = baseRewards(level, isBoss);
  return {
    level,
    gameId: 'memory-master',
    title: isBoss ? `Grandmaster Trial ${level}` : `Memory Stage ${level}`,
    objectiveText,
    difficulty: getDifficultyForLevel(level),
    isBossOrSpecial: isBoss,
    themeName: themeNames[tIdx],
    cols,
    rows,
    pairs,
    timeLimitSec,
    moveLimit,
    minStreakTarget,
    cardTheme: themes[tIdx],
    seed: 8000 + level * 163,
    ...rewards,
  };
}

export function getLevelMeta(gameId: GameId, level: number): LevelDefinitionBase {
  switch (gameId) {
    case 'snake-classic':
      return getSnakeClassicLevel(level);
    case 'snake-neon':
      return getSnakeNeonLevel(level);
    case 'space-defender':
      return getSpaceDefenderLevel(level);
    case 'brick-breaker':
      return getBrickBreakerLevel(level);
    case 'pong-duel':
      return getPongDuelLevel(level);
    case 'road-rush':
      return getRoadRushLevel(level);
    case 'maze-escape':
      return getMazeEscapeLevel(level);
    case 'memory-master':
      return getMemoryMasterLevel(level);
  }
}
