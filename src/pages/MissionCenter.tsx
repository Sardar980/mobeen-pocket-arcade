import { useMemo, useState } from 'react';
import { CheckCircle2, Coins, Gift, Play, Sparkles, Target } from 'lucide-react';
import { useArcade } from '../context/ArcadeContext';
import { GAME_MAP, GAMES_CATALOG, MISSIONS_CATALOG } from '../data/catalog';
import type { GameId, MissionTier } from '../types/arcade';

const TIER_TABS: Array<{ id: 'all' | MissionTier; label: string }> = [
  { id: 'all', label: `All (${MISSIONS_CATALOG.length})` },
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'campaign', label: 'Campaign' },
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'expert', label: 'Expert' },
  { id: 'game', label: 'Skill' },
  { id: 'event', label: 'Events' },
];

export function MissionCenter({ onLaunchGame }: { onLaunchGame: (id: GameId) => void }) {
  const { state, claimMission } = useArcade();
  const [activeTier, setActiveTier] = useState<'all' | MissionTier>('all');
  const [gameFilter, setGameFilter] = useState<'all' | GameId>('all');

  const missions = useMemo(() => {
    return MISSIONS_CATALOG.filter((m) => {
      if (activeTier !== 'all' && m.tier !== activeTier) return false;
      if (gameFilter !== 'all' && m.gameId !== gameFilter) return false;
      return true;
    }).sort((a, b) => {
      const sa = state.missions[a.id];
      const sb = state.missions[b.id];
      const aClaimable = sa?.completed && !sa?.claimed ? 1 : 0;
      const bClaimable = sb?.completed && !sb?.claimed ? 1 : 0;
      return bClaimable - aClaimable;
    });
  }, [activeTier, gameFilter, state.missions]);

  const completedTotal = MISSIONS_CATALOG.filter((m) => state.missions[m.id]?.completed).length;
  const claimableTotal = MISSIONS_CATALOG.filter(
    (m) => state.missions[m.id]?.completed && !state.missions[m.id]?.claimed
  ).length;

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Target className="w-6 h-6 text-emerald-400" />
            CAMPAIGN & MISSION CENTER
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            All mission rewards are verified from live gameplay results — complete objectives and claim XP & Coins!
          </p>
        </div>
        <div className="flex items-center gap-3 font-mono-arcade text-xs">
          <div className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-300">
            COMPLETED: {completedTotal}/{MISSIONS_CATALOG.length}
          </div>
          {claimableTotal > 0 && (
            <div className="px-3.5 py-2 rounded-xl bg-amber-400/20 border border-amber-400/50 text-amber-300 animate-pulse">
              READY TO CLAIM: {claimableTotal}
            </div>
          )}
        </div>
      </div>

      {/* Tier Filter Tabs */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {TIER_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTier(t.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border transition ${
              activeTier === t.id
                ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/60'
                : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Game Filter Strip */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={() => setGameFilter('all')}
          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border ${
            gameFilter === 'all'
              ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
              : 'bg-slate-900/60 text-slate-400 border-slate-800'
          }`}
        >
          All Games
        </button>
        {GAMES_CATALOG.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setGameFilter(g.id)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer border ${
              gameFilter === g.id
                ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
                : 'bg-slate-900/60 text-slate-400 border-slate-800'
            }`}
          >
            {g.title}
          </button>
        ))}
      </div>

      {/* Mission Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {missions.map((m) => {
          const ms = state.missions[m.id] ?? { progress: 0, completed: false, claimed: false };
          const pct = Math.min(100, Math.round((ms.progress / m.target) * 100));
          const canClaim = ms.completed && !ms.claimed;

          return (
            <div
              key={m.id}
              className={`glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3 border ${
                canClaim
                  ? 'border-amber-400/60 shadow-[0_0_24px_rgba(255,209,102,0.12)]'
                  : ms.claimed
                    ? 'border-emerald-500/30 opacity-85'
                    : 'border-slate-800/80'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="px-2 py-0.5 rounded-md bg-slate-800 text-[10px] font-mono-arcade uppercase text-cyan-300">
                    {m.tier}
                  </span>
                  <div className="flex items-center gap-2 font-mono-arcade text-xs">
                    <span className="text-purple-300 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />+{m.xpReward} XP
                    </span>
                    <span className="text-amber-300 flex items-center gap-1">
                      <Coins className="w-3 h-3" />+{m.coinReward}
                    </span>
                  </div>
                </div>
                <h3 className="font-display font-bold text-sm text-white">{m.title}</h3>
                <p className="text-xs text-slate-400 mt-1">{m.description}</p>
              </div>

              <div className="space-y-2.5">
                <div>
                  <div className="flex justify-between text-[11px] font-mono-arcade mb-1">
                    <span className="text-slate-300">
                      {ms.progress} / {m.target} {m.unit}
                    </span>
                    <span className={ms.completed ? 'text-emerald-300 font-bold' : 'text-slate-400'}>
                      {pct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        ms.completed
                          ? 'bg-gradient-to-r from-emerald-400 to-amber-300'
                          : 'bg-gradient-to-r from-cyan-400 to-purple-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  {canClaim ? (
                    <button
                      type="button"
                      onClick={() => claimMission(m.id)}
                      className="w-full py-2 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-110 transition"
                    >
                      <Gift className="w-4 h-4" />
                      CLAIM +{m.coinReward} COINS & +{m.xpReward} XP
                    </button>
                  ) : ms.claimed ? (
                    <div className="w-full py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 font-semibold text-xs flex items-center justify-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      REWARD CLAIMED
                    </div>
                  ) : m.gameId ? (
                    <button
                      type="button"
                      onClick={() => onLaunchGame(m.gameId!)}
                      className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-200 font-semibold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Play {GAME_MAP[m.gameId].title}
                    </button>
                  ) : (
                    <div className="w-full py-2 rounded-xl bg-slate-900/80 border border-slate-800 text-slate-400 text-center text-xs">
                      Play any game to advance progress
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
