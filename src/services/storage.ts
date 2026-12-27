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

const STORE_CATALOG_IDS = STORE_CATALOG.map((item) => item.id);
import type {
  ArcadeStateSnapshot,
  GameId,
  GameSessionResult,
  GameStats,
  LeaderboardEntry,
  MissionDefinition,
  MissionState,
  SessionRewardSummary,
} from '../types/arcade';

export const STORAGE_KEY = 'mobeen_pocket_arcade_v1';
const SCHEMA_VERSION = 1;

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
      coins: 120, // Clean starter coin allowance for legitimate onboarding
      totalCoinsEarned: 120,
      badges: ['Guest Founder'],
    },
    inventory: [...DEFAULT_OWNED_IDS],
    equipped: {
      'snake-skin': 'snake-skin-cyber-cyan',
      'ship-skin': 'ship-skin-vanguard',
      'vehicle-skin': 'vehicle-skin-crimson-gt',
      'pixel-theme': 'pixel-theme-obsidian',
      avatar: 'avatar-cyber-visor',
      background: 'bg-obsidian',
      effect: 'fx-standard',
    },
    stats: createEmptyStats(),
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
    weeklyGamesPlayed: 0,
    weeklyScoreAccumulated: 0,
    totalGamesPlayed: 0,
    mazeClearsTotal: 0,
    memoryClearsTotal: 0,
    pongWinsTotal: 0,
    spaceBossesDefeatedTotal: 0,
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
      missions,
    };
  }

  return next;
}

export function sanitizeAndHydrateSnapshot(parsed: Partial<ArcadeStateSnapshot>): ArcadeStateSnapshot {
  const base = createInitialState();
  const validStoreIds = new Set(DEFAULT_OWNED_IDS);
  // Dynamically allow any known store item ID
  for (const id of STORE_CATALOG_IDS) validStoreIds.add(id);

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
      totalCoinsEarned: Math.max(
        safeCoins,
        typeof parsed.profile?.totalCoinsEarned === 'number' && Number.isFinite(parsed.profile.totalCoinsEarned)
          ? Math.floor(parsed.profile.totalCoinsEarned)
          : safeCoins
      ),
      title: getLevelInfo(safeXp).rankTitle,
      badges: Array.isArray(parsed.profile?.badges)
        ? Array.from(new Set(parsed.profile.badges.filter((b): b is string => typeof b === 'string').slice(0, 30)))
        : base.profile.badges,
    },
    inventory: Array.from(inventorySet),
    equipped: {
      'snake-skin': pickOwned('snake-skin', base.equipped['snake-skin']),
      'ship-skin': pickOwned('ship-skin', base.equipped['ship-skin']),
      'vehicle-skin': pickOwned('vehicle-skin', base.equipped['vehicle-skin']),
      'pixel-theme': pickOwned('pixel-theme', base.equipped['pixel-theme']),
      avatar: pickOwned('avatar', base.equipped.avatar),
      background: pickOwned('background', base.equipped.background),
      effect: pickOwned('effect', base.equipped.effect),
    },
    stats: mergedStats,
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
    totalGamesPlayed:
      typeof parsed.totalGamesPlayed === 'number' && Number.isFinite(parsed.totalGamesPlayed) && parsed.totalGamesPlayed >= 0
        ? Math.floor(parsed.totalGamesPlayed)
        : 0,
  };

  return normalizeDateRollovers(hydrated);
}

export function validateAndParseBackup(
  jsonText: string
): { ok: true; state: ArcadeStateSnapshot } | { ok: false; error: string } {
  if (!jsonText || typeof jsonText !== 'string') {
    return { ok: false, error: 'Backup content is empty.' };
  }
  if (jsonText.length > 262_144) {
    return { ok: false, error: 'Backup file exceeds 256 KB safety limit.' };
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

  // Reject blatantly tampered game high scores above maxValidScore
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

/**
 * Validates gameplay result to prevent invalid / tampered score submissions.
 */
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
      if (result.gameId === 'snake-classic') {
        nextProgress = Math.max(nextProgress, Math.floor(result.score));
      }
      break;
    case 'snake-neon-score':
      if (result.gameId === 'snake-neon') {
        nextProgress = Math.max(nextProgress, Math.floor(result.score));
      }
      break;
    case 'space-waves':
      if (result.gameId === 'space-defender') {
        nextProgress = Math.max(nextProgress, m.wavesSurvived ?? 0);
      }
      break;
    case 'space-boss':
      if (result.gameId === 'space-defender') {
        nextProgress = Math.max(nextProgress, m.bossesDefeated ?? 0);
      }
      break;
    case 'brick-stages':
      if (result.gameId === 'brick-breaker') {
        nextProgress = Math.max(nextProgress, m.stagesCleared ?? 0);
      }
      break;
    case 'brick-score':
      if (result.gameId === 'brick-breaker') {
        nextProgress = Math.max(nextProgress, Math.floor(result.score));
      }
      break;
    case 'pong-wins':
      nextProgress = stateAfterStats.pongWinsTotal;
      break;
    case 'road-distance':
      if (result.gameId === 'road-rush') {
        nextProgress = Math.max(nextProgress, Math.floor(m.distanceMeters ?? 0));
      }
      break;
    case 'maze-no-life-loss':
      if (result.gameId === 'maze-escape' && m.completedLevel && (m.livesLost ?? 0) === 0) {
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
    case 'weekly-games':
      nextProgress = stateAfterStats.weeklyGamesPlayed;
      break;
    case 'weekly-score':
      nextProgress = stateAfterStats.weeklyScoreAccumulated;
      break;
    case 'event-high-score':
      nextProgress = Math.max(nextProgress, Math.floor(result.score));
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
 * Pure state transition that verifies a completed game session, updates stats,
 * local leaderboard, XP, coins, missions, and achievements.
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

  // Legitimate XP & coin payout scaled to verified score + play effort
  const baseXp = Math.max(15, Math.min(400, Math.round(15 + result.score * 0.14 + (result.completed ? 30 : 0))));
  const baseCoins = Math.max(8, Math.min(220, Math.round(8 + result.score * 0.06 + (result.metrics.coinsCollected ?? 0))));

  const updatedGameStats: GameStats = {
    ...prevGameStats,
    plays: prevGameStats.plays + 1,
    highScore: Math.max(prevGameStats.highScore, result.score),
    totalScore: prevGameStats.totalScore + result.score,
    bestStage: Math.max(prevGameStats.bestStage ?? 0, result.metrics.stagesCleared ?? 0) || prevGameStats.bestStage,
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

  // Build detail string for Local Leaderboard
  let detail = `${result.durationSeconds}s`;
  if (result.metrics.wavesSurvived) detail = `Wave ${result.metrics.wavesSurvived}`;
  else if (result.metrics.stagesCleared) detail = `Stage ${result.metrics.stagesCleared}`;
  else if (result.metrics.distanceMeters) detail = `${Math.floor(result.metrics.distanceMeters)}m`;
  else if (result.metrics.moves) detail = `${result.metrics.moves} moves • ${result.metrics.timeSeconds ?? result.durationSeconds}s`;
  else if (result.metrics.mode) detail = result.metrics.mode;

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

  let intermediateState: ArcadeStateSnapshot = {
    ...state,
    stats: {
      ...state.stats,
      [result.gameId]: updatedGameStats,
    },
    recentGames,
    leaderboard: {
      ...state.leaderboard,
      [result.gameId]: nextBoard,
    },
    totalGamesPlayed: state.totalGamesPlayed + 1,
    dailyGamesPlayed: state.dailyGamesPlayed + 1,
    dailyScoreAccumulated: state.dailyScoreAccumulated + result.score,
    weeklyGamesPlayed: state.weeklyGamesPlayed + 1,
    weeklyScoreAccumulated: state.weeklyScoreAccumulated + result.score,
    mazeClearsTotal: state.mazeClearsTotal + (result.gameId === 'maze-escape' && result.metrics.completedLevel ? 1 : 0),
    memoryClearsTotal: state.memoryClearsTotal + (result.gameId === 'memory-master' && result.completed ? 1 : 0),
    pongWinsTotal: state.pongWinsTotal + (result.gameId === 'pong-duel' && result.metrics.wonMatch ? 1 : 0),
    spaceBossesDefeatedTotal:
      state.spaceBossesDefeatedTotal + (result.gameId === 'space-defender' ? result.metrics.bossesDefeated ?? 0 : 0),
  };

  // Evaluate Missions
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
  const nextBadges = new Set(intermediateState.profile.badges);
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

  const totalXpEarned = baseXp + achievementXp;
  const totalCoinsEarned = baseCoins + achievementCoins;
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
      isNewHighScore,
      previousHighScore,
      newlyCompletedMissions,
      newlyUnlockedAchievements,
      leveledUp: levelInfo.level > prevLevel,
      newLevel: levelInfo.level,
    },
  };
}

/**
 * Claims a completed mission reward exactly once (prevents duplicate claims).
 */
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

/**
 * Purchases a store item with actual coin deduction, ownership check, and auto-achievement evaluation.
 */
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

  // Re-check Collector achievement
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
