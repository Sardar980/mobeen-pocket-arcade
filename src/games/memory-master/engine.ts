import { createSeededRng, getMemoryMasterLevel } from '../../data/levels';
import type { MemoryMasterLevelConfig, MemoryThemeId } from '../../data/levels';

export type MemoryBoardPreset = '4x2' | '4x3' | '4x4' | '5x4' | '6x4';

export interface MemoryCard {
  uid: number;
  symbolId: string;
  label: string;
  color: string;
  glyph: string;
  flipped: boolean;
  matched: boolean;
}

export interface MemoryMasterState {
  level: number;
  levelConfig: MemoryMasterLevelConfig;
  preset: MemoryBoardPreset;
  cols: number;
  rows: number;
  cards: MemoryCard[];
  flippedIndices: number[];
  moves: number;
  moveLimit: number | null;
  matchesFound: number;
  totalPairs: number;
  streak: number;
  bestStreak: number;
  score: number;
  timeLimit: number;
  timeLeft: number;
  elapsedSeconds: number;
  status: 'idle' | 'playing' | 'won' | 'lost';
}

const THEME_DECKS: Record<
  MemoryThemeId,
  Array<{ id: string; label: string; glyph: string; color: string }>
> = {
  arcade: [
    { id: 'rocket', label: 'Rocket', glyph: '🚀', color: '#00f5d4' },
    { id: 'crown', label: 'Crown', glyph: '👑', color: '#ffd166' },
    { id: 'bolt', label: 'Bolt', glyph: '⚡', color: '#facc15' },
    { id: 'gem', label: 'Gem', glyph: '💎', color: '#a855f7' },
    { id: 'fire', label: 'Flame', glyph: '🔥', color: '#fb7185' },
    { id: 'star', label: 'Star', glyph: '⭐', color: '#38bdf8' },
    { id: 'shield', label: 'Shield', glyph: '🛡️', color: '#00e676' },
    { id: 'alien', label: 'Invader', glyph: '👾', color: '#c084fc' },
    { id: 'trophy', label: 'Trophy', glyph: '🏆', color: '#f59e0b' },
    { id: 'gamepad', label: 'Arcade', glyph: '🕹️', color: '#ec4899' },
    { id: 'planet', label: 'Orbit', glyph: '🪐', color: '#22d3ee' },
    { id: 'key', label: 'Key', glyph: '🔑', color: '#fbbf24' },
  ],
  cosmic: [
    { id: 'sat', label: 'Satellite', glyph: '🛰️', color: '#00f5d4' },
    { id: 'comet', label: 'Comet', glyph: '☄️', color: '#fb7185' },
    { id: 'ufo', label: 'UFO', glyph: '🛸', color: '#a855f7' },
    { id: 'moon', label: 'Moon', glyph: '🌙', color: '#ffd166' },
    { id: 'sun', label: 'Solar', glyph: '☀️', color: '#f59e0b' },
    { id: 'galaxy', label: 'Nebula', glyph: '🌌', color: '#38bdf8' },
    { id: 'astro', label: 'Pilot', glyph: '👨‍🚀', color: '#e2e8f0' },
    { id: 'earth', label: 'Terra', glyph: '🌍', color: '#00e676' },
    { id: 'ring', label: 'Saturn', glyph: '🪐', color: '#22d3ee' },
    { id: 'nova', label: 'Nova', glyph: '💥', color: '#ec4899' },
    { id: 'telescope', label: 'Optic', glyph: '🔭', color: '#818cf8' },
    { id: 'spark', label: 'Quasar', glyph: '✨', color: '#fde047' },
  ],
  gems: [
    { id: 'dia', label: 'Diamond', glyph: '💎', color: '#00f5d4' },
    { id: 'crystal', label: 'Orb', glyph: '🔮', color: '#a855f7' },
    { id: 'coin', label: 'Gold', glyph: '🪙', color: '#ffd166' },
    { id: 'medal', label: 'Medal', glyph: '🏅', color: '#f59e0b' },
    { id: 'ring', label: 'Ring', glyph: '💍', color: '#38bdf8' },
    { id: 'heart', label: 'Ruby', glyph: '❤️', color: '#fb7185' },
    { id: 'clover', label: 'Emerald', glyph: '🍀', color: '#00e676' },
    { id: 'prism', label: 'Prism', glyph: '💠', color: '#22d3ee' },
    { id: 'hex', label: 'Cube', glyph: '🧊', color: '#7dd3fc' },
    { id: 'star2', label: 'Topaz', glyph: '🌟', color: '#fde047' },
    { id: 'crown2', label: 'Tiara', glyph: '👑', color: '#facc15' },
    { id: 'key2', label: 'Vault', glyph: '🗝️', color: '#d97706' },
  ],
  'cyber-fauna': [
    { id: 'fox', label: 'Fox', glyph: '🦊', color: '#f97316' },
    { id: 'wolf', label: 'Wolf', glyph: '🐺', color: '#94a3b8' },
    { id: 'dragon', label: 'Dragon', glyph: '🐉', color: '#00e676' },
    { id: 'eagle', label: 'Falcon', glyph: '🦅', color: '#ffd166' },
    { id: 'shark', label: 'Shark', glyph: '🦈', color: '#38bdf8' },
    { id: 'lion', label: 'Lion', glyph: '🦁', color: '#f59e0b' },
    { id: 'owl', label: 'Owl', glyph: '🦉', color: '#a855f7' },
    { id: 'octo', label: 'Octo', glyph: '🐙', color: '#ec4899' },
    { id: 'snake', label: 'Viper', glyph: '🐍', color: '#10b981' },
    { id: 'bee', label: 'Hornet', glyph: '🐝', color: '#facc15' },
    { id: 'tiger', label: 'Tiger', glyph: '🐯', color: '#fb923c' },
    { id: 'uni', label: 'Mythic', glyph: '🦄', color: '#c084fc' },
  ],
  'retro-tech': [
    { id: 'pc', label: 'Desktop', glyph: '🖥️', color: '#00f5d4' },
    { id: 'disk', label: 'Floppy', glyph: '💾', color: '#38bdf8' },
    { id: 'cd', label: 'Disc', glyph: '💿', color: '#e2e8f0' },
    { id: 'batt', label: 'Power', glyph: '🔋', color: '#00e676' },
    { id: 'bot', label: 'Mecha', glyph: '🤖', color: '#a855f7' },
    { id: 'joy', label: 'Stick', glyph: '🕹️', color: '#ff3e8a' },
    { id: 'phone', label: 'Pocket', glyph: '📱', color: '#22d3ee' },
    { id: 'chip', label: 'Core', glyph: '🎛️', color: '#ffd166' },
    { id: 'bulb', label: 'Neon', glyph: '💡', color: '#fde047' },
    { id: 'gear', label: 'Gear', glyph: '⚙️', color: '#94a3b8' },
    { id: 'ant', label: 'Signal', glyph: '📡', color: '#f59e0b' },
    { id: 'lock', label: 'Cipher', glyph: '🔐', color: '#ec4899' },
  ],
  mythic: [
    { id: 'sword', label: 'Blade', glyph: '⚔️', color: '#38bdf8' },
    { id: 'wand', label: 'Wand', glyph: '🪄', color: '#c084fc' },
    { id: 'potion', label: 'Elixir', glyph: '🧪', color: '#00e676' },
    { id: 'scroll', label: 'Scroll', glyph: '📜', color: '#fde68a' },
    { id: 'castle', label: 'Keep', glyph: '🏰', color: '#94a3b8' },
    { id: 'shield2', label: 'Aegis', glyph: '🛡️', color: '#00f5d4' },
    { id: 'fire2', label: 'Phoenix', glyph: '🔥', color: '#fb7185' },
    { id: 'bolt2', label: 'Storm', glyph: '⚡', color: '#facc15' },
    { id: 'compass', label: 'Relic', glyph: '🧭', color: '#f59e0b' },
    { id: 'crown3', label: 'Monarch', glyph: '👑', color: '#ffd166' },
    { id: 'orb2', label: 'Rune', glyph: '🔮', color: '#a855f7' },
    { id: 'hour', label: 'Chrono', glyph: '⏳', color: '#22d3ee' },
  ],
};

function seededShuffle<T>(arr: T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function createMemoryLevelState(level = 1): MemoryMasterState {
  const cfg = getMemoryMasterLevel(level);
  const rng = createSeededRng(cfg.seed);
  const deckPool = THEME_DECKS[cfg.cardTheme];
  const chosen = deckPool.slice(0, cfg.pairs);
  const cards: MemoryCard[] = seededShuffle(
    [...chosen, ...chosen].map((sym, idx) => ({
      uid: idx,
      symbolId: sym.id,
      label: sym.label,
      color: sym.color,
      glyph: sym.glyph,
      flipped: false,
      matched: false,
    })),
    rng
  );

  const preset = `${cfg.cols}x${cfg.rows}` as MemoryBoardPreset;

  return {
    level: cfg.level,
    levelConfig: cfg,
    preset,
    cols: cfg.cols,
    rows: cfg.rows,
    cards,
    flippedIndices: [],
    moves: 0,
    moveLimit: cfg.moveLimit,
    matchesFound: 0,
    totalPairs: cfg.pairs,
    streak: 0,
    bestStreak: 0,
    score: 0,
    timeLimit: cfg.timeLimitSec,
    timeLeft: cfg.timeLimitSec,
    elapsedSeconds: 0,
    status: 'playing',
  };
}

/**
 * Backward-compatible factory signature for existing unit tests.
 */
export function createMemoryMasterState(preset: MemoryBoardPreset = '4x4'): MemoryMasterState {
  const lvl = preset === '4x2' ? 1 : preset === '4x3' ? 10 : preset === '4x4' ? 30 : preset === '5x4' ? 60 : 85;
  const s = createMemoryLevelState(lvl);
  // Keep unit test deterministic without restrictive move limit when called directly by preset
  return { ...s, moveLimit: null };
}

export function flipMemoryCard(
  state: MemoryMasterState,
  index: number
): {
  nextState: MemoryMasterState;
  outcome: 'ignored' | 'flipped' | 'match' | 'mismatch' | 'won' | 'lost';
} {
  if (state.status !== 'playing') return { nextState: state, outcome: 'ignored' };
  const target = state.cards[index];
  if (!target || target.flipped || target.matched || state.flippedIndices.length >= 2) {
    return { nextState: state, outcome: 'ignored' };
  }

  const cards = state.cards.map((c, idx) => (idx === index ? { ...c, flipped: true } : c));
  const flippedIndices = [...state.flippedIndices, index];

  if (flippedIndices.length < 2) {
    return { nextState: { ...state, cards, flippedIndices }, outcome: 'flipped' };
  }

  const [firstIdx, secondIdx] = flippedIndices;
  const first = cards[firstIdx];
  const second = cards[secondIdx];
  const moves = state.moves + 1;

  if (first.symbolId === second.symbolId) {
    const matchedCards = cards.map((c, idx) =>
      idx === firstIdx || idx === secondIdx ? { ...c, matched: true } : c
    );
    const matchesFound = state.matchesFound + 1;
    const streak = state.streak + 1;
    const bestStreak = Math.max(state.bestStreak, streak);
    const diffMult = 1 + state.level * 0.012;
    let score = state.score + Math.round((100 + streak * 35) * diffMult);

    const won = matchesFound >= state.totalPairs;
    const outOfMoves = !won && state.moveLimit !== null && moves >= state.moveLimit;
    if (won) {
      score += Math.round(state.timeLeft * 12 * diffMult);
    }

    return {
      nextState: {
        ...state,
        cards: matchedCards,
        flippedIndices: [],
        moves,
        matchesFound,
        streak,
        bestStreak,
        score,
        status: won ? 'won' : outOfMoves ? 'lost' : 'playing',
      },
      outcome: won ? 'won' : outOfMoves ? 'lost' : 'match',
    };
  }

  // Check limited-move failure if move limit exhausted on mismatch
  const outOfMoves = state.moveLimit !== null && moves >= state.moveLimit;
  return {
    nextState: {
      ...state,
      cards,
      flippedIndices,
      moves,
      streak: 0,
      status: outOfMoves ? 'lost' : 'playing',
    },
    outcome: outOfMoves ? 'lost' : 'mismatch',
  };
}

export function clearMismatchedCards(state: MemoryMasterState): MemoryMasterState {
  if (state.flippedIndices.length !== 2) return state;
  const [a, b] = state.flippedIndices;
  return {
    ...state,
    cards: state.cards.map((c, idx) => (idx === a || idx === b ? { ...c, flipped: false } : c)),
    flippedIndices: [],
  };
}
