import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { getStoreItem } from '../../data/catalog';
import { getPongDuelLevel, TOTAL_LEVELS_PER_GAME } from '../../data/levels';
import { GameActionBar } from '../shared/GameControls';
import type { GameComponentProps } from '../shared/GameControls';
import { createPongDuelLevelState, stepPongDuel } from './engine';
import type { PongDuelState, PongMode } from './engine';

const ARENA_THEMES = {
  'neon-court': { bg: '#060916', net: 'rgba(148, 163, 184, 0.22)', ai: '#a855f7' },
  'cyber-ice': { bg: '#04121b', net: 'rgba(56, 189, 248, 0.25)', ai: '#38bdf8' },
  'solar-gold': { bg: '#140c05', net: 'rgba(255, 209, 102, 0.25)', ai: '#f59e0b' },
  'emerald-grid': { bg: '#04140d', net: 'rgba(0, 230, 118, 0.24)', ai: '#10b981' },
  'void-arena': { bg: '#0c0517', net: 'rgba(236, 72, 153, 0.25)', ai: '#ff3e8a' },
} as const;

export function PongDuelGame({
  level,
  onSelectLevel,
  onOpenLevelMap,
  onGameEnd,
  equippedPaddleSkin = 'paddle-skin-neon-edge',
}: GameComponentProps) {
  const levelCfg = getPongDuelLevel(level);
  const paddleSkin = getStoreItem(equippedPaddleSkin);
  const p1Color = paddleSkin?.previewPrimary ?? '#00f5d4';

  const [mode, setMode] = useState<PongMode>('1p-campaign');
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState({ p1: 0, p2: 0, rally: 0, winner: null as 'p1' | 'p2' | null });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<PongDuelState>(createPongDuelLevelState(level, '1p-campaign'));
  const keysRef = useRef({ w: false, s: false, up: false, down: false });
  const p1TargetRef = useRef<number | null>(null);
  const p2TargetRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const reportedRef = useRef(false);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;
    const theme = ARENA_THEMES[s.arenaTheme];

    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, s.width, s.height);

    ctx.strokeStyle = theme.net;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(s.width / 2, 10);
    ctx.lineTo(s.width / 2, s.height - 10);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    ctx.arc(s.width / 2, s.height / 2, 46, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(0, 245, 212, 0.14)';
    ctx.font = 'bold 54px Orbitron, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(s.p1Score), s.width * 0.28, 76);
    ctx.fillStyle = 'rgba(168, 85, 247, 0.16)';
    ctx.fillText(String(s.p2Score), s.width * 0.72, 76);

    // Ghost pulse alpha calculation
    let ballAlpha = 1;
    if (s.specialBall === 'ghost-pulse') {
      const distCenter = Math.abs(s.ballX - s.width / 2) / (s.width / 2);
      ballAlpha = Math.max(0.22, Math.min(1, distCenter * 1.4));
    }

    s.trail.forEach((pt, idx) => {
      ctx.fillStyle = `rgba(0, 245, 212, ${((idx + 1) / (s.trail.length * 2.5)) * ballAlpha})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, s.ballR * (0.4 + (idx / s.trail.length) * 0.5), 0, Math.PI * 2);
      ctx.fill();
    });

    // P1 Paddle with equipped Paddle Design
    ctx.shadowBlur = 14;
    ctx.shadowColor = p1Color;
    ctx.fillStyle = p1Color;
    ctx.beginPath();
    ctx.roundRect(22, s.p1Y - s.paddleH / 2, s.paddleW, s.paddleH, 6);
    ctx.fill();

    // P2 / AI Paddle
    ctx.shadowColor = theme.ai;
    ctx.fillStyle = theme.ai;
    ctx.beginPath();
    ctx.roundRect(s.width - 22 - s.paddleW, s.p2Y - s.paddleH / 2, s.paddleW, s.paddleH, 6);
    ctx.fill();

    // Ball
    ctx.globalAlpha = ballAlpha;
    ctx.shadowBlur = 16;
    ctx.shadowColor = s.specialBall === 'turbo-rally' ? '#ff3e8a' : '#ffd166';
    ctx.fillStyle = s.specialBall === 'turbo-rally' ? '#ff3e8a' : '#ffd166';
    ctx.beginPath();
    ctx.arc(s.ballX, s.ballY, s.ballR, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }, [p1Color]);

  const startGame = useCallback(
    (m = mode) => {
      stateRef.current = createPongDuelLevelState(level, m);
      startTimeRef.current = Date.now();
      reportedRef.current = false;
      p1TargetRef.current = null;
      p2TargetRef.current = null;
      setHud({ p1: 0, p2: 0, rally: 0, winner: null });
      setPaused(false);
      setRunning(true);
      soundEngine.play('start');
      draw();
    },
    [level, mode, draw]
  );

  useEffect(() => {
    stateRef.current = createPongDuelLevelState(level, mode);
    draw();
  }, [level, mode, draw]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
      if (e.key === 'w' || e.key === 'W') keysRef.current.w = true;
      if (e.key === 's' || e.key === 'S') keysRef.current.s = true;
      if (e.key === 'ArrowUp') keysRef.current.up = true;
      if (e.key === 'ArrowDown') keysRef.current.down = true;
      if ((e.key === 'p' || e.key === 'P' || e.key === ' ') && running && !stateRef.current.winner) {
        setPaused((p) => !p);
      }
      if (e.key === 'r' || e.key === 'R') startGame();
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'w' || e.key === 'W') keysRef.current.w = false;
      if (e.key === 's' || e.key === 'S') keysRef.current.s = false;
      if (e.key === 'ArrowUp') keysRef.current.up = false;
      if (e.key === 'ArrowDown') keysRef.current.down = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [running, startGame]);

  useEffect(() => {
    if (!running || paused || hud.winner) return;
    let raf = 0;

    const loop = () => {
      const s = stateRef.current;
      const p1Dir: -1 | 0 | 1 =
        (keysRef.current.w || (s.mode === '1p-campaign' && keysRef.current.up)) &&
        !(keysRef.current.s || (s.mode === '1p-campaign' && keysRef.current.down))
          ? -1
          : (keysRef.current.s || (s.mode === '1p-campaign' && keysRef.current.down)) &&
              !(keysRef.current.w || (s.mode === '1p-campaign' && keysRef.current.up))
            ? 1
            : 0;

      const p2Dir: -1 | 0 | 1 =
        keysRef.current.up && !keysRef.current.down ? -1 : keysRef.current.down && !keysRef.current.up ? 1 : 0;

      const { event } = stepPongDuel(s, {
        p1Dir,
        p2Dir,
        p1TargetY: p1TargetRef.current,
        p2TargetY: p2TargetRef.current,
      });

      if (event === 'bounce') {
        soundEngine.play('bounce');
        setHud((h) => (h.rally !== s.rallyCount ? { ...h, rally: s.rallyCount } : h));
      } else if (event === 'score') {
        soundEngine.play('coin');
        setHud({ p1: s.p1Score, p2: s.p2Score, rally: 0, winner: s.winner });
      } else if (event === 'win') {
        const won = s.winner === 'p1';
        soundEngine.play(won ? 'achievement' : 'gameover');
        setHud({ p1: s.p1Score, p2: s.p2Score, rally: s.bestRally, winner: s.winner });
        if (!reportedRef.current) {
          reportedRef.current = true;
          const isCampaignWin = s.mode === '1p-campaign' && won;
          const perfect = isCampaignWin && s.p2Score === 0;
          const computedScore = Math.round((s.p1Score * 140 + s.bestRally * 20 + (won ? 350 + s.level * 10 : 80)));
          onGameEnd({
            gameId: 'pong-duel',
            score: computedScore,
            durationSeconds: Math.max(1, (Date.now() - startTimeRef.current) / 1000),
            completed: isCampaignWin,
            metrics: {
              levelNumber: s.mode === '1p-campaign' ? s.level : undefined,
              levelCompleted: isCampaignWin,
              perfectRun: perfect,
              starsEarned: isCampaignWin ? (perfect ? 3 : 2) : 1,
              wonMatch: won || s.mode === '2p-local',
              rallyStreak: s.bestRally,
              mode: s.mode === '2p-local' ? 'Local 2P' : `Tier ${s.level} vs ${s.levelConfig.opponentName}`,
            },
            timestamp: Date.now(),
          });
        }
      }

      draw();
      if (!s.winner) raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, paused, hud.winner, draw, onGameEnd]);

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xRatio = (e.clientX - rect.left) / rect.width;
    const y = ((e.clientY - rect.top) / rect.height) * 360;
    if (mode === '1p-campaign' || xRatio < 0.5) p1TargetRef.current = y;
    else p2TargetRef.current = y;
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-2xl mx-auto">
      <div className="w-full flex flex-wrap items-center justify-between gap-2 bg-slate-900/80 border border-slate-800 rounded-2xl p-2.5 text-xs">
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: '1p-campaign', label: `1P Tournament (Tier ${level})` },
              { id: '2p-local', label: 'Local 2P' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                if (running) startGame(m.id);
              }}
              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer border ${
                mode === m.id
                  ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/60'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 font-mono-arcade">
          <span className="text-purple-300">
            {mode === '2p-local' ? 'First to 7' : `vs ${levelCfg.opponentName}`}
          </span>
          {hud.rally > 0 && <span className="text-amber-300 font-bold">RALLY {hud.rally}</span>}
        </div>
      </div>

      <div className="relative w-full max-w-[560px] rounded-2xl overflow-hidden border-2 border-cyan-400/35 shadow-[0_0_28px_rgba(0,245,212,0.14)] touch-game-surface">
        <canvas
          ref={canvasRef}
          width={560}
          height={360}
          onPointerDown={handleCanvasPointer}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === 'touch') handleCanvasPointer(e);
          }}
          onPointerUp={() => {
            p1TargetRef.current = null;
            p2TargetRef.current = null;
          }}
          className="w-full h-auto block"
        />

        {!running && (
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-lg font-black text-cyan-300 mb-1">
              {mode === '2p-local' ? 'LOCAL 2-PLAYER DUEL' : levelCfg.title}
            </p>
            <p className="text-xs text-purple-300 mb-2">
              {levelCfg.themeName} {levelCfg.specialBall !== 'standard' && mode === '1p-campaign' ? `• ${levelCfg.specialBall}` : ''}
            </p>
            <p className="text-xs text-slate-300 mb-5 max-w-sm">
              {mode === '2p-local'
                ? 'P1 uses W/S (or left touch half), P2 uses ↑/↓ (or right touch half). First to 7 wins!'
                : levelCfg.objectiveText}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => startGame()}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                START MATCH
              </button>
              <button
                type="button"
                onClick={onOpenLevelMap}
                className="px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-mono-arcade text-xs cursor-pointer"
              >
                100 TIERS
              </button>
            </div>
          </div>
        )}

        {running && paused && !hud.winner && (
          <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center">
            <p className="font-display text-lg font-bold text-cyan-300 mb-4">PAUSED</p>
            <button
              type="button"
              onClick={() => setPaused(false)}
              className="px-5 py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              RESUME
            </button>
          </div>
        )}

        {hud.winner && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-xl font-black text-amber-300 mb-2">
              {hud.winner === 'p1'
                ? mode === '1p-campaign'
                  ? `TIER ${level} VICTORY!`
                  : 'PLAYER 1 WINS!'
                : mode === '2p-local'
                  ? 'PLAYER 2 WINS!'
                  : `${levelCfg.opponentName.toUpperCase()} WINS`}
            </p>
            <p className="font-mono-arcade text-2xl font-bold text-cyan-300 mb-5">
              {hud.p1} — {hud.p2}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {hud.winner === 'p1' && mode === '1p-campaign' && level < TOTAL_LEVELS_PER_GAME && (
                <button
                  type="button"
                  onClick={() => onSelectLevel(level + 1)}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
                >
                  TIER {level + 1} →
                </button>
              )}
              <button
                type="button"
                onClick={() => startGame()}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                REMATCH
              </button>
            </div>
          </div>
        )}
      </div>

      <GameActionBar
        paused={paused}
        running={running}
        gameOver={hud.winner !== null}
        onTogglePause={() => setPaused((p) => !p)}
        onRestart={() => startGame()}
        extra={
          <span className="text-xs text-slate-400">
            {mode === '2p-local' ? 'P1: W/S • P2: ↑/↓' : 'W/S, ↑/↓, or Drag • Move to curve!'}
          </span>
        }
      />

      <div className="w-full max-w-[560px] flex items-center justify-between gap-4 select-none">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-cyan-300">P1</span>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              keysRef.current.w = true;
            }}
            onPointerUp={() => (keysRef.current.w = false)}
            onPointerLeave={() => (keysRef.current.w = false)}
            onPointerCancel={() => (keysRef.current.w = false)}
            onBlur={() => (keysRef.current.w = false)}
            onContextMenu={(e) => e.preventDefault()}
            className="w-13 h-12 rounded-xl bg-slate-900 border border-cyan-500/40 flex items-center justify-center text-cyan-300 touch-none"
            aria-label="Player 1 Up"
          >
            <ArrowUp className="w-5 h-5" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              keysRef.current.s = true;
            }}
            onPointerUp={() => (keysRef.current.s = false)}
            onPointerLeave={() => (keysRef.current.s = false)}
            onPointerCancel={() => (keysRef.current.s = false)}
            onBlur={() => (keysRef.current.s = false)}
            onContextMenu={(e) => e.preventDefault()}
            className="w-13 h-12 rounded-xl bg-slate-900 border border-cyan-500/40 flex items-center justify-center text-cyan-300 touch-none"
            aria-label="Player 1 Down"
          >
            <ArrowDown className="w-5 h-5" />
          </button>
        </div>

        {mode === '2p-local' && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold text-purple-300">P2</span>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                keysRef.current.up = true;
              }}
              onPointerUp={() => (keysRef.current.up = false)}
              onPointerLeave={() => (keysRef.current.up = false)}
              onPointerCancel={() => (keysRef.current.up = false)}
              onBlur={() => (keysRef.current.up = false)}
              onContextMenu={(e) => e.preventDefault()}
              className="w-13 h-12 rounded-xl bg-slate-900 border border-purple-500/40 flex items-center justify-center text-purple-300 touch-none"
              aria-label="Player 2 Up"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                keysRef.current.down = true;
              }}
              onPointerUp={() => (keysRef.current.down = false)}
              onPointerLeave={() => (keysRef.current.down = false)}
              onPointerCancel={() => (keysRef.current.down = false)}
              onBlur={() => (keysRef.current.down = false)}
              onContextMenu={(e) => e.preventDefault()}
              className="w-13 h-12 rounded-xl bg-slate-900 border border-purple-500/40 flex items-center justify-center text-purple-300 touch-none"
              aria-label="Player 2 Down"
            >
              <ArrowDown className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
