import {
  ACHIEVEMENTS_CATALOG,
  DEFAULT_OWNED_IDS,
  GAME_MAP,
  GAMES_CATALOG,
  getLevelInfo,
  getStoreItem,
  MISSIONS_CATALOG,
  STORE_CATALOG,
} from '../data/catalog';
import { getLevelMeta, TOTAL_LEVELS_PER_GAME } from '../data/levels';
import type {
  ArcadeStateSnapshot,
  CompletedLevelRecord,
  GameId,
  GameLevelProgress,
  GameSessionResult,
  GameStats,
  LeaderboardEntry,
  MissionDefinition,
  MissionState,
  SessionRewardSummary,
} from '../types/arcade';

const STORE_CATALOG_IDS = STORE_CATALOG.map((item) => item.id);

export const STORAGE_KEY = 'mobeen_pocket_arcade_v1'; // Preserved key for 100% backward compatibility
const SCHEMA_VERSION = 2;

export function getTodayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getWeekKey(now = new Date()): string {
  const temp = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const day = temp.getUTCDay() || 7;
  temp.setUTCDate(temp.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(temp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((temp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${temp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function createEmptyStats(): Record<GameId, GameStats> {
  const result = {} as Record<GameId, GameStats>;
  for (const game of GAMES_CATALOG) {
    result[game.id] = {
      plays: 0,
      highScore: 0,
      totalScore: 0,
    };
  }
  return result;
}

function createEmptyLevelProgress(): Record<GameId, GameLevelProgress> {
  const result = {} as Record<GameId, GameLevelProgress>;
  for (const game of GAMES_CATALOG) {
    result[game.id] = {
      highestUnlockedLevel: 1,
      currentLevel: 1,
      completedLevels: {},
    };
  }
  return result;
}

function createEmptyLeaderboard(): Record<GameId, LeaderboardEntry[]> {
  const result = {} as Record<GameId, LeaderboardEntry[]>;
  for (const game of GAMES_CATALOG) {
    result[game.id] = [];
  }
  return result;
}

function createEmptyMissions(): Record<string, MissionState> {
  const result: Record<string, MissionState> = {};
  for (const m of MISSIONS_CATALOG) {
    result[m.id] = { progress: 0, completed: false, claimed: false };
  }
  return result;
}

export function createInitialState(): ArcadeStateSnapshot {
  const now = Date.now();
  return {
    version: SCHEMA_VERSION,
    profile: {
      id: `guest-${Math.random().toString(36).slice(2, 10)}`,
      displayName: 'ARCADE PLAYER',
      title: 'Pocket Rookie',
      mode: 'guest',
      createdAt: now,
      xp: 0,
      coins: 120,
      totalCoinsEarned: 120,
      badges: ['Guest Founder'],
    },
    inventory: [...DEFAULT_OWNED_IDS],
    equipped: {
      'snake-skin': 'snake-skin-cyber-cyan',
      'ship-skin': 'ship-skin-vanguard',
      'vehicle-skin': 'vehicle-skin-crimson-gt',
      'paddle-skin': 'paddle-skin-neon-edge',
      'weapon-fx': 'weapon-fx-cyan-plasma',
      'pixel-theme': 'pixel-theme-obsidian',
      avatar: 'avatar-cyber-visor',
      background: 'bg-obsidian',
      effect: 'fx-standard',
    },
    stats: createEmptyStats(),
    levelProgress: createEmptyLevelProgress(),
    claimedMilestones: [],
    recentGames: [],
    missions: createEmptyMissions(),
    achievements: {},
    leaderboard: createEmptyLeaderboard(),
    settings: {
      audio: {
        muted: false,
        sfxVolume: 0.7,
        musicVolume: 0.3,
        musicEnabled: false,
      },
      crtScanlines: false,
      reducedMotion: false,
      touchControlSize: 'standard',
      showFps: false,
    },
    dailyDateKey: getTodayKey(),
    weeklyDateKey: getWeekKey(),
    dailyGamesPlayed: 0,
    dailyScoreAccumulated: 0,
    dailyLevelsCompleted: 0,
    weeklyGamesPlayed: 0,
    weeklyScoreAccumulated: 0,
    weeklyLevelsCompleted: 0,
    totalGamesPlayed: 0,
    totalLevelsCompleted: 0,
    perfectLevelsTotal: 0,
    bossLevelsTotal: 0,
    mazeClearsTotal: 0,
    memoryClearsTotal: 0,
    pongWinsTotal: 0,
    spaceBossesDefeatedTotal: 0,
    bricksBrokenTotal: 0,
    roadNearMissesTotal: 0,
    roadCoinsTotal: 0,
    foodEatenTotal: 0,
  };
}

export function normalizeDateRollovers(state: ArcadeStateSnapshot): ArcadeStateSnapshot {
  const today = getTodayKey();
  const week = getWeekKey();
  let next = state;

  if (state.dailyDateKey !== today) {
    const missions = { ...state.missions };
    for (const m of MISSIONS_CATALOG) {
      if (m.tier === 'daily') {
        missions[m.id] = { progress: 0, completed: false, claimed: false };
      }
    }
    next = {
      ...next,
      dailyDateKey: today,
      dailyGamesPlayed: 0,
      dailyScoreAccumulated: 0,
      dailyLevelsCompleted: 0,
      missions,
    };
  }

  if (state.weeklyDateKey !== week) {
    const missions = { ...next.missions };
    for (const m of MISSIONS_CATALOG) {
      if (m.tier === 'weekly') {
        missions[m.id] = { progress: 0, completed: false, claimed: false };
      }
    }
    next = {
      ...next,
      weeklyDateKey: week,
      weeklyGamesPlayed: 0,
      weeklyScoreAccumulated: 0,
      weeklyLevelsCompleted: 0,
      missions,
    };
  }

  return next;
}

function countCompletedLevelsAcrossGames(lp: Record<GameId, GameLevelProgress>): {
  total: number;
  perfect: number;
  boss: number;
} {
  let total = 0;
  let perfect = 0;
  let boss = 0;
  for (const game of GAMES_CATALOG) {
    const entries = Object.entries(lp[game.id]?.completedLevels ?? {});
    total += entries.length;
    for (const [lvlStr, rec] of entries) {
      const lvl = Number(lvlStr);
      if (rec.perfect) perfect += 1;
      if (lvl % 10 === 0) boss += 1;
    }
  }
  return { total, perfect, boss };
}

/**
 * Safely hydrates and migrates both v1 and v2 save files without resetting any
 * existing player XP, coins, high scores, inventory, achievements, or missions.
 */
export function sanitizeAndHydrateSnapshot(parsed: Partial<ArcadeStateSnapshot>): ArcadeStateSnapshot {
  const base = createInitialState();
  const validStoreIds = new Set([...DEFAULT_OWNED_IDS, ...STORE_CATALOG_IDS]);

  const mergedStats = createEmptyStats();
  for (const game of GAMES_CATALOG) {
    const rawStat = parsed.stats?.[game.id];
    if (rawStat && typeof rawStat === 'object') {
      const safePlays =
        typeof rawStat.plays === 'number' && Number.isFinite(rawStat.plays) && rawStat.plays >= 0
          ? Math.floor(rawStat.plays)
          : 0;
      const safeHigh =
        typeof rawStat.highScore === 'number' &&
        Number.isFinite(rawStat.highScore) &&
        rawStat.highScore >= 0 &&
        rawStat.highScore <= game.maxValidScore
          ? Math.floor(rawStat.highScore)
          : 0;
      const safeTotal =
        typeof rawStat.totalScore === 'number' && Number.isFinite(rawStat.totalScore) && rawStat.totalScore >= 0
          ? Math.floor(rawStat.totalScore)
          : safeHigh;

      mergedStats[game.id] = {
        ...mergedStats[game.id],
        ...rawStat,
        plays: safePlays,
        highScore: safeHigh,
        totalScore: Math.max(safeHigh, safeTotal),
      };
    }
  }

  const mergedLevelProgress = createEmptyLevelProgress();
  for (const game of GAMES_CATALOG) {
    const rawLp = parsed.levelProgress?.[game.id];
    if (rawLp && typeof rawLp === 'object') {
      const completedLevels: Record<number, CompletedLevelRecord> = {};
      let maxCompleted = 0;
      if (rawLp.completedLevels && typeof rawLp.completedLevels === 'object') {
        for (const [lvlKey, rec] of Object.entries(rawLp.completedLevels)) {
          const lvlNum = Number(lvlKey);
          if (
            Number.isInteger(lvlNum) &&
            lvlNum >= 1 &&
            lvlNum <= TOTAL_LEVELS_PER_GAME &&
            rec &&
            typeof rec === 'object'
          ) {
            const safeBest =
              typeof rec.bestScore === 'number' &&
              Number.isFinite(rec.bestScore) &&
              rec.bestScore >= 0 &&
              rec.bestScore <= game.maxValidScore
                ? Math.floor(rec.bestScore)
                : 0;
            const stars = rec.stars === 3 ? 3 : rec.stars === 2 ? 2 : 1;
            completedLevels[lvlNum] = {
              bestScore: safeBest,
              stars,
              perfect: Boolean(rec.perfect),
              completedAt: typeof rec.completedAt === 'number' ? rec.completedAt : Date.now(),
            };
            if (lvlNum > maxCompleted) maxCompleted = lvlNum;
          }
        }
      }
      const rawHighest =
        typeof rawLp.highestUnlockedLevel === 'number' && Number.isFinite(rawLp.highestUnlockedLevel)
          ? Math.floor(rawLp.highestUnlockedLevel)
          : 1;
      const highestUnlockedLevel = Math.min(
        TOTAL_LEVELS_PER_GAME,
        Math.max(1, Math.min(maxCompleted + 1, rawHighest), maxCompleted + 1 > TOTAL_LEVELS_PER_GAME ? TOTAL_LEVELS_PER_GAME : maxCompleted + 1)
      );
      const rawCurrent =
        typeof rawLp.currentLevel === 'number' && Number.isFinite(rawLp.currentLevel)
          ? Math.floor(rawLp.currentLevel)
          : highestUnlockedLevel;
      const currentLevel = Math.max(1, Math.min(highestUnlockedLevel, rawCurrent));

      mergedLevelProgress[game.id] = {
        highestUnlockedLevel,
        currentLevel,
        completedLevels,
      };
    }
  }

  const levelCounts = countCompletedLevelsAcrossGames(mergedLevelProgress);

  const mergedLeaderboard = createEmptyLeaderboard();
  for (const game of GAMES_CATALOG) {
    if (Array.isArray(parsed.leaderboard?.[game.id])) {
      mergedLeaderboard[game.id] = parsed.leaderboard[game.id]
        .filter(
          (e) =>
            e &&
            typeof e === 'object' &&
            typeof e.score === 'number' &&
            Number.isFinite(e.score) &&
            e.score >= 0 &&
            e.score <= game.maxValidScore &&
            typeof e.playerName === 'string'
        )
        .slice(0, 15)
        .map((e) => ({
          ...e,
          gameId: game.id,
          score: Math.floor(e.score),
          playerName: e.playerName.slice(0, 20) || 'ARCADE PLAYER',
          source: 'local-guest' as const,
        }));
    }
  }

  const mergedMissions = createEmptyMissions();
  for (const m of MISSIONS_CATALOG) {
    const rawM = parsed.missions?.[m.id];
    if (rawM && typeof rawM === 'object') {
      const safeProgress =
        typeof rawM.progress === 'number' && Number.isFinite(rawM.progress)
          ? Math.min(m.target, Math.max(0, Math.floor(rawM.progress)))
          : 0;
      mergedMissions[m.id] = {
        progress: safeProgress,
        completed: Boolean(rawM.completed) && safeProgress >= m.target,
        claimed: Boolean(rawM.claimed) && Boolean(rawM.completed) && safeProgress >= m.target,
        completedAt: typeof rawM.completedAt === 'number' ? rawM.completedAt : undefined,
        claimedAt: typeof rawM.claimedAt === 'number' ? rawM.claimedAt : undefined,
      };
    }
  }

  const rawInventory = Array.isArray(parsed.inventory)
    ? parsed.inventory.filter((id): id is string => typeof id === 'string' && validStoreIds.has(id))
    : [];
  const inventorySet = new Set<string>([...DEFAULT_OWNED_IDS, ...rawInventory]);

  const rawEquipped = (parsed.equipped ?? {}) as Partial<ArcadeStateSnapshot['equipped']>;
  const pickOwned = (cat: keyof ArcadeStateSnapshot['equipped'], fallback: string) => {
    const candidate = rawEquipped[cat];
    return typeof candidate === 'string' && inventorySet.has(candidate) ? candidate : fallback;
  };

  const safeXp =
    typeof parsed.profile?.xp === 'number' && Number.isFinite(parsed.profile.xp) && parsed.profile.xp >= 0
      ? Math.min(10_000_000, Math.floor(parsed.profile.xp))
      : base.profile.xp;
  const safeCoins =
    typeof parsed.profile?.coins === 'number' && Number.isFinite(parsed.profile.coins) && parsed.profile.coins >= 0
      ? Math.min(10_000_000, Math.floor(parsed.profile.coins))
      : base.profile.coins;

  const safeNonNeg = (val: unknown, fallback = 0): number =>
    typeof val === 'number' && Number.isFinite(val) && val >= 0 ? Math.floor(val) : fallback;

  const hydrated: ArcadeStateSnapshot = {
    ...base,
    ...parsed,
    version: SCHEMA_VERSION,
    profile: {
      ...base.profile,
      ...(parsed.profile ?? {}),
      displayName:
        typeof parsed.profile?.displayName === 'string' && parsed.profile.displayName.trim().length > 0
          ? parsed.profile.displayName.trim().slice(0, 20)
          : base.profile.displayName,
      mode: parsed.profile?.mode === 'local-account' ? 'local-account' : 'guest',
      xp: safeXp,
      coins: safeCoins,
      totalCoinsEarned: Math.max(safeCoins, safeNonNeg(parsed.profile?.totalCoinsEarned, safeCoins)),
      title: getLevelInfo(safeXp).rankTitle,
      badges: Array.isArray(parsed.profile?.badges)
        ? Array.from(new Set(parsed.profile.badges.filter((b): b is string => typeof b === 'string').slice(0, 40)))
        : base.profile.badges,
    },
    inventory: Array.from(inventorySet),
    equipped: {
      'snake-skin': pickOwned('snake-skin', base.equipped['snake-skin']),
      'ship-skin': pickOwned('ship-skin', base.equipped['ship-skin']),
      'vehicle-skin': pickOwned('vehicle-skin', base.equipped['vehicle-skin']),
      'paddle-skin': pickOwned('paddle-skin', base.equipped['paddle-skin']),
      'weapon-fx': pickOwned('weapon-fx', base.equipped['weapon-fx']),
      'pixel-theme': pickOwned('pixel-theme', base.equipped['pixel-theme']),
      avatar: pickOwned('avatar', base.equipped.avatar),
      background: pickOwned('background', base.equipped.background),
      effect: pickOwned('effect', base.equipped.effect),
    },
    stats: mergedStats,
    levelProgress: mergedLevelProgress,
    claimedMilestones: Array.isArray(parsed.claimedMilestones)
      ? Array.from(new Set(parsed.claimedMilestones.filter((m): m is string => typeof m === 'string')))
      : [],
    leaderboard: mergedLeaderboard,
    missions: mergedMissions,
    achievements:
      parsed.achievements && typeof parsed.achievements === 'object' && !Array.isArray(parsed.achievements)
        ? parsed.achievements
        : {},
    settings: {
      ...base.settings,
      ...(parsed.settings ?? {}),
      audio: {
        ...base.settings.audio,
        ...(parsed.settings?.audio ?? {}),
      },
    },
    recentGames: Array.isArray(parsed.recentGames)
      ? parsed.recentGames.filter((id): id is GameId => id in GAME_MAP).slice(0, 8)
      : [],
    dailyGamesPlayed: safeNonNeg(parsed.dailyGamesPlayed),
    dailyScoreAccumulated: safeNonNeg(parsed.dailyScoreAccumulated),
    dailyLevelsCompleted: safeNonNeg(parsed.dailyLevelsCompleted),
    weeklyGamesPlayed: safeNonNeg(parsed.weeklyGamesPlayed),
    weeklyScoreAccumulated: safeNonNeg(parsed.weeklyScoreAccumulated),
    weeklyLevelsCompleted: safeNonNeg(parsed.weeklyLevelsCompleted),
    totalGamesPlayed: safeNonNeg(parsed.totalGamesPlayed),
    totalLevelsCompleted: Math.max(levelCounts.total, safeNonNeg(parsed.totalLevelsCompleted)),
    perfectLevelsTotal: Math.max(levelCounts.perfect, safeNonNeg(parsed.perfectLevelsTotal)),
    bossLevelsTotal: Math.max(levelCounts.boss, safeNonNeg(parsed.bossLevelsTotal)),
    mazeClearsTotal: safeNonNeg(parsed.mazeClearsTotal),
    memoryClearsTotal: safeNonNeg(parsed.memoryClearsTotal),
    pongWinsTotal: safeNonNeg(parsed.pongWinsTotal),
    spaceBossesDefeatedTotal: safeNonNeg(parsed.spaceBossesDefeatedTotal),
    bricksBrokenTotal: safeNonNeg(parsed.bricksBrokenTotal),
    roadNearMissesTotal: safeNonNeg(parsed.roadNearMissesTotal),
    roadCoinsTotal: safeNonNeg(parsed.roadCoinsTotal),
    foodEatenTotal: safeNonNeg(parsed.foodEatenTotal),
  };

  return normalizeDateRollovers(hydrated);
}

export function validateAndParseBackup(
  jsonText: string
): { ok: true; state: ArcadeStateSnapshot } | { ok: false; error: string } {
  if (!jsonText || typeof jsonText !== 'string') {
    return { ok: false, error: 'Backup content is empty.' };
  }
  if (jsonText.length > 524_288) {
    return { ok: false, error: 'Backup file exceeds 512 KB safety limit.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Backup root must be a JSON object.' };
  }

  const root = parsed as Record<string, unknown>;
  if ('platform' in root && root.platform !== 'MOBEEN POCKET ARCADE') {
    return { ok: false, error: 'Backup is not from MOBEEN POCKET ARCADE.' };
  }

  const candidate = (root.data ?? root) as Record<string, unknown>;
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return { ok: false, error: 'Missing backup data object.' };
  }

  const profile = candidate.profile as Record<string, unknown> | undefined;
  const stats = candidate.stats as Record<string, unknown> | undefined;
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) {
    return { ok: false, error: 'Backup is missing valid profile data.' };
  }
  if (!stats || typeof stats !== 'object' || Array.isArray(stats)) {
    return { ok: false, error: 'Backup is missing valid game stats.' };
  }
  if (typeof profile.displayName !== 'string' || profile.displayName.trim().length === 0) {
    return { ok: false, error: 'Profile displayName is missing or invalid.' };
  }
  if (typeof profile.xp !== 'number' || !Number.isFinite(profile.xp) || profile.xp < 0) {
    return { ok: false, error: 'Profile XP value is corrupted or negative.' };
  }
  if (typeof profile.coins !== 'number' || !Number.isFinite(profile.coins) || profile.coins < 0) {
    return { ok: false, error: 'Profile coins value is corrupted or negative.' };
  }

  for (const game of GAMES_CATALOG) {
    const gStat = stats[game.id] as Record<string, unknown> | undefined;
    if (gStat && typeof gStat === 'object') {
      if (
        typeof gStat.highScore === 'number' &&
        (!Number.isFinite(gStat.highScore) || gStat.highScore < 0 || gStat.highScore > game.maxValidScore)
      ) {
        return { ok: false, error: `Tampered high score detected for ${game.title}.` };
      }
    }
  }

  return {
    ok: true,
    state: sanitizeAndHydrateSnapshot(candidate as Partial<ArcadeStateSnapshot>),
  };
}

export function loadArcadeState(): ArcadeStateSnapshot {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<ArcadeStateSnapshot>;
    if (!parsed || typeof parsed !== 'object') return createInitialState();
    return sanitizeAndHydrateSnapshot(parsed);
  } catch {
    return createInitialState();
  }
}

export function saveArcadeState(state: ArcadeStateSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function validateSessionResult(result: GameSessionResult): { valid: boolean; reason?: string } {
  const meta = GAME_MAP[result.gameId];
  if (!meta) return { valid: false, reason: 'Unknown game ID' };
  if (!Number.isFinite(result.score) || result.score < 0) {
    return { valid: false, reason: 'Score must be a non-negative finite number' };
  }
  if (result.score > meta.maxValidScore) {
    return { valid: false, reason: 'Score exceeds valid arcade bounds' };
  }
  if (!Number.isFinite(result.durationSeconds) || result.durationSeconds < 0) {
    return { valid: false, reason: 'Invalid session duration' };
  }
  if (
    result.metrics.levelNumber !== undefined &&
    (!Number.isInteger(result.metrics.levelNumber) ||
      result.metrics.levelNumber < 1 ||
      result.metrics.levelNumber > TOTAL_LEVELS_PER_GAME)
  ) {
    return { valid: false, reason: 'Invalid level number' };
  }
  return { valid: true };
}

function evaluateMissionProgress(
  mission: MissionDefinition,
  prev: MissionState,
  result: GameSessionResult,
  stateAfterStats: ArcadeStateSnapshot
): MissionState {
  if (prev.completed) return prev;

  let nextProgress = prev.progress;
  const m = result.metrics;

  switch (mission.evaluatorKey) {
    case 'snake-score':
      if (result.gameId === 'snake-classic') nextProgress = Math.max(nextProgress, Math.floor(result.score));
      break;
    case 'snake-neon-score':
      if (result.gameId === 'snake-neon') nextProgress = Math.max(nextProgress, Math.floor(result.score));
      break;
    case 'space-waves':
      if (result.gameId === 'space-defender') nextProgress = Math.max(nextProgress, m.wavesSurvived ?? 0);
      break;
    case 'space-boss':
      if (mission.mode === 'cumulative') {
        nextProgress = stateAfterStats.spaceBossesDefeatedTotal;
      } else if (result.gameId === 'space-defender') {
        nextProgress = Math.max(nextProgress, m.bossesDefeated ?? (m.bossDefeated ? 1 : 0));
      }
      break;
    case 'brick-stages':
      if (result.gameId === 'brick-breaker') nextProgress = Math.max(nextProgress, m.stagesCleared ?? 0);
      break;
    case 'brick-score':
      if (result.gameId === 'brick-breaker') nextProgress = Math.max(nextProgress, Math.floor(result.score));
      break;
    case 'brick-broken-total':
      nextProgress = stateAfterStats.bricksBrokenTotal;
      break;
    case 'pong-wins':
      nextProgress = stateAfterStats.pongWinsTotal;
      break;
    case 'pong-rally':
      if (result.gameId === 'pong-duel') nextProgress = Math.max(nextProgress, m.rallyStreak ?? 0);
      break;
    case 'road-distance':
      if (result.gameId === 'road-rush') nextProgress = Math.max(nextProgress, Math.floor(m.distanceMeters ?? 0));
      break;
    case 'road-nearmiss-total':
      nextProgress = stateAfterStats.roadNearMissesTotal;
      break;
    case 'road-coins-total':
      nextProgress = stateAfterStats.roadCoinsTotal;
      break;
    case 'maze-no-life-loss':
      if (result.gameId === 'maze-escape' && (m.completedLevel || m.levelCompleted) && (m.livesLost ?? 0) === 0) {
        nextProgress = 1;
      }
      break;
    case 'maze-clears':
      nextProgress = stateAfterStats.mazeClearsTotal;
      break;
    case 'memory-clears':
      nextProgress = stateAfterStats.memoryClearsTotal;
      break;
    case 'memory-fast':
      if (
        result.gameId === 'memory-master' &&
        result.completed &&
        typeof m.timeSeconds === 'number' &&
        m.timeSeconds <= 35
      ) {
        nextProgress = 1;
      }
      break;
    case 'memory-perfect':
      if (result.gameId === 'memory-master' && result.completed && m.perfectRun) {
        nextProgress = 1;
      }
      break;
    case 'total-games':
      nextProgress = stateAfterStats.totalGamesPlayed;
      break;
    case 'distinct-games-played':
      nextProgress = Object.values(stateAfterStats.stats).filter((g) => g.plays > 0).length;
      break;
    case 'daily-games':
      nextProgress = stateAfterStats.dailyGamesPlayed;
      break;
    case 'daily-score':
      nextProgress = stateAfterStats.dailyScoreAccumulated;
      break;
    case 'daily-levels':
      nextProgress = stateAfterStats.dailyLevelsCompleted;
      break;
    case 'weekly-games':
      nextProgress = stateAfterStats.weeklyGamesPlayed;
      break;
    case 'weekly-score':
      nextProgress = stateAfterStats.weeklyScoreAccumulated;
      break;
    case 'weekly-levels':
      nextProgress = stateAfterStats.weeklyLevelsCompleted;
      break;
    case 'event-high-score':
      nextProgress = Math.max(nextProgress, Math.floor(result.score));
      break;
    case 'game-levels-completed':
      if (mission.gameId) {
        nextProgress = Object.keys(stateAfterStats.levelProgress[mission.gameId]?.completedLevels ?? {}).length;
      }
      break;
    case 'total-levels-completed':
      nextProgress = stateAfterStats.totalLevelsCompleted;
      break;
    case 'perfect-levels-total':
      nextProgress = stateAfterStats.perfectLevelsTotal;
      break;
    case 'boss-levels-total':
      nextProgress = stateAfterStats.bossLevelsTotal;
      break;
    case 'food-eaten-total':
      nextProgress = stateAfterStats.foodEatenTotal;
      break;
  }

  const clamped = Math.min(mission.target, Math.max(0, nextProgress));
  const completed = clamped >= mission.target;
  return {
    ...prev,
    progress: clamped,
    completed,
    completedAt: completed ? Date.now() : undefined,
  };
}

/**
 * Pure verified state transition for every completed/ended game session:
 * validates bounds, unlocks next level on victory, awards level + perfect + milestone
 * (every 10th level) bonuses without duplication, updates stats/leaderboard/missions/achievements.
 */
export function recordVerifiedSession(
  currentState: ArcadeStateSnapshot,
  rawResult: GameSessionResult
): { nextState: ArcadeStateSnapshot; summary: SessionRewardSummary | null } {
  const validation = validateSessionResult(rawResult);
  if (!validation.valid) {
    return { nextState: currentState, summary: null };
  }

  const result: GameSessionResult = {
    ...rawResult,
    score: Math.floor(rawResult.score),
    durationSeconds: Math.max(0, Math.round(rawResult.durationSeconds)),
  };

  const state = normalizeDateRollovers(currentState);
  const prevGameStats = state.stats[result.gameId];
  const previousHighScore = prevGameStats.highScore;
  const isNewHighScore = result.score > previousHighScore;

  // Handle 100-Level Progression & Milestone Verification
  const prevLp = state.levelProgress[result.gameId];
  const levelNum = result.metrics.levelNumber;
  const didCompleteLevel = Boolean(
    levelNum &&
      (result.metrics.levelCompleted || result.metrics.completedLevel || result.completed) &&
      levelNum <= prevLp.highestUnlockedLevel
  );

  let nextLp: GameLevelProgress = prevLp;
  let unlockedNextLevel: number | null = null;
  let levelXp = 0;
  let levelCoins = 0;
  let perfectBonusCoins = 0;
  let milestoneBonusCoins = 0;
  let milestoneBonusXp = 0;
  const nextClaimedMilestones = new Set(state.claimedMilestones);
  const nextBadges = new Set(state.profile.badges);

  if (didCompleteLevel && levelNum) {
    const lvlMeta = getLevelMeta(result.gameId, levelNum);
    const prevRec = prevLp.completedLevels[levelNum];
    const isFirstClearOfLevel = !prevRec;
    const isPerfect = Boolean(result.metrics.perfectRun);
    const starsEarned: 1 | 2 | 3 = result.metrics.starsEarned ?? (isPerfect ? 3 : 2);

    // First clear grants full level reward; replays still grant fair reduced reward
    levelXp = isFirstClearOfLevel ? lvlMeta.xpReward : Math.round(lvlMeta.xpReward * 0.35);
    levelCoins = isFirstClearOfLevel ? lvlMeta.coinReward : Math.round(lvlMeta.coinReward * 0.35);

    if (isPerfect && (!prevRec || !prevRec.perfect)) {
      perfectBonusCoins = Math.max(15, Math.round(lvlMeta.coinReward * 0.45));
    }

    // Special reward for every 10th level (claimed once per game+milestone)
    const milestoneKey = `${result.gameId}:milestone:${levelNum}`;
    if (lvlMeta.isBossOrSpecial && !nextClaimedMilestones.has(milestoneKey)) {
      nextClaimedMilestones.add(milestoneKey);
      milestoneBonusCoins = lvlMeta.milestoneBonusCoins;
      milestoneBonusXp = lvlMeta.milestoneBonusXp;
      if (levelNum === 10 || levelNum === 50 || levelNum === 100) {
        nextBadges.add(`${GAME_MAP[result.gameId].title} L${levelNum}`);
      }
    }

    const nextUnlocked = Math.min(
      TOTAL_LEVELS_PER_GAME,
      Math.max(prevLp.highestUnlockedLevel, levelNum + 1)
    );
    if (nextUnlocked > prevLp.highestUnlockedLevel) {
      unlockedNextLevel = nextUnlocked;
    }

    nextLp = {
      highestUnlockedLevel: nextUnlocked,
      currentLevel: Math.min(TOTAL_LEVELS_PER_GAME, Math.max(prevLp.currentLevel, nextUnlocked)),
      completedLevels: {
        ...prevLp.completedLevels,
        [levelNum]: {
          bestScore: Math.max(prevRec?.bestScore ?? 0, result.score),
          stars: Math.max(prevRec?.stars ?? 1, starsEarned) as 1 | 2 | 3,
          perfect: Boolean(prevRec?.perfect || isPerfect),
          completedAt: result.timestamp,
        },
      },
    };
  }

  // Base effort reward (even on retries/endless runs)
  const effortXp = didCompleteLevel
    ? levelXp + milestoneBonusXp
    : Math.max(12, Math.min(260, Math.round(12 + result.score * 0.12)));
  const effortCoins = didCompleteLevel
    ? levelCoins + perfectBonusCoins + milestoneBonusCoins + Math.min(50, result.metrics.coinsCollected ?? 0)
    : Math.max(6, Math.min(140, Math.round(6 + result.score * 0.045 + (result.metrics.coinsCollected ?? 0))));

  const updatedGameStats: GameStats = {
    ...prevGameStats,
    plays: prevGameStats.plays + 1,
    highScore: Math.max(prevGameStats.highScore, result.score),
    totalScore: prevGameStats.totalScore + result.score,
    bestStage: Math.max(prevGameStats.bestStage ?? 0, result.metrics.stagesCleared ?? levelNum ?? 0) || prevGameStats.bestStage,
    bestWave: Math.max(prevGameStats.bestWave ?? 0, result.metrics.wavesSurvived ?? 0) || prevGameStats.bestWave,
    bestDistance:
      Math.max(prevGameStats.bestDistance ?? 0, Math.floor(result.metrics.distanceMeters ?? 0)) ||
      prevGameStats.bestDistance,
    wins: (prevGameStats.wins ?? 0) + (result.metrics.wonMatch ? 1 : 0),
    bestTimeSeconds:
      result.completed && typeof result.metrics.timeSeconds === 'number' && result.metrics.timeSeconds > 0
        ? prevGameStats.bestTimeSeconds
          ? Math.min(prevGameStats.bestTimeSeconds, result.metrics.timeSeconds)
          : result.metrics.timeSeconds
        : prevGameStats.bestTimeSeconds,
    lastPlayedAt: result.timestamp,
  };

  const recentGames: GameId[] = [
    result.gameId,
    ...state.recentGames.filter((id) => id !== result.gameId),
  ].slice(0, 6);

  let detail = levelNum ? `Lvl ${levelNum}` : `${result.durationSeconds}s`;
  if (result.metrics.distanceMeters) detail = `${levelNum ? `Lvl ${levelNum} • ` : ''}${Math.floor(result.metrics.distanceMeters)}m`;
  else if (result.metrics.moves) detail = `${levelNum ? `Lvl ${levelNum} • ` : ''}${result.metrics.moves} moves`;
  else if (result.metrics.wavesSurvived) detail = `${levelNum ? `M${levelNum} • ` : ''}Wave ${result.metrics.wavesSurvived}`;
  else if (result.metrics.mode) detail = `${levelNum ? `Lvl ${levelNum} • ` : ''}${result.metrics.mode}`;

  const currentBoard = state.leaderboard[result.gameId] ?? [];
  const nextBoard: LeaderboardEntry[] =
    result.score > 0
      ? [
          ...currentBoard,
          {
            id: `${result.gameId}-${result.timestamp}-${Math.random().toString(36).slice(2, 6)}`,
            gameId: result.gameId,
            playerName: state.profile.displayName,
            avatarId: state.equipped.avatar,
            score: result.score,
            detail,
            timestamp: result.timestamp,
            source: 'local-guest' as const,
          },
        ]
          .sort((a, b) => b.score - a.score)
          .slice(0, 12)
      : currentBoard;

  const prevLevel = getLevelInfo(state.profile.xp).level;
  const nextAllLevelProgress: Record<GameId, GameLevelProgress> = {
    ...state.levelProgress,
    [result.gameId]: nextLp,
  };
  const levelCounts = countCompletedLevelsAcrossGames(nextAllLevelProgress);

  let intermediateState: ArcadeStateSnapshot = {
    ...state,
    stats: {
      ...state.stats,
      [result.gameId]: updatedGameStats,
    },
    levelProgress: nextAllLevelProgress,
    claimedMilestones: Array.from(nextClaimedMilestones),
    recentGames,
    leaderboard: {
      ...state.leaderboard,
      [result.gameId]: nextBoard,
    },
    totalGamesPlayed: state.totalGamesPlayed + 1,
    dailyGamesPlayed: state.dailyGamesPlayed + 1,
    dailyScoreAccumulated: state.dailyScoreAccumulated + result.score,
    dailyLevelsCompleted: state.dailyLevelsCompleted + (didCompleteLevel ? 1 : 0),
    weeklyGamesPlayed: state.weeklyGamesPlayed + 1,
    weeklyScoreAccumulated: state.weeklyScoreAccumulated + result.score,
    weeklyLevelsCompleted: state.weeklyLevelsCompleted + (didCompleteLevel ? 1 : 0),
    totalLevelsCompleted: levelCounts.total,
    perfectLevelsTotal: levelCounts.perfect,
    bossLevelsTotal: levelCounts.boss,
    mazeClearsTotal: state.mazeClearsTotal + (result.gameId === 'maze-escape' && (didCompleteLevel || result.completed) ? 1 : 0),
    memoryClearsTotal: state.memoryClearsTotal + (result.gameId === 'memory-master' && (didCompleteLevel || result.completed) ? 1 : 0),
    pongWinsTotal: state.pongWinsTotal + (result.gameId === 'pong-duel' && result.metrics.wonMatch ? 1 : 0),
    spaceBossesDefeatedTotal:
      state.spaceBossesDefeatedTotal +
      (result.gameId === 'space-defender' ? result.metrics.bossesDefeated ?? (result.metrics.bossDefeated ? 1 : 0) : 0),
    bricksBrokenTotal: state.bricksBrokenTotal + (result.metrics.bricksBroken ?? 0),
    roadNearMissesTotal: state.roadNearMissesTotal + (result.metrics.nearMisses ?? 0),
    roadCoinsTotal: state.roadCoinsTotal + (result.gameId === 'road-rush' ? result.metrics.coinsCollected ?? 0 : 0),
    foodEatenTotal: state.foodEatenTotal + (result.metrics.foodEaten ?? 0),
  };

  // Evaluate all 112 Missions
  const nextMissions: Record<string, MissionState> = { ...intermediateState.missions };
  const newlyCompletedMissions: MissionDefinition[] = [];
  for (const mission of MISSIONS_CATALOG) {
    const prevM = nextMissions[mission.id] ?? { progress: 0, completed: false, claimed: false };
    const updatedM = evaluateMissionProgress(mission, prevM, result, intermediateState);
    nextMissions[mission.id] = updatedM;
    if (!prevM.completed && updatedM.completed) {
      newlyCompletedMissions.push(mission);
    }
  }
  intermediateState = { ...intermediateState, missions: nextMissions };

  // Evaluate Achievements (auto-awarded once; prevents duplicate claims)
  let achievementXp = 0;
  let achievementCoins = 0;
  const nextAchievements = { ...intermediateState.achievements };
  const newlyUnlockedAchievements = [];

  for (const ach of ACHIEVEMENTS_CATALOG) {
    if (nextAchievements[ach.id]) continue;
    const progress = ach.check(intermediateState);
    if (progress.current >= progress.target) {
      nextAchievements[ach.id] = { unlockedAt: Date.now(), claimed: true };
      achievementXp += ach.xpReward;
      achievementCoins += ach.coinReward;
      nextBadges.add(ach.badgeLabel);
      newlyUnlockedAchievements.push(ach);
    }
  }

  const totalXpEarned = effortXp + achievementXp;
  const totalCoinsEarned = effortCoins + achievementCoins;
  const nextXp = intermediateState.profile.xp + totalXpEarned;
  const levelInfo = getLevelInfo(nextXp);

  const finalState: ArcadeStateSnapshot = {
    ...intermediateState,
    achievements: nextAchievements,
    profile: {
      ...intermediateState.profile,
      xp: nextXp,
      coins: intermediateState.profile.coins + totalCoinsEarned,
      totalCoinsEarned: intermediateState.profile.totalCoinsEarned + totalCoinsEarned,
      title: levelInfo.rankTitle,
      badges: Array.from(nextBadges),
    },
  };

  return {
    nextState: finalState,
    summary: {
      result,
      xpEarned: totalXpEarned,
      coinsEarned: totalCoinsEarned,
      perfectBonusCoins,
      milestoneBonusCoins,
      milestoneBonusXp,
      unlockedNextLevel,
      isNewHighScore,
      previousHighScore,
      newlyCompletedMissions,
      newlyUnlockedAchievements,
      leveledUp: levelInfo.level > prevLevel,
      newLevel: levelInfo.level,
    },
  };
}

export function selectGameLevelState(
  state: ArcadeStateSnapshot,
  gameId: GameId,
  level: number
): ArcadeStateSnapshot {
  const lp = state.levelProgress[gameId];
  if (!lp) return state;
  const clamped = Math.max(1, Math.min(lp.highestUnlockedLevel, Math.floor(level)));
  return {
    ...state,
    levelProgress: {
      ...state.levelProgress,
      [gameId]: {
        ...lp,
        currentLevel: clamped,
      },
    },
  };
}

export function claimMissionRewardState(
  state: ArcadeStateSnapshot,
  missionId: string
): { nextState: ArcadeStateSnapshot; claimed: boolean; xp: number; coins: number } {
  const def = MISSIONS_CATALOG.find((m) => m.id === missionId);
  const mState = state.missions[missionId];
  if (!def || !mState || !mState.completed || mState.claimed) {
    return { nextState: state, claimed: false, xp: 0, coins: 0 };
  }

  const nextXp = state.profile.xp + def.xpReward;
  const levelInfo = getLevelInfo(nextXp);

  const nextState: ArcadeStateSnapshot = {
    ...state,
    profile: {
      ...state.profile,
      xp: nextXp,
      coins: state.profile.coins + def.coinReward,
      totalCoinsEarned: state.profile.totalCoinsEarned + def.coinReward,
      title: levelInfo.rankTitle,
    },
    missions: {
      ...state.missions,
      [missionId]: {
        ...mState,
        claimed: true,
        claimedAt: Date.now(),
      },
    },
  };

  return { nextState, claimed: true, xp: def.xpReward, coins: def.coinReward };
}

export function purchaseStoreItemState(
  state: ArcadeStateSnapshot,
  itemId: string
): { nextState: ArcadeStateSnapshot; ok: boolean; error?: string } {
  const item = getStoreItem(itemId);
  if (!item) return { nextState: state, ok: false, error: 'Item not found' };
  if (state.inventory.includes(item.id)) {
    return { nextState: state, ok: false, error: 'Already owned' };
  }
  if (state.profile.coins < item.price) {
    return { nextState: state, ok: false, error: 'Insufficient coins' };
  }

  let nextState: ArcadeStateSnapshot = {
    ...state,
    profile: {
      ...state.profile,
      coins: state.profile.coins - item.price,
    },
    inventory: [...state.inventory, item.id],
    equipped: {
      ...state.equipped,
      [item.category]: item.id,
    },
  };

  const collectorAch = ACHIEVEMENTS_CATALOG.find((a) => a.id === 'ach-collector');
  if (collectorAch && !nextState.achievements[collectorAch.id]) {
    const check = collectorAch.check(nextState);
    if (check.current >= check.target) {
      const nextXp = nextState.profile.xp + collectorAch.xpReward;
      nextState = {
        ...nextState,
        achievements: {
          ...nextState.achievements,
          [collectorAch.id]: { unlockedAt: Date.now(), claimed: true },
        },
        profile: {
          ...nextState.profile,
          xp: nextXp,
          coins: nextState.profile.coins + collectorAch.coinReward,
          totalCoinsEarned: nextState.profile.totalCoinsEarned + collectorAch.coinReward,
          title: getLevelInfo(nextXp).rankTitle,
          badges: Array.from(new Set([...nextState.profile.badges, collectorAch.badgeLabel])),
        },
      };
    }
  }

  return { nextState, ok: true };
}
