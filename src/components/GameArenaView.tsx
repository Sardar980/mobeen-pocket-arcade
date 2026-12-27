import { useState } from 'react';
import {
  ArrowLeft,
  Award,
  Coins,
  HelpCircle,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useArcade } from '../context/ArcadeContext';
import { CREATOR_BRANDING, GAME_MAP } from '../data/catalog';
import { BrickBreakerGame } from '../games/brick-breaker/BrickBreakerGame';
import { MazeEscapeGame } from '../games/maze-escape/MazeEscapeGame';
import { MemoryMasterGame } from '../games/memory-master/MemoryMasterGame';
import { PongDuelGame } from '../games/pong-duel/PongDuelGame';
import { RoadRushGame } from '../games/road-rush/RoadRushGame';
import { SnakeClassicGame } from '../games/snake-classic/SnakeClassicGame';
import { SnakeNeonGame } from '../games/snake-neon/SnakeNeonGame';
import { SpaceDefenderGame } from '../games/space-defender/SpaceDefenderGame';
import type { GameId, GameSessionResult } from '../types/arcade';

export function GameArenaView({
  gameId,
  onBack,
  onOpenMissions,
}: {
  gameId: GameId;
  onBack: () => void;
  onOpenMissions: () => void;
}) {
  const { state, submitGameSession, lastSummary, clearLastSummary, updateAudioSettings } = useArcade();
  const [showControls, setShowControls] = useState(false);

  const meta = GAME_MAP[gameId];
  const stats = state.stats[gameId];
  const hyperFx = state.equipped.effect === 'fx-hyper-sparks';

  const handleGameEnd = (result: GameSessionResult) => {
    submitGameSession(result);
  };

  const renderGame = () => {
    const commonProps = {
      onGameEnd: handleGameEnd,
      highScore: stats.highScore,
      touchSize: state.settings.touchControlSize,
      equippedSnakeSkin: state.equipped['snake-skin'],
      equippedShipSkin: state.equipped['ship-skin'],
      equippedVehicleSkin: state.equipped['vehicle-skin'],
      hyperFx,
    };

    switch (gameId) {
      case 'snake-classic':
        return <SnakeClassicGame {...commonProps} />;
      case 'snake-neon':
        return <SnakeNeonGame {...commonProps} />;
      case 'space-defender':
        return <SpaceDefenderGame {...commonProps} />;
      case 'brick-breaker':
        return <BrickBreakerGame {...commonProps} />;
      case 'pong-duel':
        return <PongDuelGame {...commonProps} />;
      case 'road-rush':
        return <RoadRushGame {...commonProps} />;
      case 'maze-escape':
        return <MazeEscapeGame {...commonProps} />;
      case 'memory-master':
        return <MemoryMasterGame {...commonProps} />;
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 pb-10">
      {/* Top Cabinet Bar */}
      <div className="glass-panel rounded-2xl p-3 sm:p-4 mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              clearLastSummary();
              onBack();
            }}
            className="px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5 cursor-pointer transition"
          >
            <ArrowLeft className="w-4 h-4 text-cyan-300" />
            Arcade Hub
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-base sm:text-xl font-black tracking-wide text-white">
                {meta.title}
              </h1>
              <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-400/35 text-[10px] font-mono-arcade text-cyan-300">
                {meta.badge}
              </span>
            </div>
            <p className="text-xs text-slate-400">{meta.subtitle}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-xs font-mono-arcade">
            <span className="text-amber-300 flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5" />
              BEST: {stats.highScore}
            </span>
            <span className="text-slate-400">PLAYS: {stats.plays}</span>
          </div>

          <button
            type="button"
            onClick={() => updateAudioSettings({ muted: !state.settings.audio.muted })}
            className="p-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
            aria-label={state.settings.audio.muted ? 'Unmute audio' : 'Mute audio'}
          >
            {state.settings.audio.muted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowControls((v) => !v)}
            className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              showControls
                ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                : 'bg-slate-800/90 border-slate-700 text-slate-200'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            Controls
          </button>
        </div>
      </div>

      {/* Collapsible Controls Helper */}
      {showControls && (
        <div className="glass-panel rounded-2xl p-4 mb-4 border-cyan-400/30 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <p className="font-bold text-cyan-300 mb-1.5 uppercase tracking-wider">Desktop Keyboard</p>
            <ul className="space-y-1 text-slate-300">
              {meta.controlsDesktop.map((line) => (
                <li key={line}>• {line}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-bold text-purple-300 mb-1.5 uppercase tracking-wider">Mobile Touch</p>
            <ul className="space-y-1 text-slate-300">
              {meta.controlsMobile.map((line) => (
                <li key={line}>• {line}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-bold text-amber-300 mb-1.5 uppercase tracking-wider">Pro Scoring Tip</p>
            <p className="text-slate-300 leading-relaxed">{meta.scoringTips}</p>
          </div>
        </div>
      )}

      {/* Verified Post-Game Reward Banner */}
      {lastSummary && lastSummary.result.gameId === gameId && (
        <div className="glass-panel rounded-2xl p-4 mb-4 border-emerald-400/40 bg-gradient-to-r from-emerald-500/10 via-slate-900/90 to-amber-500/10">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-amber-300" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display font-bold text-sm text-white">
                    Verified Run: {lastSummary.result.score} PTS
                  </p>
                  {lastSummary.isNewHighScore && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/50 text-[10px] font-bold text-amber-300">
                      NEW PERSONAL BEST!
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-3 mt-1 text-xs font-mono-arcade">
                  <span className="text-cyan-300">+{lastSummary.xpEarned} XP</span>
                  <span className="text-amber-300 flex items-center gap-1">
                    <Coins className="w-3.5 h-3.5" />+{lastSummary.coinsEarned} Coins
                  </span>
                  {lastSummary.newlyCompletedMissions.length > 0 && (
                    <button
                      type="button"
                      onClick={onOpenMissions}
                      className="text-emerald-300 underline cursor-pointer flex items-center gap-1"
                    >
                      <Award className="w-3.5 h-3.5" />
                      {lastSummary.newlyCompletedMissions.length} Mission(s) Ready to Claim!
                    </button>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={clearLastSummary}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 cursor-pointer"
              aria-label="Dismiss reward summary"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Playable Cabinet Stage */}
      <div className="glass-panel rounded-3xl p-3 sm:p-6">
        {renderGame()}
        <p className="text-center font-mono-arcade text-[10px] tracking-widest text-slate-500 mt-6">
          {CREATOR_BRANDING}
        </p>
      </div>
    </div>
  );
}
