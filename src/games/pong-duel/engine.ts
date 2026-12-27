import { getPongDuelLevel } from '../../data/levels';
import type { PongArenaTheme, PongDuelLevelConfig, PongSpecialBall } from '../../data/levels';

export type PongMode = '1p-campaign' | '2p-local';
export type PongDifficulty = 'easy' | 'medium' | 'hard';

export interface PongDuelState {
  level: number;
  levelConfig: PongDuelLevelConfig;
  width: number;
  height: number;
  paddleW: number;
  paddleH: number;
  p1Y: number;
  p2Y: number;
  p1Score: number;
  p2Score: number;
  scoreLimit: number;
  ballX: number;
  ballY: number;
  ballVx: number;
  ballVy: number;
  ballR: number;
  ballSpin: number;
  rallyCount: number;
  bestRally: number;
  serveCooldown: number;
  mode: PongMode;
  difficulty: PongDifficulty;
  specialBall: PongSpecialBall;
  arenaTheme: PongArenaTheme;
  winner: 'p1' | 'p2' | null;
  trail: Array<{ x: number; y: number }>;
  tickCount: number;
}

export function createPongDuelLevelState(
  level = 1,
  mode: PongMode = '1p-campaign',
  width = 560,
  height = 360
): PongDuelState {
  const cfg = getPongDuelLevel(level);
  const dir = Math.random() > 0.5 ? 1 : -1;
  return {
    level: cfg.level,
    levelConfig: cfg,
    width,
    height,
    paddleW: 12,
    paddleH: mode === '2p-local' ? 74 : cfg.playerPaddleH,
    p1Y: height / 2,
    p2Y: height / 2,
    p1Score: 0,
    p2Score: 0,
    scoreLimit: mode === '2p-local' ? 7 : cfg.scoreLimit,
    ballX: width / 2,
    ballY: height / 2,
    ballVx: dir * cfg.ballBaseSpeed,
    ballVy: (Math.random() - 0.5) * 3.2,
    ballR: 8,
    ballSpin: 0,
    rallyCount: 0,
    bestRally: 0,
    serveCooldown: 28,
    mode,
    difficulty: cfg.level > 65 ? 'hard' : cfg.level > 25 ? 'medium' : 'easy',
    specialBall: mode === '2p-local' ? 'standard' : cfg.specialBall,
    arenaTheme: cfg.arenaTheme,
    winner: null,
    trail: [],
    tickCount: 0,
  };
}

/**
 * Backward-compatible factory for unit tests.
 */
export function createPongDuelState(
  mode: '1p-ai' | '2p-local' = '1p-ai',
  difficulty: PongDifficulty = 'medium',
  scoreLimit = 7,
  width = 560,
  height = 360
): PongDuelState {
  const s = createPongDuelLevelState(1, mode === '2p-local' ? '2p-local' : '1p-campaign', width, height);
  return { ...s, difficulty, scoreLimit };
}

function resetPongBall(state: PongDuelState, towardsRight: boolean): void {
  state.ballX = state.width / 2;
  state.ballY = state.height / 2;
  state.ballVx = (towardsRight ? 1 : -1) * state.levelConfig.ballBaseSpeed;
  state.ballVy = (Math.random() - 0.5) * 3.6;
  state.ballSpin = 0;
  state.rallyCount = 0;
  state.serveCooldown = 32;
  state.trail = [];
}

export function stepPongDuel(
  state: PongDuelState,
  input: { p1Dir: -1 | 0 | 1; p2Dir: -1 | 0 | 1; p1TargetY: number | null; p2TargetY: number | null }
): { event: 'none' | 'bounce' | 'score' | 'win' } {
  if (state.winner) return { event: 'none' };

  state.tickCount += 1;
  const paddleSpeed = 6.5;
  const halfH = state.paddleH / 2;

  if (input.p1TargetY !== null) state.p1Y = input.p1TargetY;
  else state.p1Y += input.p1Dir * paddleSpeed;
  state.p1Y = Math.max(halfH + 6, Math.min(state.height - halfH - 6, state.p1Y));

  if (state.mode === '2p-local') {
    if (input.p2TargetY !== null) state.p2Y = input.p2TargetY;
    else state.p2Y += input.p2Dir * paddleSpeed;
  } else {
    const aiSpeed = state.levelConfig.aiSpeed;
    const deadzone = state.levelConfig.aiDeadzone;
    const targetY = state.ballVx > 0 ? state.ballY : state.height / 2;
    if (Math.abs(targetY - state.p2Y) > deadzone) {
      state.p2Y += Math.sign(targetY - state.p2Y) * aiSpeed;
    }
  }
  state.p2Y = Math.max(halfH + 6, Math.min(state.height - halfH - 6, state.p2Y));

  if (state.serveCooldown > 0) {
    state.serveCooldown--;
    return { event: 'none' };
  }

  // Special Curve Spin ball behavior
  if (state.specialBall === 'curve-spin') {
    state.ballVy += state.ballSpin * 0.045;
    state.ballVy = Math.max(-8, Math.min(8, state.ballVy));
  }

  state.trail.push({ x: state.ballX, y: state.ballY });
  if (state.trail.length > 10) state.trail.shift();

  state.ballX += state.ballVx;
  state.ballY += state.ballVy;

  let event: 'none' | 'bounce' | 'score' | 'win' = 'none';

  if (state.ballY - state.ballR < 4) {
    state.ballY = 4 + state.ballR;
    state.ballVy = Math.abs(state.ballVy);
    event = 'bounce';
  } else if (state.ballY + state.ballR > state.height - 4) {
    state.ballY = state.height - 4 - state.ballR;
    state.ballVy = -Math.abs(state.ballVy);
    event = 'bounce';
  }

  const speedBoost = state.specialBall === 'turbo-rally' ? 1.1 : 1.055;
  const maxBallSpeed = state.specialBall === 'turbo-rally' ? 12.2 : 10.8;

  // Left paddle collision
  const p1X = 22;
  if (
    state.ballVx < 0 &&
    state.ballX - state.ballR <= p1X + state.paddleW &&
    state.ballX + state.ballR >= p1X &&
    Math.abs(state.ballY - state.p1Y) <= halfH + state.ballR
  ) {
    const rel = (state.ballY - state.p1Y) / halfH;
    const speed = Math.min(maxBallSpeed, Math.hypot(state.ballVx, state.ballVy) * speedBoost);
    const angle = rel * (Math.PI / 3.2);
    state.ballVx = Math.abs(Math.cos(angle) * speed);
    state.ballVy = Math.sin(angle) * speed + input.p1Dir * 0.85;
    state.ballSpin = input.p1Dir !== 0 ? input.p1Dir : Math.sign(rel);
    state.ballX = p1X + state.paddleW + state.ballR + 1;
    state.rallyCount += 1;
    state.bestRally = Math.max(state.bestRally, state.rallyCount);
    event = 'bounce';

    // Rally objective victory!
    if (
      state.mode === '1p-campaign' &&
      state.levelConfig.targetRally &&
      state.rallyCount >= state.levelConfig.targetRally
    ) {
      state.winner = 'p1';
      return { event: 'win' };
    }
  }

  // Right paddle collision
  const p2X = state.width - 22 - state.paddleW;
  if (
    state.ballVx > 0 &&
    state.ballX + state.ballR >= p2X &&
    state.ballX - state.ballR <= p2X + state.paddleW &&
    Math.abs(state.ballY - state.p2Y) <= halfH + state.ballR
  ) {
    const rel = (state.ballY - state.p2Y) / halfH;
    const speed = Math.min(maxBallSpeed, Math.hypot(state.ballVx, state.ballVy) * speedBoost);
    const angle = rel * (Math.PI / 3.2);
    state.ballVx = -Math.abs(Math.cos(angle) * speed);
    state.ballVy = Math.sin(angle) * speed + (state.mode === '2p-local' ? input.p2Dir * 0.8 : 0);
    state.ballSpin = Math.sign(rel);
    state.ballX = p2X - state.ballR - 1;
    state.rallyCount += 1;
    state.bestRally = Math.max(state.bestRally, state.rallyCount);
    event = 'bounce';

    if (
      state.mode === '1p-campaign' &&
      state.levelConfig.targetRally &&
      state.rallyCount >= state.levelConfig.targetRally
    ) {
      state.winner = 'p1';
      return { event: 'win' };
    }
  }

  if (state.ballX < -10) {
    state.p2Score += 1;
    if (state.p2Score >= state.scoreLimit) {
      state.winner = 'p2';
      return { event: 'win' };
    }
    resetPongBall(state, false);
    return { event: 'score' };
  }
  if (state.ballX > state.width + 10) {
    state.p1Score += 1;
    if (state.p1Score >= state.scoreLimit) {
      state.winner = 'p1';
      return { event: 'win' };
    }
    resetPongBall(state, true);
    return { event: 'score' };
  }

  return { event };
}
