import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Coins,
  Crown,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Target,
  Trophy,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { getLevelMeta, TOTAL_LEVELS_PER_GAME } from '../data/levels';
import type { GameId, GameLevelProgress } from '../types/arcade';

const TIER_RANGES = [
  { label: '1 – 20', start: 1, end: 20 },
  { label: '21 – 40', start: 21, end: 40 },
  { label: '41 – 60', start: 41, end: 60 },
  { label: '61 – 80', start: 61, end: 80 },
  { label: '81 – 100', start: 81, end: 100 },
];

export function LevelSelectPanel({
  gameId,
  progress,
  selectedLevel,
  onSelectLevel,
  onStartLevel,
}: {
  gameId: GameId;
  progress: GameLevelProgress;
  selectedLevel: number;
  onSelectLevel: (level: number) => void;
  onStartLevel: (level: number) => void;
}) {
  const initialPage = Math.min(4, Math.floor((selectedLevel - 1) / 20));
  const [pageIdx, setPageIdx] = useState(initialPage);

  const completedCount = Object.keys(progress.completedLevels).length;
  const totalStars = useMemo(
    () => Object.values(progress.completedLevels).reduce((sum, r) => sum + r.stars, 0),
    [progress.completedLevels]
  );

  const meta = useMemo(() => getLevelMeta(gameId, selectedLevel), [gameId, selectedLevel]);
  const selectedRecord = progress.completedLevels[selectedLevel];
  const range = TIER_RANGES[pageIdx];
  const canPlayNext =
    selectedLevel < TOTAL_LEVELS_PER_GAME && selectedLevel + 1 <= progress.highestUnlockedLevel;

  const difficultyBadge =
    meta.difficulty === 'Boss'
      ? 'bg-amber-400/20 text-amber-200 border-amber-400/60'
      : meta.difficulty === 'Expert'
        ? 'bg-rose-500/20 text-rose-200 border-rose-400/50'
        : meta.difficulty === 'Hard'
          ? 'bg-purple-500/20 text-purple-200 border-purple-400/50'
          : meta.difficulty === 'Challenging'
            ? 'bg-orange-500/20 text-orange-200 border-orange-400/50'
            : meta.difficulty === 'Standard'
              ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/50'
              : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50';

  return (
    <div className="space-y-4">
      {/* Progress Overview Bar */}
      <div className="rounded-2xl bg-slate-900/85 border border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <p className="font-display text-sm sm:text-base font-extrabold text-white">
            100-LEVEL CAMPAIGN PROGRESSION
          </p>
          <p className="text-xs text-slate-400">
            Unlocked: <span className="text-cyan-300 font-bold">Level {progress.highestUnlockedLevel}</span> / 100 •
            Completed: <span className="text-emerald-300 font-bold">{completedCount}</span> / 100 •
            Stars: <span className="text-amber-300 font-bold">{totalStars}</span> / 300
          </p>
        </div>
        <div className="w-full sm:w-52">
          <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 via-emerald-400 to-amber-300 transition-all"
              style={{ width: `${Math.max(2, completedCount)}%` }}
            />
          </div>
          <p className="text-[10px] font-mono-arcade text-slate-400 text-right mt-1">
            {completedCount}% Campaign Complete
          </p>
        </div>
      </div>

      {/* Selected Level Briefing Card */}
      <div
        className={`rounded-2xl p-4 sm:p-5 border ${
          meta.isBossOrSpecial
            ? 'bg-gradient-to-br from-amber-500/12 via-slate-900/95 to-purple-500/12 border-amber-400/50'
            : 'bg-slate-900/90 border-cyan-400/35'
        }`}
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono-arcade text-xs font-bold px-2.5 py-0.5 rounded-lg bg-slate-800 text-cyan-300 border border-slate-700">
                LEVEL {meta.level} / 100
              </span>
              <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-lg border ${difficultyBadge}`}>
                {meta.isBossOrSpecial ? '👑 BOSS / MILESTONE' : meta.difficulty}
              </span>
              <span className="text-[11px] px-2.5 py-0.5 rounded-lg bg-slate-800/80 text-slate-300 border border-slate-700/80">
                {meta.themeName}
              </span>
              {selectedRecord && (
                <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  CLEARED
                </span>
              )}
            </div>

            <h2 className="font-display text-lg sm:text-xl font-black text-white">{meta.title}</h2>
            <p className="text-xs sm:text-sm text-slate-200 flex items-start gap-2">
              <Target className="w-4 h-4 text-cyan-300 shrink-0 mt-0.5" />
              <span>{meta.objectiveText}</span>
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1 font-mono-arcade text-xs">
              <span className="text-purple-300 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />+{meta.xpReward} XP
              </span>
              <span className="text-amber-300 flex items-center gap-1">
                <Coins className="w-3.5 h-3.5" />+{meta.coinReward} Coins
              </span>
              {meta.isBossOrSpecial && (
                <span className="text-amber-200 bg-amber-400/15 border border-amber-400/40 px-2 py-0.5 rounded-lg">
                  Milestone Bonus: +{meta.milestoneBonusCoins}c &amp; +{meta.milestoneBonusXp} XP
                </span>
              )}
              {selectedRecord && (
                <span className="text-emerald-300 flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5" />
                  Best: {selectedRecord.bestScore}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEngine.play('click');
                onStartLevel(selectedLevel);
              }}
              className="flex-1 sm:flex-none px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-400 via-emerald-400 to-amber-300 text-slate-950 font-display font-black text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer hover:brightness-110 transition active:scale-95"
            >
              {selectedRecord ? <RotateCcw className="w-4 h-4" /> : <Play className="w-4 h-4 fill-slate-950" />}
              {selectedRecord ? `REPLAY LVL ${selectedLevel}` : `PLAY LEVEL ${selectedLevel}`}
            </button>
            {canPlayNext && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.play('click');
                  onSelectLevel(selectedLevel + 1);
                  onStartLevel(selectedLevel + 1);
                }}
                className="px-4 py-3 rounded-xl bg-purple-500/25 hover:bg-purple-500/35 border border-purple-400/50 text-purple-100 font-display font-bold text-xs cursor-pointer transition"
              >
                NEXT LVL →
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 20-Level Tier Range Tabs */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {TIER_RANGES.map((r, idx) => (
          <button
            key={r.label}
            type="button"
            onClick={() => {
              soundEngine.play('click');
              setPageIdx(idx);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-mono-arcade font-bold cursor-pointer border transition ${
              pageIdx === idx
                ? 'bg-cyan-400/20 text-cyan-200 border-cyan-400/60'
                : 'bg-slate-900/80 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            LVL {r.label}
          </button>
        ))}
      </div>

      {/* 20-Tile Level Grid */}
      <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-10 gap-2">
        {Array.from({ length: range.end - range.start + 1 }, (_, i) => {
          const lvl = range.start + i;
          const unlocked = lvl <= progress.highestUnlockedLevel;
          const record = progress.completedLevels[lvl];
          const isSelected = lvl === selectedLevel;
          const isBoss = lvl % 10 === 0;

          return (
            <button
              key={lvl}
              type="button"
              disabled={!unlocked}
              onClick={() => {
                soundEngine.play('click');
                onSelectLevel(lvl);
              }}
              aria-label={`Level ${lvl} ${!unlocked ? 'Locked' : record ? 'Completed' : 'Unlocked'}`}
              className={`relative p-2 rounded-xl border flex flex-col items-center justify-center gap-1 min-h-[60px] transition ${
                !unlocked
                  ? 'bg-slate-950/70 border-slate-800/70 text-slate-600 cursor-not-allowed'
                  : isSelected
                    ? 'bg-cyan-500/20 border-cyan-400 text-white shadow-[0_0_16px_rgba(0,245,212,0.28)] cursor-pointer scale-[1.03]'
                    : record
                      ? 'bg-emerald-500/12 border-emerald-400/45 text-emerald-200 hover:border-cyan-400/60 cursor-pointer'
                      : isBoss
                        ? 'bg-amber-500/15 border-amber-400/55 text-amber-200 hover:border-amber-300 cursor-pointer'
                        : 'bg-slate-900/90 border-slate-700/80 text-slate-200 hover:border-cyan-400/50 cursor-pointer'
              }`}
            >
              {isBoss && (
                <Crown
                  className={`w-3 h-3 absolute top-1 right-1 ${unlocked ? 'text-amber-300' : 'text-slate-600'}`}
                />
              )}
              <span className="font-mono-arcade text-xs font-bold">{lvl}</span>
              {!unlocked ? (
                <Lock className="w-3 h-3 text-slate-600" />
              ) : record ? (
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`w-2.5 h-2.5 ${
                        s <= record.stars ? 'text-amber-300 fill-amber-300' : 'text-slate-700'
                      }`}
                    />
                  ))}
                </div>
              ) : (
                <span className="text-[9px] uppercase tracking-wider text-cyan-300/80">
                  {isBoss ? 'BOSS' : 'OPEN'}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
