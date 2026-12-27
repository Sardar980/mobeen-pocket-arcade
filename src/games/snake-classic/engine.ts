import type { Direction } from '../shared/GameControls';

export interface GridPoint {
  x: number;
  y: number;
}

export type SnakeBoardSize = 14 | 20 | 26;

export interface SnakeClassicState {
  gridSize: SnakeBoardSize;
  snake: GridPoint[];
  direction: Direction;
  queuedDirections: Direction[];
  food: GridPoint;
  bonusFood: (GridPoint & { ttl: number }) | null;
  score: number;
  foodEaten: number;
  wrapWalls: boolean;
  gameOver: boolean;
  tickMs: number;
  baseTickMs: number;
}

export function isOppositeDirection(a: Direction, b: Direction): boolean {
  return (
    (a === 'UP' && b === 'DOWN') ||
    (a === 'DOWN' && b === 'UP') ||
    (a === 'LEFT' && b === 'RIGHT') ||
    (a === 'RIGHT' && b === 'LEFT')
  );
}

export function spawnFreeCell(gridSize: number, occupied: GridPoint[]): GridPoint {
  const occupiedSet = new Set(occupied.map((p) => `${p.x},${p.y}`));
  const candidates: GridPoint[] = [];
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      if (!occupiedSet.has(`${x},${y}`)) {
        candidates.push({ x, y });
      }
    }
  }
  if (candidates.length === 0) return { x: 0, y: 0 };
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function createSnakeClassicState(
  gridSize: SnakeBoardSize = 20,
  wrapWalls = false,
  baseTickMs = 135
): SnakeClassicState {
  const mid = Math.floor(gridSize / 2);
  const snake: GridPoint[] = [
    { x: mid, y: mid },
    { x: mid - 1, y: mid },
    { x: mid - 2, y: mid },
  ];
  return {
    gridSize,
    snake,
    direction: 'RIGHT',
    queuedDirections: [],
    food: spawnFreeCell(gridSize, snake),
    bonusFood: null,
    score: 0,
    foodEaten: 0,
    wrapWalls,
    gameOver: false,
    tickMs: baseTickMs,
    baseTickMs,
  };
}

export function queueSnakeDirection(state: SnakeClassicState, nextDir: Direction): SnakeClassicState {
  if (state.gameOver) return state;
  const lastDir =
    state.queuedDirections.length > 0
      ? state.queuedDirections[state.queuedDirections.length - 1]
      : state.direction;
  if (nextDir === lastDir || isOppositeDirection(lastDir, nextDir)) {
    return state;
  }
  return {
    ...state,
    queuedDirections: [...state.queuedDirections.slice(-1), nextDir],
  };
}

export function stepSnakeClassic(state: SnakeClassicState): {
  nextState: SnakeClassicState;
  event: 'none' | 'eat' | 'bonus' | 'crash';
} {
  if (state.gameOver) return { nextState: state, event: 'none' };

  const direction = state.queuedDirections[0] ?? state.direction;
  const remainingQueue = state.queuedDirections.slice(1);
  const head = state.snake[0];

  let nx = head.x;
  let ny = head.y;
  if (direction === 'UP') ny -= 1;
  else if (direction === 'DOWN') ny += 1;
  else if (direction === 'LEFT') nx -= 1;
  else if (direction === 'RIGHT') nx += 1;

  if (state.wrapWalls) {
    nx = (nx + state.gridSize) % state.gridSize;
    ny = (ny + state.gridSize) % state.gridSize;
  } else if (nx < 0 || ny < 0 || nx >= state.gridSize || ny >= state.gridSize) {
    return {
      nextState: { ...state, direction, queuedDirections: remainingQueue, gameOver: true },
      event: 'crash',
    };
  }

  const nextHead: GridPoint = { x: nx, y: ny };
  const willEatFood = nextHead.x === state.food.x && nextHead.y === state.food.y;
  const willEatBonus =
    state.bonusFood !== null && nextHead.x === state.bonusFood.x && nextHead.y === state.bonusFood.y;

  // Tail moves forward unless growing
  const bodyToCheck = willEatFood ? state.snake : state.snake.slice(0, -1);
  const hitSelf = bodyToCheck.some((seg) => seg.x === nextHead.x && seg.y === nextHead.y);
  if (hitSelf) {
    return {
      nextState: { ...state, direction, queuedDirections: remainingQueue, gameOver: true },
      event: 'crash',
    };
  }

  const nextSnake = willEatFood ? [nextHead, ...state.snake] : [nextHead, ...state.snake.slice(0, -1)];
  let score = state.score;
  let foodEaten = state.foodEaten;
  let food = state.food;
  let bonusFood = state.bonusFood ? { ...state.bonusFood, ttl: state.bonusFood.ttl - 1 } : null;
  if (bonusFood && bonusFood.ttl <= 0) bonusFood = null;

  let event: 'none' | 'eat' | 'bonus' | 'crash' = 'none';

  if (willEatFood) {
    score += 10;
    foodEaten += 1;
    event = 'eat';
    food = spawnFreeCell(state.gridSize, nextSnake);
    if (foodEaten % 5 === 0 && !bonusFood) {
      const bCell = spawnFreeCell(state.gridSize, [...nextSnake, food]);
      bonusFood = { ...bCell, ttl: Math.max(24, state.gridSize * 2) };
    }
  } else if (willEatBonus) {
    score += 50;
    event = 'bonus';
    bonusFood = null;
  }

  // Smooth progressive difficulty acceleration
  const tickMs = Math.max(58, Math.round(state.baseTickMs - foodEaten * 2.5));

  return {
    nextState: {
      ...state,
      snake: nextSnake,
      direction,
      queuedDirections: remainingQueue,
      food,
      bonusFood,
      score,
      foodEaten,
      tickMs,
    },
    event,
  };
}
