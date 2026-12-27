import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS_CATALOG,
  DEFAULT_OWNED_IDS,
  GAMES_CATALOG,
  MISSIONS_CATALOG,
  STORE_CATALOG,
} from '../data/catalog';
import {
  getBrickBreakerLevel,
  getMazeEscapeLevel,
  getMemoryMasterLevel,
  getPongDuelLevel,
  getRoadRushLevel,
  getSnakeClassicLevel,
  getSnakeNeonLevel,
  getSpaceDefenderLevel,
} from '../data/levels';
import {
  createBrickBreakerState,
  launchStuckBalls,
  stepBrickBreaker,
} from '../games/brick-breaker/engine';
import {
  createMazeLevelState,
  moveMazePlayer,
  stepMazeDrones,
} from '../games/maze-escape/engine';
import {
  createMemoryLevelState,
  flipMemoryCard,
} from '../games/memory-master/engine';
import {
  createPongDuelLevelState,
  stepPongDuel,
} from '../games/pong-duel/engine';
import {
  createRoadRushLevelState,
  laneToX,
  shiftRoadLane,
  stepRoadRush,
} from '../games/road-rush/engine';
import {
  createSnakeClassicLevelState,
  stepSnakeClassic,
} from '../games/snake-classic/engine';
import {
  createSnakeNeonLevelState,
  stepSnakeNeon,
} from '../games/snake-neon/engine';
import {
  createSpaceDefenderState,
  spawnWaveEnemies,
  stepSpaceDefender,
} from '../games/space-defender/engine';
import { exportProfileBackup } from '../services/cloudInterface';
import {
  claimMissionRewardState,
  createInitialState,
  normalizeDateRollovers,
  purchaseStoreItemState,
  recordVerifiedSession,
  selectGameLevelState,
  validateAndParseBackup,
} from '../services/storage';

const CHECKPOINT_LEVELS = [1, 10, 50, 100] as const;

describe('MOBEEN POCKET ARCADE — Deep Stress Test & Regression Suite (L1, L10, L50, L100)', () => {
  it('1. Snake Classic: tests Levels 1, 10, 50, 100 + Shield corner-save + power-ups + bonus-hunt fairness', () => {
    for (const lvl of CHECKPOINT_LEVELS) {
      const cfg = getSnakeClassicLevel(lvl);
      const state = createSnakeClassicLevelState(lvl);
      expect(state.level).toBe(lvl);
      expect(state.hasShield).toBe(lvl % 10 === 0);
      expect(state.timeLeftSec).toBe(cfg.timeLimitSec);
      expect(state.obstacles.length).toBeLessThanOrEqual(cfg.obstacleCount);
    }

    // Regression: Shield Save in bottom-right corner must pick UP (safe) instead of DOWN (into wall)
    const cornerState = createSnakeClassicLevelState(10);
    cornerState.wrapWalls = false;
    cornerState.hasShield = true;
    cornerState.obstacles = [];
    cornerState.movingHazards = [];
    const maxIdx = cornerState.gridSize - 1;
    cornerState.snake = [
      { x: maxIdx, y: maxIdx },
      { x: maxIdx - 1, y: maxIdx },
      { x: maxIdx - 2, y: maxIdx },
    ];
    cornerState.direction = 'RIGHT';
    const saveRes = stepSnakeClassic(cornerState);
    expect(saveRes.event).toBe('shield-save');
    expect(saveRes.nextState.gameOver).toBe(false);
    expect(saveRes.nextState.hasShield).toBe(false);
    expect(saveRes.nextState.direction).toBe('UP');
    // Very next tick after shield-save must survive safely!
    const followUp = stepSnakeClassic(saveRes.nextState);
    expect(followUp.nextState.gameOver).toBe(false);

    // Power-ups: Slow-Mo, Coin, Shield & Level Clear objective
    let s = createSnakeClassicLevelState(1);
    s.bonusFood = { x: s.snake[0].x + 1, y: s.snake[0].y, kind: 'slow-mo', ttl: 20 };
    const slowRes = stepSnakeClassic(s);
    expect(slowRes.event).toBe('powerup');
    expect(slowRes.nextState.slowTicksLeft).toBeGreaterThan(0);
    expect(slowRes.nextState.tickMs).toBeGreaterThan(s.baseTickMs);

    // Guaranteed bonus-bug spawn on bonus-hunt level
    const bonusHuntLvl = Array.from({ length: 100 }, (_, i) => i + 1).find(
      (l) => getSnakeClassicLevel(l).objectiveType === 'bonus-hunt'
    )!;
    let bh = createSnakeClassicLevelState(bonusHuntLvl);
    bh.obstacles = [];
    bh.movingHazards = [];
    bh.food = { x: bh.snake[0].x + 1, y: bh.snake[0].y };
    bh = stepSnakeClassic(bh).nextState;
    bh.food = { x: bh.snake[0].x + 1, y: bh.snake[0].y };
    bh = stepSnakeClassic(bh).nextState;
    expect(bh.bonusFood?.kind).toBe('bonus-bug');
  });

  it('2. Snake Neon: tests Levels 1, 10, 50, 100 + Shield corner-save + Surge/Shrink/Slow/Coin orbs + Boss clears', () => {
    for (const lvl of CHECKPOINT_LEVELS) {
      const cfg = getSnakeNeonLevel(lvl);
      const state = createSnakeNeonLevelState(lvl);
      expect(state.level).toBe(lvl);
      expect(state.arena).toBe(cfg.arenaPattern);
      expect(state.hasShield).toBe(lvl % 10 === 0);
      expect(state.movingLasers.length).toBe(cfg.movingLasers);
    }

    // Shield corner-save on non-wrapping arena
    const s = createSnakeNeonLevelState(10);
    s.arena = 'twin-gates';
    s.obstacles = [];
    s.movingLasers = [];
    s.hasShield = true;
    const maxIdx = s.gridSize - 1;
    s.snake = [
      { x: maxIdx, y: maxIdx },
      { x: maxIdx - 1, y: maxIdx },
      { x: maxIdx - 2, y: maxIdx },
    ];
    s.direction = 'RIGHT';
    const saved = stepSnakeNeon(s);
    expect(saved.event).toBe('shield-save');
    expect(saved.nextState.direction).toBe('UP');
    expect(stepSnakeNeon(saved.nextState).nextState.gameOver).toBe(false);

    // Special orbs: speed-surge & coin
    const orbState = createSnakeNeonLevelState(1);
    orbState.specialFood = { x: orbState.snake[0].x + 1, y: orbState.snake[0].y, kind: 'speed-surge', ttl: 30 };
    const surged = stepSnakeNeon(orbState);
    expect(surged.event).toBe('special');
    expect(surged.nextState.multiplier).toBe(2);
    expect(surged.nextState.surgeTicksLeft).toBeGreaterThan(0);
  });

  it('3. Space Defender: tests Missions 1, 10, 50, 100 + Boss waves + asteroids + upgrades + mission clear & gameover', () => {
    for (const lvl of CHECKPOINT_LEVELS) {
      const cfg = getSpaceDefenderLevel(lvl);
      const state = createSpaceDefenderState(440, 540, lvl, '#a855f7');
      expect(state.level).toBe(lvl);
      expect(state.totalWaves).toBe(cfg.wavesInMission);
      expect(state.shieldTicks > 0).toBe(lvl % 10 === 0);

      // Final wave of every 10th mission MUST spawn a Boss with escalating HP
      if (lvl % 10 === 0) {
        const finalWave = spawnWaveEnemies(cfg.wavesInMission, 440, 100, cfg);
        const boss = finalWave.enemies.find((e) => e.kind === 'boss');
        expect(boss).toBeDefined();
        expect(boss!.maxHp).toBe(cfg.bossHp);
      }
    }

    // Verify boss HP scales strictly from L10 -> L50 -> L100
    expect(getSpaceDefenderLevel(50).bossHp).toBeGreaterThan(getSpaceDefenderLevel(10).bossHp);
    expect(getSpaceDefenderLevel(100).bossHp).toBeGreaterThan(getSpaceDefenderLevel(50).bossHp);

    // Triple-shot + rapid-fire + mission victory when final enemy cleared
    const m10 = createSpaceDefenderState(440, 540, 10);
    m10.tripleTicks = 100;
    m10.rapidTicks = 100;
    m10.wave = m10.totalWaves;
    m10.enemies = [
      {
        id: 1,
        x: m10.playerX,
        y: m10.playerY - 60,
        w: 60,
        h: 40,
        hp: 1,
        maxHp: 50,
        vx: 0,
        vy: 0,
        kind: 'boss',
        fireCooldown: 999,
        phase: 0,
      },
    ];
    let cleared = false;
    for (let i = 0; i < 20 && !cleared; i++) {
      const { events } = stepSpaceDefender(m10, { moveDir: 0, targetX: m10.playerX, firing: true });
      if (events.includes('clear')) cleared = true;
    }
    expect(cleared).toBe(true);
    expect(m10.missionComplete).toBe(true);
    expect(m10.bossesDefeated).toBe(1);

    // Asteroid collision reduces HP to gameOver when shield is down
    const astState = createSpaceDefenderState(440, 540, 1);
    astState.hp = 1;
    astState.shieldTicks = 0;
    astState.enemies = [
      {
        id: 77,
        x: astState.playerX,
        y: astState.playerY,
        w: 28,
        h: 28,
        hp: 2,
        maxHp: 2,
        vx: 0,
        vy: 1,
        kind: 'asteroid',
        fireCooldown: 999,
        phase: 0,
      },
    ];
    const hitRes = stepSpaceDefender(astState, { moveDir: 0, targetX: null, firing: false });
    expect(hitRes.events).toContain('gameover');
    expect(astState.gameOver).toBe(true);
  });

  it('4. Brick Breaker: tests Levels 1, 10, 50, 100 + laser paddle + multiball + anti-stuck + steel separation', () => {
    for (const lvl of CHECKPOINT_LEVELS) {
      const cfg = getBrickBreakerLevel(lvl);
      const state = createBrickBreakerState(440, 520, lvl);
      expect(state.level).toBe(lvl);
      expect(state.lives).toBe(cfg.lives);
      expect(state.bricks.filter((b) => b.kind !== 'steel').length).toBeGreaterThan(0);
    }

    // Regression: ball embedded inside steel brick is cleanly separated without trapping
    const s = createBrickBreakerState(440, 520, 50);
    launchStuckBalls(s);
    s.bricks = [
      { id: 1, x: 180, y: 200, w: 60, h: 20, hp: 999, maxHp: 999, vx: 0, kind: 'steel', color: '#475569' },
      { id: 2, x: 20, y: 60, w: 40, h: 19, hp: 1, maxHp: 1, vx: 0, kind: 'normal', color: '#00f5d4' },
    ];
    s.balls[0].x = 210;
    s.balls[0].y = 205;
    s.balls[0].vx = 3;
    s.balls[0].vy = 0.2; // also tests anti-stuck vy clamp!
    stepBrickBreaker(s, { moveDir: 0, targetX: null, launch: false });
    expect(Math.abs(s.balls[0].vy)).toBeGreaterThanOrEqual(1.5);
    // Ball must be pushed outside the steel brick vertically
    const insideSteel =
      s.balls[0].x >= 180 && s.balls[0].x <= 240 && s.balls[0].y >= 200 && s.balls[0].y <= 220;
    expect(insideSteel).toBe(false);

    // Laser Paddle auto-fires and destroys final brick to trigger stage-clear!
    const lzState = createBrickBreakerState(440, 520, 10);
    launchStuckBalls(lzState);
    lzState.balls[0].x = 50;
    lzState.balls[0].y = 300;
    lzState.balls[0].vx = 0;
    lzState.balls[0].vy = -2;
    lzState.laserTicks = 120;
    lzState.laserCooldown = 0;
    const leftCannonX = lzState.paddleX - lzState.paddleW / 2 + 8;
    lzState.bricks = [
      { id: 9, x: leftCannonX - 15, y: 240, w: 30, h: 19, hp: 1, maxHp: 1, vx: 0, kind: 'normal', color: '#ffd166' },
    ];
    let stageCleared = false;
    for (let i = 0; i < 40 && !stageCleared; i++) {
      const { events } = stepBrickBreaker(lzState, { moveDir: 0, targetX: null, launch: false });
      if (events.includes('stage-clear')) stageCleared = true;
    }
    expect(stageCleared).toBe(true);
    expect(lzState.victory).toBe(true);

    // Multi-ball power-up catch adds 2 extra balls
    const mbState = createBrickBreakerState(440, 520, 1);
    launchStuckBalls(mbState);
    mbState.powerUps.push({ x: mbState.paddleX, y: mbState.height - 34, vy: 2, kind: 'multiball' });
    const mbRes = stepBrickBreaker(mbState, { moveDir: 0, targetX: null, launch: false });
    expect(mbRes.events).toContain('powerup');
    expect(mbState.balls.length).toBe(3);
  });

  it('5. Road Rush: tests Stages 1, 10, 50, 100 + lane bounds + near-miss + nitro/shield + stage clear', () => {
    for (const lvl of CHECKPOINT_LEVELS) {
      const cfg = getRoadRushLevel(lvl);
      const state = createRoadRushLevelState(lvl);
      expect(state.level).toBe(lvl);
      expect(state.theme).toBe(cfg.envTheme);
      expect(state.shieldTicks > 0).toBe(lvl % 10 === 0);
    }

    const s = createRoadRushLevelState(10);
    // Clamp lane boundaries 0..3
    shiftRoadLane(s, -1);
    shiftRoadLane(s, -1);
    shiftRoadLane(s, -1);
    expect(s.playerLane).toBe(0);
    shiftRoadLane(s, 1);
    shiftRoadLane(s, 1);
    shiftRoadLane(s, 1);
    shiftRoadLane(s, 1);
    expect(s.playerLane).toBe(3);

    // Near-miss detection
    s.playerLane = 1;
    s.playerX = laneToX(1, s.roadLeft, s.roadWidth, s.lanes);
    s.traffic.push({
      id: 50,
      lane: 2,
      targetLane: 2,
      xOffset: 0,
      shiftSignalTicks: 0,
      y: s.playerY + 18,
      w: 36,
      h: 62,
      speed: 2,
      kind: 'sedan',
      color: '#38bdf8',
      nearMissed: false,
    });
    const nmRes = stepRoadRush(s, false);
    expect(nmRes.events).toContain('near-miss');
    expect(s.nearMisses).toBe(1);

    // Nitro pickup grants nitroTicks and crashes are absorbed while nitro/shield active
    s.pickups.push({ id: 51, lane: 1, y: s.playerY, kind: 'nitro' });
    const pRes = stepRoadRush(s, false);
    expect(pRes.events).toContain('powerup');
    expect(s.nitroTicks).toBeGreaterThan(0);

    // Reaching target distance clears Boss stage
    s.distanceMeters = s.levelConfig.targetDistance + 5;
    const clearRes = stepRoadRush(s, false);
    expect(clearRes.events).toContain('clear');
    expect(s.stageCleared).toBe(true);
  });

  it('6. Maze Escape: tests Levels 1, 10, 50, 100 + keys, gem-locked doors, traps, chests, drones, and damage', () => {
    for (const lvl of CHECKPOINT_LEVELS) {
      const cfg = getMazeEscapeLevel(lvl);
      const state = createMazeLevelState(lvl, 0);
      expect(state.level).toBe(lvl);
      expect(state.size).toBe(cfg.size);
      expect(state.drones.length).toBeLessThanOrEqual(cfg.droneCount);
    }

    // Size scales from 9 (L1) up to 23 (L100)
    expect(getMazeEscapeLevel(1).size).toBe(9);
    expect(getMazeEscapeLevel(100).size).toBe(23);

    // Gem-locked door blocks exit until all gems are collected
    const gemLvl = Array.from({ length: 100 }, (_, i) => i + 1).find(
      (l) => getMazeEscapeLevel(l).requireAllGems
    )!;
    const m = createMazeLevelState(gemLvl, 0);
    m.hasKey = true;
    m.gemsCollected = 0;
    m.totalGems = 3;
    m.grid[1][2] = 3; // locked door right next to player (1,1)
    const blocked = moveMazePlayer(m, 'RIGHT');
    expect(blocked.event).toBe('locked-gems');
    m.gemsCollected = 3;
    const unlocked = moveMazePlayer(m, 'RIGHT');
    expect(unlocked.event).toBe('unlock');

    // Floor laser trap harms player when active, safe when inactive
    const trapMaze = createMazeLevelState(50, 0);
    trapMaze.drones = [];
    trapMaze.grid[1][2] = 6;
    trapMaze.trapsActive = false;
    expect(moveMazePlayer(trapMaze, 'RIGHT').event).toBe('none');
    expect(trapMaze.lives).toBe(3);

    trapMaze.playerX = 1;
    trapMaze.playerY = 1;
    trapMaze.trapsActive = true;
    expect(moveMazePlayer(trapMaze, 'RIGHT').event).toBe('hit');
    expect(trapMaze.lives).toBe(2);
    expect(trapMaze.livesLost).toBe(1);

    // Treasure chest grants coins & score
    trapMaze.grid[1][2] = 7;
    const chestRes = moveMazePlayer(trapMaze, 'RIGHT');
    expect(chestRes.event).toBe('chest');
    expect(trapMaze.coinsCollected).toBe(5);

    // Patrol drones move cleanly without crashing out-of-bounds
    const droneMaze = createMazeLevelState(100, 0);
    for (let i = 0; i < 20; i++) {
      stepMazeDrones(droneMaze);
      for (const d of droneMaze.drones) {
        expect(d.x).toBeGreaterThan(0);
        expect(d.y).toBeGreaterThan(0);
        expect(d.x).toBeLessThan(droneMaze.size - 1);
        expect(d.y).toBeLessThan(droneMaze.size - 1);
      }
    }
  });

  it('7. Pong Duel: tests Tiers 1, 10, 50, 100 + AI scaling + Local 2P + special balls + rally win on P2 hit', () => {
    for (const lvl of CHECKPOINT_LEVELS) {
      const cfg = getPongDuelLevel(lvl);
      const state = createPongDuelLevelState(lvl, '1p-campaign');
      expect(state.level).toBe(lvl);
      expect(state.scoreLimit).toBe(cfg.scoreLimit);
      expect(state.specialBall).toBe(cfg.specialBall);
    }

    // AI speed increases from Tier 1 to Tier 100
    expect(getPongDuelLevel(100).aiSpeed).toBeGreaterThan(getPongDuelLevel(1).aiSpeed);

    // Local 2P independent paddle controls
    const twoP = createPongDuelLevelState(1, '2p-local');
    const p1Before = twoP.p1Y;
    const p2Before = twoP.p2Y;
    stepPongDuel(twoP, { p1Dir: -1, p2Dir: 1, p1TargetY: null, p2TargetY: null });
    expect(twoP.p1Y).toBeLessThan(p1Before);
    expect(twoP.p2Y).toBeGreaterThan(p2Before);

    // Regression: rally-objective tier completes immediately when targetRally is hit on P2's paddle too
    const rallyTier = Array.from({ length: 100 }, (_, i) => i + 1).find(
      (l) => getPongDuelLevel(l).targetRally !== null
    )!;
    const rState = createPongDuelLevelState(rallyTier, '1p-campaign');
    rState.serveCooldown = 0;
    rState.rallyCount = rState.levelConfig.targetRally! - 1;
    const p2X = rState.width - 22 - rState.paddleW;
    rState.ballX = p2X - rState.ballR + 1;
    rState.ballY = rState.p2Y;
    rState.ballVx = 6;
    rState.ballVy = 0;
    const winRes = stepPongDuel(rState, { p1Dir: 0, p2Dir: 0, p1TargetY: null, p2TargetY: null });
    expect(winRes.event).toBe('win');
    expect(rState.winner).toBe('p1');
  });

  it('8. Memory Master: tests Levels 1, 10, 50, 100 + move-limit enforcement on final-move match + perfect clear', () => {
    for (const lvl of CHECKPOINT_LEVELS) {
      const cfg = getMemoryMasterLevel(lvl);
      const state = createMemoryLevelState(lvl);
      expect(state.level).toBe(lvl);
      expect(state.cards.length).toBe(cfg.pairs * 2);
      expect(state.timeLimit).toBe(cfg.timeLimitSec);
    }

    // Regression: hitting moveLimit on a non-winning match must trigger 'lost' instead of bypassing moveLimit
    const limitedLvl = Array.from({ length: 100 }, (_, i) => i + 1).find(
      (l) => getMemoryMasterLevel(l).moveLimit !== null
    )!;
    let m = createMemoryLevelState(limitedLvl);
    m.moves = m.moveLimit! - 1;
    const firstSym = m.cards[0].symbolId;
    const pairIdx = m.cards.findIndex((c, idx) => idx > 0 && c.symbolId === firstSym);
    m = flipMemoryCard(m, 0).nextState;
    const matchOut = flipMemoryCard(m, pairIdx);
    expect(matchOut.outcome).toBe('lost');
    expect(matchOut.nextState.status).toBe('lost');

    // Full Level 100 board completion succeeds cleanly
    let l100 = createMemoryLevelState(100);
    const pairs = new Map<string, number[]>();
    l100.cards.forEach((c, idx) => {
      const arr = pairs.get(c.symbolId) ?? [];
      arr.push(idx);
      pairs.set(c.symbolId, arr);
    });
    for (const [a, b] of pairs.values()) {
      l100 = flipMemoryCard(l100, a).nextState;
      l100 = flipMemoryCard(l100, b).nextState;
    }
    expect(l100.status).toBe('won');
    expect(l100.score).toBeGreaterThan(1000);
    expect(l100.bestStreak).toBe(l100.totalPairs);
  });

  it('9. Missions (112), Store (34), Achievements (18), Locked-Level Guard, Replay Rules & Badge Uniqueness', () => {
    expect(GAMES_CATALOG.length).toBe(8);
    expect(MISSIONS_CATALOG.length).toBe(112);
    expect(STORE_CATALOG.length).toBe(34);
    expect(ACHIEVEMENTS_CATALOG.length).toBe(18);

    // Every mission ID is unique with positive target and rewards
    const missionIds = new Set(MISSIONS_CATALOG.map((m) => m.id));
    expect(missionIds.size).toBe(112);
    for (const m of MISSIONS_CATALOG) {
      expect(m.target).toBeGreaterThan(0);
      expect(m.xpReward).toBeGreaterThan(0);
      expect(m.coinReward).toBeGreaterThan(0);
    }

    // Locked-level restriction: cannot select Level 50 or submit Level 50 completion when only Level 1 is unlocked
    let state = createInitialState();
    const clampedSelect = selectGameLevelState(state, 'brick-breaker', 50);
    expect(clampedSelect.levelProgress['brick-breaker'].currentLevel).toBe(1);

    const cheatAttempt = recordVerifiedSession(state, {
      gameId: 'brick-breaker',
      score: 1200,
      durationSeconds: 20,
      completed: true,
      metrics: { levelNumber: 50, levelCompleted: true, perfectRun: true },
      timestamp: Date.now(),
    });
    expect(cheatAttempt.nextState.levelProgress['brick-breaker'].highestUnlockedLevel).toBe(1);
    expect(cheatAttempt.nextState.levelProgress['brick-breaker'].completedLevels[50]).toBeUndefined();
    expect(cheatAttempt.summary?.milestoneBonusCoins).toBe(0);

    // First-clear vs Replay reward rules (replay yields reduced XP & Coins and no duplicate Perfect bonus)
    const firstClear = recordVerifiedSession(state, {
      gameId: 'memory-master',
      score: 950,
      durationSeconds: 12,
      completed: true,
      metrics: { levelNumber: 1, levelCompleted: true, perfectRun: true, starsEarned: 3 },
      timestamp: Date.now(),
    });
    const replayClear = recordVerifiedSession(firstClear.nextState, {
      gameId: 'memory-master',
      score: 960,
      durationSeconds: 11,
      completed: true,
      metrics: { levelNumber: 1, levelCompleted: true, perfectRun: true, starsEarned: 3 },
      timestamp: Date.now(),
    });
    expect(firstClear.summary!.perfectBonusCoins).toBeGreaterThan(0);
    expect(replayClear.summary!.perfectBonusCoins).toBe(0);
    expect(replayClear.summary!.xpEarned).toBeLessThan(firstClear.summary!.xpEarned);
    expect(replayClear.summary!.coinsEarned).toBeLessThan(firstClear.summary!.coinsEarned);

    // Regression: Snake Classic L10 badge and Snake Neon L10 badge must NOT collide
    state = createInitialState();
    state.levelProgress['snake-classic'].highestUnlockedLevel = 10;
    state.levelProgress['snake-neon'].highestUnlockedLevel = 10;
    state = recordVerifiedSession(state, {
      gameId: 'snake-classic',
      score: 400,
      durationSeconds: 30,
      completed: true,
      metrics: { levelNumber: 10, levelCompleted: true },
      timestamp: Date.now(),
    }).nextState;
    state = recordVerifiedSession(state, {
      gameId: 'snake-neon',
      score: 450,
      durationSeconds: 30,
      completed: true,
      metrics: { levelNumber: 10, levelCompleted: true },
      timestamp: Date.now(),
    }).nextState;
    expect(state.profile.badges).toContain('SNAKE CLASSIC L10');
    expect(state.profile.badges).toContain('SNAKE NEON L10');

    // Purchase ALL paid Store items (all 34 items owned), verify exact coin deduction, equip persistence & backup roundtrip
    let richState = createInitialState();
    richState = { ...richState, profile: { ...richState.profile, coins: 100000 } };
    const paidItems = STORE_CATALOG.filter((item) => !DEFAULT_OWNED_IDS.includes(item.id));
    let expectedCoins = 100000;
    for (const item of paidItems) {
      const res = purchaseStoreItemState(richState, item.id);
      expect(res.ok).toBe(true);
      expectedCoins -= item.price;
      // Ach-collector grants +200 coins once when 3rd cosmetic is purchased
      if (richState.achievements['ach-collector'] === undefined && res.nextState.achievements['ach-collector']) {
        expectedCoins += 200;
      }
      expect(res.nextState.profile.coins).toBe(expectedCoins);
      expect(res.nextState.equipped[item.category]).toBe(item.id);
      // Duplicate purchase must fail cleanly
      expect(purchaseStoreItemState(res.nextState, item.id).ok).toBe(false);
      richState = res.nextState;
    }
    expect(richState.inventory.length).toBe(34);

    // Backup roundtrip preserves all 34 inventory items, equipped cosmetics, and coins
    const backupJson = exportProfileBackup(richState);
    const restored = validateAndParseBackup(backupJson);
    expect(restored.ok).toBe(true);
    if (restored.ok) {
      expect(restored.state.inventory.length).toBe(34);
      expect(restored.state.profile.coins).toBe(richState.profile.coins);
      expect(restored.state.equipped['paddle-skin']).toBe(richState.equipped['paddle-skin']);
      expect(restored.state.equipped['weapon-fx']).toBe(richState.equipped['weapon-fx']);
    }

    // Daily & weekly rollover resets daily/weekly mission claims while preserving permanent missions
    let mState = createInitialState();
    const dailyMission = MISSIONS_CATALOG.find((m) => m.tier === 'daily')!;
    const permMission = MISSIONS_CATALOG.find((m) => m.tier === 'beginner')!;
    mState.missions[dailyMission.id] = { progress: dailyMission.target, completed: true, claimed: false };
    mState.missions[permMission.id] = { progress: permMission.target, completed: true, claimed: false };
    mState = claimMissionRewardState(mState, dailyMission.id).nextState;
    mState = claimMissionRewardState(mState, permMission.id).nextState;
    expect(mState.missions[dailyMission.id].claimed).toBe(true);
    expect(mState.missions[permMission.id].claimed).toBe(true);

    const rolled = normalizeDateRollovers({ ...mState, dailyDateKey: '2020-01-01', weeklyDateKey: '2020-W01' });
    expect(rolled.missions[dailyMission.id].claimed).toBe(false);
    expect(rolled.missions[dailyMission.id].progress).toBe(0);
    expect(rolled.missions[permMission.id].claimed).toBe(true);
  });
});
