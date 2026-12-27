import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Coins,
  Download,
  Gamepad2,
  Menu,
  Settings,
  ShoppingBag,
  Target,
  Trophy,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import { AvatarEmblem, BootLoadingScreen, MobeenLogo } from './components/ArcadeVisuals';
import { GameArenaView } from './components/GameArenaView';
import { ArcadeProvider, useArcade } from './context/ArcadeContext';
import { CREATOR_BRANDING, getStoreItem, MISSIONS_CATALOG, PLATFORM_TITLE } from './data/catalog';
import { AchievementsPage } from './pages/AchievementsPage';
import { ArcadeStore } from './pages/ArcadeStore';
import { HelpGuidePage } from './pages/HelpGuidePage';
import { HubDashboard } from './pages/HubDashboard';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { MissionCenter } from './pages/MissionCenter';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import type { GameId, NavTab } from './types/arcade';

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'hub', label: 'Arcade Hub', icon: Gamepad2 },
  { id: 'missions', label: 'Missions', icon: Target },
  { id: 'store', label: 'Store', icon: ShoppingBag },
  { id: 'achievements', label: 'Achievements', icon: Award },
  { id: 'leaderboard', label: 'Leaderboards', icon: Trophy },
  { id: 'profile', label: 'Profile', icon: User },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'help', label: 'Help', icon: BookOpen },
];

function ArcadeShell() {
  const { state, toasts, dismissToast, updateAudioSettings, canInstallPwa, triggerPwaInstall } = useArcade();
  const [booting, setBooting] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>('hub');
  const [activeGame, setActiveGame] = useState<GameId | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const bgItem = getStoreItem(state.equipped.background);
  const bgThemeClass = bgItem?.cssClass ?? 'theme-obsidian';

  const claimableMissions = useMemo(
    () =>
      MISSIONS_CATALOG.filter(
        (m) => state.missions[m.id]?.completed && !state.missions[m.id]?.claimed
      ).length,
    [state.missions]
  );

  const handleNav = (tab: NavTab) => {
    soundEngine.play('click');
    setActiveGame(null);
    setActiveTab(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLaunchGame = (gameId: GameId) => {
    setActiveGame(gameId);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      data-pixel-theme={state.equipped['pixel-theme']}
      className={`min-h-screen w-full overflow-x-hidden flex flex-col ${bgThemeClass} ${
        state.settings.crtScanlines ? 'crt-scanlines' : ''
      } ${state.settings.reducedMotion ? 'reduced-motion' : ''}`}
    >
      {booting && <BootLoadingScreen onDone={() => setBooting(false)} />}

      {/* Top Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#070912]/85 backdrop-blur-xl pt-[env(safe-area-inset-top)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 sm:h-18 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleNav('hub')}
            className="text-left cursor-pointer min-w-0 sm:shrink-0"
          >
            <MobeenLogo compact />
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex items-center gap-0.5" aria-label="Primary Navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = !activeGame && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`relative px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition whitespace-nowrap ${
                    isActive
                      ? 'bg-cyan-400/15 text-cyan-200 border border-cyan-400/45'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                  {item.id === 'missions' && claimableMissions > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 font-bold text-[10px]">
                      {claimableMissions}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Quick Utilities */}
          <div className="flex items-center gap-2 shrink-0">
            {canInstallPwa && (
              <button
                type="button"
                onClick={triggerPwaInstall}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Install
              </button>
            )}

            <button
              type="button"
              onClick={() => handleNav('store')}
              className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-amber-400/10 border border-amber-400/35 text-amber-200 font-mono-arcade text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              title="Arcade Coins"
            >
              <Coins className="w-3.5 h-3.5 text-amber-300" />
              {state.profile.coins}
            </button>

            <button
              type="button"
              onClick={() => updateAudioSettings({ muted: !state.settings.audio.muted })}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 cursor-pointer hover:border-cyan-400/40"
              aria-label={state.settings.audio.muted ? 'Unmute Sound' : 'Mute Sound'}
            >
              {state.settings.audio.muted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNav('profile')}
              className="hidden sm:block cursor-pointer"
              title="Player Profile"
            >
              <AvatarEmblem avatarId={state.equipped.avatar} size="sm" />
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="xl:hidden p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 cursor-pointer"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Tablet/Mobile Slide-down Drawer */}
        {mobileMenuOpen && (
          <div className="xl:hidden border-t border-slate-800 bg-[#070912]/95 px-4 py-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = !activeGame && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  className={`px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer border ${
                    isActive
                      ? 'bg-cyan-400/15 text-cyan-200 border-cyan-400/50'
                      : 'bg-slate-900/70 text-slate-300 border-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                  {item.id === 'missions' && claimableMissions > 0 && (
                    <span className="ml-auto px-1.5 rounded-full bg-amber-400 text-slate-950 font-bold text-[10px]">
                      {claimableMissions}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-7 ${
          activeGame ? 'pb-8' : 'pb-24 xl:pb-10'
        }`}
      >
        {activeGame ? (
          <GameArenaView
            key={activeGame}
            gameId={activeGame}
            onBack={() => setActiveGame(null)}
            onOpenMissions={() => handleNav('missions')}
          />
        ) : activeTab === 'hub' ? (
          <HubDashboard onLaunchGame={handleLaunchGame} onNavigate={handleNav} />
        ) : activeTab === 'missions' ? (
          <MissionCenter onLaunchGame={handleLaunchGame} />
        ) : activeTab === 'store' ? (
          <ArcadeStore />
        ) : activeTab === 'achievements' ? (
          <AchievementsPage />
        ) : activeTab === 'leaderboard' ? (
          <LeaderboardPage onLaunchGame={handleLaunchGame} />
        ) : activeTab === 'profile' ? (
          <ProfilePage />
        ) : activeTab === 'settings' ? (
          <SettingsPage />
        ) : (
          <HelpGuidePage onLaunchGame={handleLaunchGame} />
        )}
      </main>

      {/* Footer with Consistent Creator Branding */}
      <footer
        className={`border-t border-slate-800/70 bg-[#05070e]/90 py-5 px-4 ${
          activeGame ? 'pb-6' : 'pb-24 xl:pb-6'
        }`}
      >
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <p className="font-display text-xs font-bold tracking-wider text-cyan-300">
            {PLATFORM_TITLE} • 8 PLAYABLE RETRO & NEON GAMES
          </p>
          <p className="font-mono-arcade text-[10px] sm:text-[11px] tracking-widest text-slate-400">
            {CREATOR_BRANDING}
          </p>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar (hidden during active gameplay so touch controls are never obscured) */}
      {!activeGame && (
        <nav
          className="xl:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-800/90 bg-[#070912]/95 backdrop-blur-xl px-2 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] grid grid-cols-5 gap-1"
          aria-label="Mobile Bottom Navigation"
        >
          {(
            [
              { id: 'hub', label: 'Games', icon: Gamepad2 },
              { id: 'missions', label: 'Missions', icon: Target },
              { id: 'store', label: 'Store', icon: ShoppingBag },
              { id: 'leaderboard', label: 'Ranks', icon: Trophy },
              { id: 'profile', label: 'Profile', icon: User },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleNav(tab.id)}
                className={`relative py-1.5 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
                  isActive ? 'text-cyan-300 bg-cyan-400/10' : 'text-slate-400'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                {tab.id === 'missions' && claimableMissions > 0 && (
                  <span className="absolute top-1 right-2 w-2 h-2 rounded-full bg-amber-400" />
                )}
              </button>
            );
          })}
        </nav>
      )}

      {/* Live Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed top-20 right-3 sm:right-5 z-50 flex flex-col gap-2 max-w-xs w-[calc(100vw-24px)]">
          {toasts.map((t) => {
            const border =
              t.tone === 'gold'
                ? 'border-amber-400/60'
                : t.tone === 'green'
                  ? 'border-emerald-400/60'
                  : t.tone === 'purple'
                    ? 'border-purple-400/60'
                    : t.tone === 'rose'
                      ? 'border-rose-400/60'
                      : 'border-cyan-400/60';
            return (
              <div
                key={t.id}
                className={`glass-panel rounded-2xl p-3 border ${border} flex items-start justify-between gap-2 shadow-2xl`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white leading-tight">{t.title}</p>
                  <p className="text-[11px] text-slate-300 mt-0.5">{t.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ArcadeProvider>
      <ArcadeShell />
    </ArcadeProvider>
  );
}
