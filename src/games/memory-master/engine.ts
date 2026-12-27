export type MemoryBoardPreset = '4x3' | '4x4' | '6x4';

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
  preset: MemoryBoardPreset;
  cols: number;
  rows: number;
  cards: MemoryCard[];
  flippedIndices: number[];
  moves: number;
  matchesFound: number;
  totalPairs: number;
  streak: number;
  score: number;
  timeLimit: number;
  timeLeft: number;
  elapsedSeconds: number;
  status: 'idle' | 'playing' | 'won' | 'lost';
}

const SYMBOLS = [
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
];

export function getPresetConfig(preset: MemoryBoardPreset): { cols: number; rows: number; pairs: number; timeLimit: number } {
  if (preset === '4x3') return { cols: 4, rows: 3, pairs: 6, timeLimit: 55 };
  if (preset === '6x4') return { cols: 6, rows: 4, pairs: 12, timeLimit: 115 };
  return { cols: 4, rows: 4, pairs: 8, timeLimit: 75 };
}

export function createMemoryMasterState(preset: MemoryBoardPreset = '4x4'): MemoryMasterState {
  const cfg = getPresetConfig(preset);
  const chosen = SYMBOLS.slice(0, cfg.pairs);
  const deck: MemoryCard[] = [...chosen, ...chosen]
    .map((sym, idx) => ({
      uid: idx,
      symbolId: sym.id,
      label: sym.label,
      color: sym.color,
      glyph: sym.glyph,
      flipped: false,
      matched: false,
    }))
    .sort(() => Math.random() - 0.5);

  return {
    preset,
    cols: cfg.cols,
    rows: cfg.rows,
    cards: deck,
    flippedIndices: [],
    moves: 0,
    matchesFound: 0,
    totalPairs: cfg.pairs,
    streak: 0,
    score: 0,
    timeLimit: cfg.timeLimit,
    timeLeft: cfg.timeLimit,
    elapsedSeconds: 0,
    status: 'playing',
  };
}

export function flipMemoryCard(
  state: MemoryMasterState,
  index: number
): {
  nextState: MemoryMasterState;
  outcome: 'ignored' | 'flipped' | 'match' | 'mismatch' | 'won';
} {
  if (state.status !== 'playing') return { nextState: state, outcome: 'ignored' };
  const target = state.cards[index];
  if (!target || target.flipped || target.matched || state.flippedIndices.length >= 2) {
    return { nextState: state, outcome: 'ignored' };
  }

  const cards = state.cards.map((c, idx) => (idx === index ? { ...c, flipped: true } : c));
  const flippedIndices = [...state.flippedIndices, index];

  if (flippedIndices.length < 2) {
    return {
      nextState: { ...state, cards, flippedIndices },
      outcome: 'flipped',
    };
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
    const diffMult = state.preset === '6x4' ? 1.6 : state.preset === '4x4' ? 1.25 : 1;
    let score = state.score + Math.round((100 + streak * 35) * diffMult);

    const won = matchesFound >= state.totalPairs;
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
        score,
        status: won ? 'won' : 'playing',
      },
      outcome: won ? 'won' : 'match',
    };
  }

  return {
    nextState: {
      ...state,
      cards,
      flippedIndices,
      moves,
      streak: 0,
    },
    outcome: 'mismatch',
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
