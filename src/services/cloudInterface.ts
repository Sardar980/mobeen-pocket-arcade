import type {
  ArcadeStateSnapshot,
  CloudAuthUser,
  CloudSyncAdapter,
  LeaderboardEntry,
} from '../types/arcade';

/**
 * Local Guest Adapter — active by default.
 * Provides instant offline play with zero credentials or network dependencies.
 */
export class LocalGuestCloudAdapter implements CloudSyncAdapter {
  public readonly providerName = 'Local Guest Storage (Offline Ready)';
  public readonly isConfigured = false;

  async signIn(): Promise<CloudAuthUser | null> {
    return null;
  }

  async signUp(): Promise<CloudAuthUser | null> {
    return null;
  }

  async signOut(): Promise<void> {
    return;
  }

  async syncProfile(): Promise<{ synced: boolean; reason?: string }> {
    return { synced: false, reason: 'Guest mode stores data locally on this device.' };
  }

  async submitScore(): Promise<{ submitted: boolean; reason?: string }> {
    return { submitted: false, reason: 'Scores are recorded on your Local Device Leaderboard.' };
  }

  async fetchGlobalLeaderboard(): Promise<LeaderboardEntry[]> {
    return [];
  }

  async syncAchievements(): Promise<{ synced: boolean }> {
    return { synced: false };
  }
}

/**
 * Future Supabase Cloud Sync Adapter Interface Stub.
 * Ready to bind VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY in a future release
 * without refactoring any UI or game engine code.
 */
export interface SupabaseSchemaSpec {
  tables: {
    profiles: 'id, display_name, title, xp, coins, avatar_id, equipped_json, updated_at';
    leaderboard_scores: 'id, user_id, game_id, score, detail, created_at';
    user_achievements: 'user_id, achievement_id, unlocked_at';
    user_missions: 'user_id, mission_id, progress, completed, claimed, updated_at';
  };
}

export const SUPABASE_READY_SCHEMA: SupabaseSchemaSpec = {
  tables: {
    profiles: 'id, display_name, title, xp, coins, avatar_id, equipped_json, updated_at',
    leaderboard_scores: 'id, user_id, game_id, score, detail, created_at',
    user_achievements: 'user_id, achievement_id, unlocked_at',
    user_missions: 'user_id, mission_id, progress, completed, claimed, updated_at',
  },
};

export function createCloudAdapter(): CloudSyncAdapter {
  // Future activation hook: when Supabase env vars are configured, return SupabaseCloudAdapter.
  return new LocalGuestCloudAdapter();
}

export function isCloudSyncEnabled(adapter: CloudSyncAdapter): boolean {
  return adapter.isConfigured;
}

export function formatLeaderboardScopeLabel(adapter: CloudSyncAdapter): string {
  return adapter.isConfigured ? 'Global Cloud Leaderboard' : 'Local Device Leaderboard (Offline Guest)';
}

export function exportProfileBackup(snapshot: ArcadeStateSnapshot): string {
  return JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      platform: 'MOBEEN POCKET ARCADE',
      data: snapshot,
    },
    null,
    2
  );
}
