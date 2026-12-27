import { useCallback, useEffect, useRef, useState } from 'react';
import { Clock, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import type { GameComponentProps } from '../shared/GameControls';
import {
  clearMismatchedCards,
  createMemoryMasterState,
  flipMemoryCard,
} from './engine';
import type { MemoryBoardPreset, MemoryMasterState } from './engine';

export function MemoryMasterGame({ onGameEnd, highScore }: GameComponentProps) {
  const [preset, setPreset] = useState<MemoryBoardPreset>('4x4');
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [game, setGame] = useState<MemoryMasterState>(() => createMemoryMasterState('4x4'));
  const mismatchTimerRef = useRef<number | null>(null);
  const reportedRef = useRef(false);

  const startBoard = useCallback((nextPreset: MemoryBoardPreset = preset) => {
    if (mismatchTimerRef.current) window.clearTimeout(mismatchTimerRef.current);
    setPreset(nextPreset);
    setGame(createMemoryMasterState(nextPreset));
    setStarted(true);
    setPaused(false);
    reportedRef.current = false;
    soundEngine.play('start');
  }, [preset]);

  // Timer
  useEffect(() => {
    if (!started || paused || game.status !== 'playing') return;
    const id = window.setInterval(() => {
      setGame((prev) => {
        if (prev.status !== 'playing') return prev;
        const nextLeft = prev.timeLeft - 1;
        const elapsedSeconds = prev.elapsedSeconds + 1;
        if (nextLeft <= 0) {
          soundEngine.play('gameover');
          return { ...prev, timeLeft: 0, elapsedSeconds, status: 'lost' };
        }
        return { ...prev, timeLeft: nextLeft, elapsedSeconds };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [started, paused, game.status]);

  // Report completion or timeout once
  useEffect(() => {
    if (!started || reportedRef.current) return;
    if (game.status === 'won' || game.status === 'lost') {
      reportedRef.current = true;
      onGameEnd({
        gameId: 'memory-master',
        score: game.score,
        durationSeconds: Math.max(1, game.elapsedSeconds),
        completed: game.status === 'won',
        metrics: {
          moves: game.moves,
          timeSeconds: Math.max(1, game.elapsedSeconds),
          boardSize: game.preset,
        },
        timestamp: Date.now(),
      });
    }
  }, [started, game, onGameEnd]);

  useEffect(() => {
    return () => {
      if (mismatchTimerRef.current) window.clearTimeout(mismatchTimerRef.current);
    };
  }, []);

  const [focusedIndex, setFocusedIndex] = useState<number>(0);

  const handleCardClick = useCallback(
    (index: number) => {
      if (!started || paused || game.status !== 'playing') return;
      setFocusedIndex(index);
      const { nextState, outcome } = flipMemoryCard(game, index);
      if (outcome === 'ignored') return;

      setGame(nextState);
      if (outcome === 'flipped') soundEngine.play('flip');
      else if (outcome === 'match') soundEngine.play('match');
      else if (outcome === 'won') soundEngine.play('achievement');
      else if (outcome === 'mismatch') {
        soundEngine.play('click');
        if (mismatchTimerRef.current) window.clearTimeout(mismatchTimerRef.current);
        mismatchTimerRef.current = window.setTimeout(() => {
          setGame((curr) => clearMismatchedCards(curr));
        }, 680);
      }
    },
    [started, paused, game]
  );

  // Full keyboard navigation (Arrows + Enter/Space + P pause + R reshuffle)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'r' || e.key === 'R') {
        startBoard(preset);
        return;
      }
      if ((e.key === 'p' || e.key === 'P') && started && game.status === 'playing') {
        setPaused((p) => !p);
        return;
      }
      if (!started || paused || game.status !== 'playing') return;

      const total = game.cards.length;
      const cols = game.cols;
      if (e.key === 'ArrowRight') setFocusedIndex((i) => (i + 1) % total);
      else if (e.key === 'ArrowLeft') setFocusedIndex((i) => (i - 1 + total) % total);
      else if (e.key === 'ArrowDown') setFocusedIndex((i) => (i + cols) % total);
      else if (e.key === 'ArrowUp') setFocusedIndex((i) => (i - cols + total) % total);
      else if (e.key === 'Enter' || e.key === ' ') handleCardClick(focusedIndex);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [started, paused, game.status, game.cards.length, game.cols, focusedIndex, handleCardClick, startBoard, preset]);

  return (
    <div className="flex flex-col items-center gap-4 w-full max-w-2xl mx-auto">
      {/* Board Size Selector */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 bg-slate-900/80 border border-slate-800 rounded-2xl p-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: '4x3', label: '4×3 Beginner (6 Pairs)' },
              { id: '4x4', label: '4×4 Arcade (8 Pairs)' },
              { id: '6x4', label: '6×4 Master (12 Pairs)' },
            ] as const
          ).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => startBoard(b.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition ${
                preset === b.id
                  ? 'bg-pink-500/20 text-pink-200 border-pink-400/60'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!started || game.status !== 'playing'}
            onClick={() => setPaused((p) => !p)}
            className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            onClick={() => startBoard(preset)}
            className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-semibold text-amber-300 flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Board
          </button>
        </div>
      </div>

      {/* HUD */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-slate-900/90 border border-pink-400/30 font-mono-arcade text-xs">
        <span className="text-pink-300 font-bold">SCORE: {game.score}</span>
        <span className="text-cyan-300">MOVES: {game.moves}</span>
        <span className="text-purple-300">
          PAIRS: {game.matchesFound}/{game.totalPairs}
        </span>
        <span className={`flex items-center gap-1 ${game.timeLeft <= 12 ? 'text-rose-400 font-bold animate-pulse' : 'text-amber-300'}`}>
          <Clock className="w-3.5 h-3.5" />
          {game.timeLeft}s
        </span>
        <span className="text-emerald-300">BEST: {Math.max(highScore, game.score)}</span>
      </div>

      {/* Card Grid */}
      <div className="relative w-full rounded-2xl p-3 sm:p-4 bg-slate-950/85 border-2 border-pink-500/30 shadow-[0_0_32px_rgba(236,72,153,0.14)]">
        <div
          className={`grid gap-2 sm:gap-3 ${
            game.cols === 6 ? 'grid-cols-4 sm:grid-cols-6' : 'grid-cols-4'
          }`}
        >
          {game.cards.map((card, idx) => {
            const revealed = card.flipped || card.matched;
            return (
              <button
                key={card.uid}
                type="button"
                onClick={() => handleCardClick(idx)}
                disabled={!started || paused || revealed || game.status !== 'playing'}
                aria-label={revealed ? `Card ${card.label}` : `Hidden Card ${idx + 1}`}
                className={`aspect-square rounded-xl border-2 flex flex-col items-center justify-center transition-all duration-200 cursor-pointer select-none ${
                  started && !paused && focusedIndex === idx
                    ? 'ring-2 ring-cyan-400/80 ring-offset-2 ring-offset-slate-950 '
                    : ''
                }${
                  card.matched
                    ? 'bg-emerald-500/15 border-emerald-400/60 shadow-[0_0_15px_rgba(0,230,118,0.2)] scale-[0.98]'
                    : revealed
                      ? 'bg-slate-800 border-cyan-400 shadow-[0_0_18px_rgba(0,245,212,0.25)]'
                      : 'bg-gradient-to-br from-slate-800 to-slate-900 border-slate-700/80 hover:border-pink-400/60 hover:-translate-y-0.5 active:scale-95'
                }`}
              >
                {revealed ? (
                  <>
                    <span className="text-2xl sm:text-3xl leading-none mb-1" role="img" aria-hidden="true">
                      {card.glyph}
                    </span>
                    <span className="text-[10px] font-bold tracking-wide text-slate-300 hidden sm:block">
                      {card.label}
                    </span>
                  </>
                ) : (
                  <Sparkles className="w-5 h-5 text-pink-400/50" />
                )}
              </button>
            );
          })}
        </div>

        {!started && (
          <div className="absolute inset-0 rounded-2xl bg-slate-950/88 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <p className="font-display text-xl font-black text-pink-300 mb-2">MEMORY MASTER</p>
            <p className="text-xs text-slate-300 mb-5 max-w-xs">
              Match all retro arcade pairs before the clock hits zero. Build streaks for bonus multipliers!
            </p>
            <button
              type="button"
              onClick={() => startBoard(preset)}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-pink-500 to-purple-500 text-white font-display font-bold text-sm cursor-pointer shadow-lg"
            >
              START CHALLENGE
            </button>
          </div>
        )}

        {started && paused && game.status === 'playing' && (
          <div className="absolute inset-0 rounded-2xl bg-slate-950/85 flex flex-col items-center justify-center">
            <p className="font-display text-lg font-bold text-pink-300 mb-4">PAUSED</p>
            <button
              type="button"
              onClick={() => setPaused(false)}
              className="px-5 py-2.5 rounded-xl bg-pink-500 text-white font-bold text-xs cursor-pointer"
            >
              RESUME
            </button>
          </div>
        )}

        {(game.status === 'won' || game.status === 'lost') && (
          <div className="absolute inset-0 rounded-2xl bg-slate-950/90 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center">
            <Trophy className={`w-10 h-10 mb-2 ${game.status === 'won' ? 'text-amber-300' : 'text-rose-400'}`} />
            <p className={`font-display text-xl font-black mb-1 ${game.status === 'won' ? 'text-emerald-400' : 'text-rose-400'}`}>
              {game.status === 'won' ? 'BOARD MASTERED!' : 'TIME EXPIRED!'}
            </p>
            <p className="font-mono-arcade text-2xl font-bold text-pink-300 mb-1">{game.score} PTS</p>
            <p className="text-xs text-slate-300 mb-5">
              {game.moves} moves • {game.elapsedSeconds}s elapsed ({game.preset})
            </p>
            <button
              type="button"
              onClick={() => startBoard(preset)}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-pink-500 to-purple-500 text-white font-display font-bold text-sm cursor-pointer"
            >
              PLAY AGAIN
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
