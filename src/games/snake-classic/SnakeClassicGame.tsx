import React, { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { GameActionBar, TouchDPad } from '../shared/GameControls';
import type { Direction, GameComponentProps } from '../shared/GameControls';
import {
  createSnakeClassicState,
  queueSnakeDirection,
  stepSnakeClassic,
} from './engine';
import type { SnakeBoardSize, SnakeClassicState } from './engine';

export function SnakeClassicGame({ onGameEnd, highScore, touchSize }: GameComponentProps) {
  const [boardSize, setBoardSize] = useState<SnakeBoardSize>(20);
  const [wrapWalls, setWrapWalls] = useState<boolean>(false);
  const [speedPreset, setSpeedPreset] = useState<'slow' | 'classic' | 'fast'>('classic');
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState({ score: 0, foodEaten: 0, gameOver: false, speedLevel: 1 });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<SnakeClassicState>(createSnakeClassicState(20, false, 135));
  const startTimeRef = useRef<number>(0);
  const reportedRef = useRef<boolean>(false);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const getBaseTick = useCallback((preset: 'slow' | 'classic' | 'fast') => {
    if (preset === 'slow') return 170;
    if (preset === 'fast') return 98;
    return 135;
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const s = stateRef.current;
    const w = canvas.width;
    const h = canvas.height;
    const cell = w / s.gridSize;

    // Original Retro LCD Green Dot-Matrix screen aesthetic
    ctx.fillStyle = '#9bbc0f';
    ctx.fillRect(0, 0, w, h);

    // Subtle LCD pixel grid
    ctx.strokeStyle = 'rgba(15, 56, 15, 0.14)';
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

    // Border frame when walls are solid
    if (!s.wrapWalls) {
      ctx.strokeStyle = '#0f380f';
      ctx.lineWidth = 4;
      ctx.strokeRect(2, 2, w - 4, h - 4);
    }

    // Draw standard pixel food (diamond cross pixel pattern)
    const fx = s.food.x * cell;
    const fy = s.food.y * cell;
    const pad = Math.max(2, cell * 0.14);
    ctx.fillStyle = '#0f380f';
    ctx.fillRect(fx + pad, fy + cell * 0.34, cell - pad * 2, cell * 0.32);
    ctx.fillRect(fx + cell * 0.34, fy + pad, cell * 0.32, cell - pad * 2);

    // Draw bonus pixel bug (pulsing dark square)
    if (s.bonusFood) {
      const bx = s.bonusFood.x * cell;
      const by = s.bonusFood.y * cell;
      const pulse = Math.floor(Date.now() / 160) % 2 === 0;
      ctx.fillStyle = pulse ? '#0f380f' : '#306230';
      ctx.fillRect(bx + 2, by + 2, cell - 4, cell - 4);
      ctx.fillStyle = '#9bbc0f';
      ctx.fillRect(bx + cell * 0.32, by + cell * 0.32, cell * 0.36, cell * 0.36);
    }

    // Draw Snake segments
    s.snake.forEach((seg, idx) => {
      const x = seg.x * cell;
      const y = seg.y * cell;
      const inset = idx === 0 ? 1 : 2;
      ctx.fillStyle = idx === 0 ? '#0f380f' : '#306230';
      ctx.fillRect(x + inset, y + inset, cell - inset * 2, cell - inset * 2);

      // Retro pixel eye on head
      if (idx === 0) {
        ctx.fillStyle = '#9bbc0f';
        const eyeSize = Math.max(2, Math.floor(cell * 0.18));
        const ex = s.direction === 'LEFT' ? x + cell * 0.2 : s.direction === 'RIGHT' ? x + cell * 0.62 : x + cell * 0.25;
        const ey = s.direction === 'UP' ? y + cell * 0.2 : s.direction === 'DOWN' ? y + cell * 0.62 : y + cell * 0.25;
        ctx.fillRect(ex, ey, eyeSize, eyeSize);
      }
    });
  }, []);

  const startGame = useCallback(
    (nextSize = boardSize, nextWrap = wrapWalls, nextPreset = speedPreset) => {
      const fresh = createSnakeClassicState(nextSize, nextWrap, getBaseTick(nextPreset));
      stateRef.current = fresh;
      startTimeRef.current = Date.now();
      reportedRef.current = false;
      setHud({ score: 0, foodEaten: 0, gameOver: false, speedLevel: 1 });
      setPaused(false);
      setRunning(true);
      soundEngine.play('start');
      draw();
    },
    [boardSize, wrapWalls, speedPreset, getBaseTick, draw]
  );

  const handleDirection = useCallback((dir: Direction) => {
    if (!running || paused) return;
    stateRef.current = queueSnakeDirection(stateRef.current, dir);
  }, [running, paused]);

  // Initial draw
  useEffect(() => {
    stateRef.current = createSnakeClassicState(boardSize, wrapWalls, getBaseTick(speedPreset));
    draw();
  }, [boardSize, wrapWalls, speedPreset, getBaseTick, draw]);

  // Keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') handleDirection('UP');
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') handleDirection('DOWN');
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') handleDirection('LEFT');
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') handleDirection('RIGHT');
      else if ((e.key === 'p' || e.key === 'P' || e.key === ' ') && running && !stateRef.current.gameOver) {
        setPaused((p) => !p);
      } else if (e.key === 'r' || e.key === 'R') {
        startGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDirection, running, startGame]);

  // Main game tick loop
  useEffect(() => {
    if (!running || paused || hud.gameOver) return;

    let timerId = 0;
    const tick = () => {
      const { nextState, event } = stepSnakeClassic(stateRef.current);
      stateRef.current = nextState;

      if (event === 'eat') soundEngine.play('eat');
      else if (event === 'bonus') soundEngine.play('coin');
      else if (event === 'crash') {
        soundEngine.play('gameover');
        if (!reportedRef.current) {
          reportedRef.current = true;
          onGameEnd({
            gameId: 'snake-classic',
            score: nextState.score,
            durationSeconds: (Date.now() - startTimeRef.current) / 1000,
            completed: false,
            metrics: {
              foodEaten: nextState.foodEaten,
              boardSize: `${nextState.gridSize}x${nextState.gridSize}`,
              mode: nextState.wrapWalls ? 'Wrap' : 'Classic Walls',
            },
            timestamp: Date.now(),
          });
        }
      }

      const speedLevel = Math.min(10, Math.floor(nextState.foodEaten / 4) + 1);
      setHud({
        score: nextState.score,
        foodEaten: nextState.foodEaten,
        gameOver: nextState.gameOver,
        speedLevel,
      });
      draw();

      if (!nextState.gameOver) {
        timerId = window.setTimeout(tick, nextState.tickMs);
      }
    };

    timerId = window.setTimeout(tick, stateRef.current.tickMs);
    return () => window.clearTimeout(timerId);
  }, [running, paused, hud.gameOver, draw, onGameEnd]);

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
    <div className="flex flex-col items-center gap-4 w-full max-w-xl mx-auto">
      {/* Configuration Strip */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 bg-slate-900/80 border border-slate-800 rounded-2xl p-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] uppercase tracking-wider text-slate-400 mr-1">Grid:</span>
          {([14, 20, 26] as SnakeBoardSize[]).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => {
                setBoardSize(sz);
                if (running) startGame(sz, wrapWalls, speedPreset);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono-arcade cursor-pointer transition ${
                boardSize === sz
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                  : 'bg-slate-800 text-slate-400 border border-slate-700 hover:text-slate-200'
              }`}
            >
              {sz}×{sz}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {(['slow', 'classic', 'fast'] as const).map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => {
                setSpeedPreset(sp);
                if (running) startGame(boardSize, wrapWalls, sp);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs capitalize cursor-pointer transition ${
                speedPreset === sp
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/50'
                  : 'bg-slate-800 text-slate-400 border border-slate-700 hover:text-slate-200'
              }`}
            >
              {sp}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              const next = !wrapWalls;
              setWrapWalls(next);
              if (running) startGame(boardSize, next, speedPreset);
            }}
            className={`px-2.5 py-1 rounded-lg text-xs cursor-pointer transition border ${
              wrapWalls
                ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            {wrapWalls ? 'Wrap: ON' : 'Walls: ON'}
          </button>
        </div>
      </div>

      {/* Nostalgic Original Pocket Handheld Bezel */}
      <div className="w-full max-w-[440px] rounded-3xl p-4 sm:p-5 bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 border-2 border-slate-700/80 shadow-2xl">
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="font-pixel text-[9px] text-emerald-400 tracking-wider">POCKET LCD-98</span>
          <div className="flex items-center gap-3 font-mono-arcade text-xs">
            <span className="text-emerald-300 font-bold">SCORE: {hud.score}</span>
            <span className="text-amber-300">BEST: {Math.max(highScore, hud.score)}</span>
            <span className="text-slate-400">SPD {hud.speedLevel}</span>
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
          <canvas
            ref={canvasRef}
            width={400}
            height={400}
            className="w-full h-auto block aspect-square"
          />

          {!running && (
            <div className="absolute inset-0 bg-[#0f380f]/85 flex flex-col items-center justify-center p-6 text-center">
              <p className="font-pixel text-base text-[#9bbc0f] mb-2">SNAKE CLASSIC</p>
              <p className="text-xs text-[#c7e055] mb-5 max-w-xs">
                Collect pixel fruit, grab flashing +50 bonus bugs, and avoid walls & your tail.
              </p>
              <button
                type="button"
                onClick={() => startGame()}
                className="px-6 py-3 rounded-xl bg-[#9bbc0f] hover:bg-[#b5d624] text-[#0f380f] font-pixel text-xs cursor-pointer shadow-lg transition active:scale-95"
              >
                START GAME
              </button>
            </div>
          )}

          {running && paused && !hud.gameOver && (
            <div className="absolute inset-0 bg-[#0f380f]/80 flex flex-col items-center justify-center p-4">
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

          {hud.gameOver && (
            <div className="absolute inset-0 bg-[#0f380f]/90 flex flex-col items-center justify-center p-5 text-center">
              <p className="font-pixel text-base text-[#9bbc0f] mb-2">GAME OVER</p>
              <p className="font-mono-arcade text-xl font-bold text-[#c7e055] mb-1">SCORE: {hud.score}</p>
              <p className="text-xs text-[#9bbc0f]/90 mb-5">Fruit eaten: {hud.foodEaten}</p>
              <button
                type="button"
                onClick={() => startGame()}
                className="px-6 py-3 rounded-xl bg-[#9bbc0f] hover:bg-[#b5d624] text-[#0f380f] font-pixel text-xs cursor-pointer shadow-lg"
              >
                PLAY AGAIN
              </button>
            </div>
          )}
        </div>
      </div>

      <GameActionBar
        paused={paused}
        running={running}
        gameOver={hud.gameOver}
        onTogglePause={() => setPaused((p) => !p)}
        onRestart={() => startGame()}
        extra={<span className="text-xs text-slate-400">Arrow Keys / WASD / Swipe</span>}
      />

      {/* Mobile Touch D-Pad */}
      <div className="mt-1">
        <TouchDPad onDirection={handleDirection} size={touchSize} accent="green" />
      </div>
    </div>
  );
}
