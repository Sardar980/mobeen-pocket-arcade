export type GameId =
  | 'snake-classic'
  | 'snake-neon'
  | 'space-defender'
  | 'brick-breaker'
  | 'pong-duel'
  | 'road-rush'
  | 'maze-escape'
  | 'memory-master';

export type GameCategory = 'Retro' | 'Action' | 'Reflex' | 'Puzzle';

export type NavTab =
  | 'hub'
  | 'missions'
  | 'store'
  | 'achievements'
  | 'leaderboard'
  | 'profile'
  | 'settings'
  | 'help';

export type DifficultyTier = 'Beginner' | 'Standard' | 'Challenging' | 'Hard' | 'Expert' | 'Boss';

export interface LevelDefinitionBase {
  level: number; // 1..100
  gameId: GameId;
  title: string;
  objectiveText: string;
  difficulty: DifficultyTier;
  isBossOrSpecial: boolean;
  xpReward: number;
  coinReward: number;
  milestoneBonusCoins: number;
  milestoneBonusXp: number;
  themeName: string;
}

export interface CompletedLevelRecord {
  bestScore: number;
  stars: 1 | 2 | 3;
  perfect: boolean;
  completedAt: number;
}

export interface GameLevelProgress {
  highestUnlockedLevel: number; // 1..100
  currentLevel: number; // 1..100
  completedLevels: Record<number, CompletedLevelRecord>;
}

export interface GameMetadata {
  id: GameId;
  title: string;
  subtitle: string;
  category: GameCategory;
  accent: string;
  accentHex: string;
  badge: string;
  players: '1P' | '1P / Local 2P';
  difficultyTag: string;
  totalLevels: number;
  description: string;
  controlsDesktop: string[];
  controlsMobile: string[];
  scoringTips: string;
  maxValidScore: number;
  featured?: boolean;
}

export interface GameSessionMetrics {
  levelNumber?: number;
  levelCompleted?: boolean;
  perfectRun?: boolean;
  starsEarned?: 1 | 2 | 3;
  bossDefeated?: boolean;
  wavesSurvived?: number;
  stagesCleared?: number;
  bossesDefeated?: number;
  distanceMeters?: number;
  nearMisses?: number;
  livesLost?: number;
  completedLevel?: boolean;
  moves?: number;
  timeSeconds?: number;
  boardSize?: string;
  wonMatch?: boolean;
  mode?: string;
  coinsCollected?: number;
  foodEaten?: number;
  bonusCollected?: number;
  bricksBroken?: number;
  keysCollected?: number;
  maxCombo?: number;
  rallyStreak?: number;
}

export interface GameSessionResult {
  gameId: GameId;
  score: number;
  durationSeconds: number;
  completed: boolean;
  metrics: GameSessionMetrics;
  timestamp: number;
}

export type MissionTier =
  | 'beginner'
  | 'intermediate'
  | 'advanced'
  | 'expert'
  | 'daily'
  | 'weekly'
  | 'event'
  | 'game'
  | 'campaign';

export interface MissionDefinition {
  id: string;
  title: string;
  description: string;
  tier: MissionTier;
  gameId?: GameId;
  target: number;
  unit: string;
  xpReward: number;
  coinReward: number;
  mode: 'single-run' | 'cumulative' | 'distinct-games' | 'level-count';
  evaluatorKey:
    | 'snake-score'
    | 'snake-neon-score'
    | 'space-waves'
    | 'space-boss'
    | 'brick-stages'
    | 'brick-score'
    | 'brick-broken-total'
    | 'pong-wins'
    | 'pong-rally'
    | 'road-distance'
    | 'road-nearmiss-total'
    | 'road-coins-total'
    | 'maze-no-life-loss'
    | 'maze-clears'
    | 'memory-clears'
    | 'memory-fast'
    | 'memory-perfect'
    | 'total-games'
    | 'distinct-games-played'
    | 'daily-games'
    | 'daily-score'
    | 'daily-levels'
    | 'weekly-games'
    | 'weekly-score'
    | 'weekly-levels'
    | 'event-high-score'
    | 'game-levels-completed'
    | 'total-levels-completed'
    | 'perfect-levels-total'
    | 'boss-levels-total'
    | 'food-eaten-total';
}

export interface MissionState {
  progress: number;
  completed: boolean;
  claimed: boolean;
  completedAt?: number;
  claimedAt?: number;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  rarity: 'Common' | 'Rare' | 'Epic' | 'Legendary';
  icon: string;
  xpReward: number;
  coinReward: number;
  badgeLabel: string;
  check: (state: ArcadeStateSnapshot) => { current: number; target: number };
}

export type StoreCategory =
  | 'snake-skin'
  | 'ship-skin'
  | 'vehicle-skin'
  | 'paddle-skin'
  | 'weapon-fx'
  | 'pixel-theme'
  | 'avatar'
  | 'background'
  | 'effect';

export interface StoreItem {
  id: string;
  name: string;
  description: string;
  category: StoreCategory;
  price: number;
  previewPrimary: string;
  previewSecondary: string;
  previewAccent: string;
  rarity: 'Standard' | 'Rare' | 'Epic' | 'Legendary';
  cssClass?: string;
}

export interface EquippedCosmetics {
  'snake-skin': string;
  'ship-skin': string;
  'vehicle-skin': string;
  'paddle-skin': string;
  'weapon-fx': string;
  'pixel-theme': string;
  avatar: string;
  background: string;
  effect: string;
}

export interface GameStats {
  plays: number;
  highScore: number;
  totalScore: number;
  bestTimeSeconds?: number;
  bestStage?: number;
  bestWave?: number;
  bestDistance?: number;
  wins?: number;
  lastPlayedAt?: number;
}

export interface LeaderboardEntry {
  id: string;
  gameId: GameId;
  playerName: string;
  avatarId: string;
  score: number;
  detail: string;
  timestamp: number;
  source: 'local-guest';
}

export interface PlayerProfile {
  id: string;
  displayName: string;
  title: string;
  mode: 'guest' | 'local-account';
  email?: string;
  createdAt: number;
  xp: number;
  coins: number;
  totalCoinsEarned: number;
  badges: string[];
}

export interface AudioSettings {
  muted: boolean;
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  musicEnabled: boolean;
}

export interface AppSettings {
  audio: AudioSettings;
  crtScanlines: boolean;
  reducedMotion: boolean;
  touchControlSize: 'compact' | 'standard' | 'large';
  showFps: boolean;
}

export interface ArcadeStateSnapshot {
  version: number;
  profile: PlayerProfile;
  inventory: string[];
  equipped: EquippedCosmetics;
  stats: Record<GameId, GameStats>;
  levelProgress: Record<GameId, GameLevelProgress>;
  claimedMilestones: string[];
  recentGames: GameId[];
  missions: Record<string, MissionState>;
  achievements: Record<string, { unlockedAt: number; claimed: boolean }>;
  leaderboard: Record<GameId, LeaderboardEntry[]>;
  settings: AppSettings;
  dailyDateKey: string;
  weeklyDateKey: string;
  dailyGamesPlayed: number;
  dailyScoreAccumulated: number;
  dailyLevelsCompleted: number;
  weeklyGamesPlayed: number;
  weeklyScoreAccumulated: number;
  weeklyLevelsCompleted: number;
  totalGamesPlayed: number;
  totalLevelsCompleted: number;
  perfectLevelsTotal: number;
  bossLevelsTotal: number;
  mazeClearsTotal: number;
  memoryClearsTotal: number;
  pongWinsTotal: number;
  spaceBossesDefeatedTotal: number;
  bricksBrokenTotal: number;
  roadNearMissesTotal: number;
  roadCoinsTotal: number;
  foodEatenTotal: number;
}

export interface SessionRewardSummary {
  result: GameSessionResult;
  xpEarned: number;
  coinsEarned: number;
  perfectBonusCoins: number;
  milestoneBonusCoins: number;
  milestoneBonusXp: number;
  unlockedNextLevel: number | null;
  isNewHighScore: boolean;
  previousHighScore: number;
  newlyCompletedMissions: MissionDefinition[];
  newlyUnlockedAchievements: AchievementDefinition[];
  leveledUp: boolean;
  newLevel: number;
}

/**
 * Clean interfaces for future Supabase cloud synchronization.
 * Initial release runs 100% locally in Guest Mode with zero backend credentials required.
 */
export interface CloudAuthUser {
  id: string;
  email: string;
  displayName: string;
}

export interface CloudSyncAdapter {
  readonly providerName: string;
  readonly isConfigured: boolean;
  signIn(email: string, password: string): Promise<CloudAuthUser | null>;
  signUp(email: string, password: string, displayName: string): Promise<CloudAuthUser | null>;
  signOut(): Promise<void>;
  syncProfile(snapshot: ArcadeStateSnapshot): Promise<{ synced: boolean; reason?: string }>;
  submitScore(entry: Omit<LeaderboardEntry, 'source'>): Promise<{ submitted: boolean; reason?: string }>;
  fetchGlobalLeaderboard(gameId: GameId, limit?: number): Promise<LeaderboardEntry[]>;
  syncAchievements(achievementIds: string[]): Promise<{ synced: boolean }>;
}
