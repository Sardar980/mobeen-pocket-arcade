import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Clock, Heart, Rocket, Zap } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { getStoreItem } from '../../data/catalog';
import { getBrickBreakerLevel, TOTAL_LEVELS_PER_GAME } from '../../data/levels';
import { GameActionBar } from '../shared/GameControls';
import type { GameComponentProps } from '../shared/GameControls';
import {
  createBrickBreakerState,
  launchStuckBalls,
  stepBrickBreaker,
} from './engine';
import type { BrickBreakerState } from './engine';

const ENV_BG = {
  'cyber-grid': { bg: '#070a17', grid: 'rgba(0, 245, 212, 0.05)' },
  'deep-space': { bg: '#050614', grid: 'rgba(155, 93, 229, 0.06)' },
  'solar-forge': { bg: '#140a05', grid: 'rgba(255, 159, 28, 0.06)' },
  'emerald-matrix': { bg: '#04120c', grid: 'rgba(0, 230, 118, 0.06)' },
  'royal-vault': { bg: '#100718', grid: 'rgba(255, 209, 102, 0.06)' },
} as const;

export function BrickBreakerGame({
  level,
  onSelectLevel,
  onOpenLevelMap,
  onGameEnd,
  highScore,
  equippedPaddleSkin = 'paddle-skin-neon-edge',
  equippedWeaponFx = 'weapon-fx-cyan-plasma',
  hyperFx = false,
}: GameComponentProps) {
  const levelCfg = getBrickBreakerLevel(level);
  const paddleSkin = getStoreItem(equippedPaddleSkin);
  const weaponFx = getStoreItem(equippedWeaponFx);
  const pPrimary = paddleSkin?.previewPrimary ?? '#00f5d4';
  const pSecondary = paddleSkin?.previewSecondary ?? '#ffd166';
  const laserColor = weaponFx?.previewPrimary ?? '#00f5d4';

  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState({
    score: 0,
    lives: levelCfg.lives,
    laserActive: false,
    timeLeft: levelCfg.timeLimitSec,
    gameOver: false,
    victory: false,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<BrickBreakerState>(createBrickBreakerState(440, 520, level));
  const keysRef = useRef({ left: false, right: false, launch: false });
  const pointerXRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const reportedRef = useRef(false);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;
    const env = ENV_BG[s.levelConfig.envTheme];

    ctx.fillStyle = env.bg;
    ctx.fillRect(0, 0, s.width, s.height);

    ctx.strokeStyle = env.grid;
    for (let x = 0; x < s.width; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, s.height);
      ctx.stroke();
    }

    // Bricks
    for (const br of s.bricks) {
      ctx.shadowBlur = br.kind === 'tnt' || br.kind === 'gold-target' ? 12 : 6;
      ctx.shadowColor = br.color;
      ctx.fillStyle = br.color;
      ctx.globalAlpha = br.kind === 'armored' ? 0.58 + (br.hp / br.maxHp) * 0.42 : 1;
      ctx.beginPath();
      ctx.roundRect(br.x, br.y, br.w, br.h, 4);
      ctx.fill();
      ctx.globalAlpha = 1;

      if (br.kind === 'tnt' || br.kind === 'gold-target' || br.kind === 'bonus-coin') {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#070912';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          br.kind === 'tnt' ? 'TNT' : br.kind === 'gold-target' ? '★' : '$',
          br.x + br.w / 2,
          br.y + br.h / 2 + 0.5
        );
      } else if (br.kind === 'armored' || br.kind === 'steel') {
        ctx.strokeStyle = br.kind === 'steel' ? '#94a3b8' : '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(br.x + 1, br.y + 1, br.w - 2, br.h - 2);
      }
    }

    // Lasers
    for (const lz of s.lasers) {
      ctx.shadowBlur = 10;
      ctx.shadowColor = laserColor;
      ctx.fillStyle = laserColor;
      ctx.fillRect(lz.x - 2, lz.y - 10, 4, 12);
    }

    // Power-ups
    for (const p of s.powerUps) {
      const col =
        p.kind === 'wide'
          ? '#00f5d4'
          : p.kind === 'multiball'
            ? '#ffd166'
            : p.kind === 'laser'
              ? '#ff3e8a'
              : p.kind === 'speed'
                ? '#38bdf8'
                : p.kind === 'slow'
                  ? '#a855f7'
                  : '#00e676';
      ctx.shadowBlur = 10;
      ctx.shadowColor = col;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(p.x - 15, p.y - 8, 30, 16, 6);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#070912';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const lbl =
        p.kind === 'wide'
          ? 'W+'
          : p.kind === 'multiball'
            ? '3B'
            : p.kind === 'laser'
              ? 'LZ'
              : p.kind === 'speed'
                ? 'SP'
                : p.kind === 'slow'
                  ? 'SL'
                  : '+1';
      ctx.fillText(lbl, p.x, p.y + 0.5);
    }

    // Paddle with equipped Paddle Design
    const paddleTop = s.height - 34;
    ctx.shadowBlur = 14;
    ctx.shadowColor = pPrimary;
    const grad = ctx.createLinearGradient(s.paddleX - s.paddleW / 2, 0, s.paddleX + s.paddleW / 2, 0);
    grad.addColorStop(0, pPrimary);
    grad.addColorStop(0.5, pSecondary);
    grad.addColorStop(1, pPrimary);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(s.paddleX - s.paddleW / 2, paddleTop, s.paddleW, s.paddleH, 7);
    ctx.fill();

    if (s.laserTicks > 0) {
      ctx.fillStyle = laserColor;
      ctx.fillRect(s.paddleX - s.paddleW / 2 + 5, paddleTop - 5, 5, 6);
      ctx.fillRect(s.paddleX + s.paddleW / 2 - 10, paddleTop - 5, 5, 6);
    }

    // Balls
    for (const b of s.balls) {
      ctx.shadowBlur = 14;
      ctx.shadowColor = '#ffffff';
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Particles
    for (const pt of s.particles) {
      ctx.globalAlpha = pt.life;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }, [pPrimary, pSecondary, laserColor]);

  const reportEnd = useCallback(
    (s: BrickBreakerState) => {
      if (reportedRef.current) return;
      reportedRef.current = true;
      const perfect = s.victory && s.lives >= s.initialLives;
      onGameEnd({
        gameId: 'brick-breaker',
        score: s.score,
        durationSeconds: Math.max(1, (Date.now() - startTimeRef.current) / 1000),
        completed: s.victory,
        metrics: {
          levelNumber: s.level,
          levelCompleted: s.victory,
          perfectRun: perfect,
          starsEarned: s.victory ? (perfect ? 3 : 2) : 1,
          stagesCleared: s.victory ? 1 : 0,
          bricksBroken: s.bricksBroken,
          coinsCollected: s.coinsCollected,
        },
        timestamp: Date.now(),
      });
    },
    [onGameEnd]
  );

  const startGame = useCallback(() => {
    const fresh = createBrickBreakerState(440, 520, level);
    stateRef.current = fresh;
    startTimeRef.current = Date.now();
    reportedRef.current = false;
    pointerXRef.current = null;
    setHud({
      score: 0,
      lives: fresh.lives,
      laserActive: false,
      timeLeft: fresh.timeLeftSec,
      gameOver: false,
      victory: false,
    });
    setPaused(false);
    setRunning(true);
    soundEngine.play('start');
    draw();
  }, [level, draw]);

  useEffect(() => {
    stateRef.current = createBrickBreakerState(440, 520, level);
    draw();
  }, [level, draw]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
      if (e.key === ' ') keysRef.current.launch = true;
      if ((e.key === 'p' || e.key === 'P') && running && !stateRef.current.gameOver) setPaused((p) => !p);
      if (e.key === 'r' || e.key === 'R') startGame();
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
      if (e.key === ' ') keysRef.current.launch = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [running, startGame]);

  // Countdown timer for timed & Boss levels
  useEffect(() => {
    if (!running || paused || hud.gameOver || stateRef.current.timeLeftSec === null) return;
    const id = window.setInterval(() => {
      const s = stateRef.current;
      if (s.timeLeftSec === null || s.gameOver) return;
      s.timeLeftSec -= 1;
      if (s.timeLeftSec <= 0) {
        s.timeLeftSec = 0;
        s.gameOver = true;
        soundEngine.play('gameover');
        reportEnd(s);
      }
      setHud((h) => ({ ...h, timeLeft: s.timeLeftSec, gameOver: s.gameOver }));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, paused, hud.gameOver, reportEnd]);

  useEffect(() => {
    if (!running || paused || hud.gameOver) return;
    let raf = 0;
    let frame = 0;

    const loop = () => {
      const moveDir: -1 | 0 | 1 =
        keysRef.current.left && !keysRef.current.right
          ? -1
          : keysRef.current.right && !keysRef.current.left
            ? 1
            : 0;

      const { events } = stepBrickBreaker(
        stateRef.current,
        {
          moveDir,
          targetX: pointerXRef.current,
          launch: keysRef.current.launch,
        },
        hyperFx
      );
      keysRef.current.launch = false;

      for (const ev of events) {
        if (ev === 'bounce') soundEngine.play('bounce');
        else if (ev === 'break') soundEngine.play('eat');
        else if (ev === 'laser') soundEngine.play('shoot');
        else if (ev === 'powerup') soundEngine.play('powerup');
        else if (ev === 'lose-life') soundEngine.play('collision');
        else if (ev === 'stage-clear') soundEngine.play('achievement');
        else if (ev === 'gameover') soundEngine.play('gameover');
      }

      if (stateRef.current.gameOver) {
        reportEnd(stateRef.current);
      }

      draw();
      frame++;
      if (frame % 4 === 0 || stateRef.current.gameOver) {
        const s = stateRef.current;
        setHud({
          score: s.score,
          lives: s.lives,
          laserActive: s.laserTicks > 0,
          timeLeft: s.timeLeftSec,
          gameOver: s.gameOver,
          victory: s.victory,
        });
      }

      if (!stateRef.current.gameOver) raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, paused, hud.gameOver, hyperFx, draw, reportEnd]);

  const movePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerXRef.current = ((e.clientX - rect.left) / rect.width) * 440;
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-xl mx-auto">
      <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-slate-900/90 border border-amber-400/30 font-mono-arcade text-xs">
        <span className="text-amber-300 font-bold">SCORE: {hud.score}</span>
        <span className="text-cyan-300 font-bold">STAGE {level}/100</span>
        {hud.timeLeft !== null && (
          <span className={`flex items-center gap-0.5 ${hud.timeLeft <= 15 ? 'text-rose-400 font-bold' : 'text-amber-200'}`}>
            <Clock className="w-3.5 h-3.5" />
            {hud.timeLeft}s
          </span>
        )}
        <div className="flex items-center gap-1">
          {Array.from({ length: Math.max(3, hud.lives) }).map((_, i) => (
            <Heart
              key={i}
              className={`w-3.5 h-3.5 ${i < hud.lives ? 'text-rose-400 fill-rose-400' : 'text-slate-700'}`}
            />
          ))}
          {hud.laserActive && <Zap className="w-3.5 h-3.5 text-pink-400 ml-0.5" />}
        </div>
        <span className="text-emerald-300">BEST: {Math.max(highScore, hud.score)}</span>
      </div>

      <div className="relative w-full max-w-[440px] rounded-2xl overflow-hidden border-2 border-amber-400/35 shadow-[0_0_28px_rgba(255,209,102,0.16)] touch-game-surface">
        <canvas
          ref={canvasRef}
          width={440}
          height={520}
          onPointerDown={(e) => {
            movePointer(e);
            if (running && !paused) launchStuckBalls(stateRef.current);
          }}
          onPointerMove={(e) => {
            if (running) movePointer(e);
          }}
          onPointerLeave={() => {
            pointerXRef.current = null;
          }}
          className="w-full h-auto block"
        />

        {!running && (
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-lg font-black text-amber-300 mb-1">{levelCfg.title}</p>
            <p className="text-xs text-cyan-300 mb-2">{levelCfg.themeName}</p>
            <p className="text-xs text-slate-300 mb-5 max-w-xs">{levelCfg.objectiveText}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={startGame}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                START STAGE {level}
              </button>
              <button
                type="button"
                onClick={onOpenLevelMap}
                className="px-4 py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-mono-arcade text-xs cursor-pointer"
              >
                100 STAGES
              </button>
            </div>
          </div>
        )}

        {running && paused && !hud.gameOver && (
          <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center">
            <p className="font-display text-lg font-bold text-amber-300 mb-4">PAUSED</p>
            <button
              type="button"
              onClick={() => setPaused(false)}
              className="px-5 py-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              RESUME
            </button>
          </div>
        )}

        {hud.gameOver && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className={`font-display text-xl font-black mb-2 ${hud.victory ? 'text-emerald-400' : 'text-rose-400'}`}>
              {hud.victory ? `STAGE ${level} CLEARED!` : 'GAME OVER'}
            </p>
            <p className="font-mono-arcade text-2xl font-bold text-amber-300 mb-5">{hud.score} PTS</p>
            <div className="flex flex-wrap justify-center gap-2">
              {hud.victory && level < TOTAL_LEVELS_PER_GAME && (
                <button
                  type="button"
                  onClick={() => onSelectLevel(level + 1)}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
                >
                  NEXT STAGE →
                </button>
              )}
              <button
                type="button"
                onClick={startGame}
                className="px-5 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                {hud.victory ? 'REPLAY' : `RETRY STAGE ${level}`}
              </button>
            </div>
          </div>
        )}
      </div>

      <GameActionBar
        paused={paused}
        running={running}
        gameOver={hud.gameOver}
        onTogglePause={() => setPaused((p) => !p)}
        onRestart={startGame}
        extra={<span className="text-xs text-slate-400">W+ Wide • 3B Multi • LZ Laser • SP Speed</span>}
      />

      <div className="flex items-center justify-between w-full max-w-[440px] gap-2 select-none">
        <div className="flex gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              if (!e.isPrimary) return;
              e.preventDefault();
              keysRef.current.left = true;
            }}
            onPointerUp={() => (keysRef.current.left = false)}
            onPointerLeave={() => (keysRef.current.left = false)}
            onPointerCancel={() => (keysRef.current.left = false)}
            onBlur={() => (keysRef.current.left = false)}
            onContextMenu={(e) => e.preventDefault()}
            className="w-16 h-13 rounded-xl bg-slate-900 border border-slate-700 active:border-amber-400 flex items-center justify-center text-amber-300 touch-none"
            aria-label="Paddle Left"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              if (!e.isPrimary) return;
              e.preventDefault();
              keysRef.current.right = true;
            }}
            onPointerUp={() => (keysRef.current.right = false)}
            onPointerLeave={() => (keysRef.current.right = false)}
            onPointerCancel={() => (keysRef.current.right = false)}
            onBlur={() => (keysRef.current.right = false)}
            onContextMenu={(e) => e.preventDefault()}
            className="w-16 h-13 rounded-xl bg-slate-900 border border-slate-700 active:border-amber-400 flex items-center justify-center text-amber-300 touch-none"
            aria-label="Paddle Right"
          >
            <ArrowRight className="w-6 h-6" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => launchStuckBalls(stateRef.current)}
          onContextMenu={(e) => e.preventDefault()}
          className="px-5 h-13 rounded-xl bg-amber-500/20 border border-amber-400/50 text-amber-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer touch-none"
        >
          <Rocket className="w-4 h-4" />
          LAUNCH BALL
        </button>
      </div>
    </div>
  );
}
