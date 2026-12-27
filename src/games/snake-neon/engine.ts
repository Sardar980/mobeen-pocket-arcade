import type { Direction } from '../shared/GameControls';
import { isOppositeDirection } from '../snake-classic/engine';
import type { GridPoint } from '../snake-classic/engine';

export type NeonArenaId = 'cyber-grid' | 'twin-gates' | 'prism-fortress';
export type NeonDifficulty = 'chill' | 'turbo' | 'hyper';
export type SpecialFoodKind = 'mega-gold' | 'speed-surge' | 'shrink-pulse';

export interface SpecialFood extends GridPoint {
  kind: SpecialFoodKind;
  ttl: number;
}

export interface SnakeNeonState {
  gridSize: number;
  arena: NeonArenaId;
  difficulty: NeonDifficulty;
  obstacles: GridPoint[];
  snake: GridPoint[];
  direction: Direction;
  queued: Direction[];
  food: GridPoint;
  specialFood: SpecialFood | null;
  score: number;
  multiplier: number;
  surgeTicksLeft: number;
  foodEaten: number;
  tickMs: number;
  gameOver: boolean;
}

export function buildNeonObstacles(arena: NeonArenaId, gridSize: number): GridPoint[] {
  const obs: GridPoint[] = [];
  if (arena === 'cyber-grid') return obs;

  if (arena === 'twin-gates') {
    const leftX = Math.floor(gridSize * 0.28);
    const rightX = Math.floor(gridSize * 0.72);
    for (let y = 4; y < gridSize - 4; y++) {
      if (y === Math.floor(gridSize / 2) || y === Math.floor(gridSize / 2) - 1) continue;
      obs.push({ x: leftX, y });
      obs.push({ x: rightX, y });
    }
  } else if (arena === 'prism-fortress') {
    const mid = Math.floor(gridSize / 2);
    // Four corner L-barriers + center pillars avoiding spawn center
    for (let i = 3; i <= 6; i++) {
      obs.push({ x: i, y: 3 }, { x: 3, y: i });
      obs.push({ x: gridSize - 1 - i, y: 3 }, { x: gridSize - 4, y: i });
      obs.push({ x: i, y: gridSize - 4 }, { x: 3, y: gridSize - 1 - i });
      obs.push({ x: gridSize - 1 - i, y: gridSize - 4 }, { x: gridSize - 4, y: gridSize - 1 - i });
    }
    obs.push({ x: mid, y: 4 }, { x: mid, y: gridSize - 5 });
  }
  return obs;
}

function findFreeNeonCell(gridSize: number, blocked: GridPoint[]): GridPoint {
  const set = new Set(blocked.map((p) => `${p.x},${p.y}`));
  const open: GridPoint[] = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      if (!set.has(`${x},${y}`)) open.push({ x, y });
    }
  }
  if (open.length === 0) return { x: 1, y: 1 };
  return open[Math.floor(Math.random() * open.length)];
}

export function getDifficultyBaseTick(diff: NeonDifficulty): number {
  if (diff === 'chill') return 130;
  if (diff === 'hyper') return 74;
  return 100;
}

export function createSnakeNeonState(
  arena: NeonArenaId = 'twin-gates',
  difficulty: NeonDifficulty = 'turbo'
): SnakeNeonState {
  const gridSize = 22;
  const obstacles = buildNeonObstacles(arena, gridSize);
  const mid = Math.floor(gridSize / 2);
  const snake: GridPoint[] = [
    { x: mid, y: mid },
    { x: mid - 1, y: mid },
    { x: mid - 2, y: mid },
    { x: mid - 3, y: mid },
  ];
  const food = findFreeNeonCell(gridSize, [...obstacles, ...snake]);
  return {
    gridSize,
    arena,
    difficulty,
    obstacles,
    snake,
    direction: 'RIGHT',
    queued: [],
    food,
    specialFood: null,
    score: 0,
    multiplier: 1,
    surgeTicksLeft: 0,
    foodEaten: 0,
    tickMs: getDifficultyBaseTick(difficulty),
    gameOver: false,
  };
}

export function queueNeonDirection(state: SnakeNeonState, dir: Direction): SnakeNeonState {
  if (state.gameOver) return state;
  const last = state.queued[state.queued.length - 1] ?? state.direction;
  if (dir === last || isOppositeDirection(last, dir)) return state;
  return { ...state, queued: [...state.queued.slice(-1), dir] };
}

export function stepSnakeNeon(state: SnakeNeonState): {
  nextState: SnakeNeonState;
  event: 'none' | 'eat' | 'special' | 'crash';
} {
  if (state.gameOver) return { nextState: state, event: 'none' };

  const direction = state.queued[0] ?? state.direction;
  const queued = state.queued.slice(1);
  const head = state.snake[0];

  let nx = head.x;
  let ny = head.y;
  if (direction === 'UP') ny -= 1;
  else if (direction === 'DOWN') ny += 1;
  else if (direction === 'LEFT') nx -= 1;
  else if (direction === 'RIGHT') nx += 1;

  // Wrap around arena edges on cyber-grid, solid walls on obstacle arenas
  if (state.arena === 'cyber-grid') {
    nx = (nx + state.gridSize) % state.gridSize;
    ny = (ny + state.gridSize) % state.gridSize;
  } else if (nx < 0 || ny < 0 || nx >= state.gridSize || ny >= state.gridSize) {
    return { nextState: { ...state, direction, queued, gameOver: true }, event: 'crash' };
  }

  const nextHead = { x: nx, y: ny };
  const hitObstacle = state.obstacles.some((o) => o.x === nx && o.y === ny);
  const willEatFood = nx === state.food.x && ny === state.food.y;
  const willEatSpecial =
    state.specialFood !== null && nx === state.specialFood.x && ny === state.specialFood.y;

  const checkBody = willEatFood ? state.snake : state.snake.slice(0, -1);
  const hitSelf = checkBody.some((s) => s.x === nx && s.y === ny);

  if (hitObstacle || hitSelf) {
    return { nextState: { ...state, direction, queued, gameOver: true }, event: 'crash' };
  }

  let nextSnake = willEatFood ? [nextHead, ...state.snake] : [nextHead, ...state.snake.slice(0, -1)];
  let score = state.score;
  let foodEaten = state.foodEaten;
  let food = state.food;
  let specialFood = state.specialFood ? { ...state.specialFood, ttl: state.specialFood.ttl - 1 } : null;
  if (specialFood && specialFood.ttl <= 0) specialFood = null;

  let surgeTicksLeft = Math.max(0, state.surgeTicksLeft - 1);
  let multiplier = surgeTicksLeft > 0 ? 2 : 1;
  let event: 'none' | 'eat' | 'special' | 'crash' = 'none';

  const diffBonus = state.difficulty === 'hyper' ? 2 : state.difficulty === 'turbo' ? 1.5 : 1;

  if (willEatFood) {
    score += Math.round(15 * multiplier * diffBonus);
    foodEaten += 1;
    event = 'eat';
    food = findFreeNeonCell(state.gridSize, [...state.obstacles, ...nextSnake]);

    if (foodEaten % 3 === 0 && !specialFood) {
      const kinds: SpecialFoodKind[] = ['mega-gold', 'speed-surge', 'shrink-pulse'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const cell = findFreeNeonCell(state.gridSize, [...state.obstacles, ...nextSnake, food]);
      specialFood = { ...cell, kind, ttl: 42 };
    }
  } else if (willEatSpecial && state.specialFood) {
    event = 'special';
    if (state.specialFood.kind === 'mega-gold') {
      score += Math.round(50 * multiplier * diffBonus);
    } else if (state.specialFood.kind === 'speed-surge') {
      score += Math.round(30 * diffBonus);
      surgeTicksLeft = 45;
      multiplier = 2;
    } else if (state.specialFood.kind === 'shrink-pulse') {
      score += Math.round(35 * multiplier * diffBonus);
      if (nextSnake.length > 4) {
        nextSnake = nextSnake.slice(0, Math.max(4, nextSnake.length - 3));
      }
    }
    specialFood = null;
  }

  const base = getDifficultyBaseTick(state.difficulty);
  const speedAdjust = surgeTicksLeft > 0 ? -16 : 0;
  const tickMs = Math.max(48, Math.round(base - foodEaten * 1.6 + speedAdjust));

  return {
    nextState: {
      ...state,
      snake: nextSnake,
      direction,
      queued,
      food,
      specialFood,
      score,
      multiplier,
      surgeTicksLeft,
      foodEaten,
      tickMs,
    },
    event,
  };
}
