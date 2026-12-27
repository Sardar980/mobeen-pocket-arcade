import { BookOpen, Keyboard, Play, Smartphone, Sparkles } from 'lucide-react';
import { CREATOR_BRANDING, GAMES_CATALOG } from '../data/catalog';
import type { GameId } from '../types/arcade';

export function HelpGuidePage({ onLaunchGame }: { onLaunchGame: (id: GameId) => void }) {
  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-3xl p-5">
        <h1 className="font-display text-xl sm:text-2xl font-black text-white flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-cyan-300" />
          HELP & CONTROLS MANUAL
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 mt-1">
          Complete desktop keyboard, mobile touch, and scoring guide for all 8 playable games in MOBEEN POCKET ARCADE.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {GAMES_CATALOG.map((g) => (
          <div key={g.id} className="glass-panel rounded-3xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-base text-white">{g.title}</h2>
                  <p className="text-xs text-cyan-300/80">{g.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onLaunchGame(g.id)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-emerald-300 flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  Play
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-2xl bg-slate-900/75 border border-slate-800/80">
                  <p className="font-bold text-cyan-300 flex items-center gap-1.5 mb-1.5">
                    <Keyboard className="w-3.5 h-3.5" /> Desktop
                  </p>
                  <ul className="space-y-1 text-slate-300">
                    {g.controlsDesktop.map((c) => (
                      <li key={c}>• {c}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-3 rounded-2xl bg-slate-900/75 border border-slate-800/80">
                  <p className="font-bold text-purple-300 flex items-center gap-1.5 mb-1.5">
                    <Smartphone className="w-3.5 h-3.5" /> Mobile Touch
                  </p>
                  <ul className="space-y-1 text-slate-300">
                    {g.controlsMobile.map((c) => (
                      <li key={c}>• {c}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-amber-400/5 border border-amber-400/20 text-xs text-slate-300 flex items-start gap-2">
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span>{g.scoringTips}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <p className="text-center font-mono-arcade text-[11px] tracking-widest text-slate-500 pt-2">
        {CREATOR_BRANDING}
      </p>
    </div>
  );
}
