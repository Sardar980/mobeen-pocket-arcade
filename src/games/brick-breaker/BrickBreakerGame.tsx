import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Heart, Rocket } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { GameActionBar } from '../shared/GameControls';
import type { GameComponentProps } from '../shared/GameControls';
import {
  createBrickBreakerState,
  launchStuckBalls,
  stepBrickBreaker,
} from './engine';
import type { BrickBreakerState } from './engine';

export function BrickBreakerGame({ onGameEnd, highScore }: GameComponentProps) {
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState({
    score: 0,
    stage: 1,
    lives: 3,
    combo: 0,
    gameOver: false,
    victory: false,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<BrickBreakerState>(createBrickBreakerState(440, 520, 1));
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

    ctx.fillStyle = '#070a17';
    ctx.fillRect(0, 0, s.width, s.height);

    // Subtle background grid
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.04)';
    for (let x = 0; x < s.width; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, s.height);
      ctx.stroke();
    }

    // Bricks
    for (const br of s.bricks) {
      ctx.shadowBlur = br.kind === 'tnt' ? 12 : 6;
      ctx.shadowColor = br.color;
      ctx.fillStyle = br.color;
      ctx.globalAlpha = br.kind === 'armored' ? 0.65 + (br.hp / br.maxHp) * 0.35 : 1;
      ctx.beginPath();
      ctx.roundRect(br.x, br.y, br.w, br.h, 4);
      ctx.fill();
      ctx.globalAlpha = 1;

      if (br.kind === 'tnt') {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#070912';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('TNT', br.x + br.w / 2, br.y + br.h / 2 + 0.5);
      } else if (br.kind === 'armored') {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(br.x + 1, br.y + 1, br.w - 2, br.h - 2);
      }
    }

    // Power-ups
    for (const p of s.powerUps) {
      const col =
        p.kind === 'wide' ? '#00f5d4' : p.kind === 'multiball' ? '#ffd166' : p.kind === 'slow' ? '#a855f7' : '#00e676';
      ctx.shadowBlur = 10;
      ctx.shadowColor = col;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(p.x - 14, p.y - 8, 28, 16, 6);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#070912';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.kind === 'wide' ? 'W+' : p.kind === 'multiball' ? '3B' : p.kind === 'slow' ? 'SL' : '+1', p.x, p.y + 0.5);
    }

    // Paddle
    const paddleTop = s.height - 34;
    ctx.shadowBlur = 14;
    ctx.shadowColor = '#00f5d4';
    const grad = ctx.createLinearGradient(s.paddleX - s.paddleW / 2, 0, s.paddleX + s.paddleW / 2, 0);
    grad.addColorStop(0, '#00f5d4');
    grad.addColorStop(0.5, '#ffd166');
    grad.addColorStop(1, '#00f5d4');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(s.paddleX - s.paddleW / 2, paddleTop, s.paddleW, s.paddleH, 7);
    ctx.fill();

    // Balls
    for (const b of s.balls) {
      ctx.shadowBlur = 14;
      ctx.shadowColor = '#ffffff';
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }, []);

  const startGame = useCallback(() => {
    stateRef.current = createBrickBreakerState(440, 520, 1);
    startTimeRef.current = Date.now();
    reportedRef.current = false;
    pointerXRef.current = null;
    setHud({ score: 0, stage: 1, lives: 3, combo: 0, gameOver: false, victory: false });
    setPaused(false);
    setRunning(true);
    soundEngine.play('start');
    draw();
  }, [draw]);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = true;
      if (e.key === ' ') keysRef.current.launch = true;
      if ((e.key === 'p' || e.key === 'P') && running && !stateRef.current.gameOver) setPaused((p) => !p);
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
  }, [running]);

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

      const { events } = stepBrickBreaker(stateRef.current, {
        moveDir,
        targetX: pointerXRef.current,
        launch: keysRef.current.launch,
      });
      keysRef.current.launch = false;

      for (const ev of events) {
        if (ev === 'bounce') soundEngine.play('bounce');
        else if (ev === 'break') soundEngine.play('eat');
        else if (ev === 'powerup') soundEngine.play('powerup');
        else if (ev === 'lose-life') soundEngine.play('collision');
        else if (ev === 'stage-clear') soundEngine.play('levelup');
        else if (ev === 'gameover') {
          soundEngine.play(stateRef.current.victory ? 'achievement' : 'gameover');
        }
      }

      if (stateRef.current.gameOver && !reportedRef.current) {
        reportedRef.current = true;
        const s = stateRef.current;
        onGameEnd({
          gameId: 'brick-breaker',
          score: s.score,
          durationSeconds: (Date.now() - startTimeRef.current) / 1000,
          completed: s.victory,
          metrics: {
            stagesCleared: s.stagesCleared,
            bricksBroken: s.bricksBroken,
          },
          timestamp: Date.now(),
        });
      }

      draw();
      frame++;
      if (frame % 4 === 0 || stateRef.current.gameOver) {
        const s = stateRef.current;
        setHud({
          score: s.score,
          stage: s.stage,
          lives: s.lives,
          combo: s.combo,
          gameOver: s.gameOver,
          victory: s.victory,
        });
      }

      if (!stateRef.current.gameOver) raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, paused, hud.gameOver, draw, onGameEnd]);

  const movePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    pointerXRef.current = ((e.clientX - rect.left) / rect.width) * 440;
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-xl mx-auto">
      <div className="w-full max-w-[440px] flex items-center justify-between px-4 py-2.5 rounded-2xl bg-slate-900/90 border border-amber-400/30 font-mono-arcade text-xs">
        <span className="text-amber-300 font-bold">SCORE: {hud.score}</span>
        <span className="text-cyan-300 font-bold">STAGE {hud.stage}/5</span>
        <div className="flex items-center gap-1">
          {Array.from({ length: Math.max(3, hud.lives) }).map((_, i) => (
            <Heart
              key={i}
              className={`w-3.5 h-3.5 ${i < hud.lives ? 'text-rose-400 fill-rose-400' : 'text-slate-700'}`}
            />
          ))}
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
            <p className="font-display text-xl font-black text-amber-300 mb-2">BRICK BREAKER</p>
            <p className="text-xs text-slate-300 mb-5 max-w-xs">
              Shatter all 5 neon stages! Hit TNT bricks for chain explosions and catch Multi-Ball & Wide Paddle pods.
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 text-slate-950 font-display font-bold text-sm cursor-pointer"
            >
              START STAGE 1
            </button>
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
              {hud.victory ? 'ALL 5 STAGES CLEARED!' : 'GAME OVER'}
            </p>
            <p className="font-mono-arcade text-2xl font-bold text-amber-300 mb-1">{hud.score} PTS</p>
            <p className="text-xs text-slate-400 mb-5">Reached Stage {hud.stage}</p>
            <button
              type="button"
              onClick={startGame}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-400 to-rose-500 text-slate-950 font-display font-bold text-sm cursor-pointer"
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
        onRestart={startGame}
        extra={<span className="text-xs text-slate-400">Drag / Arrows • Space to Launch</span>}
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
