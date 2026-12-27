import { createSeededRng, getSnakeNeonLevel } from '../../data/levels';
import type { NeonArenaPattern, SnakeNeonLevelConfig } from '../../data/levels';
import type { Direction } from '../shared/GameControls';
import { isOppositeDirection } from '../snake-classic/engine';
import type { GridPoint } from '../snake-classic/engine';

export type NeonArenaId = NeonArenaPattern;
export type NeonDifficulty = 'chill' | 'turbo' | 'hyper';
export type SpecialFoodKind = 'mega-gold' | 'speed-surge' | 'shrink-pulse' | 'slow-mo' | 'shield' | 'coin';

export interface SpecialFood extends GridPoint {
  kind: SpecialFoodKind;
  ttl: number;
}

export interface NeonMovingLaser {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export interface SnakeNeonState {
  level: number;
  levelConfig: SnakeNeonLevelConfig;
  gridSize: number;
  arena: NeonArenaId;
  difficulty: NeonDifficulty;
  obstacles: GridPoint[];
  movingLasers: NeonMovingLaser[];
  snake: GridPoint[];
  direction: Direction;
  queued: Direction[];
  food: GridPoint;
  specialFood: SpecialFood | null;
  score: number;
  multiplier: number;
  surgeTicksLeft: number;
  slowTicksLeft: number;
  hasShield: boolean;
  shieldUsed: boolean;
  foodEaten: number;
  specialsCollected: number;
  coinsCollected: number;
  timeLeftSec: number | null;
  tickMs: number;
  tickCount: number;
  levelCleared: boolean;
  gameOver: boolean;
}

export function buildNeonObstacles(arena: NeonArenaId, gridSize: number): GridPoint[] {
  const obs: GridPoint[] = [];
  const mid = Math.floor(gridSize / 2);

  if (arena === 'cyber-grid') return obs;

  if (arena === 'twin-gates') {
    const leftX = Math.floor(gridSize * 0.28);
    const rightX = Math.floor(gridSize * 0.72);
    for (let y = 4; y < gridSize - 4; y++) {
      if (Math.abs(y - mid) <= 1) continue;
      obs.push({ x: leftX, y }, { x: rightX, y });
    }
  } else if (arena === 'prism-fortress') {
    for (let i = 3; i <= 6; i++) {
      obs.push({ x: i, y: 3 }, { x: 3, y: i });
      obs.push({ x: gridSize - 1 - i, y: 3 }, { x: gridSize - 4, y: i });
      obs.push({ x: i, y: gridSize - 4 }, { x: 3, y: gridSize - 1 - i });
      obs.push({ x: gridSize - 1 - i, y: gridSize - 4 }, { x: gridSize - 4, y: gridSize - 1 - i });
    }
    obs.push({ x: mid, y: 4 }, { x: mid, y: gridSize - 5 });
  } else if (arena === 'crossfire') {
    for (let i = 3; i < gridSize - 3; i++) {
      if (Math.abs(i - mid) <= 2) continue;
      obs.push({ x: mid, y: i });
      obs.push({ x: i, y: mid });
    }
  } else if (arena === 'laser-corridor') {
    for (let x = 4; x < gridSize - 4; x++) {
      if (x % 5 === 0) continue;
      obs.push({ x, y: 5 }, { x, y: gridSize - 6 });
    }
  } else if (arena === 'reactor-ring') {
    const r = 6;
    for (let y = mid - r; y <= mid + r; y++) {
      for (let x = mid - r; x <= mid + r; x++) {
        const onRing = x === mid - r || x === mid + r || y === mid - r || y === mid + r;
        const isDoor = Math.abs(x - mid) <= 1 || Math.abs(y - mid) <= 1;
        if (onRing && !isDoor) obs.push({ x, y });
      }
    }
  }

  return obs;
}

function findFreeNeonCell(gridSize: number, blocked: GridPoint[], rng = Math.random): GridPoint {
  const set = new Set(blocked.map((p) => `${p.x},${p.y}`));
  const open: GridPoint[] = [];
  for (let y = 1; y < gridSize - 1; y++) {
    for (let x = 1; x < gridSize - 1; x++) {
      if (!set.has(`${x},${y}`)) open.push({ x, y });
    }
  }
  if (open.length === 0) return { x: 1, y: 1 };
  return open[Math.floor(rng() * open.length)];
}

export function getDifficultyBaseTick(diff: NeonDifficulty): number {
  if (diff === 'chill') return 130;
  if (diff === 'hyper') return 74;
  return 100;
}

export function createSnakeNeonLevelState(level = 1): SnakeNeonState {
  const cfg = getSnakeNeonLevel(level);
  const rng = createSeededRng(cfg.seed);
  const gridSize = cfg.gridSize;
  const obstacles = buildNeonObstacles(cfg.arenaPattern, gridSize);
  const mid = Math.floor(gridSize / 2);
  const snake: GridPoint[] = [
    { x: mid, y: mid },
    { x: mid - 1, y: mid },
    { x: mid - 2, y: mid },
    { x: mid - 3, y: mid },
  ];

  // Clear obstacles overlapping spawn corridor
  const cleanObstacles = obstacles.filter(
    (o) => !(Math.abs(o.y - mid) <= 1 && o.x >= mid - 5 && o.x <= mid + 4)
  );

  const movingLasers: NeonMovingLaser[] = [];
  for (let i = 0; i < cfg.movingLasers; i++) {
    const pt = findFreeNeonCell(
      gridSize,
      [
        ...cleanObstacles,
        ...snake,
        { x: mid + 1, y: mid },
        { x: mid + 2, y: mid },
        ...movingLasers,
      ],
      rng
    );
    movingLasers.push({ x: pt.x, y: pt.y, dx: i % 2 === 0 ? 1 : 0, dy: i % 2 === 0 ? 0 : 1 });
  }

  const food = findFreeNeonCell(gridSize, [...cleanObstacles, ...snake, ...movingLasers], rng);
  return {
    level: cfg.level,
    levelConfig: cfg,
    gridSize,
    arena: cfg.arenaPattern,
    difficulty: cfg.isBossOrSpecial ? 'hyper' : cfg.level > 50 ? 'turbo' : 'chill',
    obstacles: cleanObstacles,
    movingLasers,
    snake,
    direction: 'RIGHT',
    queued: [],
    food,
    specialFood: null,
    score: 0,
    multiplier: 1,
    surgeTicksLeft: 0,
    slowTicksLeft: 0,
    hasShield: cfg.isBossOrSpecial,
    shieldUsed: false,
    foodEaten: 0,
    specialsCollected: 0,
    coinsCollected: 0,
    timeLeftSec: cfg.timeLimitSec,
    tickMs: cfg.baseTickMs,
    tickCount: 0,
    levelCleared: false,
    gameOver: false,
  };
}

/**
 * Backward-compatible factory signature for existing unit tests.
 */
export function createSnakeNeonState(
  arena: NeonArenaId = 'twin-gates',
  difficulty: NeonDifficulty = 'turbo'
): SnakeNeonState {
  const s = createSnakeNeonLevelState(1);
  const obstacles = buildNeonObstacles(arena, s.gridSize);
  return {
    ...s,
    arena,
    difficulty,
    obstacles,
    tickMs: getDifficultyBaseTick(difficulty),
    food: findFreeNeonCell(s.gridSize, [...obstacles, ...s.snake]),
  };
}

export function queueNeonDirection(state: SnakeNeonState, dir: Direction): SnakeNeonState {
  if (state.gameOver || state.levelCleared) return state;
  const last = state.queued[state.queued.length - 1] ?? state.direction;
  if (dir === last || isOppositeDirection(last, dir)) return state;
  return { ...state, queued: [...state.queued.slice(-1), dir] };
}

function checkNeonObjective(s: SnakeNeonState): boolean {
  const cfg = s.levelConfig;
  if (s.foodEaten < cfg.targetOrbs) return false;
  if (cfg.targetSpecials > 0 && s.specialsCollected < cfg.targetSpecials) return false;
  if (!cfg.isBossOrSpecial && cfg.timeLimitSec === null && cfg.targetSpecials === 0) {
    return s.score >= cfg.targetScore;
  }
  return true;
}

export function stepSnakeNeon(state: SnakeNeonState): {
  nextState: SnakeNeonState;
  event: 'none' | 'eat' | 'special' | 'shield-save' | 'clear' | 'crash';
} {
  if (state.gameOver || state.levelCleared) return { nextState: state, event: 'none' };

  const direction = state.queued[0] ?? state.direction;
  const queued = state.queued.slice(1);
  const head = state.snake[0];
  const tickCount = state.tickCount + 1;

  const movingLasers = state.movingLasers.map((l) => {
    if (tickCount % 3 !== 0) return l;
    const isBlocked = (tx: number, ty: number) =>
      tx <= 1 ||
      ty <= 1 ||
      tx >= state.gridSize - 2 ||
      ty >= state.gridSize - 2 ||
      state.obstacles.some((o) => o.x === tx && o.y === ty);
    const lx = l.x + l.dx;
    const ly = l.y + l.dy;
    if (isBlocked(lx, ly)) {
      const rx = l.x - l.dx;
      const ry = l.y - l.dy;
      if (isBlocked(rx, ry)) return { x: l.x, y: l.y, dx: -l.dx, dy: -l.dy };
      return { x: rx, y: ry, dx: -l.dx, dy: -l.dy };
    }
    return { ...l, x: lx, y: ly };
  });

  let nx = head.x;
  let ny = head.y;
  if (direction === 'UP') ny -= 1;
  else if (direction === 'DOWN') ny += 1;
  else if (direction === 'LEFT') nx -= 1;
  else if (direction === 'RIGHT') nx += 1;

  let hitWall = false;
  if (state.arena === 'cyber-grid') {
    nx = (nx + state.gridSize) % state.gridSize;
    ny = (ny + state.gridSize) % state.gridSize;
  } else if (nx < 0 || ny < 0 || nx >= state.gridSize || ny >= state.gridSize) {
    hitWall = true;
  }

  const nextHead = { x: nx, y: ny };
  const hitObstacle =
    !hitWall &&
    (state.obstacles.some((o) => o.x === nx && o.y === ny) ||
      movingLasers.some((l) => l.x === nx && l.y === ny));
  const willEatFood = !hitWall && nx === state.food.x && ny === state.food.y;
  const willEatSpecial =
    !hitWall && state.specialFood !== null && nx === state.specialFood.x && ny === state.specialFood.y;

  const checkBody = willEatFood ? state.snake : state.snake.slice(0, -1);
  const hitSelf = !hitWall && checkBody.some((s) => s.x === nx && s.y === ny);

  if (hitWall || hitObstacle || hitSelf) {
    if (state.hasShield) {
      const candidates: Direction[] =
        direction === 'RIGHT' || direction === 'LEFT'
          ? ['DOWN', 'UP', direction === 'RIGHT' ? 'LEFT' : 'RIGHT']
          : ['RIGHT', 'LEFT', direction === 'DOWN' ? 'UP' : 'DOWN'];
      const isCellSafe = (dir: Direction): boolean => {
        let cx = head.x + (dir === 'RIGHT' ? 1 : dir === 'LEFT' ? -1 : 0);
        let cy = head.y + (dir === 'DOWN' ? 1 : dir === 'UP' ? -1 : 0);
        if (state.arena === 'cyber-grid') {
          cx = (cx + state.gridSize) % state.gridSize;
          cy = (cy + state.gridSize) % state.gridSize;
        } else if (cx < 0 || cy < 0 || cx >= state.gridSize || cy >= state.gridSize) {
          return false;
        }
        if (state.obstacles.some((o) => o.x === cx && o.y === cy)) return false;
        if (movingLasers.some((l) => l.x === cx && l.y === cy)) return false;
        if (state.snake.slice(0, -1).some((s) => s.x === cx && s.y === cy)) return false;
        return true;
      };
      const safeDir = candidates.find(isCellSafe) ?? candidates[0];
      return {
        nextState: {
          ...state,
          direction: safeDir,
          queued: [],
          hasShield: false,
          shieldUsed: true,
          movingLasers,
          tickCount,
        },
        event: 'shield-save',
      };
    }
    return { nextState: { ...state, direction, queued, movingLasers, tickCount, gameOver: true }, event: 'crash' };
  }

  let nextSnake = willEatFood ? [nextHead, ...state.snake] : [nextHead, ...state.snake.slice(0, -1)];
  let score = state.score;
  let foodEaten = state.foodEaten;
  let specialsCollected = state.specialsCollected;
  let coinsCollected = state.coinsCollected;
  let food = state.food;
  let specialFood = state.specialFood ? { ...state.specialFood, ttl: state.specialFood.ttl - 1 } : null;
  if (specialFood && specialFood.ttl <= 0) specialFood = null;

  let surgeTicksLeft = Math.max(0, state.surgeTicksLeft - 1);
  let slowTicksLeft = Math.max(0, state.slowTicksLeft - 1);
  let hasShield = state.hasShield;
  let multiplier = surgeTicksLeft > 0 ? 2 : 1;
  let event: 'none' | 'eat' | 'special' | 'shield-save' | 'clear' | 'crash' = 'none';

  const diffBonus = state.difficulty === 'hyper' ? 2 : state.difficulty === 'turbo' ? 1.5 : 1;
  const blocked = [...state.obstacles, ...movingLasers, ...nextSnake];

  if (willEatFood) {
    score += Math.round(18 * multiplier * diffBonus);
    foodEaten += 1;
    event = 'eat';
    food = findFreeNeonCell(state.gridSize, blocked);

    if (foodEaten % 2 === 0 && !specialFood) {
      const kinds: SpecialFoodKind[] = ['mega-gold', 'speed-surge', 'shrink-pulse', 'slow-mo', 'shield', 'coin'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const cell = findFreeNeonCell(state.gridSize, [...blocked, food]);
      specialFood = { ...cell, kind, ttl: 48 };
    }
  } else if (willEatSpecial && state.specialFood) {
    event = 'special';
    specialsCollected += 1;
    if (state.specialFood.kind === 'mega-gold') {
      score += Math.round(55 * multiplier * diffBonus);
    } else if (state.specialFood.kind === 'speed-surge') {
      score += Math.round(35 * diffBonus);
      surgeTicksLeft = 45;
      multiplier = 2;
    } else if (state.specialFood.kind === 'shrink-pulse') {
      score += Math.round(40 * multiplier * diffBonus);
      if (nextSnake.length > 4) {
        nextSnake = nextSnake.slice(0, Math.max(4, nextSnake.length - 3));
      }
    } else if (state.specialFood.kind === 'slow-mo') {
      score += 30;
      slowTicksLeft = 32;
    } else if (state.specialFood.kind === 'shield') {
      score += 30;
      hasShield = true;
    } else if (state.specialFood.kind === 'coin') {
      score += 35;
      coinsCollected += 2;
    }
    specialFood = null;
  }

  const speedAdjust = (surgeTicksLeft > 0 ? -14 : 0) + (slowTicksLeft > 0 ? 44 : 0);
  const tickMs = Math.max(48, Math.round(state.levelConfig.baseTickMs - foodEaten * 1.3 + speedAdjust));

  const candidate: SnakeNeonState = {
    ...state,
    snake: nextSnake,
    direction,
    queued,
    movingLasers,
    food,
    specialFood,
    score,
    multiplier,
    surgeTicksLeft,
    slowTicksLeft,
    hasShield,
    foodEaten,
    specialsCollected,
    coinsCollected,
    tickMs,
    tickCount,
  };

  if (checkNeonObjective(candidate)) {
    candidate.levelCleared = true;
    candidate.score += 150 + candidate.level * 8;
    return { nextState: candidate, event: 'clear' };
  }

  return { nextState: candidate, event };
}
