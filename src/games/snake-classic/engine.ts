import { createSeededRng, getSnakeClassicLevel } from '../../data/levels';
import type { SnakeClassicLevelConfig } from '../../data/levels';
import type { Direction } from '../shared/GameControls';

export interface GridPoint {
  x: number;
  y: number;
}

export type SnakeBoardSize = 14 | 18 | 20 | 24 | 26;

export type SnakePickupKind = 'bonus-bug' | 'coin' | 'slow-mo' | 'shield';

export interface SnakeSpecialPickup extends GridPoint {
  kind: SnakePickupKind;
  ttl: number;
}

export interface SnakeMovingHazard {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export interface SnakeClassicState {
  level: number;
  levelConfig: SnakeClassicLevelConfig;
  gridSize: number;
  snake: GridPoint[];
  direction: Direction;
  queuedDirections: Direction[];
  obstacles: GridPoint[];
  movingHazards: SnakeMovingHazard[];
  food: GridPoint;
  bonusFood: SnakeSpecialPickup | null;
  score: number;
  foodEaten: number;
  bonusCollected: number;
  coinsCollected: number;
  comboCount: number;
  ticksSinceEat: number;
  slowTicksLeft: number;
  hasShield: boolean;
  shieldUsed: boolean;
  wrapWalls: boolean;
  timeLeftSec: number | null;
  levelCleared: boolean;
  gameOver: boolean;
  tickMs: number;
  baseTickMs: number;
  tickCount: number;
}

export function isOppositeDirection(a: Direction, b: Direction): boolean {
  return (
    (a === 'UP' && b === 'DOWN') ||
    (a === 'DOWN' && b === 'UP') ||
    (a === 'LEFT' && b === 'RIGHT') ||
    (a === 'RIGHT' && b === 'LEFT')
  );
}

export function spawnFreeCell(gridSize: number, occupied: GridPoint[], rng = Math.random): GridPoint {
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
  return candidates[Math.floor(rng() * candidates.length)];
}

export function createSnakeClassicLevelState(
  level = 1,
  overrides?: { gridSize?: number; wrapWalls?: boolean; baseTickMs?: number }
): SnakeClassicState {
  const cfg = getSnakeClassicLevel(level);
  const gridSize = overrides?.gridSize ?? cfg.gridSize;
  const wrapWalls = overrides?.wrapWalls ?? cfg.wrapWalls;
  const baseTickMs = overrides?.baseTickMs ?? cfg.baseTickMs;
  const rng = createSeededRng(cfg.seed);

  const mid = Math.floor(gridSize / 2);
  const snake: GridPoint[] = [
    { x: mid, y: mid },
    { x: mid - 1, y: mid },
    { x: mid - 2, y: mid },
  ];

  // Safe spawn zone around initial snake path so player never insta-crashes
  const safeZone: GridPoint[] = [];
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -4; dx <= 5; dx++) {
      safeZone.push({ x: mid + dx, y: mid + dy });
    }
  }

  const obstacles: GridPoint[] = [];
  for (let i = 0; i < cfg.obstacleCount; i++) {
    const pt = spawnFreeCell(gridSize, [...snake, ...safeZone, ...obstacles], rng);
    if (pt.x > 1 && pt.y > 1 && pt.x < gridSize - 2 && pt.y < gridSize - 2) {
      obstacles.push(pt);
    }
  }

  const movingHazards: SnakeMovingHazard[] = [];
  for (let i = 0; i < cfg.movingObstacles; i++) {
    const pt = spawnFreeCell(gridSize, [...snake, ...safeZone, ...obstacles, ...movingHazards], rng);
    movingHazards.push({
      x: pt.x,
      y: pt.y,
      dx: i % 2 === 0 ? 1 : 0,
      dy: i % 2 === 0 ? 0 : 1,
    });
  }

  const food = spawnFreeCell(gridSize, [...snake, ...obstacles, ...movingHazards], rng);

  return {
    level: cfg.level,
    levelConfig: cfg,
    gridSize,
    snake,
    direction: 'RIGHT',
    queuedDirections: [],
    obstacles,
    movingHazards,
    food,
    bonusFood: null,
    score: 0,
    foodEaten: 0,
    bonusCollected: 0,
    coinsCollected: 0,
    comboCount: 0,
    ticksSinceEat: 0,
    slowTicksLeft: 0,
    hasShield: cfg.isBossOrSpecial,
    shieldUsed: false,
    wrapWalls,
    timeLeftSec: cfg.timeLimitSec,
    levelCleared: false,
    gameOver: false,
    tickMs: baseTickMs,
    baseTickMs,
    tickCount: 0,
  };
}

/**
 * Backward-compatible factory signature used by unit tests & quick free-play.
 */
export function createSnakeClassicState(
  gridSize: SnakeBoardSize = 20,
  wrapWalls = false,
  baseTickMs = 135
): SnakeClassicState {
  return createSnakeClassicLevelState(1, { gridSize, wrapWalls, baseTickMs });
}

export function queueSnakeDirection(state: SnakeClassicState, nextDir: Direction): SnakeClassicState {
  if (state.gameOver || state.levelCleared) return state;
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

function checkSnakeObjectiveComplete(s: SnakeClassicState): boolean {
  const cfg = s.levelConfig;
  switch (cfg.objectiveType) {
    case 'eat-food':
    case 'timed-eat':
    case 'boss-survival':
      return s.foodEaten >= cfg.targetFood;
    case 'target-score':
      return s.score >= cfg.targetScore;
    case 'bonus-hunt':
      return s.foodEaten >= cfg.targetFood && s.bonusCollected >= cfg.targetBonus;
    case 'combo-challenge':
      return s.foodEaten >= cfg.targetFood && s.score >= cfg.targetScore;
  }
}

export function stepSnakeClassic(state: SnakeClassicState): {
  nextState: SnakeClassicState;
  event: 'none' | 'eat' | 'bonus' | 'powerup' | 'shield-save' | 'clear' | 'crash';
} {
  if (state.gameOver || state.levelCleared) return { nextState: state, event: 'none' };

  const direction = state.queuedDirections[0] ?? state.direction;
  const remainingQueue = state.queuedDirections.slice(1);
  const head = state.snake[0];
  const tickCount = state.tickCount + 1;

  // Move moving hazards every 3 ticks so player can easily read and dodge them
  const movingHazards = state.movingHazards.map((h) => {
    if (tickCount % 3 !== 0) return h;
    const hx = h.x + h.dx;
    const hy = h.y + h.dy;
    const isBlocked = (tx: number, ty: number) =>
      tx <= 1 ||
      ty <= 1 ||
      tx >= state.gridSize - 2 ||
      ty >= state.gridSize - 2 ||
      state.obstacles.some((o) => o.x === tx && o.y === ty);
    if (isBlocked(hx, hy)) {
      const rx = h.x - h.dx;
      const ry = h.y - h.dy;
      if (isBlocked(rx, ry)) {
        return { x: h.x, y: h.y, dx: -h.dx, dy: -h.dy };
      }
      return { x: rx, y: ry, dx: -h.dx, dy: -h.dy };
    }
    return { ...h, x: hx, y: hy };
  });

  let nx = head.x;
  let ny = head.y;
  if (direction === 'UP') ny -= 1;
  else if (direction === 'DOWN') ny += 1;
  else if (direction === 'LEFT') nx -= 1;
  else if (direction === 'RIGHT') nx += 1;

  let hitWall = false;
  if (state.wrapWalls) {
    nx = (nx + state.gridSize) % state.gridSize;
    ny = (ny + state.gridSize) % state.gridSize;
  } else if (nx < 0 || ny < 0 || nx >= state.gridSize || ny >= state.gridSize) {
    hitWall = true;
  }

  const nextHead: GridPoint = { x: nx, y: ny };
  const willEatFood = !hitWall && nextHead.x === state.food.x && nextHead.y === state.food.y;
  const willEatBonus =
    !hitWall &&
    state.bonusFood !== null &&
    nextHead.x === state.bonusFood.x &&
    nextHead.y === state.bonusFood.y;

  const bodyToCheck = willEatFood ? state.snake : state.snake.slice(0, -1);
  const hitSelf = !hitWall && bodyToCheck.some((seg) => seg.x === nextHead.x && seg.y === nextHead.y);
  const hitObstacle =
    !hitWall &&
    (state.obstacles.some((o) => o.x === nextHead.x && o.y === nextHead.y) ||
      movingHazards.some((h) => h.x === nextHead.x && h.y === nextHead.y));

  if (hitWall || hitSelf || hitObstacle) {
    if (state.hasShield) {
      // Shield absorbs 1 fatal impact by choosing a verified safe perpendicular direction (handles corners cleanly)
      const candidates: Direction[] =
        direction === 'RIGHT' || direction === 'LEFT'
          ? ['DOWN', 'UP', direction === 'RIGHT' ? 'LEFT' : 'RIGHT']
          : ['RIGHT', 'LEFT', direction === 'DOWN' ? 'UP' : 'DOWN'];
      const isCellSafe = (dir: Direction): boolean => {
        let cx = head.x + (dir === 'RIGHT' ? 1 : dir === 'LEFT' ? -1 : 0);
        let cy = head.y + (dir === 'DOWN' ? 1 : dir === 'UP' ? -1 : 0);
        if (state.wrapWalls) {
          cx = (cx + state.gridSize) % state.gridSize;
          cy = (cy + state.gridSize) % state.gridSize;
        } else if (cx < 0 || cy < 0 || cx >= state.gridSize || cy >= state.gridSize) {
          return false;
        }
        if (state.obstacles.some((o) => o.x === cx && o.y === cy)) return false;
        if (movingHazards.some((h) => h.x === cx && h.y === cy)) return false;
        if (state.snake.slice(0, -1).some((seg) => seg.x === cx && seg.y === cy)) return false;
        return true;
      };
      const safeDir = candidates.find(isCellSafe) ?? candidates[0];
      return {
        nextState: {
          ...state,
          direction: safeDir,
          queuedDirections: [],
          hasShield: false,
          shieldUsed: true,
          movingHazards,
          tickCount,
        },
        event: 'shield-save',
      };
    }
    return {
      nextState: { ...state, direction, queuedDirections: remainingQueue, gameOver: true, movingHazards, tickCount },
      event: 'crash',
    };
  }

  const nextSnake = willEatFood ? [nextHead, ...state.snake] : [nextHead, ...state.snake.slice(0, -1)];
  let score = state.score;
  let foodEaten = state.foodEaten;
  let bonusCollected = state.bonusCollected;
  let coinsCollected = state.coinsCollected;
  let comboCount = state.ticksSinceEat <= 24 ? state.comboCount : 0;
  let ticksSinceEat = state.ticksSinceEat + 1;
  let slowTicksLeft = Math.max(0, state.slowTicksLeft - 1);
  let hasShield = state.hasShield;
  let food = state.food;
  let bonusFood = state.bonusFood ? { ...state.bonusFood, ttl: state.bonusFood.ttl - 1 } : null;
  if (bonusFood && bonusFood.ttl <= 0) bonusFood = null;

  let event: 'none' | 'eat' | 'bonus' | 'powerup' | 'shield-save' | 'clear' | 'crash' = 'none';
  const occupiedAll = [...nextSnake, ...state.obstacles, ...movingHazards];

  if (willEatFood) {
    comboCount = state.ticksSinceEat <= 24 ? Math.min(8, state.comboCount + 1) : 1;
    ticksSinceEat = 0;
    score += 10 + (comboCount > 1 ? (comboCount - 1) * 5 : 0);
    foodEaten += 1;
    event = 'eat';
    food = spawnFreeCell(state.gridSize, occupiedAll);

    const isBonusHunt = state.levelConfig.objectiveType === 'bonus-hunt';
    const spawnCadence = isBonusHunt ? 2 : 3;
    if (foodEaten % spawnCadence === 0 && !bonusFood) {
      const bCell = spawnFreeCell(state.gridSize, [...occupiedAll, food]);
      const needsBug = isBonusHunt && bonusCollected < state.levelConfig.targetBonus;
      const kinds: SnakePickupKind[] = ['bonus-bug', 'coin', 'slow-mo', 'shield'];
      const kind: SnakePickupKind = needsBug
        ? 'bonus-bug'
        : kinds[Math.floor(Math.random() * kinds.length)];
      bonusFood = { ...bCell, kind, ttl: Math.max(26, state.gridSize * 2) };
    }
  } else if (willEatBonus && state.bonusFood) {
    const kind = state.bonusFood.kind;
    if (kind === 'bonus-bug') {
      score += 50;
      bonusCollected += 1;
      event = 'bonus';
    } else if (kind === 'coin') {
      score += 25;
      coinsCollected += 2;
      event = 'bonus';
    } else if (kind === 'slow-mo') {
      score += 20;
      slowTicksLeft = 28;
      event = 'powerup';
    } else if (kind === 'shield') {
      score += 20;
      hasShield = true;
      event = 'powerup';
    }
    bonusFood = null;
  }

  const speedDrop = Math.min(35, foodEaten * 2);
  const slowAdd = slowTicksLeft > 0 ? 48 : 0;
  const tickMs = Math.max(54, Math.round(state.baseTickMs - speedDrop + slowAdd));

  const candidate: SnakeClassicState = {
    ...state,
    snake: nextSnake,
    direction,
    queuedDirections: remainingQueue,
    movingHazards,
    food,
    bonusFood,
    score,
    foodEaten,
    bonusCollected,
    coinsCollected,
    comboCount,
    ticksSinceEat,
    slowTicksLeft,
    hasShield,
    tickMs,
    tickCount,
  };

  if (checkSnakeObjectiveComplete(candidate)) {
    candidate.levelCleared = true;
    candidate.score += 100 + candidate.level * 5;
    return { nextState: candidate, event: 'clear' };
  }

  return { nextState: candidate, event };
}
