import { useState } from 'react';
import { CloudOff, Database, HardDrive, Play, Trophy } from 'lucide-react';
import { AvatarEmblem } from '../components/ArcadeVisuals';
import { useArcade } from '../context/ArcadeContext';
import { GAME_MAP, GAMES_CATALOG } from '../data/catalog';
import { formatLeaderboardScopeLabel, SUPABASE_READY_SCHEMA } from '../services/cloudInterface';
import type { GameId } from '../types/arcade';

export function LeaderboardPage({ onLaunchGame }: { onLaunchGame: (id: GameId) => void }) {
  const { state, cloudAdapter } = useArcade();
  const [selectedGame, setSelectedGame] = useState<GameId>('snake-classic');

  const entries = state.leaderboard[selectedGame] ?? [];
  const meta = GAME_MAP[selectedGame];

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <h1 className="font-display text-xl sm:text-2xl font-black text-white flex items-center gap-2">
              <Trophy className="w-6 h-6 text-amber-300" />
              LOCAL LEADERBOARDS
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-400/40 text-[10px] font-mono-arcade text-cyan-200 flex items-center gap-1">
              <HardDrive className="w-3 h-3" />
              {formatLeaderboardScopeLabel(cloudAdapter)}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-400">
            Verified high scores stored locally on your device. Never mislabeled as global online rankings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onLaunchGame(selectedGame)}
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-display font-bold text-xs flex items-center gap-1.5 cursor-pointer"
        >
          <Play className="w-3.5 h-3.5 fill-slate-950" />
          Play {meta.title}
        </button>
      </div>

      {/* Game Picker */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {GAMES_CATALOG.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setSelectedGame(g.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border transition ${
              selectedGame === g.id
                ? 'bg-amber-400/20 text-amber-200 border-amber-400/60'
                : 'bg-slate-900/70 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            {g.title}
          </button>
        ))}
      </div>

      {/* Local Leaderboard Table */}
      <div className="glass-panel rounded-3xl p-4 sm:p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-sm sm:text-base font-bold text-white">
            {meta.title} — Top Local Runs
          </h2>
          <span className="text-xs font-mono-arcade text-slate-400">
            Personal Best: <span className="text-amber-300 font-bold">{state.stats[selectedGame].highScore}</span>
          </span>
        </div>

        {entries.length === 0 ? (
          <div className="text-center py-10 space-y-3">
            <p className="text-sm text-slate-300">No verified runs recorded for {meta.title} yet.</p>
            <button
              type="button"
              onClick={() => onLaunchGame(selectedGame)}
              className="px-5 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-display font-bold text-xs cursor-pointer"
            >
              Set the First Local Record
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {entries.map((entry, idx) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-900/80 border border-slate-800/80"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-lg font-mono-arcade text-xs font-bold flex items-center justify-center shrink-0 ${
                      idx === 0
                        ? 'bg-amber-400 text-slate-950'
                        : idx === 1
                          ? 'bg-slate-300 text-slate-950'
                          : idx === 2
                            ? 'bg-orange-400 text-slate-950'
                            : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <AvatarEmblem avatarId={entry.avatarId} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-white truncate">{entry.playerName}</p>
                    <p className="text-[11px] text-slate-400">
                      {entry.detail} • Local Device • {new Date(entry.timestamp).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <span className="font-mono-arcade text-sm sm:text-base font-bold text-cyan-300 shrink-0">
                  {entry.score} PTS
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Cloud Sync & Global Leaderboard Status Panel */}
      <div className="glass-panel rounded-3xl p-5 border-amber-500/30">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-slate-800 border border-slate-700 shrink-0">
            <Database className="w-5 h-5 text-amber-300" />
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display font-bold text-sm text-white">
                Global Cloud Leaderboard & Sync
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-400/45 text-[10px] font-mono-arcade font-bold text-rose-200 flex items-center gap-1">
                <CloudOff className="w-3 h-3" />
                CLOUD SYNC: NOT CONNECTED
              </span>
            </div>
            <p className="text-slate-300 leading-relaxed">
              Guest Mode is active and works 100% offline. All rankings shown above are{' '}
              <strong className="text-white">Local Device Scores only</strong> — no fake global scores or fake online players are displayed.
            </p>
            <div className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 font-mono-arcade text-[11px] text-slate-300 space-y-1">
              <p className="text-cyan-300 font-bold">To connect Supabase in a dedicated project:</p>
              <p>1. Run <code className="text-amber-300">supabase/schema.sql</code> in Supabase SQL Editor (enables RLS + anti-cheat score trigger).</p>
              <p>2. Set env vars: <code className="text-emerald-300">VITE_SUPABASE_URL</code> &amp; <code className="text-emerald-300">VITE_SUPABASE_PUBLISHABLE_KEY</code>.</p>
              <p>3. Tables prepared: {Object.keys(SUPABASE_READY_SCHEMA.tables).join(', ')}.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
