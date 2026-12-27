import React from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Play, RotateCcw } from 'lucide-react';
import type { GameSessionResult } from '../../types/arcade';

export interface GameComponentProps {
  level: number;
  highestUnlockedLevel: number;
  onSelectLevel: (level: number) => void;
  onOpenLevelMap: () => void;
  onGameEnd: (result: GameSessionResult) => void;
  highScore: number;
  touchSize: 'compact' | 'standard' | 'large';
  equippedSnakeSkin?: string;
  equippedShipSkin?: string;
  equippedVehicleSkin?: string;
  equippedPaddleSkin?: string;
  equippedWeaponFx?: string;
  equippedPixelTheme?: string;
  hyperFx?: boolean;
}

export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export function TouchDPad({
  onDirection,
  size = 'standard',
  accent = 'cyan',
}: {
  onDirection: (dir: Direction) => void;
  size?: 'compact' | 'standard' | 'large';
  accent?: 'cyan' | 'green' | 'gold' | 'purple';
}) {
  const btnDim =
    size === 'compact' ? 'w-11 h-11' : size === 'large' ? 'w-15 h-15' : 'w-13 h-13';

  const colorRing =
    accent === 'green'
      ? 'active:bg-emerald-400/30 active:border-emerald-400 text-emerald-300'
      : accent === 'gold'
        ? 'active:bg-amber-400/30 active:border-amber-400 text-amber-300'
        : accent === 'purple'
          ? 'active:bg-purple-400/30 active:border-purple-400 text-purple-300'
          : 'active:bg-cyan-400/30 active:border-cyan-400 text-cyan-300';

  const btnClass = `${btnDim} rounded-xl bg-slate-900/90 border border-slate-700/80 flex items-center justify-center shadow-lg touch-none select-none transition-transform active:scale-95 ${colorRing}`;

  const trigger = (dir: Direction) => (e: React.PointerEvent) => {
    if (!e.isPrimary) return;
    e.preventDefault();
    e.stopPropagation();
    onDirection(dir);
  };

  const blockMenu = (e: React.MouseEvent) => e.preventDefault();

  return (
    <div
      className="inline-grid grid-cols-3 gap-1.5 select-none touch-none"
      aria-label="Directional pad"
      onContextMenu={blockMenu}
    >
      <div />
      <button type="button" onPointerDown={trigger('UP')} onContextMenu={blockMenu} className={btnClass} aria-label="Move Up">
        <ArrowUp className="w-5 h-5" />
      </button>
      <div />
      <button type="button" onPointerDown={trigger('LEFT')} onContextMenu={blockMenu} className={btnClass} aria-label="Move Left">
        <ArrowLeft className="w-5 h-5" />
      </button>
      <div className={`${btnDim} rounded-xl bg-slate-950/60 border border-slate-800/70 flex items-center justify-center`}>
        <div className="w-2.5 h-2.5 rounded-full bg-slate-700" />
      </div>
      <button type="button" onPointerDown={trigger('RIGHT')} onContextMenu={blockMenu} className={btnClass} aria-label="Move Right">
        <ArrowRight className="w-5 h-5" />
      </button>
      <div />
      <button type="button" onPointerDown={trigger('DOWN')} onContextMenu={blockMenu} className={btnClass} aria-label="Move Down">
        <ArrowDown className="w-5 h-5" />
      </button>
      <div />
    </div>
  );
}

export function GameActionBar({
  paused,
  running,
  gameOver,
  onTogglePause,
  onRestart,
  extra,
}: {
  paused: boolean;
  running: boolean;
  gameOver: boolean;
  onTogglePause: () => void;
  onRestart: () => void;
  extra?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 w-full">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onTogglePause}
          disabled={!running || gameOver}
          className="px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 disabled:opacity-40 border border-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5 cursor-pointer transition"
        >
          {paused ? <Play className="w-4 h-4 text-emerald-400" /> : <Pause className="w-4 h-4 text-cyan-400" />}
          {paused ? 'Resume' : 'Pause'}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="px-3.5 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700 text-xs font-semibold text-slate-100 flex items-center gap-1.5 cursor-pointer transition"
        >
          <RotateCcw className="w-4 h-4 text-amber-400" />
          Restart
        </button>
      </div>
      {extra}
    </div>
  );
}
