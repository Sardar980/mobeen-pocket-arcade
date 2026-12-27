import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Flame, Shield } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { getStoreItem } from '../../data/catalog';
import { GameActionBar } from '../shared/GameControls';
import type { GameComponentProps } from '../shared/GameControls';
import {
  createRoadRushState,
  laneToX,
  shiftRoadLane,
  stepRoadRush,
} from './engine';
import type { RoadRushState, RoadTheme } from './engine';

export function RoadRushGame({
  onGameEnd,
  highScore,
  equippedVehicleSkin = 'vehicle-skin-crimson-gt',
}: GameComponentProps) {
  const [theme, setTheme] = useState<RoadTheme>('neon-highway');
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState({
    score: 0,
    distance: 0,
    coins: 0,
    speedKmh: 110,
    shield: false,
    nitro: false,
    gameOver: false,
  });

  const skin = getStoreItem(equippedVehicleSkin);
  const carPrimary = skin?.previewPrimary ?? '#ff3e8a';
  const carAccent = skin?.previewAccent ?? '#ffd166';

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<RoadRushState>(createRoadRushState('neon-highway'));
  const turboRef = useRef(false);
  const startTimeRef = useRef<number>(0);
  const reportedRef = useRef(false);
  const swipeXRef = useRef<number | null>(null);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const s = stateRef.current;

    // Theme palettes
    const env =
      s.theme === 'desert-canyon'
        ? { shoulder: '#3b1d0c', road: '#1f1b18', edge: '#f59e0b', dash: '#fde68a' }
        : s.theme === 'midnight-rain'
          ? { shoulder: '#081224', road: '#0f172a', edge: '#38bdf8', dash: '#7dd3fc' }
          : { shoulder: '#09071a', road: '#11162b', edge: '#00f5d4', dash: '#a855f7' };

    // Shoulders
    ctx.fillStyle = env.shoulder;
    ctx.fillRect(0, 0, s.width, s.height);

    // Road asphalt
    ctx.fillStyle = env.road;
    ctx.fillRect(s.roadLeft, 0, s.roadWidth, s.height);

    // Glowing road edges
    ctx.fillStyle = env.edge;
    ctx.fillRect(s.roadLeft - 4, 0, 4, s.height);
    ctx.fillRect(s.roadLeft + s.roadWidth, 0, 4, s.height);

    // Animated lane dividers
    ctx.fillStyle = env.dash;
    const laneW = s.roadWidth / s.lanes;
    for (let l = 1; l < s.lanes; l++) {
      const x = s.roadLeft + l * laneW - 1.5;
      for (let y = -48 + s.scrollOffset; y < s.height; y += 48) {
        ctx.fillRect(x, y, 3, 24);
      }
    }

    // Rain streaks for Midnight Rain
    if (s.theme === 'midnight-rain') {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.2)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 18; i++) {
        const rx = ((i * 73 + s.scrollOffset * 2) % s.width);
        const ry = ((i * 97 + s.scrollOffset * 6) % s.height);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 16);
        ctx.stroke();
      }
    }

    // Pickups
    for (const pk of s.pickups) {
      const px = laneToX(pk.lane, s.roadLeft, s.roadWidth, s.lanes);
      const col =
        pk.kind === 'coin'
          ? '#ffd166'
          : pk.kind === 'shield'
            ? '#00f5d4'
            : pk.kind === 'magnet'
              ? '#a855f7'
              : '#ff3e8a';
      ctx.shadowBlur = 12;
      ctx.shadowColor = col;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(px, pk.y, pk.kind === 'coin' ? 10 : 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#070912';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pk.kind === 'coin' ? '$' : pk.kind === 'shield' ? 'S' : pk.kind === 'magnet' ? 'M' : 'N', px, pk.y + 0.5);
    }

    // Traffic Cars
    for (const car of s.traffic) {
      const cx = laneToX(car.lane, s.roadLeft, s.roadWidth, s.lanes);
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.roundRect(cx - car.w / 2, car.y - car.h / 2, car.w, car.h, 7);
      ctx.fill();
      // Windshield & taillights
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - car.w / 2 + 5, car.y - car.h / 2 + 12, car.w - 10, 14);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(cx - car.w / 2 + 4, car.y + car.h / 2 - 5, 8, 4);
      ctx.fillRect(cx + car.w / 2 - 12, car.y + car.h / 2 - 5, 8, 4);
    }

    // Player Car (with equipped Vehicle Skin)
    const px = s.playerX;
    const py = s.playerY;
    ctx.shadowBlur = 16;
    ctx.shadowColor = s.nitroTicks > 0 ? '#ffd166' : carPrimary;
    ctx.fillStyle = carPrimary;
    ctx.beginPath();
    ctx.roundRect(px - 19, py - 31, 38, 62, 9);
    ctx.fill();

    // Racing stripe & cockpit
    ctx.shadowBlur = 0;
    ctx.fillStyle = carAccent;
    ctx.fillRect(px - 3, py - 29, 6, 58);
    ctx.fillStyle = '#070912';
    ctx.beginPath();
    ctx.roundRect(px - 13, py - 14, 26, 18, 4);
    ctx.fill();

    // Headlights
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(px - 14, py - 31, 7, 4);
    ctx.fillRect(px + 7, py - 31, 7, 4);

    // Turbo flame
    if (turboRef.current || s.nitroTicks > 0) {
      ctx.fillStyle = '#ff9f1c';
      ctx.beginPath();
      ctx.moveTo(px - 8, py + 31);
      ctx.lineTo(px, py + 45 + Math.random() * 8);
      ctx.lineTo(px + 8, py + 31);
      ctx.closePath();
      ctx.fill();
    }

    if (s.shieldTicks > 0) {
      ctx.strokeStyle = '#00f5d4';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(px, py, 27, 40, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }, [carPrimary, carAccent]);

  const startGame = useCallback(
    (nextTheme = theme) => {
      stateRef.current = createRoadRushState(nextTheme);
      startTimeRef.current = Date.now();
      reportedRef.current = false;
      turboRef.current = false;
      setHud({ score: 0, distance: 0, coins: 0, speedKmh: 110, shield: false, nitro: false, gameOver: false });
      setPaused(false);
      setRunning(true);
      soundEngine.play('start');
      draw();
    },
    [theme, draw]
  );

  useEffect(() => {
    stateRef.current = createRoadRushState(theme);
    draw();
  }, [theme, draw]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', ' '].includes(e.key)) e.preventDefault();
      if ((e.key === 'p' || e.key === 'P') && running && !stateRef.current.gameOver) {
        setPaused((p) => !p);
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        startGame();
        return;
      }
      if (!running || paused || stateRef.current.gameOver) return;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') shiftRoadLane(stateRef.current, -1);
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') shiftRoadLane(stateRef.current, 1);
      else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') turboRef.current = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') turboRef.current = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, [running, paused, startGame]);

  useEffect(() => {
    if (!running || paused || hud.gameOver) return;
    let raf = 0;
    let frame = 0;

    const loop = () => {
      const { events } = stepRoadRush(stateRef.current, turboRef.current);
      for (const ev of events) {
        if (ev === 'coin') soundEngine.play('coin');
        else if (ev === 'powerup') soundEngine.play('powerup');
        else if (ev === 'shield-hit') soundEngine.play('collision');
        else if (ev === 'crash') {
          soundEngine.play('gameover');
          if (!reportedRef.current) {
            reportedRef.current = true;
            const s = stateRef.current;
            onGameEnd({
              gameId: 'road-rush',
              score: Math.floor(s.score),
              durationSeconds: (Date.now() - startTimeRef.current) / 1000,
              completed: false,
              metrics: {
                distanceMeters: Math.floor(s.distanceMeters),
                coinsCollected: s.coinsCollected,
                mode: s.theme,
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
        setHud({
          score: Math.floor(s.score),
          distance: Math.floor(s.distanceMeters),
          coins: s.coinsCollected,
          speedKmh: Math.round(s.speed * 22),
          shield: s.shieldTicks > 0,
          nitro: s.nitroTicks > 0,
          gameOver: s.gameOver,
        });
      }

      if (!stateRef.current.gameOver) raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, paused, hud.gameOver, draw, onGameEnd]);

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-xl mx-auto">
      {/* Road Theme Selector */}
      <div className="w-full flex flex-wrap items-center justify-center gap-2 bg-slate-900/80 border border-slate-800 rounded-2xl p-2.5">
        {(
          [
            { id: 'neon-highway', label: 'Neon Highway' },
            { id: 'desert-canyon', label: 'Desert Canyon' },
            { id: 'midnight-rain', label: 'Midnight Rain' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setTheme(t.id);
              if (running) startGame(t.id);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
              theme === t.id
                ? 'bg-orange-500/20 text-orange-200 border-orange-400/60'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* HUD */}
      <div className="w-full max-w-[420px] flex items-center justify-between px-4 py-2.5 rounded-2xl bg-slate-900/90 border border-orange-400/30 font-mono-arcade text-xs">
        <span className="text-orange-300 font-bold">{hud.distance}m</span>
        <span className="text-cyan-300 font-bold">SCORE: {hud.score}</span>
        <span className="text-amber-300">{hud.speedKmh} KM/H</span>
        <span className="text-emerald-300 flex items-center gap-1">
          {hud.shield && <Shield className="w-3.5 h-3.5 text-cyan-300" />}
          BEST: {Math.max(highScore, hud.score)}
        </span>
      </div>

      {/* Highway Canvas */}
      <div
        className="relative w-full max-w-[420px] rounded-2xl overflow-hidden border-2 border-orange-400/35 shadow-[0_0_28px_rgba(255,159,28,0.16)] touch-game-surface"
        onTouchStart={(e) => {
          swipeXRef.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (swipeXRef.current === null || !running || paused) return;
          const dx = e.changedTouches[0].clientX - swipeXRef.current;
          swipeXRef.current = null;
          if (Math.abs(dx) > 22) shiftRoadLane(stateRef.current, dx > 0 ? 1 : -1);
        }}
        onTouchCancel={() => {
          swipeXRef.current = null;
        }}
      >
        <canvas ref={canvasRef} width={420} height={540} className="w-full h-auto block" />

        {!running && (
          <div className="absolute inset-0 bg-slate-950/85 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-xl font-black text-orange-300 mb-2">ROAD RUSH</p>
            <p className="text-xs text-slate-300 mb-5 max-w-xs">
              Weave across 4 lanes, collect coins, Shields, Magnets & Nitro, and push your distance record!
            </p>
            <button
              type="button"
              onClick={() => startGame()}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-orange-400 to-amber-300 text-slate-950 font-display font-bold text-sm cursor-pointer"
            >
              HIT THE HIGHWAY
            </button>
          </div>
        )}

        {running && paused && !hud.gameOver && (
          <div className="absolute inset-0 bg-slate-950/80 flex flex-col items-center justify-center">
            <p className="font-display text-lg font-bold text-orange-300 mb-4">PAUSED</p>
            <button
              type="button"
              onClick={() => setPaused(false)}
              className="px-5 py-2.5 rounded-xl bg-orange-400 text-slate-950 font-bold text-xs cursor-pointer"
            >
              RESUME
            </button>
          </div>
        )}

        {hud.gameOver && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-xl font-black text-rose-400 mb-2">WRECKED!</p>
            <p className="font-mono-arcade text-2xl font-bold text-orange-300 mb-1">{hud.distance}m</p>
            <p className="text-xs text-slate-300 mb-5">
              Score: {hud.score} • Coins Grabbed: {hud.coins}
            </p>
            <button
              type="button"
              onClick={() => startGame()}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-orange-400 to-amber-300 text-slate-950 font-display font-bold text-sm cursor-pointer"
            >
              DRIVE AGAIN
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
        extra={<span className="text-xs text-slate-400">←/→ Lanes • ↑ Turbo</span>}
      />

      {/* Mobile Steering Controls */}
      <div className="flex items-center justify-between w-full max-w-[420px] gap-2 select-none">
        <div className="flex gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              if (!e.isPrimary) return;
              e.preventDefault();
              if (running && !paused) shiftRoadLane(stateRef.current, -1);
            }}
            onContextMenu={(e) => e.preventDefault()}
            className="w-16 h-13 rounded-xl bg-slate-900 border border-slate-700 active:border-orange-400 flex items-center justify-center text-orange-300 touch-none"
            aria-label="Steer Left"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              if (!e.isPrimary) return;
              e.preventDefault();
              if (running && !paused) shiftRoadLane(stateRef.current, 1);
            }}
            onContextMenu={(e) => e.preventDefault()}
            className="w-16 h-13 rounded-xl bg-slate-900 border border-slate-700 active:border-orange-400 flex items-center justify-center text-orange-300 touch-none"
            aria-label="Steer Right"
          >
            <ArrowRight className="w-6 h-6" />
          </button>
        </div>
        <button
          type="button"
          onPointerDown={(e) => {
            if (!e.isPrimary) return;
            e.preventDefault();
            turboRef.current = true;
          }}
          onPointerUp={() => (turboRef.current = false)}
          onPointerLeave={() => (turboRef.current = false)}
          onPointerCancel={() => (turboRef.current = false)}
          onBlur={() => (turboRef.current = false)}
          onContextMenu={(e) => e.preventDefault()}
          className="px-5 h-13 rounded-xl bg-orange-500/20 border border-orange-400/60 active:bg-orange-500/40 text-orange-200 font-bold text-xs flex items-center gap-1.5 touch-none"
        >
          <Flame className="w-4 h-4" />
          TURBO
        </button>
      </div>
    </div>
  );
}
