import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, Shield } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { getSnakeClassicLevel, TOTAL_LEVELS_PER_GAME } from '../../data/levels';
import { GameActionBar, TouchDPad } from '../shared/GameControls';
import type { Direction, GameComponentProps } from '../shared/GameControls';
import {
  createSnakeClassicLevelState,
  queueSnakeDirection,
  stepSnakeClassic,
} from './engine';
import type { SnakeClassicState } from './engine';

const LCD_THEMES = {
  'classic-olive': { bg: '#9bbc0f', dark: '#0f380f', mid: '#306230', grid: 'rgba(15, 56, 15, 0.14)' },
  'pocket-amber': { bg: '#f5b841', dark: '#2b1700', mid: '#704200', grid: 'rgba(43, 23, 0, 0.13)' },
  'ice-matrix': { bg: '#8ae8e0', dark: '#06262a', mid: '#145861', grid: 'rgba(6, 38, 42, 0.14)' },
  'emerald-pro': { bg: '#6be585', dark: '#042614', mid: '#105c34', grid: 'rgba(4, 38, 20, 0.14)' },
} as const;

export function SnakeClassicGame({
  level,
  onSelectLevel,
  onOpenLevelMap,
  onGameEnd,
  highScore,
  touchSize,
}: GameComponentProps) {
  const levelCfg = getSnakeClassicLevel(level);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState({
    score: 0,
    foodEaten: 0,
    bonusCollected: 0,
    hasShield: levelCfg.isBossOrSpecial,
    slowMo: false,
    timeLeft: levelCfg.timeLimitSec,
    gameOver: false,
    levelCleared: false,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<SnakeClassicState>(createSnakeClassicLevelState(level));
  const startTimeRef = useRef<number>(0);
  const reportedRef = useRef<boolean>(false);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const s = stateRef.current;
    const pal = LCD_THEMES[s.levelConfig.lcdPalette];
    const w = canvas.width;
    const h = canvas.height;
    const cell = w / s.gridSize;

    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let i = 0; i <= s.gridSize; i++) {
      const pos = Math.round(i * cell) + 0.5;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(w, pos);
      ctx.stroke();
    }

    if (!s.wrapWalls) {
      ctx.strokeStyle = pal.dark;
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
    }

    // Static obstacles (cross-hatched LCD blocks)
    for (const o of s.obstacles) {
      ctx.fillStyle = pal.dark;
      ctx.fillRect(o.x * cell + 1, o.y * cell + 1, cell - 2, cell - 2);
      ctx.fillStyle = pal.bg;
      ctx.fillRect(o.x * cell + cell * 0.3, o.y * cell + cell * 0.3, cell * 0.4, cell * 0.4);
    }

    // Moving hazards (flashing X blocks)
    for (const mh of s.movingHazards) {
      ctx.fillStyle = pal.dark;
      ctx.fillRect(mh.x * cell + 1, mh.y * cell + 1, cell - 2, cell - 2);
      ctx.strokeStyle = pal.bg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(mh.x * cell + 3, mh.y * cell + 3);
      ctx.lineTo((mh.x + 1) * cell - 3, (mh.y + 1) * cell - 3);
      ctx.moveTo((mh.x + 1) * cell - 3, mh.y * cell + 3);
      ctx.lineTo(mh.x * cell + 3, (mh.y + 1) * cell - 3);
      ctx.stroke();
    }

    // Standard food
    const fx = s.food.x * cell;
    const fy = s.food.y * cell;
    const pad = Math.max(2, cell * 0.14);
    ctx.fillStyle = pal.dark;
    ctx.fillRect(fx + pad, fy + cell * 0.34, cell - pad * 2, cell * 0.32);
    ctx.fillRect(fx + cell * 0.34, fy + pad, cell * 0.32, cell - pad * 2);

    // Special pickup (bug, coin, slow-mo, shield)
    if (s.bonusFood) {
      const bx = s.bonusFood.x * cell;
      const by = s.bonusFood.y * cell;
      const pulse = Math.floor(Date.now() / 160) % 2 === 0;
      ctx.fillStyle = pulse ? pal.dark : pal.mid;
      ctx.fillRect(bx + 2, by + 2, cell - 4, cell - 4);
      ctx.fillStyle = pal.bg;
      ctx.font = `bold ${Math.max(8, Math.floor(cell * 0.55))}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const ch =
        s.bonusFood.kind === 'coin'
          ? '$'
          : s.bonusFood.kind === 'slow-mo'
            ? 'T'
            : s.bonusFood.kind === 'shield'
              ? 'S'
              : '★';
      ctx.fillText(ch, bx + cell / 2, by + cell / 2 + 0.5);
    }

    // Snake segments
    s.snake.forEach((seg, idx) => {
      const x = seg.x * cell;
      const y = seg.y * cell;
      const inset = idx === 0 ? 1 : 2;
      ctx.fillStyle = idx === 0 ? pal.dark : pal.mid;
      ctx.fillRect(x + inset, y + inset, cell - inset * 2, cell - inset * 2);
      if (idx === 0) {
        ctx.fillStyle = pal.bg;
        const eyeSize = Math.max(2, Math.floor(cell * 0.18));
        const ex = s.direction === 'LEFT' ? x + cell * 0.2 : s.direction === 'RIGHT' ? x + cell * 0.62 : x + cell * 0.25;
        const ey = s.direction === 'UP' ? y + cell * 0.2 : s.direction === 'DOWN' ? y + cell * 0.62 : y + cell * 0.25;
        ctx.fillRect(ex, ey, eyeSize, eyeSize);
      }
    });
  }, []);

  const reportEnd = useCallback(
    (s: SnakeClassicState, cleared: boolean) => {
      if (reportedRef.current) return;
      reportedRef.current = true;
      const perfect = cleared && !s.shieldUsed && (s.timeLeftSec === null || s.timeLeftSec >= 10);
      onGameEnd({
        gameId: 'snake-classic',
        score: s.score,
        durationSeconds: Math.max(1, (Date.now() - startTimeRef.current) / 1000),
        completed: cleared,
        metrics: {
          levelNumber: s.level,
          levelCompleted: cleared,
          perfectRun: perfect,
          starsEarned: cleared ? (perfect ? 3 : 2) : 1,
          foodEaten: s.foodEaten,
          bonusCollected: s.bonusCollected,
          coinsCollected: s.coinsCollected,
          boardSize: `${s.gridSize}x${s.gridSize}`,
        },
        timestamp: Date.now(),
      });
    },
    [onGameEnd]
  );

  const startGame = useCallback(() => {
    const fresh = createSnakeClassicLevelState(level);
    stateRef.current = fresh;
    startTimeRef.current = Date.now();
    reportedRef.current = false;
    setHud({
      score: 0,
      foodEaten: 0,
      bonusCollected: 0,
      hasShield: fresh.hasShield,
      slowMo: false,
      timeLeft: fresh.timeLeftSec,
      gameOver: false,
      levelCleared: false,
    });
    setPaused(false);
    setRunning(true);
    soundEngine.play('start');
    draw();
  }, [level, draw]);

  const handleDirection = useCallback(
    (dir: Direction) => {
      if (!running || paused) return;
      stateRef.current = queueSnakeDirection(stateRef.current, dir);
    },
    [running, paused]
  );

  useEffect(() => {
    stateRef.current = createSnakeClassicLevelState(level);
    draw();
  }, [level, draw]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') handleDirection('UP');
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') handleDirection('DOWN');
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') handleDirection('LEFT');
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') handleDirection('RIGHT');
      else if ((e.key === 'p' || e.key === 'P' || e.key === ' ') && running && !stateRef.current.gameOver && !stateRef.current.levelCleared) {
        setPaused((p) => !p);
      } else if (e.key === 'r' || e.key === 'R') {
        startGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDirection, running, startGame]);

  // Countdown timer for timed / Boss levels
  useEffect(() => {
    if (!running || paused || hud.gameOver || hud.levelCleared || stateRef.current.timeLeftSec === null) return;
    const interval = window.setInterval(() => {
      const s = stateRef.current;
      if (s.timeLeftSec === null || s.gameOver || s.levelCleared) return;
      s.timeLeftSec -= 1;
      if (s.timeLeftSec <= 0) {
        s.timeLeftSec = 0;
        s.gameOver = true;
        soundEngine.play('gameover');
        reportEnd(s, false);
      }
      setHud((h) => ({ ...h, timeLeft: s.timeLeftSec, gameOver: s.gameOver }));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [running, paused, hud.gameOver, hud.levelCleared, reportEnd]);

  // Main step loop
  useEffect(() => {
    if (!running || paused || hud.gameOver || hud.levelCleared) return;
    let timerId = 0;
    const tick = () => {
      const { nextState, event } = stepSnakeClassic(stateRef.current);
      stateRef.current = nextState;

      if (event === 'eat') soundEngine.play('eat');
      else if (event === 'bonus') soundEngine.play('coin');
      else if (event === 'powerup' || event === 'shield-save') soundEngine.play('powerup');
      else if (event === 'clear') {
        soundEngine.play('achievement');
        reportEnd(nextState, true);
      } else if (event === 'crash') {
        soundEngine.play('gameover');
        reportEnd(nextState, false);
      }

      setHud({
        score: nextState.score,
        foodEaten: nextState.foodEaten,
        bonusCollected: nextState.bonusCollected,
        hasShield: nextState.hasShield,
        slowMo: nextState.slowTicksLeft > 0,
        timeLeft: nextState.timeLeftSec,
        gameOver: nextState.gameOver,
        levelCleared: nextState.levelCleared,
      });
      draw();

      if (!nextState.gameOver && !nextState.levelCleared) {
        timerId = window.setTimeout(tick, nextState.tickMs);
      }
    };

    timerId = window.setTimeout(tick, stateRef.current.tickMs);
    return () => window.clearTimeout(timerId);
  }, [running, paused, hud.gameOver, hud.levelCleared, draw, reportEnd]);

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    swipeStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (!swipeStartRef.current) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - swipeStartRef.current.x;
    const dy = t.clientY - swipeStartRef.current.y;
    swipeStartRef.current = null;
    if (Math.hypot(dx, dy) < 20) return;
    if (Math.abs(dx) > Math.abs(dy)) handleDirection(dx > 0 ? 'RIGHT' : 'LEFT');
    else handleDirection(dy > 0 ? 'DOWN' : 'UP');
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-xl mx-auto">
      {/* Compact Level Objective Strip */}
      <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 border border-emerald-500/30 rounded-2xl px-3.5 py-2 text-xs">
        <span className="font-mono-arcade font-bold text-emerald-300">
          LVL {levelCfg.level} • {levelCfg.themeName}
        </span>
        <div className="flex items-center gap-2 font-mono-arcade">
          <span className="text-cyan-300">
            🍎 {hud.foodEaten}/{levelCfg.targetFood}
          </span>
          {hud.timeLeft !== null && (
            <span className={`flex items-center gap-0.5 ${hud.timeLeft <= 10 ? 'text-rose-400 font-bold' : 'text-amber-300'}`}>
              <Clock className="w-3.5 h-3.5" />
              {hud.timeLeft}s
            </span>
          )}
          {hud.hasShield && <Shield className="w-3.5 h-3.5 text-cyan-300" />}
        </div>
      </div>

      {/* Retro Handheld Bezel */}
      <div className="w-full max-w-[440px] rounded-3xl p-4 sm:p-5 bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 border-2 border-slate-700/80 shadow-2xl">
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="font-pixel text-[9px] text-emerald-400 tracking-wider">POCKET LCD-100</span>
          <div className="flex items-center gap-3 font-mono-arcade text-xs">
            <span className="text-emerald-300 font-bold">SCORE: {hud.score}</span>
            <span className="text-amber-300">BEST: {Math.max(highScore, hud.score)}</span>
          </div>
        </div>

        <div
          className="relative rounded-xl overflow-hidden border-4 border-[#1b2e1b] shadow-inner touch-game-surface"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          onTouchCancel={() => {
            swipeStartRef.current = null;
          }}
        >
          <canvas ref={canvasRef} width={400} height={400} className="w-full h-auto block aspect-square" />

          {!running && (
            <div className="absolute inset-0 bg-[#0f380f]/88 flex flex-col items-center justify-center p-5 text-center">
              <p className="font-pixel text-sm text-[#9bbc0f] mb-1.5">{levelCfg.title}</p>
              <p className="text-xs text-[#c7e055] mb-4 max-w-xs">{levelCfg.objectiveText}</p>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={startGame}
                  className="px-5 py-3 rounded-xl bg-[#9bbc0f] hover:bg-[#b5d624] text-[#0f380f] font-pixel text-xs cursor-pointer shadow-lg"
                >
                  START LEVEL {level}
                </button>
                <button
                  type="button"
                  onClick={onOpenLevelMap}
                  className="px-4 py-3 rounded-xl bg-[#1e4d1e] border border-[#9bbc0f]/50 text-[#c7e055] font-mono-arcade text-xs cursor-pointer"
                >
                  100 LEVELS
                </button>
              </div>
            </div>
          )}

          {running && paused && !hud.gameOver && !hud.levelCleared && (
            <div className="absolute inset-0 bg-[#0f380f]/82 flex flex-col items-center justify-center p-4">
              <p className="font-pixel text-sm text-[#9bbc0f] mb-4">PAUSED</p>
              <button
                type="button"
                onClick={() => setPaused(false)}
                className="px-5 py-2.5 rounded-xl bg-[#9bbc0f] text-[#0f380f] font-pixel text-xs cursor-pointer"
              >
                RESUME
              </button>
            </div>
          )}

          {hud.levelCleared && (
            <div className="absolute inset-0 bg-[#0f380f]/92 flex flex-col items-center justify-center p-5 text-center">
              <p className="font-pixel text-sm text-[#c7e055] mb-2">LEVEL {level} CLEARED!</p>
              <p className="font-mono-arcade text-xl font-bold text-[#9bbc0f] mb-4">SCORE: {hud.score}</p>
              <div className="flex flex-wrap justify-center gap-2">
                {level < TOTAL_LEVELS_PER_GAME && (
                  <button
                    type="button"
                    onClick={() => onSelectLevel(level + 1)}
                    className="px-5 py-2.5 rounded-xl bg-[#9bbc0f] hover:bg-[#b5d624] text-[#0f380f] font-pixel text-xs cursor-pointer"
                  >
                    NEXT LEVEL →
                  </button>
                )}
                <button
                  type="button"
                  onClick={startGame}
                  className="px-4 py-2.5 rounded-xl bg-[#1e4d1e] border border-[#9bbc0f]/50 text-[#c7e055] font-mono-arcade text-xs cursor-pointer"
                >
                  REPLAY
                </button>
              </div>
            </div>
          )}

          {hud.gameOver && (
            <div className="absolute inset-0 bg-[#0f380f]/92 flex flex-col items-center justify-center p-5 text-center">
              <p className="font-pixel text-base text-[#9bbc0f] mb-2">GAME OVER</p>
              <p className="font-mono-arcade text-xl font-bold text-[#c7e055] mb-1">SCORE: {hud.score}</p>
              <p className="text-xs text-[#9bbc0f]/90 mb-4">
                Fruit: {hud.foodEaten}/{levelCfg.targetFood}
              </p>
              <button
                type="button"
                onClick={startGame}
                className="px-6 py-3 rounded-xl bg-[#9bbc0f] hover:bg-[#b5d624] text-[#0f380f] font-pixel text-xs cursor-pointer shadow-lg"
              >
                RETRY LEVEL {level}
              </button>
            </div>
          )}
        </div>
      </div>

      <GameActionBar
        paused={paused}
        running={running}
        gameOver={hud.gameOver || hud.levelCleared}
        onTogglePause={() => setPaused((p) => !p)}
        onRestart={startGame}
        extra={<span className="text-xs text-slate-400">Pickups: ★Bug • $Coin • T=Slow • S=Shield</span>}
      />

      <div className="mt-0.5">
        <TouchDPad onDirection={handleDirection} size={touchSize} accent="green" />
      </div>
    </div>
  );
}
