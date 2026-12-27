import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Crosshair, Heart, Shield } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { getStoreItem } from '../../data/catalog';
import { GameActionBar } from '../shared/GameControls';
import type { GameComponentProps } from '../shared/GameControls';
import { createSpaceDefenderState, stepSpaceDefender } from './engine';
import type { SpaceDefenderState } from './engine';

export function SpaceDefenderGame({
  onGameEnd,
  highScore,
  equippedShipSkin = 'ship-skin-vanguard',
  hyperFx = false,
}: GameComponentProps) {
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [autoFire, setAutoFire] = useState(true);
  const [hud, setHud] = useState({
    score: 0,
    wave: 1,
    hp: 5,
    maxHp: 5,
    shield: false,
    triple: false,
    bossHpPct: null as number | null,
    gameOver: false,
  });

  const skin = getStoreItem(equippedShipSkin);
  const primary = skin?.previewPrimary ?? '#00f5d4';
  const secondary = skin?.previewSecondary ?? '#3b82f6';
  const accent = skin?.previewAccent ?? '#ffd166';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<SpaceDefenderState>(createSpaceDefenderState(440, 540));
  const keysRef = useRef<{ left: boolean; right: boolean; fire: boolean }>({
    left: false,
    right: false,
    fire: false,
  });
  const pointerXRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const reportedRef = useRef(false);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;

    ctx.fillStyle = '#040712';
    ctx.fillRect(0, 0, s.width, s.height);

    // Starfield
    for (const st of s.stars) {
      ctx.fillStyle = `rgba(226, 232, 240, ${0.3 + st.spd * 0.25})`;
      ctx.fillRect(st.x, st.y, st.size, st.size);
    }

    // Power-ups
    for (const p of s.powerUps) {
      const col =
        p.kind === 'triple'
          ? '#ffd166'
          : p.kind === 'shield'
            ? '#00f5d4'
            : p.kind === 'rapid'
              ? '#a855f7'
              : '#00e676';
      ctx.shadowBlur = 12;
      ctx.shadowColor = col;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#070912';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.kind === 'triple' ? '3X' : p.kind === 'shield' ? 'S' : p.kind === 'rapid' ? 'R' : '+', p.x, p.y + 0.5);
    }

    // Bullets
    for (const b of s.bullets) {
      ctx.shadowBlur = 10;
      ctx.shadowColor = b.color;
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x - 2.5, b.y - 7, 5, 14);
    }

    // Enemies
    for (const en of s.enemies) {
      const isBoss = en.kind === 'boss';
      const col = isBoss
        ? '#ff3e8a'
        : en.kind === 'heavy'
          ? '#ffd166'
          : en.kind === 'zig'
            ? '#a855f7'
            : '#38bdf8';
      ctx.shadowBlur = isBoss ? 18 : 10;
      ctx.shadowColor = col;
      ctx.fillStyle = col;

      if (isBoss) {
        ctx.beginPath();
        ctx.moveTo(en.x - en.w / 2, en.y - 10);
        ctx.lineTo(en.x - en.w / 4, en.y - en.h / 2);
        ctx.lineTo(en.x + en.w / 4, en.y - en.h / 2);
        ctx.lineTo(en.x + en.w / 2, en.y - 10);
        ctx.lineTo(en.x + en.w / 3, en.y + en.h / 2);
        ctx.lineTo(en.x - en.w / 3, en.y + en.h / 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(en.x - 16, en.y - 8, 32, 12);
      } else {
        ctx.beginPath();
        ctx.moveTo(en.x, en.y + en.h / 2);
        ctx.lineTo(en.x - en.w / 2, en.y - en.h / 2);
        ctx.lineTo(en.x + en.w / 2, en.y - en.h / 2);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Player Starfighter with equipped skin
    ctx.shadowBlur = 16;
    ctx.shadowColor = primary;
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.moveTo(s.playerX, s.playerY - 18);
    ctx.lineTo(s.playerX - 18, s.playerY + 14);
    ctx.lineTo(s.playerX, s.playerY + 7);
    ctx.lineTo(s.playerX + 18, s.playerY + 14);
    ctx.closePath();
    ctx.fill();

    // Wing accents & thruster
    ctx.fillStyle = secondary;
    ctx.fillRect(s.playerX - 6, s.playerY - 4, 12, 10);
    ctx.fillStyle = accent;
    ctx.fillRect(s.playerX - 3, s.playerY + 10, 6, 6 + Math.random() * 5);

    if (s.shieldTicks > 0) {
      ctx.strokeStyle = '#00f5d4';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(s.playerX, s.playerY, 26, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Particles
    for (const pt of s.particles) {
      ctx.globalAlpha = pt.life;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }, [primary, secondary, accent]);

  const startGame = useCallback(() => {
    stateRef.current = createSpaceDefenderState(440, 540);
    startTimeRef.current = Date.now();
    reportedRef.current = false;
    pointerXRef.current = null;
    setHud({
      score: 0,
      wave: 1,
      hp: 5,
      maxHp: 5,
      shield: false,
      triple: false,
      bossHpPct: null,
      gameOver: false,
    });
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
      if (e.key === ' ') keysRef.current.fire = true;
      if ((e.key === 'p' || e.key === 'P') && running && !stateRef.current.gameOver) setPaused((p) => !p);
      if (e.key === 'r' || e.key === 'R') startGame();
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keysRef.current.right = false;
      if (e.key === ' ') keysRef.current.fire = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [running, startGame]);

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
      const { events } = stepSpaceDefender(
        stateRef.current,
        {
          moveDir,
          targetX: pointerXRef.current,
          firing: autoFire || keysRef.current.fire,
        },
        hyperFx
      );

      for (const ev of events) {
        if (ev === 'shoot') soundEngine.play('shoot');
        else if (ev === 'explode' || ev === 'hit') soundEngine.play('collision');
        else if (ev === 'powerup') soundEngine.play('powerup');
        else if (ev === 'wave') soundEngine.play('levelup');
        else if (ev === 'gameover') {
          soundEngine.play('gameover');
          if (!reportedRef.current) {
            reportedRef.current = true;
            const s = stateRef.current;
            onGameEnd({
              gameId: 'space-defender',
              score: s.score,
              durationSeconds: (Date.now() - startTimeRef.current) / 1000,
              completed: s.bossesDefeated > 0,
              metrics: {
                wavesSurvived: Math.max(1, s.wavesCleared),
                bossesDefeated: s.bossesDefeated,
              },
              timestamp: Date.now(),
            });
          }
        }
      }

      draw();
      frame++;
      if (frame % 4 === 0 || stateRef.current.gameOver) {
        const s = stateRef.current;
        const boss = s.enemies.find((e) => e.kind === 'boss');
        setHud({
          score: s.score,
          wave: s.wave,
          hp: s.hp,
          maxHp: s.maxHp,
          shield: s.shieldTicks > 0,
          triple: s.tripleTicks > 0,
          bossHpPct: boss ? Math.round((boss.hp / boss.maxHp) * 100) : null,
          gameOver: s.gameOver,
        });
      }

      if (!stateRef.current.gameOver) {
        raf = requestAnimationFrame(loop);
      }
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, paused, hud.gameOver, autoFire, hyperFx, draw, onGameEnd]);

  const handlePointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 440;
    pointerXRef.current = x;
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-xl mx-auto">
      {/* HUD */}
      <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-slate-900/90 border border-purple-500/30 font-mono-arcade text-xs">
        <span className="text-cyan-300 font-bold">SCORE: {hud.score}</span>
        <span className="text-purple-300 font-bold">WAVE {hud.wave}</span>
        <div className="flex items-center gap-1">
          {Array.from({ length: hud.maxHp }).map((_, i) => (
            <Heart
              key={i}
              className={`w-3.5 h-3.5 ${i < hud.hp ? 'text-rose-400 fill-rose-400' : 'text-slate-700'}`}
            />
          ))}
          {hud.shield && <Shield className="w-3.5 h-3.5 text-cyan-300 ml-1" />}
        </div>
        <span className="text-amber-300">BEST: {Math.max(highScore, hud.score)}</span>
      </div>

      {hud.bossHpPct !== null && (
        <div className="w-full max-w-[440px] bg-slate-900/90 border border-rose-500/40 rounded-xl px-3 py-1.5">
          <div className="flex justify-between text-[11px] font-bold text-rose-300 mb-1">
            <span>SECTOR BOSS DETECTED</span>
            <span>{hud.bossHpPct}%</span>
          </div>
          <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all"
              style={{ width: `${hud.bossHpPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Canvas */}
      <div className="relative w-full max-w-[440px] rounded-2xl overflow-hidden border-2 border-purple-500/40 shadow-[0_0_32px_rgba(155,93,229,0.2)] touch-game-surface">
        <canvas
          ref={canvasRef}
          width={440}
          height={540}
          onPointerDown={handlePointer}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === 'touch') handlePointer(e);
          }}
          onPointerUp={() => {
            pointerXRef.current = null;
          }}
          className="w-full h-auto block"
        />

        {!running && (
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-xl font-black text-purple-300 mb-2">SPACE DEFENDER</p>
            <p className="text-xs text-slate-300 mb-5 max-w-xs">
              Defend the sector against alien formations and Wave Bosses. Drag or use arrows to dodge plasma!
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
            >
              DEPLOY STARFIGHTER
            </button>
          </div>
        )}

        {running && paused && !hud.gameOver && (
          <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center">
            <p className="font-display text-lg font-bold text-purple-300 mb-4">PAUSED</p>
            <button
              type="button"
              onClick={() => setPaused(false)}
              className="px-5 py-2.5 rounded-xl bg-purple-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              RESUME
            </button>
          </div>
        )}

        {hud.gameOver && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-xl font-black text-rose-400 mb-2">SHIP DESTROYED</p>
            <p className="font-mono-arcade text-2xl font-bold text-cyan-300 mb-1">{hud.score} PTS</p>
            <p className="text-xs text-slate-400 mb-5">Reached Wave {hud.wave}</p>
            <button
              type="button"
              onClick={startGame}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-purple-500 to-cyan-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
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
        extra={
          <button
            type="button"
            onClick={() => setAutoFire((a) => !a)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
              autoFire
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            Auto-Fire: {autoFire ? 'ON' : 'OFF'}
          </button>
        }
      />

      {/* Mobile Touch Controls */}
      <div className="flex items-center justify-between w-full max-w-[440px] gap-3 select-none">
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
            className="w-16 h-13 rounded-xl bg-slate-900 border border-slate-700 active:border-purple-400 flex items-center justify-center text-purple-300 touch-none"
            aria-label="Move Left"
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
            className="w-16 h-13 rounded-xl bg-slate-900 border border-slate-700 active:border-purple-400 flex items-center justify-center text-purple-300 touch-none"
            aria-label="Move Right"
          >
            <ArrowRight className="w-6 h-6" />
          </button>
        </div>
        <button
          type="button"
          onPointerDown={(e) => {
            if (!e.isPrimary) return;
            e.preventDefault();
            keysRef.current.fire = true;
          }}
          onPointerUp={() => (keysRef.current.fire = false)}
          onPointerLeave={() => (keysRef.current.fire = false)}
          onPointerCancel={() => (keysRef.current.fire = false)}
          onBlur={() => (keysRef.current.fire = false)}
          onContextMenu={(e) => e.preventDefault()}
          className="px-6 h-13 rounded-xl bg-purple-600/30 border border-purple-400/60 active:bg-purple-500/50 text-purple-200 font-bold text-xs flex items-center gap-2 touch-none"
        >
          <Crosshair className="w-4 h-4" />
          FIRE
        </button>
      </div>
    </div>
  );
}
