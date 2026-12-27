import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, Gem, Heart, Key } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { getMazeEscapeLevel, TOTAL_LEVELS_PER_GAME } from '../../data/levels';
import { GameActionBar, TouchDPad } from '../shared/GameControls';
import type { Direction, GameComponentProps } from '../shared/GameControls';
import {
  createMazeLevelState,
  moveMazePlayer,
  stepMazeDrones,
} from './engine';
import type { MazeEscapeState } from './engine';

const MAZE_THEMES = {
  'cyber-vault': { wall: '#172542', floor: '#080e1f', stroke: 'rgba(0, 245, 212, 0.16)' },
  'emerald-ruins': { wall: '#12362a', floor: '#05120d', stroke: 'rgba(0, 230, 118, 0.18)' },
  'crimson-core': { wall: '#381525', floor: '#12060c', stroke: 'rgba(255, 62, 138, 0.18)' },
  'solar-temple': { wall: '#3b2810', floor: '#140d05', stroke: 'rgba(255, 209, 102, 0.2)' },
  'obsidian-lab': { wall: '#22183b', floor: '#090612', stroke: 'rgba(155, 93, 229, 0.2)' },
} as const;

export function MazeEscapeGame({
  level,
  onSelectLevel,
  onOpenLevelMap,
  onGameEnd,
  highScore,
  touchSize,
}: GameComponentProps) {
  const levelCfg = getMazeEscapeLevel(level);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hintMsg, setHintMsg] = useState<string | null>(null);
  const [hud, setHud] = useState({
    score: 0,
    lives: 3,
    livesLost: 0,
    hasKey: false,
    gems: 0,
    totalGems: levelCfg.gemCount,
    timeLeft: levelCfg.timeLimitSec,
    status: 'playing' as MazeEscapeState['status'],
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<MazeEscapeState>(createMazeLevelState(level, 0));
  const startTimeRef = useRef<number>(0);
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  const reportedLevelRef = useRef<boolean>(false);

  const syncHud = useCallback(() => {
    const s = stateRef.current;
    setHud({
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
    const theme = MAZE_THEMES[s.levelConfig.mazeTheme];
    const w = canvas.width;
    const cell = w / s.size;

    ctx.fillStyle = theme.floor;
    ctx.fillRect(0, 0, w, w);

    for (let y = 0; y < s.size; y++) {
      for (let x = 0; x < s.size; x++) {
        const val = s.grid[y][x];
        const px = x * cell;
        const py = y * cell;

        if (val === 1) {
          ctx.fillStyle = theme.wall;
          ctx.fillRect(px, py, cell, cell);
          ctx.strokeStyle = theme.stroke;
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
        } else {
          ctx.fillStyle = theme.floor;
          ctx.fillRect(px, py, cell, cell);
        }

        if (val === 2) {
          ctx.shadowBlur = 12;
          ctx.shadowColor = '#ffd166';
          ctx.fillStyle = '#ffd166';
          ctx.beginPath();
          ctx.arc(px + cell * 0.42, py + cell * 0.5, cell * 0.22, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(px + cell * 0.52, py + cell * 0.44, cell * 0.3, cell * 0.14);
          ctx.shadowBlur = 0;
        } else if (val === 3) {
          const canUnlock = s.hasKey && (!s.levelConfig.requireAllGems || s.gemsCollected >= s.totalGems);
          ctx.fillStyle = canUnlock ? 'rgba(0, 230, 118, 0.4)' : '#f59e0b';
          ctx.fillRect(px + 2, py + 2, cell - 4, cell - 4);
          ctx.strokeStyle = '#fef3c7';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(px + 3, py + 3, cell - 6, cell - 6);
        } else if (val === 4) {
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
          ctx.shadowBlur = 16;
          ctx.shadowColor = '#00e676';
          ctx.fillStyle = '#00e676';
          ctx.beginPath();
          ctx.arc(px + cell / 2, py + cell / 2, cell * 0.36, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = theme.floor;
          ctx.beginPath();
          ctx.arc(px + cell / 2, py + cell / 2, cell * 0.16, 0, Math.PI * 2);
          ctx.fill();
          ctx.shadowBlur = 0;
        } else if (val === 6) {
          // Rhythmic floor laser trap
          ctx.fillStyle = s.trapsActive ? 'rgba(244, 63, 94, 0.72)' : 'rgba(245, 158, 11, 0.24)';
          ctx.fillRect(px + 2, py + 2, cell - 4, cell - 4);
          if (s.trapsActive) {
            ctx.strokeStyle = '#fda4af';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(px + 3, py + cell / 2);
            ctx.lineTo(px + cell - 3, py + cell / 2);
            ctx.stroke();
          }
        } else if (val === 7) {
          // Hidden Gold Treasure Chest
          ctx.shadowBlur = 10;
          ctx.shadowColor = '#ffd166';
          ctx.fillStyle = '#d97706';
          ctx.fillRect(px + cell * 0.18, py + cell * 0.24, cell * 0.64, cell * 0.52);
          ctx.fillStyle = '#fde047';
          ctx.fillRect(px + cell * 0.18, py + cell * 0.44, cell * 0.64, cell * 0.12);
          ctx.shadowBlur = 0;
        }
      }
    }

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

  const reportRun = useCallback(
    (completedLevel: boolean) => {
      if (reportedLevelRef.current) return;
      reportedLevelRef.current = true;
      const s = stateRef.current;
      const perfect = completedLevel && s.livesLost === 0;
      onGameEnd({
        gameId: 'maze-escape',
        score: s.score,
        durationSeconds: Math.max(1, (Date.now() - startTimeRef.current) / 1000),
        completed: completedLevel,
        metrics: {
          levelNumber: s.level,
          levelCompleted: completedLevel,
          completedLevel,
          perfectRun: perfect,
          starsEarned: completedLevel ? (perfect ? 3 : 2) : 1,
          livesLost: s.livesLost,
          stagesCleared: completedLevel ? 1 : 0,
          keysCollected: s.hasKey ? 1 : 0,
          coinsCollected: s.coinsCollected,
        },
        timestamp: Date.now(),
      });
    },
    [onGameEnd]
  );

  const startFresh = useCallback(() => {
    stateRef.current = createMazeLevelState(level, 0);
    startTimeRef.current = Date.now();
    reportedLevelRef.current = false;
    setHintMsg(null);
    setPaused(false);
    setRunning(true);
    soundEngine.play('start');
    syncHud();
    draw();
  }, [level, syncHud, draw]);

  useEffect(() => {
    stateRef.current = createMazeLevelState(level, 0);
    syncHud();
    draw();
  }, [level, syncHud, draw]);

  const handleMove = useCallback(
    (dir: Direction) => {
      if (!running || paused || stateRef.current.status !== 'playing') return;
      const { event } = moveMazePlayer(stateRef.current, dir);
      if (event === 'key') soundEngine.play('powerup');
      else if (event === 'unlock') soundEngine.play('unlock');
      else if (event === 'gem') soundEngine.play('coin');
      else if (event === 'chest') {
        soundEngine.play('powerup');
        setHintMsg('Treasure Chest Found! +200 PTS & +5 Coins');
      } else if (event === 'locked-gems') {
        soundEngine.play('click');
        setHintMsg('Collect ALL purple gems before unlocking the exit!');
      } else if (event === 'hit') {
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
        startFresh();
      }
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [handleMove, running, startFresh]);

  useEffect(() => {
    if (!running || paused || hud.status !== 'playing') return;

    const timerInterval = window.setInterval(() => {
      const s = stateRef.current;
      if (s.status !== 'playing') return;
      s.timeLeft -= 1;
      // Toggle rhythmic floor traps every 2 seconds
      if (s.timeLeft % 2 === 0) {
        s.trapsActive = !s.trapsActive;
        if (s.trapsActive && s.grid[s.playerY][s.playerX] === 6) {
          s.lives -= 1;
          s.livesLost += 1;
          s.playerX = 1;
          s.playerY = 1;
          soundEngine.play('collision');
          if (s.lives <= 0) {
            s.lives = 0;
            s.status = 'gameover';
            soundEngine.play('gameover');
            reportRun(false);
          }
        }
        draw();
      }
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
    }, levelCfg.droneTickMs);

    return () => {
      window.clearInterval(timerInterval);
      window.clearInterval(droneInterval);
    };
  }, [running, paused, hud.status, levelCfg.droneTickMs, syncHud, draw, reportRun]);

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-xl mx-auto">
      <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-slate-900/90 border border-emerald-400/30 font-mono-arcade text-xs">
        <span className="text-emerald-300 font-bold">MAZE {level}/100</span>
        <span className="text-cyan-300 font-bold">SCORE: {hud.score}</span>
        <span className={`flex items-center gap-1 ${hud.timeLeft <= 10 ? 'text-rose-400 animate-pulse font-bold' : 'text-amber-300'}`}>
          <Clock className="w-3.5 h-3.5" />
          {hud.timeLeft}s
        </span>
        <span className={`flex items-center gap-1 ${hud.hasKey ? 'text-amber-300 font-bold' : 'text-slate-500'}`}>
          <Key className="w-3.5 h-3.5" />
          {hud.hasKey ? 'KEY' : 'LOCK'}
        </span>
        <span className="flex items-center gap-1 text-purple-300">
          <Gem className="w-3.5 h-3.5" />
          {hud.gems}/{hud.totalGems}
        </span>
        <div className="flex items-center gap-0.5">
          {Array.from({ length: 3 }).map((_, i) => (
            <Heart key={i} className={`w-3.5 h-3.5 ${i < hud.lives ? 'text-rose-400 fill-rose-400' : 'text-slate-700'}`} />
          ))}
        </div>
      </div>

      {hintMsg && (
        <div className="w-full max-w-[440px] px-3 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-200 text-xs text-center">
          {hintMsg}
        </div>
      )}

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
            <p className="font-display text-lg font-black text-emerald-300 mb-1">{levelCfg.title}</p>
            <p className="text-xs text-cyan-300 mb-2">
              {levelCfg.themeName} • {levelCfg.size}×{levelCfg.size} Grid
            </p>
            <p className="text-xs text-slate-300 mb-5 max-w-xs">{levelCfg.objectiveText}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={startFresh}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                ENTER MAZE {level}
              </button>
              <button
                type="button"
                onClick={onOpenLevelMap}
                className="px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-mono-arcade text-xs cursor-pointer"
              >
                100 MAZES
              </button>
            </div>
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
            <p className="font-display text-xl font-black text-emerald-400 mb-2">MAZE {level} ESCAPED!</p>
            <p className="font-mono-arcade text-2xl font-bold text-amber-300 mb-1">{hud.score} PTS</p>
            <p className="text-xs text-slate-300 mb-5">
              {hud.livesLost === 0 ? 'Flawless 3-Star Escape!' : `Cleared with ${hud.lives} lives left`}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {level < TOTAL_LEVELS_PER_GAME && (
                <button
                  type="button"
                  onClick={() => onSelectLevel(level + 1)}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
                >
                  MAZE {level + 1} →
                </button>
              )}
              <button
                type="button"
                onClick={startFresh}
                className="px-5 py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
              >
                REPLAY
              </button>
            </div>
          </div>
        )}

        {hud.status === 'gameover' && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-xl font-black text-rose-400 mb-2">TRAPPED IN MAZE</p>
            <p className="font-mono-arcade text-2xl font-bold text-cyan-300 mb-1">{hud.score} PTS</p>
            <p className="text-xs text-slate-400 mb-5">Best: {Math.max(highScore, hud.score)}</p>
            <button
              type="button"
              onClick={startFresh}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
            >
              RETRY MAZE {level}
            </button>
          </div>
        )}
      </div>

      <GameActionBar
        paused={paused}
        running={running}
        gameOver={hud.status !== 'playing'}
        onTogglePause={() => setPaused((p) => !p)}
        onRestart={startFresh}
        extra={<span className="text-xs text-slate-400">Gold Key • Chests • Dodge Red Laser Floors</span>}
      />

      <TouchDPad onDirection={handleMove} size={touchSize} accent="green" />
    </div>
  );
}
