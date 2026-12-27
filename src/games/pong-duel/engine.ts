export type PongMode = '1p-ai' | '2p-local';
export type PongDifficulty = 'easy' | 'medium' | 'hard';

export interface PongDuelState {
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
  rallyCount: number;
  serveCooldown: number;
  mode: PongMode;
  difficulty: PongDifficulty;
  winner: 'p1' | 'p2' | null;
  trail: Array<{ x: number; y: number }>;
}

export function createPongDuelState(
  mode: PongMode = '1p-ai',
  difficulty: PongDifficulty = 'medium',
  scoreLimit = 7,
  width = 560,
  height = 360
): PongDuelState {
  const dir = Math.random() > 0.5 ? 1 : -1;
  return {
    width,
    height,
    paddleW: 12,
    paddleH: 74,
    p1Y: height / 2,
    p2Y: height / 2,
    p1Score: 0,
    p2Score: 0,
    scoreLimit,
    ballX: width / 2,
    ballY: height / 2,
    ballVx: dir * 5.2,
    ballVy: (Math.random() - 0.5) * 3.4,
    ballR: 8,
    rallyCount: 0,
    serveCooldown: 30,
    mode,
    difficulty,
    winner: null,
    trail: [],
  };
}

function resetPongBall(state: PongDuelState, towardsRight: boolean): void {
  state.ballX = state.width / 2;
  state.ballY = state.height / 2;
  state.ballVx = (towardsRight ? 1 : -1) * 5.2;
  state.ballVy = (Math.random() - 0.5) * 4;
  state.rallyCount = 0;
  state.serveCooldown = 36;
  state.trail = [];
}

export function stepPongDuel(
  state: PongDuelState,
  input: { p1Dir: -1 | 0 | 1; p2Dir: -1 | 0 | 1; p1TargetY: number | null; p2TargetY: number | null }
): { event: 'none' | 'bounce' | 'score' | 'win' } {
  if (state.winner) return { event: 'none' };

  const paddleSpeed = 6.4;
  const halfH = state.paddleH / 2;

  // Player 1 movement
  if (input.p1TargetY !== null) {
    state.p1Y = input.p1TargetY;
  } else {
    state.p1Y += input.p1Dir * paddleSpeed;
  }
  state.p1Y = Math.max(halfH + 6, Math.min(state.height - halfH - 6, state.p1Y));

  // Player 2 or AI movement
  if (state.mode === '2p-local') {
    if (input.p2TargetY !== null) {
      state.p2Y = input.p2TargetY;
    } else {
      state.p2Y += input.p2Dir * paddleSpeed;
    }
  } else {
    const aiSpeed = state.difficulty === 'easy' ? 3.5 : state.difficulty === 'hard' ? 6.4 : 4.9;
    const deadzone = state.difficulty === 'easy' ? 18 : state.difficulty === 'hard' ? 4 : 10;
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

  // Ball trail & movement
  state.trail.push({ x: state.ballX, y: state.ballY });
  if (state.trail.length > 10) state.trail.shift();

  state.ballX += state.ballVx;
  state.ballY += state.ballVy;

  let event: 'none' | 'bounce' | 'score' | 'win' = 'none';

  // Top & bottom wall bounce
  if (state.ballY - state.ballR < 4) {
    state.ballY = 4 + state.ballR;
    state.ballVy = Math.abs(state.ballVy);
    event = 'bounce';
  } else if (state.ballY + state.ballR > state.height - 4) {
    state.ballY = state.height - 4 - state.ballR;
    state.ballVy = -Math.abs(state.ballVy);
    event = 'bounce';
  }

  // Left paddle collision
  const p1X = 22;
  if (
    state.ballVx < 0 &&
    state.ballX - state.ballR <= p1X + state.paddleW &&
    state.ballX + state.ballR >= p1X &&
    Math.abs(state.ballY - state.p1Y) <= halfH + state.ballR
  ) {
    const rel = (state.ballY - state.p1Y) / halfH;
    const speed = Math.min(11.2, Math.hypot(state.ballVx, state.ballVy) * 1.06);
    const angle = rel * (Math.PI / 3.2);
    state.ballVx = Math.abs(Math.cos(angle) * speed);
    state.ballVy = Math.sin(angle) * speed + input.p1Dir * 0.8;
    state.ballX = p1X + state.paddleW + state.ballR + 1;
    state.rallyCount += 1;
    event = 'bounce';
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
    const speed = Math.min(11.2, Math.hypot(state.ballVx, state.ballVy) * 1.06);
    const angle = rel * (Math.PI / 3.2);
    state.ballVx = -Math.abs(Math.cos(angle) * speed);
    state.ballVy = Math.sin(angle) * speed + (state.mode === '2p-local' ? input.p2Dir * 0.8 : 0);
    state.ballX = p2X - state.ballR - 1;
    state.rallyCount += 1;
    event = 'bounce';
  }

  // Scoring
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
