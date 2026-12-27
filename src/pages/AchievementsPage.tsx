import { Award, CheckCircle2, Coins, Lock, Sparkles, Trophy } from 'lucide-react';
import { useArcade } from '../context/ArcadeContext';
import { ACHIEVEMENTS_CATALOG } from '../data/catalog';

export function AchievementsPage() {
  const { state } = useArcade();
  const unlockedCount = Object.keys(state.achievements).length;

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Award className="w-6 h-6 text-purple-400" />
            ACHIEVEMENTS & BADGES
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Achievements unlock automatically from verified gameplay milestones and grant bonus XP, Coins, and Profile Badges.
          </p>
        </div>
        <div className="px-4 py-2 rounded-2xl bg-purple-500/15 border border-purple-400/40 font-mono-arcade text-xs text-purple-200 flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-300" />
          UNLOCKED: {unlockedCount} / {ACHIEVEMENTS_CATALOG.length}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {ACHIEVEMENTS_CATALOG.map((ach) => {
          const unlocked = state.achievements[ach.id];
          const progress = ach.check(state);
          const pct = Math.min(100, Math.round((progress.current / Math.max(1, progress.target)) * 100));

          const rarityClass =
            ach.rarity === 'Legendary'
              ? 'text-amber-300 bg-amber-400/15 border-amber-400/40'
              : ach.rarity === 'Epic'
                ? 'text-purple-300 bg-purple-500/15 border-purple-400/40'
                : ach.rarity === 'Rare'
                  ? 'text-cyan-300 bg-cyan-500/15 border-cyan-400/40'
                  : 'text-slate-300 bg-slate-800 border-slate-700';

          return (
            <div
              key={ach.id}
              className={`glass-panel rounded-3xl p-4 flex flex-col justify-between gap-3 border ${
                unlocked
                  ? 'border-purple-400/50 shadow-[0_0_20px_rgba(155,93,229,0.14)]'
                  : 'border-slate-800/80 opacity-90'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className={`px-2 py-0.5 rounded-md border text-[10px] font-mono-arcade ${rarityClass}`}>
                    {ach.rarity}
                  </span>
                  {unlocked ? (
                    <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-300">
                      <CheckCircle2 className="w-4 h-4" />
                      UNLOCKED
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-[11px] text-slate-500">
                      <Lock className="w-3.5 h-3.5" />
                      LOCKED
                    </span>
                  )}
                </div>

                <h3 className="font-display font-bold text-sm text-white">{ach.title}</h3>
                <p className="text-xs text-slate-400 mt-1">{ach.description}</p>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-800/70">
                <div className="flex items-center justify-between text-[11px] font-mono-arcade">
                  <span className="text-slate-300">
                    Progress: {progress.current}/{progress.target}
                  </span>
                  <span className="text-amber-300 flex items-center gap-2">
                    <span className="text-cyan-300 flex items-center gap-0.5">
                      <Sparkles className="w-3 h-3" />+{ach.xpReward}
                    </span>
                    <span className="flex items-center gap-0.5">
                      <Coins className="w-3 h-3" />+{ach.coinReward}
                    </span>
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full ${
                      unlocked
                        ? 'bg-gradient-to-r from-emerald-400 to-amber-300'
                        : 'bg-gradient-to-r from-purple-500 to-cyan-400'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-[10px] text-slate-500">
                  Badge Reward: <span className="text-slate-300 font-semibold">{ach.badgeLabel}</span>
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
