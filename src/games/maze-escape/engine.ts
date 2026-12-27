import type { Direction } from '../shared/GameControls';

export type MazeCell = 0 | 1 | 2 | 3 | 4 | 5;
// 0 = floor, 1 = wall, 2 = gold key, 3 = locked door, 4 = gem, 5 = exit portal

export interface MazeDrone {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export interface MazeEscapeState {
  level: number;
  size: number;
  grid: MazeCell[][];
  playerX: number;
  playerY: number;
  exitX: number;
  exitY: number;
  hasKey: boolean;
  gemsCollected: number;
  totalGems: number;
  lives: number;
  livesLost: number;
  timeLeft: number;
  score: number;
  drones: MazeDrone[];
  status: 'playing' | 'level-clear' | 'gameover';
}

function generateSolvableMazeGrid(size: number): MazeCell[][] {
  const grid: MazeCell[][] = Array.from({ length: size }, () => Array<MazeCell>(size).fill(1));

  const dirs = [
    [0, -2],
    [2, 0],
    [0, 2],
    [-2, 0],
  ];

  const carve = (cx: number, cy: number) => {
    grid[cy][cx] = 0;
    const shuffled = [...dirs].sort(() => Math.random() - 0.5);
    for (const [dx, dy] of shuffled) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1 && grid[ny][nx] === 1) {
        grid[cy + dy / 2][cx + dx / 2] = 0;
        carve(nx, ny);
      }
    }
  };

  carve(1, 1);

  // Add a few extra passages so navigation feels fun and tactical rather than purely linear
  const extraOpenings = Math.floor(size * 0.7);
  for (let i = 0; i < extraOpenings; i++) {
    const rx = 2 + Math.floor(Math.random() * (size - 4));
    const ry = 2 + Math.floor(Math.random() * (size - 4));
    if (grid[ry][rx] === 1) {
      const horizOpen = grid[ry][rx - 1] === 0 && grid[ry][rx + 1] === 0;
      const vertOpen = grid[ry - 1][rx] === 0 && grid[ry + 1][rx] === 0;
      if (horizOpen || vertOpen) grid[ry][rx] = 0;
    }
  }

  return grid;
}

function bfsDistances(grid: MazeCell[][], sx: number, sy: number): Map<string, number> {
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
        grid[ny][nx] !== 1 &&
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
  const size = Math.min(21, 11 + Math.floor((level - 1) / 1) * 2); // 11, 13, 15, 17, 19, 21
  const grid = generateSolvableMazeGrid(size);

  const exitX = size - 2;
  const exitY = size - 2;
  grid[exitY][exitX] = 5;

  // Place locked door right next to exit if possible, ensuring key is reachable WITHOUT crossing exit
  const neighborsOfExit: Array<[number, number]> = [
    [exitX - 1, exitY],
    [exitX, exitY - 1],
  ].filter(([x, y]) => grid[y][x] === 0) as Array<[number, number]>;

  if (neighborsOfExit.length === 1) {
    const [dx, dy] = neighborsOfExit[0];
    grid[dy][dx] = 3; // Locked door directly guards exit
  } else {
    // Guard exit with locked door on both approaches or directly on exit tile (handled by hasKey check)
    for (const [dx, dy] of neighborsOfExit) {
      grid[dy][dx] = 3;
    }
  }

  // BFS without crossing locked doors to place Gold Key on a guaranteed reachable cell far from start
  const distFromStart = new Map<string, number>();
  const q: Array<[number, number]> = [[1, 1]];
  distFromStart.set('1,1', 0);
  while (q.length > 0) {
    const [cx, cy] = q.shift()!;
    const d = distFromStart.get(`${cx},${cy}`) ?? 0;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (
        ny >= 0 &&
        ny < size &&
        nx >= 0 &&
        nx < size &&
        grid[ny][nx] === 0 &&
        !distFromStart.has(`${nx},${ny}`)
      ) {
        distFromStart.set(`${nx},${ny}`, d + 1);
        q.push([nx, ny]);
      }
    }
  }

  const reachableCells = Array.from(distFromStart.entries())
    .map(([key, d]) => {
      const [x, y] = key.split(',').map(Number);
      return { x, y, d };
    })
    .filter((c) => !(c.x === 1 && c.y === 1))
    .sort((a, b) => b.d - a.d);

  // Place Gold Key in upper half of farthest reachable cells
  const keyCandidate = reachableCells[Math.min(reachableCells.length - 1, Math.floor(reachableCells.length * 0.15))];
  if (keyCandidate) {
    grid[keyCandidate.y][keyCandidate.x] = 2;
  }

  // Place Collectible Gems
  const gemCount = Math.min(8, 3 + level);
  const openForGems = reachableCells
    .filter((c) => grid[c.y][c.x] === 0 && c.d > 2)
    .sort(() => Math.random() - 0.5);
  let placedGems = 0;
  for (const cell of openForGems) {
    if (placedGems >= gemCount) break;
    grid[cell.y][cell.x] = 4;
    placedGems++;
  }

  // Spawn Patrol Drones away from start
  const allDist = bfsDistances(grid, 1, 1);
  const droneCount = Math.min(4, Math.floor((level + 1) / 2));
  const droneCandidates = Array.from(allDist.entries())
    .map(([key, d]) => {
      const [x, y] = key.split(',').map(Number);
      return { x, y, d };
    })
    .filter((c) => c.d >= 6 && grid[c.y][c.x] === 0)
    .sort(() => Math.random() - 0.5);

  const drones: MazeDrone[] = [];
  for (let i = 0; i < Math.min(droneCount, droneCandidates.length); i++) {
    const c = droneCandidates[i];
    drones.push({ x: c.x, y: c.y, dx: i % 2 === 0 ? 1 : 0, dy: i % 2 === 0 ? 0 : 1 });
  }

  return {
    level,
    size,
    grid,
    playerX: 1,
    playerY: 1,
    exitX,
    exitY,
    hasKey: false,
    gemsCollected: 0,
    totalGems: placedGems,
    lives: 3,
    livesLost: 0,
    timeLeft: 45 + level * 15,
    score: carryScore,
    drones,
    status: 'playing',
  };
}

export function moveMazePlayer(
  state: MazeEscapeState,
  dir: Direction
): { event: 'none' | 'key' | 'unlock' | 'gem' | 'hit' | 'clear' } {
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
    if (!state.hasKey) return { event: 'none' }; // Locked door requires Gold Key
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
    state.score += 50;
    return { event: 'gem' };
  }

  if (cell === 5) {
    const timeBonus = Math.round(state.timeLeft * 10);
    const flawlessBonus = state.livesLost === 0 ? 150 : 0;
    state.score += 200 * state.level + timeBonus + flawlessBonus;
    state.status = 'level-clear';
    return { event: 'clear' };
  }

  // Check collision with drone
  if (state.drones.some((d) => d.x === state.playerX && d.y === state.playerY)) {
    return applyMazeDamage(state);
  }

  return { event: 'none' };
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
