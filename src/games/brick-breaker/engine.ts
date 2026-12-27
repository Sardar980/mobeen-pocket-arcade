export interface Brick {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  kind: 'normal' | 'armored' | 'tnt' | 'steel';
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

export interface BrickPowerUp {
  x: number;
  y: number;
  vy: number;
  kind: 'wide' | 'multiball' | 'slow' | 'life';
}

export interface BrickBreakerState {
  width: number;
  height: number;
  paddleX: number;
  paddleW: number;
  basePaddleW: number;
  paddleH: number;
  wideTicks: number;
  slowTicks: number;
  balls: BrickBall[];
  bricks: Brick[];
  powerUps: BrickPowerUp[];
  stage: number;
  stagesCleared: number;
  lives: number;
  score: number;
  combo: number;
  bricksBroken: number;
  gameOver: boolean;
  victory: boolean;
}

const ROW_COLORS = ['#ff3e8a', '#ffd166', '#00f5d4', '#a855f7', '#00e676', '#38bdf8'];

export function buildBrickStage(stage: number, width: number): Brick[] {
  const cols = 8;
  const rows = 5 + Math.min(2, Math.floor((stage - 1) / 2));
  const padX = 16;
  const gap = 6;
  const brickW = (width - padX * 2 - gap * (cols - 1)) / cols;
  const brickH = 20;
  const bricks: Brick[] = [];
  let id = 1;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Stage layout patterns
      if (stage === 2 && (c === 3 || c === 4) && r >= 1 && r <= 3) continue; // Twin Towers
      if (stage === 3 && Math.abs(c - 3.5) + Math.abs(r - 2.5) > 3.6) continue; // Diamond Core
      if (stage === 4 && (r + c) % 2 === 1 && r > 0) continue; // Checker Fortress

      let kind: Brick['kind'] = 'normal';
      let hp = 1;
      let color = ROW_COLORS[r % ROW_COLORS.length];

      if (r === 0 && stage >= 2) {
        kind = 'armored';
        hp = stage >= 4 ? 3 : 2;
        color = '#94a3b8';
      } else if ((r === 2 && (c === 2 || c === 5)) || (stage >= 4 && r === 3 && c === 3)) {
        kind = 'tnt';
        hp = 1;
        color = '#fb7185';
      } else if (stage >= 5 && r === rows - 1 && (c === 1 || c === 6)) {
        kind = 'steel';
        hp = 999;
        color = '#475569';
      }

      bricks.push({
        id: id++,
        x: padX + c * (brickW + gap),
        y: 54 + r * (brickH + gap),
        w: brickW,
        h: brickH,
        hp,
        maxHp: hp,
        kind,
        color,
      });
    }
  }
  return bricks;
}

export function createBrickBreakerState(width = 440, height = 520, stage = 1): BrickBreakerState {
  const paddleW = 88;
  return {
    width,
    height,
    paddleX: width / 2,
    paddleW,
    basePaddleW: paddleW,
    paddleH: 13,
    wideTicks: 0,
    slowTicks: 0,
    balls: [
      {
        x: width / 2,
        y: height - 46,
        vx: 3.4,
        vy: -4.4,
        r: 7,
        stuckToPaddle: true,
      },
    ],
    bricks: buildBrickStage(stage, width),
    powerUps: [],
    stage,
    stagesCleared: 0,
    lives: 3,
    score: 0,
    combo: 0,
    bricksBroken: 0,
    gameOver: false,
    victory: false,
  };
}

export function launchStuckBalls(state: BrickBreakerState): void {
  for (const b of state.balls) {
    if (b.stuckToPaddle) {
      b.stuckToPaddle = false;
      const angle = (Math.random() - 0.5) * 0.7;
      const speed = 5.3 + Math.min(1.6, (state.stage - 1) * 0.25);
      b.vx = Math.sin(angle) * speed;
      b.vy = -Math.cos(angle) * speed;
    }
  }
}

export function stepBrickBreaker(
  state: BrickBreakerState,
  input: { moveDir: -1 | 0 | 1; targetX: number | null; launch: boolean }
): {
  events: Array<'bounce' | 'break' | 'powerup' | 'lose-life' | 'stage-clear' | 'gameover'>;
} {
  const events: Array<'bounce' | 'break' | 'powerup' | 'lose-life' | 'stage-clear' | 'gameover'> = [];
  if (state.gameOver) return { events };

  if (state.wideTicks > 0) {
    state.wideTicks--;
    state.paddleW = state.wideTicks > 0 ? 128 : state.basePaddleW;
  }
  if (state.slowTicks > 0) state.slowTicks--;

  if (input.targetX !== null) {
    state.paddleX = input.targetX;
  } else {
    state.paddleX += input.moveDir * 7.5;
  }
  state.paddleX = Math.max(state.paddleW / 2 + 6, Math.min(state.width - state.paddleW / 2 - 6, state.paddleX));

  if (input.launch) launchStuckBalls(state);

  const paddleTop = state.height - 34;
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

    // Paddle collision
    if (
      b.vy > 0 &&
      b.y + b.r >= paddleTop &&
      b.y - b.r <= paddleTop + state.paddleH &&
      b.x >= state.paddleX - state.paddleW / 2 - b.r &&
      b.x <= state.paddleX + state.paddleW / 2 + b.r
    ) {
      const offset = (b.x - state.paddleX) / (state.paddleW / 2);
      const clampedOffset = Math.max(-0.92, Math.min(0.92, offset));
      const speed = Math.min(8.2, Math.hypot(b.vx, b.vy) * 1.015);
      const angle = clampedOffset * (Math.PI / 3);
      b.vx = Math.sin(angle) * speed;
      b.vy = -Math.abs(Math.cos(angle) * speed);
      b.y = paddleTop - b.r - 1;
      state.combo = 0;
      events.push('bounce');
    }

    // Brick collisions
    for (const br of state.bricks) {
      if (br.hp <= 0) continue;
      const closestX = Math.max(br.x, Math.min(b.x, br.x + br.w));
      const closestY = Math.max(br.y, Math.min(b.y, br.y + br.h));
      const dx = b.x - closestX;
      const dy = b.y - closestY;
      if (dx * dx + dy * dy <= b.r * b.r) {
        if (Math.abs(dx) > Math.abs(dy)) b.vx = -b.vx;
        else b.vy = -b.vy;

        if (br.kind === 'steel') {
          events.push('bounce');
        } else {
          br.hp -= 1;
          events.push('break');
          if (br.hp <= 0) {
            state.combo += 1;
            state.bricksBroken += 1;
            state.score += (br.kind === 'armored' ? 40 : br.kind === 'tnt' ? 50 : 20) + Math.min(30, state.combo * 5);

            // TNT explodes neighbors!
            if (br.kind === 'tnt') {
              for (const other of state.bricks) {
                if (other.id !== br.id && other.hp > 0 && other.kind !== 'steel') {
                  const dist = Math.hypot(other.x - br.x, other.y - br.y);
                  if (dist < br.w * 1.65) {
                    other.hp = 0;
                    state.bricksBroken += 1;
                    state.score += 25;
                  }
                }
              }
            }

            // Drop power-up
            if (Math.random() < 0.2) {
              const kinds: BrickPowerUp['kind'][] = ['wide', 'multiball', 'slow', 'life'];
              state.powerUps.push({
                x: br.x + br.w / 2,
                y: br.y + br.h / 2,
                vy: 2.6,
                kind: kinds[Math.floor(Math.random() * kinds.length)],
              });
            }
          }
        }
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
        state.paddleW = 128;
      } else if (p.kind === 'slow') {
        state.slowTicks = 420;
      } else if (p.kind === 'life') {
        state.lives = Math.min(5, state.lives + 1);
      } else if (p.kind === 'multiball' && state.balls.length < 6) {
        const ref = state.balls[0];
        if (ref) {
          state.balls.push(
            { x: ref.x, y: ref.y, vx: -ref.vx || -3.5, vy: -Math.abs(ref.vy) || -4.5, r: 7, stuckToPaddle: false },
            { x: ref.x, y: ref.y, vx: (ref.vx || 3.5) * 0.7, vy: -Math.abs(ref.vy) || -4.5, r: 7, stuckToPaddle: false }
          );
        }
      }
      return false;
    }
    return true;
  });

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
        vx: 3.4,
        vy: -4.4,
        r: 7,
        stuckToPaddle: true,
      });
    }
  }

  // Check stage clear (ignore indestructible steel bricks)
  const breakableRemaining = state.bricks.filter((br) => br.kind !== 'steel').length;
  if (breakableRemaining === 0 && !state.gameOver) {
    state.stagesCleared += 1;
    state.score += 200 * state.stage;
    events.push('stage-clear');

    if (state.stage >= 5) {
      state.victory = true;
      state.gameOver = true;
    } else {
      state.stage += 1;
      state.bricks = buildBrickStage(state.stage, state.width);
      state.powerUps = [];
      state.balls = [
        {
          x: state.paddleX,
          y: paddleTop - 8,
          vx: 3.6,
          vy: -4.6,
          r: 7,
          stuckToPaddle: true,
        },
      ];
    }
  }

  return { events };
}
