import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, Gem, Heart, Key } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { GameActionBar, TouchDPad } from '../shared/GameControls';
import type { Direction, GameComponentProps } from '../shared/GameControls';
import {
  createMazeLevelState,
  moveMazePlayer,
  stepMazeDrones,
} from './engine';
import type { MazeEscapeState } from './engine';

export function MazeEscapeGame({ onGameEnd, highScore, touchSize }: GameComponentProps) {
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState({
    level: 1,
    score: 0,
    lives: 3,
    livesLost: 0,
    hasKey: false,
    gems: 0,
    totalGems: 0,
    timeLeft: 60,
    status: 'playing' as MazeEscapeState['status'],
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<MazeEscapeState>(createMazeLevelState(1, 0));
  const startTimeRef = useRef<number>(0);
  const swipeRef = useRef<{ x: number; y: number } | null>(null);

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    setHud({
      level: s.level,
      score: s.score,
      lives: s.lives,
      livesLost: s.livesLost,
      hasKey: s.hasKey,
      gems: s.gemsCollected,
      totalGems: s.totalGems,
      timeLeft: s.timeLeft,
      status: s.status,
    });
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;
    const w = canvas.width;
    const cell = w / s.size;

    ctx.fillStyle = '#050a14';
    ctx.fillRect(0, 0, w, w);

    for (let y = 0; y < s.size; y++) {
      for (let x = 0; x < s.size; x++) {
        const val = s.grid[y][x];
        const px = x * cell;
        const py = y * cell;

        if (val === 1) {
          ctx.fillStyle = '#172542';
          ctx.fillRect(px, py, cell, cell);
          ctx.strokeStyle = 'rgba(0, 245, 212, 0.16)';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
        } else {
          ctx.fillStyle = '#080e1f';
          ctx.fillRect(px, py, cell, cell);
        }

        if (val === 2) {
          // Gold Key
          ctx.shadowBlur = 12;
          ctx.shadowColor = '#ffd166';
          ctx.fillStyle = '#ffd166';
          ctx.beginPath();
          ctx.arc(px + cell * 0.42, py + cell * 0.5, cell * 0.22, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(px + cell * 0.52, py + cell * 0.44, cell * 0.3, cell * 0.14);
          ctx.shadowBlur = 0;
        } else if (val === 3) {
          // Locked Door
          ctx.fillStyle = s.hasKey ? 'rgba(0, 230, 118, 0.4)' : '#f59e0b';
          ctx.fillRect(px + 2, py + 2, cell - 4, cell - 4);
          ctx.strokeStyle = '#fef3c7';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(px + 3, py + 3, cell - 6, cell - 6);
        } else if (val === 4) {
          // Collectible Gem
          ctx.shadowBlur = 10;
          ctx.shadowColor = '#a855f7';
          ctx.fillStyle = '#c084fc';
          ctx.beginPath();
          ctx.moveTo(px + cell / 2, py + cell * 0.2);
          ctx.lineTo(px + cell * 0.8, py + cell / 2);
          ctx.lineTo(px + cell / 2, py + cell * 0.8);
          ctx.lineTo(px + cell * 0.2, py + cell / 2);
          ctx.closePath();
          ctx.fill();
          ctx.shadowBlur = 0;
        } else if (val === 5) {
          // Exit Portal
          ctx.shadowBlur = 16;
          ctx.shadowColor = '#00e676';
          ctx.fillStyle = '#00e676';
          ctx.beginPath();
          ctx.arc(px + cell / 2, py + cell / 2, cell * 0.36, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#050a14';
          ctx.beginPath();
          ctx.arc(px + cell / 2, py + cell / 2, cell * 0.16, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        }
      }
    }

    // Patrol Drones
    for (const d of s.drones) {
      const dx = (d.x + 0.5) * cell;
      const dy = (d.y + 0.5) * cell;
      ctx.shadowBlur = 12;
      ctx.shadowColor = '#ff3e8a';
      ctx.fillStyle = '#ff3e8a';
      ctx.beginPath();
      ctx.arc(dx, dy, cell * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Player Explorer
    const plX = (s.playerX + 0.5) * cell;
    const plY = (s.playerY + 0.5) * cell;
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#00f5d4';
    ctx.fillStyle = '#00f5d4';
    ctx.beginPath();
    ctx.arc(plX, plY, cell * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }, []);

  const reportedLevelRef = useRef<boolean>(false);

  const reportRun = useCallback(
    (completedLevel: boolean) => {
      if (reportedLevelRef.current) return;
      reportedLevelRef.current = true;
      const s = stateRef.current;
      onGameEnd({
        gameId: 'maze-escape',
        score: s.score,
        durationSeconds: (Date.now() - startTimeRef.current) / 1000,
        completed: completedLevel,
        metrics: {
          completedLevel,
          livesLost: s.livesLost,
          stagesCleared: completedLevel ? s.level : Math.max(0, s.level - 1),
          keysCollected: s.hasKey ? 1 : 0,
        },
        timestamp: Date.now(),
      });
    },
    [onGameEnd]
  );

  const startFresh = useCallback(
    (level = 1, carryScore = 0) => {
      stateRef.current = createMazeLevelState(level, carryScore);
      startTimeRef.current = Date.now();
      reportedLevelRef.current = false;
      setPaused(false);
      setRunning(true);
      soundEngine.play('start');
      syncHud();
      draw();
    },
    [syncHud, draw]
  );

  useEffect(() => {
    syncHud();
    draw();
  }, [syncHud, draw]);

  const handleMove = useCallback(
    (dir: Direction) => {
      if (!running || paused || stateRef.current.status !== 'playing') return;
      const { event } = moveMazePlayer(stateRef.current, dir);
      if (event === 'key') soundEngine.play('powerup');
      else if (event === 'unlock') soundEngine.play('unlock');
      else if (event === 'gem') soundEngine.play('coin');
      else if (event === 'hit') {
        soundEngine.play('collision');
        if (stateRef.current.lives <= 0) {
          soundEngine.play('gameover');
          reportRun(false);
        }
      } else if (event === 'clear') {
        soundEngine.play('achievement');
        reportRun(true);
      }
      syncHud();
      draw();
    },
    [running, paused, syncHud, draw, reportRun]
  );

  // Keyboard controls
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') handleMove('UP');
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') handleMove('DOWN');
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') handleMove('LEFT');
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') handleMove('RIGHT');
      else if ((e.key === 'p' || e.key === 'P') && running && stateRef.current.status === 'playing') {
        setPaused((p) => !p);
      } else if (e.key === 'r' || e.key === 'R') {
        startFresh(stateRef.current.level, 0);
      }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [handleMove, running, startFresh]);

  // Countdown timer & Patrol drone ticks
  useEffect(() => {
    if (!running || paused || hud.status !== 'playing') return;

    const timerInterval = window.setInterval(() => {
      const s = stateRef.current;
      if (s.status !== 'playing') return;
      s.timeLeft -= 1;
      if (s.timeLeft <= 0) {
        s.timeLeft = 0;
        s.status = 'gameover';
        soundEngine.play('gameover');
        reportRun(false);
      }
      syncHud();
    }, 1000);

    const droneInterval = window.setInterval(() => {
      const s = stateRef.current;
      if (s.status !== 'playing') return;
      const { hitPlayer } = stepMazeDrones(s);
      if (hitPlayer) {
        soundEngine.play('collision');
        if (s.lives <= 0) {
          soundEngine.play('gameover');
          reportRun(false);
        }
      }
      syncHud();
      draw();
    }, Math.max(260, 520 - hud.level * 30));

    return () => {
      window.clearInterval(timerInterval);
      window.clearInterval(droneInterval);
    };
  }, [running, paused, hud.status, hud.level, syncHud, draw, reportRun]);

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-xl mx-auto">
      {/* HUD */}
      <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-slate-900/90 border border-emerald-400/30 font-mono-arcade text-xs">
        <span className="text-emerald-300 font-bold">LVL {hud.level}</span>
        <span className="text-cyan-300 font-bold">SCORE: {hud.score}</span>
        <span className={`flex items-center gap-1 ${hud.timeLeft <= 10 ? 'text-rose-400 animate-pulse font-bold' : 'text-amber-300'}`}>
          <Clock className="w-3.5 h-3.5" />
          {hud.timeLeft}s
        </span>
        <span className={`flex items-center gap-1 ${hud.hasKey ? 'text-amber-300 font-bold' : 'text-slate-500'}`}>
          <Key className="w-3.5 h-3.5" />
          {hud.hasKey ? 'KEY' : 'LOCKED'}
        </span>
        <span className="flex items-center gap-1 text-purple-300">
          <Gem className="w-3.5 h-3.5" />
          {hud.gems}/{hud.totalGems}
        </span>
        <div className="flex items-center gap-0.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Heart
              key={i}
              className={`w-3.5 h-3.5 ${i < hud.lives ? 'text-rose-400 fill-rose-400' : 'text-slate-700'}`}
            />
          ))}
        </div>
      </div>

      {/* Maze Canvas */}
      <div
        className="relative w-full max-w-[440px] rounded-2xl overflow-hidden border-2 border-emerald-400/35 shadow-[0_0_28px_rgba(16,185,129,0.16)] touch-game-surface"
        onTouchStart={(e) => {
          swipeRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={(e) => {
          if (!swipeRef.current) return;
          const dx = e.changedTouches[0].clientX - swipeRef.current.x;
          const dy = e.changedTouches[0].clientY - swipeRef.current.y;
          swipeRef.current = null;
          if (Math.hypot(dx, dy) < 18) return;
          if (Math.abs(dx) > Math.abs(dy)) handleMove(dx > 0 ? 'RIGHT' : 'LEFT');
          else handleMove(dy > 0 ? 'DOWN' : 'UP');
        }}
        onTouchCancel={() => {
          swipeRef.current = null;
        }}
      >
        <canvas ref={canvasRef} width={440} height={440} className="w-full h-auto block aspect-square" />

        {!running && (
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-xl font-black text-emerald-300 mb-2">MAZE ESCAPE</p>
            <p className="text-xs text-slate-300 mb-5 max-w-xs">
              Grab the Gold Key to unlock the amber security door, evade pink patrol drones, collect purple gems, and reach the green Exit Portal!
            </p>
            <button
              type="button"
              onClick={() => startFresh(1, 0)}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
            >
              ENTER LABYRINTH
            </button>
          </div>
        )}

        {running && paused && hud.status === 'playing' && (
          <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center">
            <p className="font-display text-lg font-bold text-emerald-300 mb-4">PAUSED</p>
            <button
              type="button"
              onClick={() => setPaused(false)}
              className="px-5 py-2.5 rounded-xl bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              RESUME
            </button>
          </div>
        )}

        {hud.status === 'level-clear' && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-xl font-black text-emerald-400 mb-2">MAZE ESCAPED!</p>
            <p className="font-mono-arcade text-2xl font-bold text-amber-300 mb-1">{hud.score} PTS</p>
            <p className="text-xs text-slate-300 mb-5">
              {hud.livesLost === 0 ? 'Flawless Clear (+150 Bonus)!' : `Cleared with ${hud.lives} lives remaining`}
            </p>
            <button
              type="button"
              onClick={() => startFresh(hud.level + 1, hud.score)}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
            >
              NEXT LEVEL (LVL {hud.level + 1})
            </button>
          </div>
        )}

        {hud.status === 'gameover' && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-xl font-black text-rose-400 mb-2">TRAPPED IN MAZE</p>
            <p className="font-mono-arcade text-2xl font-bold text-cyan-300 mb-1">{hud.score} PTS</p>
            <p className="text-xs text-slate-400 mb-5">Best: {Math.max(highScore, hud.score)}</p>
            <button
              type="button"
              onClick={() => startFresh(1, 0)}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
            >
              TRY AGAIN
            </button>
          </div>
        )}
      </div>

      <GameActionBar
        paused={paused}
        running={running}
        gameOver={hud.status !== 'playing'}
        onTogglePause={() => setPaused((p) => !p)}
        onRestart={() => startFresh(1, 0)}
        extra={<span className="text-xs text-slate-400">Gold Key → Amber Door → Green Exit</span>}
      />

      <TouchDPad onDirection={handleMove} size={touchSize} accent="green" />
    </div>
  );
}
