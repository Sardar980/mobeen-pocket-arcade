import { createSeededRng, getMazeEscapeLevel } from '../../data/levels';
import type { MazeEscapeLevelConfig } from '../../data/levels';
import type { Direction } from '../shared/GameControls';

export type MazeCell = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
// 0 = floor, 1 = wall, 2 = gold key, 3 = locked door, 4 = gem, 5 = exit portal, 6 = rhythmic laser trap, 7 = hidden treasure chest

export interface MazeDrone {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export interface MazeEscapeState {
  level: number;
  levelConfig: MazeEscapeLevelConfig;
  size: number;
  grid: MazeCell[][];
  playerX: number;
  playerY: number;
  exitX: number;
  exitY: number;
  hasKey: boolean;
  gemsCollected: number;
  totalGems: number;
  chestCollected: boolean;
  coinsCollected: number;
  trapsActive: boolean;
  lives: number;
  livesLost: number;
  timeLeft: number;
  score: number;
  drones: MazeDrone[];
  status: 'playing' | 'level-clear' | 'gameover';
}

function generateSeededMazeGrid(size: number, rng: () => number): MazeCell[][] {
  const grid: MazeCell[][] = Array.from({ length: size }, () => Array<MazeCell>(size).fill(1));
  const dirs = [
    [0, -2],
    [2, 0],
    [0, 2],
    [-2, 0],
  ];

  // Iterative seeded DFS prevents stack overflow on large mazes and ensures 100% deterministic layouts
  const stack: Array<[number, number]> = [[1, 1]];
  grid[1][1] = 0;

  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const unvisited: Array<[number, number, number, number]> = [];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1 && grid[ny][nx] === 1) {
        unvisited.push([nx, ny, cx + dx / 2, cy + dy / 2]);
      }
    }
    if (unvisited.length > 0) {
      const [nx, ny, mx, my] = unvisited[Math.floor(rng() * unvisited.length)];
      grid[my][mx] = 0;
      grid[ny][nx] = 0;
      stack.push([nx, ny]);
    } else {
      stack.pop();
    }
  }

  // Add seeded loop passages for tactical maneuvering around drones/traps
  const extraOpenings = Math.floor(size * 0.65);
  for (let i = 0; i < extraOpenings; i++) {
    const rx = 2 + Math.floor(rng() * (size - 4));
    const ry = 2 + Math.floor(rng() * (size - 4));
    if (grid[ry][rx] === 1) {
      const horizOpen = grid[ry][rx - 1] === 0 && grid[ry][rx + 1] === 0;
      const vertOpen = grid[ry - 1][rx] === 0 && grid[ry + 1][rx] === 0;
      if (horizOpen || vertOpen) grid[ry][rx] = 0;
    }
  }

  return grid;
}

export function bfsReachable(
  grid: MazeCell[][],
  sx: number,
  sy: number,
  blockedCells: Set<MazeCell>
): Map<string, number> {
  const dist = new Map<string, number>();
  const q: Array<[number, number]> = [[sx, sy]];
  dist.set(`${sx},${sy}`, 0);
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (q.length > 0) {
    const [x, y] = q.shift()!;
    const d = dist.get(`${x},${y}`) ?? 0;
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (
        ny >= 0 &&
        ny < grid.length &&
        nx >= 0 &&
        nx < grid.length &&
        !blockedCells.has(grid[ny][nx]) &&
        !dist.has(`${nx},${ny}`)
      ) {
        dist.set(`${nx},${ny}`, d + 1);
        q.push([nx, ny]);
      }
    }
  }
  return dist;
}

export function createMazeLevelState(level = 1, carryScore = 0): MazeEscapeState {
  const cfg = getMazeEscapeLevel(level);
  const rng = createSeededRng(cfg.seed);
  const size = cfg.size;
  const grid = generateSeededMazeGrid(size, rng);

  const exitX = size - 2;
  const exitY = size - 2;
  grid[exitY][exitX] = 5;

  // Guard exit with locked doors
  const neighborsOfExit: Array<[number, number]> = [
    [exitX - 1, exitY],
    [exitX, exitY - 1],
  ].filter(([x, y]) => grid[y][x] === 0) as Array<[number, number]>;
  for (const [dx, dy] of neighborsOfExit) {
    grid[dy][dx] = 3;
  }

  // BFS without crossing locked doors/walls to guarantee Key, Gems, Chest are 100% reachable
  const distPreDoor = bfsReachable(grid, 1, 1, new Set<MazeCell>([1, 3, 5]));
  const reachable = Array.from(distPreDoor.entries())
    .map(([key, d]) => {
      const [x, y] = key.split(',').map(Number);
      return { x, y, d };
    })
    .filter((c) => !(c.x === 1 && c.y === 1))
    .sort((a, b) => b.d - a.d);

  // Place Gold Key in upper-distance reachable corridor
  const keyCell = reachable[Math.min(reachable.length - 1, Math.floor(reachable.length * 0.14))];
  if (keyCell) grid[keyCell.y][keyCell.x] = 2;

  // Place Hidden Treasure Chest
  if (cfg.hasTreasureChest) {
    const chestCell = reachable.find((c) => grid[c.y][c.x] === 0 && c.d >= 4);
    if (chestCell) grid[chestCell.y][chestCell.x] = 7;
  }

  // Deterministic Fisher-Yates shuffle helper
  const shuffle = <T,>(arr: T[]): T[] => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };

  // Place Collectible Gems
  const openForGems = shuffle(reachable.filter((c) => grid[c.y][c.x] === 0 && c.d >= 2));
  let placedGems = 0;
  for (const cell of openForGems) {
    if (placedGems >= cfg.gemCount) break;
    grid[cell.y][cell.x] = 4;
    placedGems++;
  }

  // Place Rhythmic Floor Laser Traps on open cells (away from spawn)
  const openForTraps = shuffle(reachable.filter((c) => grid[c.y][c.x] === 0 && c.d >= 4));
  for (let i = 0; i < Math.min(cfg.trapCount, openForTraps.length); i++) {
    const t = openForTraps[i];
    grid[t.y][t.x] = 6;
  }

  // Place Patrol Drones away from start
  const droneCandidates = shuffle(reachable.filter((c) => grid[c.y][c.x] === 0 && c.d >= 5));
  const drones: MazeDrone[] = [];
  for (let i = 0; i < Math.min(cfg.droneCount, droneCandidates.length); i++) {
    const c = droneCandidates[i];
    drones.push({ x: c.x, y: c.y, dx: i % 2 === 0 ? 1 : 0, dy: i % 2 === 0 ? 0 : 1 });
  }

  return {
    level: cfg.level,
    levelConfig: cfg,
    size,
    grid,
    playerX: 1,
    playerY: 1,
    exitX,
    exitY,
    hasKey: false,
    gemsCollected: 0,
    totalGems: placedGems,
    chestCollected: false,
    coinsCollected: 0,
    trapsActive: false,
    lives: 3,
    livesLost: 0,
    timeLeft: cfg.timeLimitSec,
    score: carryScore,
    drones,
    status: 'playing',
  };
}

function applyMazeDamage(state: MazeEscapeState): { event: 'hit' } {
  state.lives -= 1;
  state.livesLost += 1;
  state.playerX = 1;
  state.playerY = 1;
  if (state.lives <= 0) {
    state.lives = 0;
    state.status = 'gameover';
  }
  return { event: 'hit' };
}

export function moveMazePlayer(
  state: MazeEscapeState,
  dir: Direction
): { event: 'none' | 'key' | 'unlock' | 'gem' | 'chest' | 'locked-gems' | 'hit' | 'clear' } {
  if (state.status !== 'playing') return { event: 'none' };

  let nx = state.playerX;
  let ny = state.playerY;
  if (dir === 'UP') ny -= 1;
  else if (dir === 'DOWN') ny += 1;
  else if (dir === 'LEFT') nx -= 1;
  else if (dir === 'RIGHT') nx += 1;

  if (nx < 0 || ny < 0 || nx >= state.size || ny >= state.size) return { event: 'none' };
  const cell = state.grid[ny][nx];
  if (cell === 1) return { event: 'none' };

  if (cell === 3) {
    if (!state.hasKey) return { event: 'none' };
    if (state.levelConfig.requireAllGems && state.gemsCollected < state.totalGems) {
      return { event: 'locked-gems' };
    }
    state.grid[ny][nx] = 0;
    state.playerX = nx;
    state.playerY = ny;
    state.score += 80;
    return { event: 'unlock' };
  }

  state.playerX = nx;
  state.playerY = ny;

  if (cell === 2) {
    state.hasKey = true;
    state.grid[ny][nx] = 0;
    state.score += 100;
    return { event: 'key' };
  }

  if (cell === 4) {
    state.gemsCollected += 1;
    state.grid[ny][nx] = 0;
    state.score += 55;
    return { event: 'gem' };
  }

  if (cell === 7) {
    state.chestCollected = true;
    state.coinsCollected += 5;
    state.grid[ny][nx] = 0;
    state.score += 200;
    return { event: 'chest' };
  }

  if (cell === 6 && state.trapsActive) {
    return applyMazeDamage(state);
  }

  if (cell === 5) {
    const timeBonus = Math.round(state.timeLeft * 10);
    const flawlessBonus = state.livesLost === 0 ? 150 : 0;
    state.score += 200 + state.level * 12 + timeBonus + flawlessBonus;
    state.status = 'level-clear';
    return { event: 'clear' };
  }

  if (state.drones.some((d) => d.x === state.playerX && d.y === state.playerY)) {
    return applyMazeDamage(state);
  }

  return { event: 'none' };
}

export function stepMazeDrones(state: MazeEscapeState): { hitPlayer: boolean } {
  if (state.status !== 'playing') return { hitPlayer: false };
  let hitPlayer = false;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  for (const d of state.drones) {
    const tx = d.x + d.dx;
    const ty = d.y + d.dy;
    const canContinue =
      tx > 0 &&
      ty > 0 &&
      tx < state.size - 1 &&
      ty < state.size - 1 &&
      state.grid[ty][tx] !== 1 &&
      state.grid[ty][tx] !== 3 &&
      state.grid[ty][tx] !== 5;

    if (canContinue) {
      d.x = tx;
      d.y = ty;
    } else {
      const valid = dirs.filter(([dx, dy]) => {
        const nx = d.x + dx;
        const ny = d.y + dy;
        return (
          nx > 0 &&
          ny > 0 &&
          nx < state.size - 1 &&
          ny < state.size - 1 &&
          state.grid[ny][nx] !== 1 &&
          state.grid[ny][nx] !== 3 &&
          state.grid[ny][nx] !== 5
        );
      });
      if (valid.length > 0) {
        const [ndx, ndy] = valid[Math.floor(Math.random() * valid.length)];
        d.dx = ndx;
        d.dy = ndy;
        d.x += ndx;
        d.y += ndy;
      }
    }

    if (d.x === state.playerX && d.y === state.playerY) {
      applyMazeDamage(state);
      hitPlayer = true;
    }
  }

  return { hitPlayer };
}
