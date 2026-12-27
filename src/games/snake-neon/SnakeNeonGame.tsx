import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import { getStoreItem } from '../../data/catalog';
import { GameActionBar, TouchDPad } from '../shared/GameControls';
import type { Direction, GameComponentProps } from '../shared/GameControls';
import {
  createSnakeNeonState,
  queueNeonDirection,
  stepSnakeNeon,
} from './engine';
import type { NeonArenaId, NeonDifficulty, SnakeNeonState } from './engine';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export function SnakeNeonGame({
  onGameEnd,
  highScore,
  touchSize,
  equippedSnakeSkin = 'snake-skin-cyber-cyan',
  hyperFx = false,
}: GameComponentProps) {
  const [arena, setArena] = useState<NeonArenaId>('twin-gates');
  const [difficulty, setDifficulty] = useState<NeonDifficulty>('turbo');
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState({ score: 0, multiplier: 1, foodEaten: 0, gameOver: false });

  const skin = getStoreItem(equippedSnakeSkin);
  const primaryColor = skin?.previewPrimary ?? '#00f5d4';
  const secondaryColor = skin?.previewSecondary ?? '#0ea5e9';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<SnakeNeonState>(createSnakeNeonState('twin-gates', 'turbo'));
  const particlesRef = useRef<Particle[]>([]);
  const startTimeRef = useRef<number>(0);
  const reportedRef = useRef(false);
  const swipeRef = useRef<{ x: number; y: number } | null>(null);

  const spawnParticles = useCallback((gx: number, gy: number, color: string) => {
    const cell = 440 / stateRef.current.gridSize;
    const cx = (gx + 0.5) * cell;
    const cy = (gy + 0.5) * cell;
    const count = hyperFx ? 18 : 10;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 3.5;
      particlesRef.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 1,
        color,
      });
    }
  }, [hyperFx]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const s = stateRef.current;
    const w = canvas.width;
    const h = canvas.height;
    const cell = w / s.gridSize;

    // Deep neon cyber background
    ctx.fillStyle = '#050814';
    ctx.fillRect(0, 0, w, h);

    // Subtle cyber grid lines
    ctx.strokeStyle = 'rgba(0, 245, 212, 0.07)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= s.gridSize; i++) {
      const p = i * cell;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(w, p);
      ctx.stroke();
    }

    // Arena obstacles
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#9b5de5';
    for (const o of s.obstacles) {
      ctx.fillStyle = '#6d28d9';
      ctx.fillRect(o.x * cell + 2, o.y * cell + 2, cell - 4, cell - 4);
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(o.x * cell + 3, o.y * cell + 3, cell - 6, cell - 6);
    }

    // Regular food orb
    const fx = (s.food.x + 0.5) * cell;
    const fy = (s.food.y + 0.5) * cell;
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#00e676';
    ctx.fillStyle = '#00e676';
    ctx.beginPath();
    ctx.arc(fx, fy, cell * 0.34, 0, Math.PI * 2);
    ctx.fill();

    // Special food orb
    if (s.specialFood) {
      const sx = (s.specialFood.x + 0.5) * cell;
      const sy = (s.specialFood.y + 0.5) * cell;
      const color =
        s.specialFood.kind === 'mega-gold'
          ? '#ffd166'
          : s.specialFood.kind === 'speed-surge'
            ? '#00f5d4'
            : '#ff3e8a';
      ctx.shadowBlur = 18;
      ctx.shadowColor = color;
      ctx.fillStyle = color;
      const r = cell * (0.36 + Math.sin(Date.now() * 0.01) * 0.06);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Snake with equipped store skin
    s.snake.forEach((seg, idx) => {
      const x = seg.x * cell + 1.5;
      const y = seg.y * cell + 1.5;
      const size = cell - 3;
      const isHead = idx === 0;
      ctx.shadowBlur = isHead ? 18 : 10;
      ctx.shadowColor = isHead ? primaryColor : secondaryColor;
      ctx.fillStyle = isHead ? primaryColor : idx % 2 === 0 ? primaryColor : secondaryColor;
      ctx.globalAlpha = isHead ? 1 : Math.max(0.45, 1 - idx * 0.015);
      ctx.beginPath();
      ctx.roundRect(x, y, size, size, isHead ? 6 : 4);
      ctx.fill();
      ctx.globalAlpha = 1;
    });

    // Update & render particles
    ctx.shadowBlur = 8;
    particlesRef.current = particlesRef.current.filter((p) => p.life > 0.04);
    for (const p of particlesRef.current) {
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.05;
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }, [primaryColor, secondaryColor]);

  const startGame = useCallback(
    (nextArena = arena, nextDiff = difficulty) => {
      stateRef.current = createSnakeNeonState(nextArena, nextDiff);
      particlesRef.current = [];
      startTimeRef.current = Date.now();
      reportedRef.current = false;
      setHud({ score: 0, multiplier: 1, foodEaten: 0, gameOver: false });
      setPaused(false);
      setRunning(true);
      soundEngine.play('start');
      draw();
    },
    [arena, difficulty, draw]
  );

  const handleDirection = useCallback(
    (dir: Direction) => {
      if (!running || paused) return;
      stateRef.current = queueNeonDirection(stateRef.current, dir);
    },
    [running, paused]
  );

  useEffect(() => {
    stateRef.current = createSnakeNeonState(arena, difficulty);
    draw();
  }, [arena, difficulty, draw]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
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

  // Game tick loop
  useEffect(() => {
    if (!running || paused || hud.gameOver) return;
    let timer = 0;

    const tick = () => {
      const prevFood = stateRef.current.food;
      const prevSpecial = stateRef.current.specialFood;
      const { nextState, event } = stepSnakeNeon(stateRef.current);
      stateRef.current = nextState;

      if (event === 'eat') {
        soundEngine.play('eat');
        spawnParticles(prevFood.x, prevFood.y, '#00e676');
      } else if (event === 'special' && prevSpecial) {
        soundEngine.play('powerup');
        spawnParticles(prevSpecial.x, prevSpecial.y, '#ffd166');
      } else if (event === 'crash') {
        soundEngine.play('gameover');
        spawnParticles(nextState.snake[0].x, nextState.snake[0].y, '#ff3e8a');
        if (!reportedRef.current) {
          reportedRef.current = true;
          onGameEnd({
            gameId: 'snake-neon',
            score: nextState.score,
            durationSeconds: (Date.now() - startTimeRef.current) / 1000,
            completed: false,
            metrics: {
              foodEaten: nextState.foodEaten,
              mode: `${nextState.arena} (${nextState.difficulty})`,
            },
            timestamp: Date.now(),
          });
        }
      }

      setHud({
        score: nextState.score,
        multiplier: nextState.multiplier,
        foodEaten: nextState.foodEaten,
        gameOver: nextState.gameOver,
      });
      draw();

      if (!nextState.gameOver) {
        timer = window.setTimeout(tick, nextState.tickMs);
      }
    };

    timer = window.setTimeout(tick, stateRef.current.tickMs);
    return () => window.clearTimeout(timer);
  }, [running, paused, hud.gameOver, draw, onGameEnd, spawnParticles]);

  return (
    <div className="flex flex-col items-center gap-4 w-full max-w-xl mx-auto">
      {/* Arena & Difficulty Controls */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 bg-slate-900/80 border border-slate-800 rounded-2xl p-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: 'cyber-grid', label: 'Cyber Grid' },
              { id: 'twin-gates', label: 'Twin Gates' },
              { id: 'prism-fortress', label: 'Fortress' },
            ] as const
          ).map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                setArena(a.id);
                if (running) startGame(a.id, difficulty);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs cursor-pointer transition border ${
                arena === a.id
                  ? 'bg-purple-500/25 text-purple-200 border-purple-400/60'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              {a.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {(['chill', 'turbo', 'hyper'] as NeonDifficulty[]).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => {
                setDifficulty(d);
                if (running) startGame(arena, d);
              }}
              className={`px-2.5 py-1 rounded-lg text-xs capitalize cursor-pointer transition border ${
                difficulty === d
                  ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/60'
                  : 'bg-slate-800 text-slate-400 border-slate-700'
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      {/* HUD */}
      <div className="w-full max-w-[440px] flex items-center justify-between px-4 py-2.5 rounded-2xl bg-slate-900/90 border border-cyan-500/25 font-mono-arcade text-xs">
        <span className="text-cyan-300 font-bold">SCORE: {hud.score}</span>
        <span className={hud.multiplier > 1 ? 'text-amber-300 font-bold animate-pulse' : 'text-slate-400'}>
          {hud.multiplier}× MULT
        </span>
        <span className="text-purple-300">SKIN: {skin?.name ?? 'Cyber Cyan'}</span>
        <span className="text-emerald-300">BEST: {Math.max(highScore, hud.score)}</span>
      </div>

      {/* Canvas Arena */}
      <div
        className="relative w-full max-w-[440px] rounded-2xl overflow-hidden border-2 border-cyan-400/35 shadow-[0_0_32px_rgba(0,245,212,0.16)] touch-game-surface"
        onTouchStart={(e) => {
          swipeRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={(e) => {
          if (!swipeRef.current) return;
          const dx = e.changedTouches[0].clientX - swipeRef.current.x;
          const dy = e.changedTouches[0].clientY - swipeRef.current.y;
          swipeRef.current = null;
          if (Math.hypot(dx, dy) < 20) return;
          if (Math.abs(dx) > Math.abs(dy)) handleDirection(dx > 0 ? 'RIGHT' : 'LEFT');
          else handleDirection(dy > 0 ? 'DOWN' : 'UP');
        }}
        onTouchCancel={() => {
          swipeRef.current = null;
        }}
      >
        <canvas ref={canvasRef} width={440} height={440} className="w-full h-auto block aspect-square" />

        {!running && (
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-xl font-black text-cyan-300 tracking-wider mb-2">SNAKE NEON</p>
            <p className="text-xs text-slate-300 mb-5 max-w-xs">
              Gold = +50 Mega • Cyan = 2× Speed Surge • Pink = Shrink Pulse. Avoid purple barriers!
            </p>
            <button
              type="button"
              onClick={() => startGame()}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-purple-500 text-slate-950 font-display font-bold text-sm cursor-pointer shadow-lg"
            >
              LAUNCH ARENA
            </button>
          </div>
        )}

        {running && paused && !hud.gameOver && (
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

        {hud.gameOver && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-xl font-black text-rose-400 mb-2">SIGNAL TERMINATED</p>
            <p className="font-mono-arcade text-2xl font-bold text-cyan-300 mb-1">{hud.score} PTS</p>
            <p className="text-xs text-slate-400 mb-5">Orbs collected: {hud.foodEaten}</p>
            <button
              type="button"
              onClick={() => startGame()}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-purple-500 text-slate-950 font-display font-bold text-sm cursor-pointer"
            >
              PLAY AGAIN
            </button>
          </div>
        )}
      </div>

      <GameActionBar
        paused={paused}
        running={running}
        gameOver={hud.gameOver}
        onTogglePause={() => setPaused((p) => !p)}
        onRestart={() => startGame()}
        extra={<span className="text-xs text-slate-400">Unlock skins in Store!</span>}
      />

      <TouchDPad onDirection={handleDirection} size={touchSize} accent="cyan" />
    </div>
  );
}
