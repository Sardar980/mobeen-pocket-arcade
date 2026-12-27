import { createSeededRng, getBrickBreakerLevel } from '../../data/levels';
import type { BrickBreakerLevelConfig } from '../../data/levels';

export interface Brick {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  vx: number;
  kind: 'normal' | 'armored' | 'tnt' | 'steel' | 'gold-target' | 'bonus-coin';
  color: string;
}

export interface BrickBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  stuckToPaddle: boolean;
}

export interface BrickLaser {
  x: number;
  y: number;
  vy: number;
}

export interface BrickPowerUp {
  x: number;
  y: number;
  vy: number;
  kind: 'wide' | 'multiball' | 'slow' | 'speed' | 'laser' | 'life';
}

export interface BrickParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export interface BrickBreakerState {
  level: number;
  levelConfig: BrickBreakerLevelConfig;
  width: number;
  height: number;
  paddleX: number;
  paddleW: number;
  basePaddleW: number;
  paddleH: number;
  wideTicks: number;
  slowTicks: number;
  speedTicks: number;
  laserTicks: number;
  laserCooldown: number;
  balls: BrickBall[];
  lasers: BrickLaser[];
  bricks: Brick[];
  powerUps: BrickPowerUp[];
  particles: BrickParticle[];
  stage: number;
  stagesCleared: number;
  lives: number;
  initialLives: number;
  timeLeftSec: number | null;
  score: number;
  combo: number;
  bricksBroken: number;
  coinsCollected: number;
  gameOver: boolean;
  victory: boolean;
}

const ROW_COLORS = ['#ff3e8a', '#ffd166', '#00f5d4', '#a855f7', '#00e676', '#38bdf8'];

export function buildBrickStage(level: number, width: number): Brick[] {
  const cfg = getBrickBreakerLevel(level);
  const rng = createSeededRng(cfg.seed);
  const cols = 8;
  const rows = Math.min(7, 4 + Math.floor(level / 22) + (cfg.isBossOrSpecial ? 1 : 0));
  const padX = 14;
  const gap = 5;
  const brickW = (width - padX * 2 - gap * (cols - 1)) / cols;
  const brickH = 19;
  const bricks: Brick[] = [];
  let id = 1;
  const form = cfg.formationIndex;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // 12 genuinely distinct geometric formations
      if (form === 1 && (c === 3 || c === 4) && r >= 1 && r <= rows - 2) continue; // Twin Towers
      if (form === 2 && Math.abs(c - 3.5) + Math.abs(r - (rows - 1) / 2) > 4.2) continue; // Diamond
      if (form === 3 && (r + c) % 2 === 1 && r > 0) continue; // Checker Fortress
      if (form === 4 && c < r && c < 3) continue; // Descending Cascade
      if (form === 5 && Math.abs(c - 3.5) < 1.5 && r === 2) continue; // Core Gate
      if (form === 6 && (r === 1 || r === 3) && (c === 0 || c === 7)) continue; // Wing Cut
      if (form === 7 && r > 0 && r < rows - 1 && c > 1 && c < 6 && (r + c) % 3 === 0) continue; // Hollow Ring
      if (form === 8 && c % 3 === 1 && r === rows - 1) continue; // Battlements
      if (form === 9 && Math.abs(c - 3.5) > 2.6 && r === 0) continue; // Pyramid Crown
      if (form === 10 && r === 2 && (c === 1 || c === 6)) continue; // Split Shield
      if (form === 11 && rng() < 0.16 && !cfg.isBossOrSpecial) continue; // Seeded Mosaic

      let kind: Brick['kind'] = 'normal';
      let hp = 1;
      let color = ROW_COLORS[(r + Math.floor(level / 5)) % ROW_COLORS.length];
      let vx = 0;

      if (cfg.objectiveType === 'target-gold' && r === 0 && (c === 1 || c === 3 || c === 4 || c === 6)) {
        kind = 'gold-target';
        hp = level > 40 ? 2 : 1;
        color = '#ffd166';
      } else if (cfg.isBossOrSpecial && r === 0) {
        kind = 'armored';
        hp = Math.min(4, 2 + Math.floor(level / 30));
        color = '#cbd5e1';
      } else if (r === 0 && level >= 4 && (c % 2 === 0 || level >= 35)) {
        kind = 'armored';
        hp = level >= 60 ? 3 : 2;
        color = '#94a3b8';
      } else if ((r === 2 && (c === 2 || c === 5)) || (cfg.isBossOrSpecial && r === 3 && c === 3)) {
        kind = 'tnt';
        hp = 1;
        color = '#fb7185';
      } else if (cfg.hasSteelBumpers && r === rows - 1 && (c === 1 || c === 6)) {
        kind = 'steel';
        hp = 999;
        color = '#475569';
      } else if (rng() < 0.1) {
        kind = 'bonus-coin';
        hp = 1;
        color = '#f59e0b';
      }

      if (cfg.hasMovingBricks && r === rows - 1 && kind !== 'steel') {
        vx = (c % 2 === 0 ? 1 : -1) * Math.min(1.6, 0.7 + level * 0.008);
      }

      bricks.push({
        id: id++,
        x: padX + c * (brickW + gap),
        y: 52 + r * (brickH + gap),
        w: brickW,
        h: brickH,
        hp,
        maxHp: hp,
        vx,
        kind,
        color,
      });
    }
  }

  // Guarantee at least one gold target exists on target-gold stages
  if (cfg.objectiveType === 'target-gold' && !bricks.some((b) => b.kind === 'gold-target') && bricks.length > 0) {
    bricks[0].kind = 'gold-target';
    bricks[0].color = '#ffd166';
  }

  return bricks;
}

export function createBrickBreakerState(width = 440, height = 520, level = 1): BrickBreakerState {
  const cfg = getBrickBreakerLevel(level);
  const paddleW = 90;
  return {
    level: cfg.level,
    levelConfig: cfg,
    width,
    height,
    paddleX: width / 2,
    paddleW,
    basePaddleW: paddleW,
    paddleH: 13,
    wideTicks: 0,
    slowTicks: 0,
    speedTicks: 0,
    laserTicks: 0,
    laserCooldown: 0,
    balls: [
      {
        x: width / 2,
        y: height - 46,
        vx: 3.2,
        vy: -cfg.ballBaseSpeed,
        r: 7,
        stuckToPaddle: true,
      },
    ],
    lasers: [],
    bricks: buildBrickStage(cfg.level, width),
    powerUps: [],
    particles: [],
    stage: cfg.level,
    stagesCleared: 0,
    lives: cfg.lives,
    initialLives: cfg.lives,
    timeLeftSec: cfg.timeLimitSec,
    score: 0,
    combo: 0,
    bricksBroken: 0,
    coinsCollected: 0,
    gameOver: false,
    victory: false,
  };
}

export function launchStuckBalls(state: BrickBreakerState): void {
  for (const b of state.balls) {
    if (b.stuckToPaddle) {
      b.stuckToPaddle = false;
      const angle = (Math.random() - 0.5) * 0.65;
      const speed = state.levelConfig.ballBaseSpeed;
      b.vx = Math.sin(angle) * speed;
      b.vy = -Math.max(2.5, Math.cos(angle) * speed);
    }
  }
}

function damageBrick(
  state: BrickBreakerState,
  br: Brick,
  hyperFx: boolean
): 'bounce' | 'break' {
  if (br.kind === 'steel') return 'bounce';
  br.hp -= 1;
  if (br.hp <= 0) {
    state.combo += 1;
    state.bricksBroken += 1;
    const pts =
      br.kind === 'gold-target'
        ? 80
        : br.kind === 'armored'
          ? 45
          : br.kind === 'tnt'
            ? 55
            : br.kind === 'bonus-coin'
              ? 40
              : 20;
    state.score += pts + Math.min(35, state.combo * 5);
    if (br.kind === 'bonus-coin') state.coinsCollected += 2;

    const pCount = hyperFx ? 12 : 6;
    for (let i = 0; i < pCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1 + Math.random() * 3.2;
      state.particles.push({
        x: br.x + br.w / 2,
        y: br.y + br.h / 2,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 1,
        color: br.color,
      });
    }

    if (br.kind === 'tnt') {
      for (const other of state.bricks) {
        if (other.id !== br.id && other.hp > 0 && other.kind !== 'steel') {
          const dist = Math.hypot(other.x - br.x, other.y - br.y);
          if (dist < br.w * 1.75) {
            other.hp = 0;
            state.bricksBroken += 1;
            state.score += 25;
          }
        }
      }
    }

    if (Math.random() < 0.24) {
      const kinds: BrickPowerUp['kind'][] = ['wide', 'multiball', 'slow', 'speed', 'laser', 'life'];
      state.powerUps.push({
        x: br.x + br.w / 2,
        y: br.y + br.h / 2,
        vy: 2.6,
        kind: kinds[Math.floor(Math.random() * kinds.length)],
      });
    }
  }
  return 'break';
}

export function stepBrickBreaker(
  state: BrickBreakerState,
  input: { moveDir: -1 | 0 | 1; targetX: number | null; launch: boolean },
  hyperFx = false
): {
  events: Array<'bounce' | 'break' | 'laser' | 'powerup' | 'lose-life' | 'stage-clear' | 'gameover'>;
} {
  const events: Array<'bounce' | 'break' | 'laser' | 'powerup' | 'lose-life' | 'stage-clear' | 'gameover'> = [];
  if (state.gameOver) return { events };

  if (state.wideTicks > 0) {
    state.wideTicks--;
    state.paddleW = state.wideTicks > 0 ? 132 : state.basePaddleW;
  }
  if (state.slowTicks > 0) state.slowTicks--;
  if (state.speedTicks > 0) state.speedTicks--;
  if (state.laserTicks > 0) state.laserTicks--;
  if (state.laserCooldown > 0) state.laserCooldown--;

  const paddleSpeed = state.speedTicks > 0 ? 10.5 : 7.8;
  if (input.targetX !== null) {
    state.paddleX = input.targetX;
  } else {
    state.paddleX += input.moveDir * paddleSpeed;
  }
  state.paddleX = Math.max(state.paddleW / 2 + 6, Math.min(state.width - state.paddleW / 2 - 6, state.paddleX));

  if (input.launch) {
    launchStuckBalls(state);
  }

  const paddleTop = state.height - 34;

  // Auto-fire twin lasers when Laser Paddle power-up is active
  if (state.laserTicks > 0 && state.laserCooldown <= 0 && !state.balls.every((b) => b.stuckToPaddle)) {
    state.laserCooldown = 18;
    state.lasers.push(
      { x: state.paddleX - state.paddleW / 2 + 8, y: paddleTop - 6, vy: -9.5 },
      { x: state.paddleX + state.paddleW / 2 - 8, y: paddleTop - 6, vy: -9.5 }
    );
    events.push('laser');
  }

  // Update moving bricks smoothly within bounds
  for (const br of state.bricks) {
    if (br.vx !== 0) {
      br.x += br.vx;
      if (br.x < 10) {
        br.x = 10;
        br.vx = Math.abs(br.vx);
      } else if (br.x + br.w > state.width - 10) {
        br.x = state.width - 10 - br.w;
        br.vx = -Math.abs(br.vx);
      }
    }
  }

  // Update laser bolts vs bricks
  state.lasers = state.lasers.filter((lz) => {
    lz.y += lz.vy;
    if (lz.y < -12) return false;
    for (const br of state.bricks) {
      if (br.hp <= 0) continue;
      if (lz.x >= br.x && lz.x <= br.x + br.w && lz.y >= br.y && lz.y <= br.y + br.h) {
        const res = damageBrick(state, br, hyperFx);
        events.push(res);
        return false;
      }
    }
    return true;
  });

  const speedScale = state.slowTicks > 0 ? 0.72 : 1;

  for (const b of state.balls) {
    if (b.stuckToPaddle) {
      b.x = state.paddleX;
      b.y = paddleTop - b.r - 1;
      continue;
    }

    b.x += b.vx * speedScale;
    b.y += b.vy * speedScale;

    // Wall collisions
    if (b.x - b.r < 0) {
      b.x = b.r;
      b.vx = Math.abs(b.vx);
      events.push('bounce');
    } else if (b.x + b.r > state.width) {
      b.x = state.width - b.r;
      b.vx = -Math.abs(b.vx);
      events.push('bounce');
    }
    if (b.y - b.r < 0) {
      b.y = b.r;
      b.vy = Math.abs(b.vy);
      events.push('bounce');
    }

    // Anti-stuck horizontal bounce guard (prevents endless horizontal loops)
    if (Math.abs(b.vy) < 1.5) {
      b.vy = (b.vy >= 0 ? 1 : -1) * 1.65;
    }

    // Paddle collision
    if (
      b.vy > 0 &&
      b.y + b.r >= paddleTop &&
      b.y - b.r <= paddleTop + state.paddleH + 4 &&
      b.x >= state.paddleX - state.paddleW / 2 - b.r &&
      b.x <= state.paddleX + state.paddleW / 2 + b.r
    ) {
      const offset = (b.x - state.paddleX) / (state.paddleW / 2);
      const clampedOffset = Math.max(-0.88, Math.min(0.88, offset));
      const speed = Math.min(8.6, Math.max(state.levelConfig.ballBaseSpeed, Math.hypot(b.vx, b.vy) * 1.012));
      const angle = clampedOffset * (Math.PI / 3.1);
      b.vx = Math.sin(angle) * speed;
      b.vy = -Math.max(2.1, Math.abs(Math.cos(angle) * speed));
      b.y = paddleTop - b.r - 1;
      state.combo = 0;
      events.push('bounce');
    }

    // Brick collisions (with clean positional separation to prevent clipping inside steel or moving bricks)
    for (const br of state.bricks) {
      if (br.hp <= 0) continue;
      const closestX = Math.max(br.x, Math.min(b.x, br.x + br.w));
      const closestY = Math.max(br.y, Math.min(b.y, br.y + br.h));
      const dx = b.x - closestX;
      const dy = b.y - closestY;
      if (dx * dx + dy * dy <= b.r * b.r) {
        const effDx = dx === 0 && dy === 0 ? b.x - (br.x + br.w / 2) : dx;
        const effDy = dx === 0 && dy === 0 ? b.y - (br.y + br.h / 2) : dy;
        if (Math.abs(effDx) > Math.abs(effDy)) {
          const pushRight = effDx >= 0;
          b.vx = pushRight ? Math.abs(b.vx) : -Math.abs(b.vx);
          b.x = pushRight ? br.x + br.w + b.r + 0.5 : br.x - b.r - 0.5;
        } else {
          const pushDown = effDy >= 0;
          b.vy = pushDown ? Math.abs(b.vy) : -Math.abs(b.vy);
          b.y = pushDown ? br.y + br.h + b.r + 0.5 : br.y - b.r - 0.5;
        }
        const res = damageBrick(state, br, hyperFx);
        events.push(res);
        break;
      }
    }
  }

  state.bricks = state.bricks.filter((br) => br.hp > 0);
  state.balls = state.balls.filter((b) => b.y - b.r <= state.height + 10);

  // Power-ups update
  state.powerUps = state.powerUps.filter((p) => {
    p.y += p.vy;
    if (p.y > state.height + 20) return false;
    if (
      p.y >= paddleTop - 10 &&
      p.y <= paddleTop + state.paddleH + 10 &&
      Math.abs(p.x - state.paddleX) <= state.paddleW / 2 + 12
    ) {
      events.push('powerup');
      state.score += 35;
      if (p.kind === 'wide') {
        state.wideTicks = 540;
        state.paddleW = 132;
      } else if (p.kind === 'slow') {
        state.slowTicks = 420;
      } else if (p.kind === 'speed') {
        state.speedTicks = 450;
      } else if (p.kind === 'laser') {
        state.laserTicks = 360;
      } else if (p.kind === 'life') {
        state.lives = Math.min(5, state.lives + 1);
      } else if (p.kind === 'multiball' && state.balls.length < 6) {
        const ref = state.balls[0];
        if (ref) {
          state.balls.push(
            { x: ref.x, y: ref.y, vx: -(ref.vx || 3.5), vy: -Math.max(3, Math.abs(ref.vy)), r: 7, stuckToPaddle: false },
            { x: ref.x, y: ref.y, vx: (ref.vx || 3.5) * 0.65, vy: -Math.max(3, Math.abs(ref.vy)), r: 7, stuckToPaddle: false }
          );
        }
      }
      return false;
    }
    return true;
  });

  // Update particles
  state.particles = state.particles.filter((p) => p.life > 0.05);
  for (const p of state.particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 0.045;
  }

  // Lose life when all balls drop
  if (state.balls.length === 0) {
    state.lives -= 1;
    state.combo = 0;
    if (state.lives <= 0) {
      state.gameOver = true;
      events.push('gameover');
    } else {
      events.push('lose-life');
      state.balls.push({
        x: state.paddleX,
        y: paddleTop - 8,
        vx: 3.2,
        vy: -state.levelConfig.ballBaseSpeed,
        r: 7,
        stuckToPaddle: true,
      });
    }
  }

  // Objective completion check
  const breakableRemaining = state.bricks.filter((br) => br.kind !== 'steel').length;
  const goldRemaining = state.bricks.filter((br) => br.kind === 'gold-target').length;
  const objectiveMet =
    breakableRemaining === 0 ||
    (state.levelConfig.objectiveType === 'target-gold' && goldRemaining === 0);

  if (objectiveMet && !state.gameOver) {
    state.stagesCleared = 1;
    state.score += 200 + state.level * 12;
    state.victory = true;
    state.gameOver = true;
    events.push('stage-clear');
  }

  return { events };
}
