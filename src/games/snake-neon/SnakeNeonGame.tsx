import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, Shield } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { getStoreItem } from '../../data/catalog';
import { getSnakeNeonLevel, TOTAL_LEVELS_PER_GAME } from '../../data/levels';
import { GameActionBar, TouchDPad } from '../shared/GameControls';
import type { Direction, GameComponentProps } from '../shared/GameControls';
import {
  createSnakeNeonLevelState,
  queueNeonDirection,
  stepSnakeNeon,
} from './engine';
import type { SnakeNeonState } from './engine';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export function SnakeNeonGame({
  level,
  onSelectLevel,
  onOpenLevelMap,
  onGameEnd,
  highScore,
  touchSize,
  equippedSnakeSkin = 'snake-skin-cyber-cyan',
  hyperFx = false,
}: GameComponentProps) {
  const levelCfg = getSnakeNeonLevel(level);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState({
    score: 0,
    multiplier: 1,
    foodEaten: 0,
    specials: 0,
    hasShield: levelCfg.isBossOrSpecial,
    timeLeft: levelCfg.timeLimitSec,
    gameOver: false,
    levelCleared: false,
  });

  const skin = getStoreItem(equippedSnakeSkin);
  const primaryColor = skin?.previewPrimary ?? '#00f5d4';
  const secondaryColor = skin?.previewSecondary ?? '#0ea5e9';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<SnakeNeonState>(createSnakeNeonLevelState(level));
  const particlesRef = useRef<Particle[]>([]);
  const startTimeRef = useRef<number>(0);
  const reportedRef = useRef(false);
  const swipeRef = useRef<{ x: number; y: number } | null>(null);

  const spawnParticles = useCallback(
    (gx: number, gy: number, color: string) => {
      const cell = 440 / stateRef.current.gridSize;
      const cx = (gx + 0.5) * cell;
      const cy = (gy + 0.5) * cell;
      const count = hyperFx ? 18 : 10;
      const next: Particle[] = [...particlesRef.current];
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1.2 + Math.random() * 3.5;
        next.push({ x: cx, y: cy, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 1, color });
      }
      particlesRef.current = next;
    },
    [hyperFx]
  );

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const s = stateRef.current;
    const w = canvas.width;
    const h = canvas.height;
    const cell = w / s.gridSize;

    ctx.fillStyle = '#050814';
    ctx.fillRect(0, 0, w, h);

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

    // Static obstacles
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#9b5de5';
    for (const o of s.obstacles) {
      ctx.fillStyle = '#6d28d9';
      ctx.fillRect(o.x * cell + 2, o.y * cell + 2, cell - 4, cell - 4);
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(o.x * cell + 3, o.y * cell + 3, cell - 6, cell - 6);
    }

    // Moving neon lasers
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#ff3e8a';
    for (const l of s.movingLasers) {
      ctx.fillStyle = '#ff3e8a';
      ctx.beginPath();
      ctx.roundRect(l.x * cell + 2, l.y * cell + 2, cell - 4, cell - 4, 4);
      ctx.fill();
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

    // Special glowing orb
    if (s.specialFood) {
      const sx = (s.specialFood.x + 0.5) * cell;
      const sy = (s.specialFood.y + 0.5) * cell;
      const color =
        s.specialFood.kind === 'mega-gold' || s.specialFood.kind === 'coin'
          ? '#ffd166'
          : s.specialFood.kind === 'speed-surge' || s.specialFood.kind === 'shield'
            ? '#00f5d4'
            : s.specialFood.kind === 'slow-mo'
              ? '#38bdf8'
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

    // Particles (immutably updated)
    ctx.shadowBlur = 8;
    const alive: Particle[] = [];
    for (const p of particlesRef.current) {
      const life = p.life - 0.05;
      if (life > 0.04) {
        const nx = p.x + p.vx;
        const ny = p.y + p.vy;
        ctx.globalAlpha = life;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.fillRect(nx - 2, ny - 2, 4, 4);
        alive.push({ ...p, x: nx, y: ny, life });
      }
    }
    particlesRef.current = alive;
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }, [primaryColor, secondaryColor]);

  const reportEnd = useCallback(
    (s: SnakeNeonState, cleared: boolean) => {
      if (reportedRef.current) return;
      reportedRef.current = true;
      const perfect = cleared && !s.shieldUsed;
      onGameEnd({
        gameId: 'snake-neon',
        score: s.score,
        durationSeconds: Math.max(1, (Date.now() - startTimeRef.current) / 1000),
        completed: cleared,
        metrics: {
          levelNumber: s.level,
          levelCompleted: cleared,
          perfectRun: perfect,
          starsEarned: cleared ? (perfect ? 3 : 2) : 1,
          foodEaten: s.foodEaten,
          coinsCollected: s.coinsCollected,
          mode: s.levelConfig.themeName,
        },
        timestamp: Date.now(),
      });
    },
    [onGameEnd]
  );

  const startGame = useCallback(() => {
    const fresh = createSnakeNeonLevelState(level);
    stateRef.current = fresh;
    particlesRef.current = [];
    startTimeRef.current = Date.now();
    reportedRef.current = false;
    setHud({
      score: 0,
      multiplier: 1,
      foodEaten: 0,
      specials: 0,
      hasShield: fresh.hasShield,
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
      stateRef.current = queueNeonDirection(stateRef.current, dir);
    },
    [running, paused]
  );

  useEffect(() => {
    stateRef.current = createSnakeNeonLevelState(level);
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

  useEffect(() => {
    if (!running || paused || hud.gameOver || hud.levelCleared) return;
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
      } else if (event === 'shield-save') {
        soundEngine.play('powerup');
        spawnParticles(nextState.snake[0].x, nextState.snake[0].y, '#00f5d4');
      } else if (event === 'clear') {
        soundEngine.play('achievement');
        reportEnd(nextState, true);
      } else if (event === 'crash') {
        soundEngine.play('gameover');
        spawnParticles(nextState.snake[0].x, nextState.snake[0].y, '#ff3e8a');
        reportEnd(nextState, false);
      }

      setHud({
        score: nextState.score,
        multiplier: nextState.multiplier,
        foodEaten: nextState.foodEaten,
        specials: nextState.specialsCollected,
        hasShield: nextState.hasShield,
        timeLeft: nextState.timeLeftSec,
        gameOver: nextState.gameOver,
        levelCleared: nextState.levelCleared,
      });
      draw();

      if (!nextState.gameOver && !nextState.levelCleared) {
        timer = window.setTimeout(tick, nextState.tickMs);
      }
    };

    timer = window.setTimeout(tick, stateRef.current.tickMs);
    return () => window.clearTimeout(timer);
  }, [running, paused, hud.gameOver, hud.levelCleared, draw, reportEnd, spawnParticles]);

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-xl mx-auto">
      {/* HUD */}
      <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-slate-900/90 border border-cyan-500/25 font-mono-arcade text-xs">
        <span className="text-cyan-300 font-bold">SCORE: {hud.score}</span>
        <span className="text-emerald-300">
          ORBS {hud.foodEaten}/{levelCfg.targetOrbs}
        </span>
        {hud.timeLeft !== null && (
          <span className={`flex items-center gap-1 ${hud.timeLeft <= 10 ? 'text-rose-400 font-bold' : 'text-amber-300'}`}>
            <Clock className="w-3.5 h-3.5" />
            {hud.timeLeft}s
          </span>
        )}
        <span className="text-purple-300 flex items-center gap-1">
          {hud.hasShield && <Shield className="w-3.5 h-3.5 text-cyan-300" />}
          {skin?.name ?? 'Cyber Cyan'}
        </span>
        <span className="text-amber-300">BEST: {Math.max(highScore, hud.score)}</span>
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
            <p className="font-display text-lg font-black text-cyan-300 tracking-wider mb-1">
              {levelCfg.title}
            </p>
            <p className="text-xs text-purple-300 mb-2">{levelCfg.themeName} Arena</p>
            <p className="text-xs text-slate-300 mb-5 max-w-xs">{levelCfg.objectiveText}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={startGame}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-purple-500 text-slate-950 font-display font-bold text-sm cursor-pointer shadow-lg"
              >
                LAUNCH LEVEL {level}
              </button>
              <button
                type="button"
                onClick={onOpenLevelMap}
                className="px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-mono-arcade text-xs cursor-pointer"
              >
                100 LEVELS
              </button>
            </div>
          </div>
        )}

        {running && paused && !hud.gameOver && !hud.levelCleared && (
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

        {hud.levelCleared && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-xl font-black text-emerald-400 mb-1">SECTOR {level} CLEARED!</p>
            <p className="font-mono-arcade text-2xl font-bold text-cyan-300 mb-4">{hud.score} PTS</p>
            <div className="flex flex-wrap justify-center gap-2">
              {level < TOTAL_LEVELS_PER_GAME && (
                <button
                  type="button"
                  onClick={() => onSelectLevel(level + 1)}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
                >
                  NEXT LEVEL →
                </button>
              )}
              <button
                type="button"
                onClick={startGame}
                className="px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
              >
                REPLAY
              </button>
            </div>
          </div>
        )}

        {hud.gameOver && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-xl font-black text-rose-400 mb-2">SIGNAL TERMINATED</p>
            <p className="font-mono-arcade text-2xl font-bold text-cyan-300 mb-1">{hud.score} PTS</p>
            <p className="text-xs text-slate-400 mb-5">
              Orbs: {hud.foodEaten}/{levelCfg.targetOrbs}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-400 to-purple-500 text-slate-950 font-display font-bold text-sm cursor-pointer"
            >
              RETRY LEVEL {level}
            </button>
          </div>
        )}
      </div>

      <GameActionBar
        paused={paused}
        running={running}
        gameOver={hud.gameOver || hud.levelCleared}
        onTogglePause={() => setPaused((p) => !p)}
        onRestart={startGame}
        extra={<span className="text-xs text-slate-400">{levelCfg.themeName} • Dodge Pink Lasers</span>}
      />

      <TouchDPad onDirection={handleDirection} size={touchSize} accent="cyan" />
    </div>
  );
}
