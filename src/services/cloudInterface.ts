import type {
  ArcadeStateSnapshot,
  CloudAuthUser,
  CloudSyncAdapter,
  LeaderboardEntry,
} from '../types/arcade';

export const REQUIRED_SUPABASE_ENV_VARS = [
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
] as const;

export function getSupabaseConfig(): { url: string; key: string } | null {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const key = (
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY
  )?.trim();
  if (!url || !key) return null;
  if (!url.startsWith('https://')) return null;
  return { url, key };
}

/**
 * Local Guest Adapter — active whenever Supabase credentials are not configured.
 * Provides 100% offline play with zero backend credentials and honest NOT CONNECTED cloud labels.
 */
export class LocalGuestCloudAdapter implements CloudSyncAdapter {
  public readonly providerName = 'CLOUD SYNC: NOT CONNECTED (Local Guest Mode)';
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
    return {
      synced: false,
      reason: 'Cloud sync is NOT CONNECTED. Guest profile is saved locally on this device.',
    };
  }

  async submitScore(): Promise<{ submitted: boolean; reason?: string }> {
    return {
      submitted: false,
      reason: 'Cloud leaderboard is NOT CONNECTED. Scores are saved on your Local Device Leaderboard.',
    };
  }

  async fetchGlobalLeaderboard(): Promise<LeaderboardEntry[]> {
    return [];
  }

  async syncAchievements(): Promise<{ synced: boolean }> {
    return { synced: false };
  }
}

export interface SupabaseSchemaSpec {
  tables: {
    profiles: 'id, display_name, title, xp, coins, avatar_id, equipped_json, updated_at';
    leaderboard_scores: 'id, user_id, game_id, player_name, avatar_id, score, duration_seconds, detail, created_at';
    user_achievements: 'user_id, achievement_id, unlocked_at';
    user_missions: 'user_id, mission_id, progress, completed, claimed, updated_at';
  };
}

export const SUPABASE_READY_SCHEMA: SupabaseSchemaSpec = {
  tables: {
    profiles: 'id, display_name, title, xp, coins, avatar_id, equipped_json, updated_at',
    leaderboard_scores: 'id, user_id, game_id, player_name, avatar_id, score, duration_seconds, detail, created_at',
    user_achievements: 'user_id, achievement_id, unlocked_at',
    user_missions: 'user_id, mission_id, progress, completed, claimed, updated_at',
  },
};

export function createCloudAdapter(): CloudSyncAdapter {
  // Returns LocalGuestCloudAdapter whenever Supabase project credentials are not connected.
  return new LocalGuestCloudAdapter();
}

export function isCloudSyncEnabled(adapter: CloudSyncAdapter): boolean {
  return adapter.isConfigured;
}

export function formatLeaderboardScopeLabel(adapter: CloudSyncAdapter): string {
  return adapter.isConfigured
    ? 'Global Cloud Leaderboard'
    : 'LOCAL DEVICE ONLY • CLOUD NOT CONNECTED';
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
