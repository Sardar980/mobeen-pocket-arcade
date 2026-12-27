import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { soundEngine } from '../audio/soundEngine';
import { getStoreItem } from '../data/catalog';
import { createCloudAdapter } from '../services/cloudInterface';
import {
  claimMissionRewardState,
  createInitialState,
  loadArcadeState,
  purchaseStoreItemState,
  recordVerifiedSession,
  saveArcadeState,
  selectGameLevelState,
  validateAndParseBackup,
} from '../services/storage';
import type {
  AppSettings,
  ArcadeStateSnapshot,
  AudioSettings,
  CloudSyncAdapter,
  GameId,
  GameSessionResult,
  SessionRewardSummary,
  StoreCategory,
} from '../types/arcade';

export interface ToastNotice {
  id: string;
  title: string;
  subtitle: string;
  tone: 'cyan' | 'gold' | 'green' | 'purple' | 'rose';
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface ArcadeContextValue {
  state: ArcadeStateSnapshot;
  cloudAdapter: CloudSyncAdapter;
  lastSummary: SessionRewardSummary | null;
  clearLastSummary: () => void;
  toasts: ToastNotice[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastNotice, 'id'>) => void;
  submitGameSession: (result: GameSessionResult) => SessionRewardSummary | null;
  selectGameLevel: (gameId: GameId, level: number) => void;
  claimMission: (missionId: string) => boolean;
  buyStoreItem: (itemId: string) => { ok: boolean; error?: string };
  equipStoreItem: (itemId: string) => boolean;
  updateProfile: (updates: { displayName?: string; email?: string; mode?: 'guest' | 'local-account' }) => void;
  updateAudioSettings: (partial: Partial<AudioSettings>) => void;
  updateAppSettings: (partial: Partial<Omit<AppSettings, 'audio'>>) => void;
  resetAllData: () => void;
  importStateJson: (jsonText: string) => { ok: boolean; error?: string };
  canInstallPwa: boolean;
  triggerPwaInstall: () => Promise<void>;
}

const ArcadeContext = createContext<ArcadeContextValue | null>(null);

export function ArcadeProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ArcadeStateSnapshot>(() => loadArcadeState());
  const stateRef = useRef<ArcadeStateSnapshot>(state);
  const [lastSummary, setLastSummary] = useState<SessionRewardSummary | null>(null);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const cloudAdapter = useMemo(() => createCloudAdapter(), []);

  // Keep stateRef strictly synchronized and persist to localStorage + audio engine
  const commitState = useCallback((next: ArcadeStateSnapshot) => {
    stateRef.current = next;
    setState(next);
    saveArcadeState(next);
  }, []);

  useEffect(() => {
    stateRef.current = state;
    saveArcadeState(state);
    soundEngine.updateSettings(state.settings.audio);
  }, [state]);

  // Listen for PWA installability prompt
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastNotice, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const selectGameLevel = useCallback(
    (gameId: GameId, level: number) => {
      const next = selectGameLevelState(stateRef.current, gameId, level);
      commitState(next);
    },
    [commitState]
  );

  const submitGameSession = useCallback(
    (result: GameSessionResult): SessionRewardSummary | null => {
      const { nextState, summary } = recordVerifiedSession(stateRef.current, result);
      if (!summary) return null;

      commitState(nextState);
      setLastSummary(summary);

      if (summary.milestoneBonusCoins > 0) {
        soundEngine.play('achievement');
        pushToast({
          title: `Boss Milestone Bonus!`,
          subtitle: `+${summary.milestoneBonusXp} XP • +${summary.milestoneBonusCoins} Bonus Coins!`,
          tone: 'gold',
        });
      }
      if (summary.newlyUnlockedAchievements.length > 0) {
        soundEngine.play('achievement');
        for (const ach of summary.newlyUnlockedAchievements) {
          pushToast({
            title: `Achievement Unlocked: ${ach.title}`,
            subtitle: `+${ach.xpReward} XP • +${ach.coinReward} Coins`,
            tone: 'gold',
          });
        }
      }
      if (summary.newlyCompletedMissions.length > 0) {
        for (const m of summary.newlyCompletedMissions.slice(0, 2)) {
          pushToast({
            title: `Mission Complete: ${m.title}`,
            subtitle: `Claim +${m.coinReward} Coins in Mission Center!`,
            tone: 'green',
          });
        }
      }
      if (summary.leveledUp) {
        soundEngine.play('levelup');
        pushToast({
          title: `Level Up! Welcome to Level ${summary.newLevel}`,
          subtitle: 'Your Arcade Rank has increased!',
          tone: 'purple',
        });
      }

      return summary;
    },
    [commitState, pushToast]
  );

  const claimMission = useCallback(
    (missionId: string): boolean => {
      const res = claimMissionRewardState(stateRef.current, missionId);
      if (!res.claimed) return false;

      commitState(res.nextState);
      soundEngine.play('coin');
      pushToast({
        title: 'Mission Reward Claimed!',
        subtitle: `+${res.xp} XP • +${res.coins} Coins added to wallet`,
        tone: 'gold',
      });
      return true;
    },
    [commitState, pushToast]
  );

  const buyStoreItem = useCallback(
    (itemId: string): { ok: boolean; error?: string } => {
      const item = getStoreItem(itemId);
      const res = purchaseStoreItemState(stateRef.current, itemId);
      if (!res.ok) {
        if (res.error) {
          pushToast({
            title: 'Cannot Purchase Item',
            subtitle: res.error,
            tone: 'rose',
          });
        }
        return { ok: false, error: res.error };
      }

      commitState(res.nextState);
      if (item) {
        soundEngine.play('purchase');
        pushToast({
          title: `Unlocked & Equipped: ${item.name}`,
          subtitle: `-${item.price} Coins`,
          tone: 'cyan',
        });
      }
      return { ok: true };
    },
    [commitState, pushToast]
  );

  const equipStoreItem = useCallback(
    (itemId: string): boolean => {
      const item = getStoreItem(itemId);
      if (!item || !stateRef.current.inventory.includes(itemId)) return false;

      const next: ArcadeStateSnapshot = {
        ...stateRef.current,
        equipped: {
          ...stateRef.current.equipped,
          [item.category as StoreCategory]: itemId,
        },
      };
      commitState(next);
      soundEngine.play('click');
      pushToast({
        title: `Equipped ${item.name}`,
        subtitle: 'Active across your Arcade Hub & Games',
        tone: 'cyan',
      });
      return true;
    },
    [commitState, pushToast]
  );

  const updateProfile = useCallback(
    (updates: { displayName?: string; email?: string; mode?: 'guest' | 'local-account' }) => {
      const prev = stateRef.current;
      const cleanName =
        updates.displayName !== undefined
          ? updates.displayName.trim().slice(0, 20) || 'ARCADE PLAYER'
          : prev.profile.displayName;
      commitState({
        ...prev,
        profile: {
          ...prev.profile,
          displayName: cleanName,
          email: updates.email !== undefined ? updates.email.trim() : prev.profile.email,
          mode: updates.mode ?? prev.profile.mode,
        },
      });
      soundEngine.play('click');
      pushToast({
        title: 'Profile Saved',
        subtitle: 'Changes saved locally on this device.',
        tone: 'green',
      });
    },
    [commitState, pushToast]
  );

  const updateAudioSettings = useCallback(
    (partial: Partial<AudioSettings>) => {
      const prev = stateRef.current;
      commitState({
        ...prev,
        settings: {
          ...prev.settings,
          audio: {
            ...prev.settings.audio,
            ...partial,
          },
        },
      });
    },
    [commitState]
  );

  const updateAppSettings = useCallback(
    (partial: Partial<Omit<AppSettings, 'audio'>>) => {
      const prev = stateRef.current;
      commitState({
        ...prev,
        settings: {
          ...prev.settings,
          ...partial,
        },
      });
    },
    [commitState]
  );

  const resetAllData = useCallback(() => {
    const fresh = createInitialState();
    commitState(fresh);
    setLastSummary(null);
    soundEngine.play('click');
    pushToast({
      title: 'Profile Reset Complete',
      subtitle: 'Fresh Guest profile initialized.',
      tone: 'purple',
    });
  }, [commitState, pushToast]);

  const importStateJson = useCallback(
    (jsonText: string): { ok: boolean; error?: string } => {
      const parsed = validateAndParseBackup(jsonText);
      if (!parsed.ok) {
        pushToast({
          title: 'Backup Rejected Safely',
          subtitle: parsed.error,
          tone: 'rose',
        });
        return { ok: false, error: parsed.error };
      }

      commitState(parsed.state);
      soundEngine.play('unlock');
      pushToast({
        title: 'Backup Restored',
        subtitle: 'Local arcade progress verified & imported.',
        tone: 'green',
      });
      return { ok: true };
    },
    [commitState, pushToast]
  );

  const triggerPwaInstall = useCallback(async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
      pushToast({
        title: 'Installing Mobeen Pocket Arcade',
        subtitle: 'Added to your device home screen!',
        tone: 'green',
      });
    }
  }, [installPrompt, pushToast]);

  const clearLastSummary = useCallback(() => setLastSummary(null), []);

  const value = useMemo<ArcadeContextValue>(
    () => ({
      state,
      cloudAdapter,
      lastSummary,
      clearLastSummary,
      toasts,
      dismissToast,
      pushToast,
      submitGameSession,
      selectGameLevel,
      claimMission,
      buyStoreItem,
      equipStoreItem,
      updateProfile,
      updateAudioSettings,
      updateAppSettings,
      resetAllData,
      importStateJson,
      canInstallPwa: installPrompt !== null,
      triggerPwaInstall,
    }),
    [
      state,
      cloudAdapter,
      lastSummary,
      clearLastSummary,
      toasts,
      dismissToast,
      pushToast,
      submitGameSession,
      selectGameLevel,
      claimMission,
      buyStoreItem,
      equipStoreItem,
      updateProfile,
      updateAudioSettings,
      updateAppSettings,
      resetAllData,
      importStateJson,
      installPrompt,
      triggerPwaInstall,
    ]
  );

  return <ArcadeContext.Provider value={value}>{children}</ArcadeContext.Provider>;
}

export function useArcade(): ArcadeContextValue {
  const ctx = useContext(ArcadeContext);
  if (!ctx) throw new Error('useArcade must be used within ArcadeProvider');
  return ctx;
}
