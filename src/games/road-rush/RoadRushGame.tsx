import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Clock, Flame, Shield } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { getStoreItem } from '../../data/catalog';
import { getRoadRushLevel, TOTAL_LEVELS_PER_GAME } from '../../data/levels';
import { GameActionBar } from '../shared/GameControls';
import type { GameComponentProps } from '../shared/GameControls';
import {
  createRoadRushLevelState,
  laneToX,
  shiftRoadLane,
  stepRoadRush,
} from './engine';
import type { RoadRushState } from './engine';

const ROAD_ENVS = {
  'neon-highway': { shoulder: '#09071a', road: '#11162b', edge: '#00f5d4', dash: '#a855f7' },
  'desert-canyon': { shoulder: '#3b1d0c', road: '#1f1b18', edge: '#f59e0b', dash: '#fde68a' },
  'midnight-rain': { shoulder: '#081224', road: '#0f172a', edge: '#38bdf8', dash: '#7dd3fc' },
  'cyber-tunnel': { shoulder: '#041410', road: '#091a16', edge: '#00e676', dash: '#00f5d4' },
  'alpine-dusk': { shoulder: '#1e1026', road: '#191826', edge: '#ff3e8a', dash: '#ffd166' },
} as const;

export function RoadRushGame({
  level,
  onSelectLevel,
  onOpenLevelMap,
  onGameEnd,
  highScore,
  equippedVehicleSkin = 'vehicle-skin-crimson-gt',
}: GameComponentProps) {
  const levelCfg = getRoadRushLevel(level);
  const skin = getStoreItem(equippedVehicleSkin);
  const carPrimary = skin?.previewPrimary ?? '#ff3e8a';
  const carAccent = skin?.previewAccent ?? '#ffd166';

  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState({
    score: 0,
    distance: 0,
    coins: 0,
    nearMisses: 0,
    speedKmh: 110,
    shield: levelCfg.isBossOrSpecial,
    timeLeft: levelCfg.timeLimitSec,
    stageCleared: false,
    gameOver: false,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<RoadRushState>(createRoadRushLevelState(level));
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
    const env = ROAD_ENVS[s.theme];

    ctx.fillStyle = env.shoulder;
    ctx.fillRect(0, 0, s.width, s.height);

    ctx.fillStyle = env.road;
    ctx.fillRect(s.roadLeft, 0, s.roadWidth, s.height);

    ctx.fillStyle = env.edge;
    ctx.fillRect(s.roadLeft - 4, 0, 4, s.height);
    ctx.fillRect(s.roadLeft + s.roadWidth, 0, 4, s.height);

    ctx.fillStyle = env.dash;
    const laneW = s.roadWidth / s.lanes;
    for (let l = 1; l < s.lanes; l++) {
      const x = s.roadLeft + l * laneW - 1.5;
      for (let y = -48 + s.scrollOffset; y < s.height; y += 48) {
        ctx.fillRect(x, y, 3, 24);
      }
    }

    if (s.theme === 'midnight-rain') {
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.2)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 18; i++) {
        const rx = (i * 73 + s.scrollOffset * 2) % s.width;
        const ry = (i * 97 + s.scrollOffset * 6) % s.height;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 16);
        ctx.stroke();
      }
    }

    for (const pk of s.pickups) {
      const px = laneToX(pk.lane, s.roadLeft, s.roadWidth, s.lanes);
      const col =
        pk.kind === 'coin' ? '#ffd166' : pk.kind === 'shield' ? '#00f5d4' : pk.kind === 'magnet' ? '#a855f7' : '#ff3e8a';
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

    for (const car of s.traffic) {
      const cx = laneToX(car.lane, s.roadLeft, s.roadWidth, s.lanes) + car.xOffset;
      ctx.fillStyle = car.color;
      ctx.beginPath();
      ctx.roundRect(cx - car.w / 2, car.y - car.h / 2, car.w, car.h, 7);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(cx - car.w / 2 + 5, car.y - car.h / 2 + 12, car.w - 10, 14);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(cx - car.w / 2 + 4, car.y + car.h / 2 - 5, 8, 4);
      ctx.fillRect(cx + car.w / 2 - 12, car.y + car.h / 2 - 5, 8, 4);

      // Blinking turn indicator for lane-changing cars
      if (car.targetLane !== car.lane && Math.floor(Date.now() / 130) % 2 === 0) {
        const rightSide = car.targetLane > car.lane;
        ctx.fillStyle = '#facc15';
        ctx.fillRect(rightSide ? cx + car.w / 2 - 4 : cx - car.w / 2, car.y - 6, 4, 12);
      }
    }

    // Player Car
    const px = s.playerX;
    const py = s.playerY;
    ctx.shadowBlur = 16;
    ctx.shadowColor = s.nitroTicks > 0 ? '#ffd166' : carPrimary;
    ctx.fillStyle = carPrimary;
    ctx.beginPath();
    ctx.roundRect(px - 19, py - 31, 38, 62, 9);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = carAccent;
    ctx.fillRect(px - 3, py - 29, 6, 58);
    ctx.fillStyle = '#070912';
    ctx.beginPath();
    ctx.roundRect(px - 13, py - 14, 26, 18, 4);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(px - 14, py - 31, 7, 4);
    ctx.fillRect(px + 7, py - 31, 7, 4);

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

  const reportEnd = useCallback(
    (s: RoadRushState, cleared: boolean) => {
      if (reportedRef.current) return;
      reportedRef.current = true;
      const perfect = cleared && !s.shieldUsed;
      onGameEnd({
        gameId: 'road-rush',
        score: Math.floor(s.score),
        durationSeconds: Math.max(1, (Date.now() - startTimeRef.current) / 1000),
        completed: cleared,
        metrics: {
          levelNumber: s.level,
          levelCompleted: cleared,
          perfectRun: perfect,
          starsEarned: cleared ? (perfect ? 3 : 2) : 1,
          distanceMeters: Math.floor(s.distanceMeters),
          coinsCollected: s.coinsCollected,
          nearMisses: s.nearMisses,
          mode: s.levelConfig.themeName,
        },
        timestamp: Date.now(),
      });
    },
    [onGameEnd]
  );

  const startGame = useCallback(() => {
    const fresh = createRoadRushLevelState(level);
    stateRef.current = fresh;
    startTimeRef.current = Date.now();
    reportedRef.current = false;
    turboRef.current = false;
    setHud({
      score: 0,
      distance: 0,
      coins: 0,
      nearMisses: 0,
      speedKmh: Math.round(fresh.speed * 22),
      shield: fresh.shieldTicks > 0,
      timeLeft: fresh.timeLeftSec,
      stageCleared: false,
      gameOver: false,
    });
    setPaused(false);
    setRunning(true);
    soundEngine.play('start');
    draw();
  }, [level, draw]);

  useEffect(() => {
    stateRef.current = createRoadRushLevelState(level);
    draw();
  }, [level, draw]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', ' '].includes(e.key)) e.preventDefault();
      if ((e.key === 'p' || e.key === 'P') && running && !stateRef.current.gameOver && !stateRef.current.stageCleared) {
        setPaused((p) => !p);
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        startGame();
        return;
      }
      if (!running || paused || stateRef.current.gameOver || stateRef.current.stageCleared) return;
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
    if (!running || paused || hud.gameOver || hud.stageCleared || stateRef.current.timeLeftSec === null) return;
    const id = window.setInterval(() => {
      const s = stateRef.current;
      if (s.timeLeftSec === null || s.gameOver || s.stageCleared) return;
      s.timeLeftSec -= 1;
      if (s.timeLeftSec <= 0) {
        s.timeLeftSec = 0;
        s.gameOver = true;
        soundEngine.play('gameover');
        reportEnd(s, false);
      }
      setHud((h) => ({ ...h, timeLeft: s.timeLeftSec, gameOver: s.gameOver }));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, paused, hud.gameOver, hud.stageCleared, reportEnd]);

  useEffect(() => {
    if (!running || paused || hud.gameOver || hud.stageCleared) return;
    let raf = 0;
    let frame = 0;

    const loop = () => {
      const { events } = stepRoadRush(stateRef.current, turboRef.current);
      for (const ev of events) {
        if (ev === 'coin') soundEngine.play('coin');
        else if (ev === 'near-miss') soundEngine.play('eat');
        else if (ev === 'powerup') soundEngine.play('powerup');
        else if (ev === 'shield-hit') soundEngine.play('collision');
        else if (ev === 'clear') {
          soundEngine.play('achievement');
          reportEnd(stateRef.current, true);
        } else if (ev === 'crash') {
          soundEngine.play('gameover');
          reportEnd(stateRef.current, false);
        }
      }

      draw();
      frame++;
      if (frame % 4 === 0 || stateRef.current.gameOver || stateRef.current.stageCleared) {
        const s = stateRef.current;
        setHud({
          score: Math.floor(s.score),
          distance: Math.floor(s.distanceMeters),
          coins: s.coinsCollected,
          nearMisses: s.nearMisses,
          speedKmh: Math.round(s.speed * 22),
          shield: s.shieldTicks > 0,
          timeLeft: s.timeLeftSec,
          stageCleared: s.stageCleared,
          gameOver: s.gameOver,
        });
      }

      if (!stateRef.current.gameOver && !stateRef.current.stageCleared) raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running, paused, hud.gameOver, hud.stageCleared, draw, reportEnd]);

  const progressBadge =
    levelCfg.objectiveType === 'coins'
      ? `🪙 ${hud.coins}/${levelCfg.targetCoins}`
      : levelCfg.objectiveType === 'near-miss'
        ? `⚡ ${hud.nearMisses}/${levelCfg.targetNearMisses} NM`
        : `${hud.distance}/${levelCfg.targetDistance}m`;

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-xl mx-auto">
      <div className="w-full max-w-[420px] flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-slate-900/90 border border-orange-400/30 font-mono-arcade text-xs">
        <span className="text-orange-300 font-bold">{progressBadge}</span>
        <span className="text-cyan-300 font-bold">SCORE: {hud.score}</span>
        {hud.timeLeft !== null && (
          <span className={`flex items-center gap-0.5 ${hud.timeLeft <= 8 ? 'text-rose-400 font-bold' : 'text-amber-300'}`}>
            <Clock className="w-3.5 h-3.5" />
            {hud.timeLeft}s
          </span>
        )}
        <span className="text-emerald-300 flex items-center gap-1">
          {hud.shield && <Shield className="w-3.5 h-3.5 text-cyan-300" />}
          BEST: {Math.max(highScore, hud.score)}
        </span>
      </div>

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
            <p className="font-display text-lg font-black text-orange-300 mb-1">{levelCfg.title}</p>
            <p className="text-xs text-cyan-300 mb-2">
              {levelCfg.themeName} • {skin?.name ?? 'Turbo GT-86'}
            </p>
            <p className="text-xs text-slate-300 mb-5 max-w-xs">{levelCfg.objectiveText}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={startGame}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-orange-400 to-amber-300 text-slate-950 font-display font-bold text-sm cursor-pointer"
              >
                HIT HIGHWAY (S{level})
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

        {running && paused && !hud.gameOver && !hud.stageCleared && (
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

        {hud.stageCleared && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-xl font-black text-emerald-400 mb-1">STAGE {level} CLEARED!</p>
            <p className="font-mono-arcade text-2xl font-bold text-orange-300 mb-1">{hud.score} PTS</p>
            <p className="text-xs text-slate-300 mb-5">
              {hud.distance}m • {hud.coins} Coins • {hud.nearMisses} Near-Misses
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {level < TOTAL_LEVELS_PER_GAME && (
                <button
                  type="button"
                  onClick={() => onSelectLevel(level + 1)}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 font-display font-bold text-sm cursor-pointer"
                >
                  STAGE {level + 1} →
                </button>
              )}
              <button
                type="button"
                onClick={startGame}
                className="px-5 py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 font-bold text-xs cursor-pointer"
              >
                REPLAY
              </button>
            </div>
          </div>
        )}

        {hud.gameOver && (
          <div className="absolute inset-0 bg-slate-950/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-xl font-black text-rose-400 mb-2">WRECKED!</p>
            <p className="font-mono-arcade text-2xl font-bold text-orange-300 mb-1">{hud.distance}m</p>
            <p className="text-xs text-slate-300 mb-5">
              Score: {hud.score} • Coins: {hud.coins} • Near-Misses: {hud.nearMisses}
            </p>
            <button
              type="button"
              onClick={startGame}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-orange-400 to-amber-300 text-slate-950 font-display font-bold text-sm cursor-pointer"
            >
              RETRY STAGE {level}
            </button>
          </div>
        )}
      </div>

      <GameActionBar
        paused={paused}
        running={running}
        gameOver={hud.gameOver || hud.stageCleared}
        onTogglePause={() => setPaused((p) => !p)}
        onRestart={startGame}
        extra={<span className="text-xs text-slate-400">{hud.speedKmh} KM/H • Watch Amber Blinkers</span>}
      />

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
