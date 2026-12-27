import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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
} from '../services/storage';
import type {
  AppSettings,
  ArcadeStateSnapshot,
  AudioSettings,
  CloudSyncAdapter,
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
  claimMission: (missionId: string) => boolean;
  buyStoreItem: (itemId: string) => { ok: boolean; error?: string };
  equipStoreItem: (itemId: string) => boolean;
  updateProfile: (updates: { displayName?: string; email?: string; mode?: 'guest' | 'local-account' }) => void;
  updateAudioSettings: (partial: Partial<AudioSettings>) => void;
  updateAppSettings: (partial: Partial<Omit<AppSettings, 'audio'>>) => void;
  resetAllData: () => void;
  importStateJson: (jsonText: string) => boolean;
  canInstallPwa: boolean;
  triggerPwaInstall: () => Promise<void>;
}

const ArcadeContext = createContext<ArcadeContextValue | null>(null);

export function ArcadeProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ArcadeStateSnapshot>(() => loadArcadeState());
  const [lastSummary, setLastSummary] = useState<SessionRewardSummary | null>(null);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const cloudAdapter = useMemo(() => createCloudAdapter(), []);

  // Sync audio engine & persistence whenever state changes
  useEffect(() => {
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

  const submitGameSession = useCallback(
    (result: GameSessionResult): SessionRewardSummary | null => {
      let computedSummary: SessionRewardSummary | null = null;
      setState((prev) => {
        const { nextState, summary } = recordVerifiedSession(prev, result);
        computedSummary = summary;
        return nextState;
      });

      if (computedSummary) {
        const summary = computedSummary as SessionRewardSummary;
        setLastSummary(summary);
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
          for (const m of summary.newlyCompletedMissions) {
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
      }

      return computedSummary;
    },
    [pushToast]
  );

  const claimMission = useCallback(
    (missionId: string): boolean => {
      let didClaim = false;
      let earnedCoins = 0;
      let earnedXp = 0;
      setState((prev) => {
        const res = claimMissionRewardState(prev, missionId);
        didClaim = res.claimed;
        earnedCoins = res.coins;
        earnedXp = res.xp;
        return res.nextState;
      });
      if (didClaim) {
        soundEngine.play('coin');
        pushToast({
          title: 'Mission Reward Claimed!',
          subtitle: `+${earnedXp} XP • +${earnedCoins} Coins added to wallet`,
          tone: 'gold',
        });
      }
      return didClaim;
    },
    [pushToast]
  );

  const buyStoreItem = useCallback(
    (itemId: string): { ok: boolean; error?: string } => {
      let outcome: { ok: boolean; error?: string } = { ok: false, error: 'Failed' };
      const item = getStoreItem(itemId);
      setState((prev) => {
        const res = purchaseStoreItemState(prev, itemId);
        outcome = { ok: res.ok, error: res.error };
        return res.nextState;
      });
      if (outcome.ok && item) {
        soundEngine.play('purchase');
        pushToast({
          title: `Unlocked & Equipped: ${item.name}`,
          subtitle: `-${item.price} Coins`,
          tone: 'cyan',
        });
      } else if (outcome.error) {
        pushToast({
          title: 'Cannot Purchase Item',
          subtitle: outcome.error,
          tone: 'rose',
        });
      }
      return outcome;
    },
    [pushToast]
  );

  const equipStoreItem = useCallback(
    (itemId: string): boolean => {
      const item = getStoreItem(itemId);
      if (!item) return false;
      let equipped = false;
      setState((prev) => {
        if (!prev.inventory.includes(itemId)) return prev;
        equipped = true;
        return {
          ...prev,
          equipped: {
            ...prev.equipped,
            [item.category as StoreCategory]: itemId,
          },
        };
      });
      if (equipped) {
        soundEngine.play('click');
        pushToast({
          title: `Equipped ${item.name}`,
          subtitle: 'Active across your Arcade Hub & Games',
          tone: 'cyan',
        });
      }
      return equipped;
    },
    [pushToast]
  );

  const updateProfile = useCallback(
    (updates: { displayName?: string; email?: string; mode?: 'guest' | 'local-account' }) => {
      setState((prev) => {
        const cleanName =
          updates.displayName !== undefined
            ? updates.displayName.trim().slice(0, 20) || 'ARCADE PLAYER'
            : prev.profile.displayName;
        return {
          ...prev,
          profile: {
            ...prev.profile,
            displayName: cleanName,
            email: updates.email !== undefined ? updates.email.trim() : prev.profile.email,
            mode: updates.mode ?? prev.profile.mode,
          },
        };
      });
      soundEngine.play('click');
      pushToast({
        title: 'Profile Saved',
        subtitle: 'Changes saved locally on this device.',
        tone: 'green',
      });
    },
    [pushToast]
  );

  const updateAudioSettings = useCallback((partial: Partial<AudioSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        audio: {
          ...prev.settings.audio,
          ...partial,
        },
      },
    }));
  }, []);

  const updateAppSettings = useCallback((partial: Partial<Omit<AppSettings, 'audio'>>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...partial,
      },
    }));
  }, []);

  const resetAllData = useCallback(() => {
    const fresh = createInitialState();
    setState(fresh);
    setLastSummary(null);
    soundEngine.play('click');
    pushToast({
      title: 'Profile Reset Complete',
      subtitle: 'Fresh Guest profile initialized.',
      tone: 'purple',
    });
  }, [pushToast]);

  const importStateJson = useCallback(
    (jsonText: string): boolean => {
      try {
        const parsed = JSON.parse(jsonText);
        const candidate = parsed?.data ?? parsed;
        if (!candidate?.profile || !candidate?.stats) return false;
        saveArcadeState(candidate);
        setState(loadArcadeState());
        soundEngine.play('unlock');
        pushToast({
          title: 'Backup Restored',
          subtitle: 'Local arcade progress imported successfully.',
          tone: 'green',
        });
        return true;
      } catch {
        pushToast({
          title: 'Import Failed',
          subtitle: 'Invalid JSON backup file.',
          tone: 'rose',
        });
        return false;
      }
    },
    [pushToast]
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
