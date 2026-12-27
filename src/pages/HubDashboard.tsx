import { useMemo, useState } from 'react';
import {
  Award,
  ChevronRight,
  Clock,
  Coins,
  Flame,
  Gamepad2,
  Play,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { AvatarEmblem, GameArtwork } from '../components/ArcadeVisuals';
import { useArcade } from '../context/ArcadeContext';
import {
  ACHIEVEMENTS_CATALOG,
  GAME_MAP,
  GAMES_CATALOG,
  getLevelInfo,
  MISSIONS_CATALOG,
} from '../data/catalog';
import type { GameCategory, GameId, NavTab } from '../types/arcade';

export function HubDashboard({
  onLaunchGame,
  onNavigate,
}: {
  onLaunchGame: (id: GameId) => void;
  onNavigate: (tab: NavTab) => void;
}) {
  const { state } = useArcade();
  const [selectedCategory, setSelectedCategory] = useState<'All' | GameCategory>('All');
  const [featuredId, setFeaturedId] = useState<GameId>('snake-classic');

  const levelInfo = useMemo(() => getLevelInfo(state.profile.xp), [state.profile.xp]);

  const dailyMissions = useMemo(
    () => MISSIONS_CATALOG.filter((m) => m.tier === 'daily'),
    []
  );
  const dailyDoneCount = dailyMissions.filter((m) => state.missions[m.id]?.completed).length;

  const claimableMissionsCount = useMemo(
    () =>
      MISSIONS_CATALOG.filter(
        (m) => state.missions[m.id]?.completed && !state.missions[m.id]?.claimed
      ).length,
    [state.missions]
  );

  const unlockedAchCount = Object.keys(state.achievements).length;
  const featuredGame = GAME_MAP[featuredId];

  const filteredGames = useMemo(
    () =>
      selectedCategory === 'All'
        ? GAMES_CATALOG
        : GAMES_CATALOG.filter((g) => g.category === selectedCategory),
    [selectedCategory]
  );

  const handlePlay = (id: GameId) => {
    soundEngine.play('click');
    onLaunchGame(id);
  };

  return (
    <div className="space-y-6">
      {/* Player Status & Daily Mission Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Player Profile & XP Progress */}
        <div className="lg:col-span-2 glass-panel rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              className="cursor-pointer transition hover:scale-105"
              title="Open Profile"
            >
              <AvatarEmblem avatarId={state.equipped.avatar} size="md" />
            </button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display font-extrabold text-base sm:text-lg text-white truncate">
                  {state.profile.displayName}
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 text-[10px] font-bold text-emerald-300">
                  {state.profile.mode === 'guest' ? 'GUEST MODE • OFFLINE READY' : 'LOCAL PROFILE'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                LVL {levelInfo.level} • <span className="text-cyan-300">{levelInfo.rankTitle}</span> •{' '}
                {state.totalGamesPlayed} games played
              </p>
              <div className="mt-2.5 w-full sm:w-64">
                <div className="flex justify-between text-[10px] font-mono-arcade text-slate-400 mb-1">
                  <span>XP {state.profile.xp}</span>
                  <span>
                    {levelInfo.currentLevelXp}/{levelInfo.nextLevelXp} to LVL {levelInfo.level + 1}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 via-purple-500 to-emerald-400 transition-all duration-500"
                    style={{ width: `${Math.max(4, levelInfo.progressPct)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-stretch sm:self-center">
            <button
              type="button"
              onClick={() => onNavigate('store')}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-2xl bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/35 flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <Coins className="w-4 h-4 text-amber-300" />
              <div className="text-left">
                <p className="font-mono-arcade font-bold text-sm text-amber-200 leading-none">
                  {state.profile.coins}
                </p>
                <p className="text-[10px] text-amber-300/80">ARCADE COINS</p>
              </div>
            </button>
          </div>
        </div>

        {/* Daily Mission Progress Widget */}
        <button
          type="button"
          onClick={() => onNavigate('missions')}
          className="glass-panel glass-panel-hover rounded-3xl p-4 sm:p-5 text-left cursor-pointer flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
              <Target className="w-4 h-4" />
              Daily Missions
            </span>
            {claimableMissionsCount > 0 ? (
              <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-bold text-[10px] animate-pulse">
                {claimableMissionsCount} CLAIMABLE
              </span>
            ) : (
              <span className="font-mono-arcade text-xs text-slate-400">
                {dailyDoneCount}/{dailyMissions.length}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-300 mb-3">
            Today: <span className="text-white font-semibold">{state.dailyGamesPlayed}</span> games •{' '}
            <span className="text-cyan-300 font-semibold">{state.dailyScoreAccumulated}</span> pts
          </p>
          <div className="h-2 rounded-full bg-slate-800 overflow-hidden mb-2">
            <div
              className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all"
              style={{ width: `${(dailyDoneCount / Math.max(1, dailyMissions.length)) * 100}%` }}
            />
          </div>
          <span className="text-[11px] font-semibold text-cyan-300 flex items-center gap-1">
            Open Mission Center <ChevronRight className="w-3.5 h-3.5" />
          </span>
        </button>
      </div>

      {/* Featured Game Hero Banner */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 overflow-hidden relative border-cyan-400/30">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          <div className="md:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-lg bg-gradient-to-r from-cyan-500/20 to-purple-500/20 border border-cyan-400/40 text-[11px] font-mono-arcade text-cyan-200 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-amber-300" />
                FEATURED CABINET
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-800/90 border border-slate-700 text-[11px] text-slate-300">
                {featuredGame.category} • {featuredGame.players}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-4xl font-black tracking-wide text-white">
              {featuredGame.title}
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
              {featuredGame.description}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => handlePlay(featuredGame.id)}
                className="px-6 py-3 rounded-2xl bg-gradient-to-r from-cyan-400 via-emerald-400 to-amber-300 hover:brightness-110 text-slate-950 font-display font-black text-sm tracking-wide flex items-center gap-2 shadow-[0_0_24px_rgba(0,245,212,0.3)] cursor-pointer transition active:scale-95"
              >
                <Play className="w-4 h-4 fill-slate-950" />
                PLAY NOW
              </button>
              <div className="flex items-center gap-1.5">
                {(['snake-classic', 'space-defender', 'road-rush', 'maze-escape'] as GameId[]).map((gid) => (
                  <button
                    key={gid}
                    type="button"
                    onClick={() => setFeaturedId(gid)}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer border transition ${
                      featuredId === gid
                        ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-200'
                        : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {GAME_MAP[gid].title.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="md:col-span-5">
            <div
              onClick={() => handlePlay(featuredGame.id)}
              className="rounded-2xl overflow-hidden border-2 border-cyan-400/35 shadow-2xl cursor-pointer group aspect-video relative"
            >
              <GameArtwork gameId={featuredGame.id} />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent flex items-end justify-between p-3">
                <span className="font-mono-arcade text-xs text-amber-300 font-bold">
                  PERSONAL BEST: {state.stats[featuredGame.id].highScore}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-cyan-400 text-slate-950 font-bold text-[11px] group-hover:scale-105 transition">
                  LAUNCH
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recently Played Strip */}
      {state.recentGames.length > 0 && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-display text-sm sm:text-base font-bold text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-300" />
              Recently Played
            </h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {state.recentGames.map((gid) => {
              const g = GAME_MAP[gid];
              const st = state.stats[gid];
              return (
                <button
                  key={gid}
                  type="button"
                  onClick={() => handlePlay(gid)}
                  className="glass-panel glass-panel-hover rounded-2xl p-2.5 text-left cursor-pointer group"
                >
                  <div className="rounded-xl overflow-hidden mb-2 aspect-video border border-slate-800">
                    <GameArtwork gameId={gid} />
                  </div>
                  <p className="font-display font-bold text-xs text-white truncate">{g.title}</p>
                  <p className="font-mono-arcade text-[10px] text-amber-300">BEST: {st.highScore}</p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* All 8 Playable Arcade Games Hub */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Gamepad2 className="w-5 h-5 text-cyan-300" />
            <h3 className="font-display text-base sm:text-lg font-extrabold text-white tracking-wide">
              ARCADE GAME CABINETS (8 PLAYABLE)
            </h3>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(['All', 'Retro', 'Action', 'Reflex', 'Puzzle'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  setSelectedCategory(cat);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border transition ${
                  selectedCategory === cat
                    ? 'bg-cyan-400/20 text-cyan-200 border-cyan-400/60'
                    : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredGames.map((game) => {
            const st = state.stats[game.id];
            const lp = state.levelProgress[game.id];
            const clearedCount = Object.keys(lp.completedLevels).length;
            return (
              <div
                key={game.id}
                className="glass-panel glass-panel-hover rounded-3xl overflow-hidden flex flex-col group"
              >
                <div
                  onClick={() => handlePlay(game.id)}
                  className="relative aspect-[16/9] overflow-hidden cursor-pointer border-b border-slate-800/80"
                >
                  <GameArtwork gameId={game.id} />
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md bg-slate-950/85 border border-slate-700/80 text-[10px] font-mono-arcade text-cyan-300 font-bold">
                      {game.badge}
                    </span>
                  </div>
                  <div className="absolute top-2.5 right-2.5">
                    <span className="px-2 py-0.5 rounded-md bg-slate-950/85 text-[10px] text-slate-300">
                      {game.category}
                    </span>
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h4 className="font-display font-extrabold text-sm text-white tracking-wide">
                      {game.title}
                    </h4>
                    <p className="text-[11px] text-cyan-300/85 font-medium mb-1.5">{game.subtitle}</p>
                    <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                      {game.description}
                    </p>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-800/70">
                    <div>
                      <div className="flex items-center justify-between font-mono-arcade text-[10px] mb-1">
                        <span className="text-emerald-300 font-bold">
                          LVL {lp.currentLevel}/100 ({clearedCount} cleared)
                        </span>
                        <span className="text-amber-300 flex items-center gap-1">
                          <Trophy className="w-3 h-3" />
                          {st.highScore}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full bg-gradient-to-r ${game.accent}`}
                          style={{ width: `${Math.max(2, clearedCount)}%` }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handlePlay(game.id)}
                      className={`w-full py-2.5 rounded-xl bg-gradient-to-r ${game.accent} text-slate-950 font-display font-extrabold text-xs tracking-wider flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-110 transition active:scale-95`}
                    >
                      <Play className="w-3.5 h-3.5 fill-slate-950" />
                      PLAY LVL {lp.currentLevel}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Highlights: New Challenges & Achievements Preview */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-panel rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-300" />
              New Campaign & Event Challenges
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('missions')}
              className="text-xs text-cyan-300 hover:underline cursor-pointer"
            >
              View All ({MISSIONS_CATALOG.length})
            </button>
          </div>
          <div className="space-y-2.5">
            {MISSIONS_CATALOG.slice(0, 3).map((m) => {
              const ms = state.missions[m.id] ?? { progress: 0, completed: false, claimed: false };
              const pct = Math.min(100, Math.round((ms.progress / m.target) * 100));
              return (
                <div key={m.id} className="p-3 rounded-2xl bg-slate-900/75 border border-slate-800/80">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-semibold text-white">{m.title}</span>
                    <span className="font-mono-arcade text-amber-300">+{m.coinReward}c</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mb-2">{m.description}</p>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="glass-panel rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-purple-300" />
              Achievements & Store Cosmetics
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('achievements')}
              className="text-xs text-purple-300 hover:underline cursor-pointer"
            >
              {unlockedAchCount}/{ACHIEVEMENTS_CATALOG.length} Unlocked
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {ACHIEVEMENTS_CATALOG.slice(0, 4).map((ach) => {
              const unlocked = Boolean(state.achievements[ach.id]);
              return (
                <div
                  key={ach.id}
                  className={`p-3 rounded-2xl border ${
                    unlocked
                      ? 'bg-purple-500/15 border-purple-400/45'
                      : 'bg-slate-900/70 border-slate-800/80 opacity-80'
                  }`}
                >
                  <p className="text-xs font-bold text-white truncate">{ach.title}</p>
                  <p className="text-[10px] text-slate-400 line-clamp-2 mt-0.5">{ach.description}</p>
                  <p className={`text-[10px] font-mono-arcade mt-2 ${unlocked ? 'text-emerald-300' : 'text-amber-300'}`}>
                    {unlocked ? 'UNLOCKED' : `+${ach.coinReward} Coins`}
                  </p>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('store')}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-purple-500/25 to-cyan-500/25 hover:from-purple-500/35 hover:to-cyan-500/35 border border-purple-400/40 text-xs font-bold text-white flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Sparkles className="w-4 h-4 text-amber-300" />
            Visit Arcade Store ({state.profile.coins} Coins Available)
          </button>
        </div>
      </div>
    </div>
  );
}
