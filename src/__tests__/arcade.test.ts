import { describe, expect, it } from 'vitest';
import { GAMES_CATALOG, MISSIONS_CATALOG, STORE_CATALOG } from '../data/catalog';
import { getLevelMeta, TOTAL_LEVELS_PER_GAME } from '../data/levels';
import { buildBrickStage, createBrickBreakerState, launchStuckBalls, stepBrickBreaker } from '../games/brick-breaker/engine';
import { bfsReachable, createMazeLevelState, moveMazePlayer } from '../games/maze-escape/engine';
import {
  clearMismatchedCards,
  createMemoryMasterState,
  flipMemoryCard,
} from '../games/memory-master/engine';
import { createPongDuelState, stepPongDuel } from '../games/pong-duel/engine';
import { createRoadRushState, shiftRoadLane, stepRoadRush } from '../games/road-rush/engine';
import {
  createSnakeClassicState,
  queueSnakeDirection,
  stepSnakeClassic,
} from '../games/snake-classic/engine';
import {
  createSnakeNeonState,
  queueNeonDirection,
  stepSnakeNeon,
} from '../games/snake-neon/engine';
import { createSpaceDefenderState, spawnWaveEnemies, stepSpaceDefender } from '../games/space-defender/engine';
import {
  claimMissionRewardState,
  createInitialState,
  normalizeDateRollovers,
  purchaseStoreItemState,
  recordVerifiedSession,
  sanitizeAndHydrateSnapshot,
  validateAndParseBackup,
  validateSessionResult,
} from '../services/storage';
import { exportProfileBackup } from '../services/cloudInterface';

describe('MOBEEN POCKET ARCADE — Eight Game Engines & Progression Suite', () => {
  it('Game 1: Snake Classic moves, eats food, grows, and detects wall collision', () => {
    const state = createSnakeClassicState(14, false, 120);
    state.food = { x: state.snake[0].x + 1, y: state.snake[0].y };
    const { nextState, event } = stepSnakeClassic(state);
    expect(event).toBe('eat');
    expect(nextState.score).toBe(10);
    expect(nextState.snake.length).toBe(4);

    // Prevent illegal 180-degree self-reversal
    const reversed = queueSnakeDirection(nextState, 'LEFT');
    expect(reversed.queuedDirections.length).toBe(0);

    // Wall collision test
    let cur = nextState;
    for (let i = 0; i < 20 && !cur.gameOver; i++) {
      cur = stepSnakeClassic(cur).nextState;
    }
    expect(cur.gameOver).toBe(true);
  });

  it('Game 2: Snake Neon builds obstacle arenas and scores on orbs', () => {
    const state = createSnakeNeonState('prism-fortress', 'hyper');
    expect(state.obstacles.length).toBeGreaterThan(10);
    state.food = { x: state.snake[0].x + 1, y: state.snake[0].y };
    const { nextState, event } = stepSnakeNeon(state);
    expect(event).toBe('eat');
    expect(nextState.score).toBeGreaterThan(0);

    const turned = queueNeonDirection(nextState, 'UP');
    expect(turned.queued[0]).toBe('UP');
  });

  it('Game 3: Space Defender fires projectiles, destroys enemies, and spawns wave bosses', () => {
    const state = createSpaceDefenderState(440, 540);
    expect(state.enemies.length).toBeGreaterThan(0);
    const initialEnemyCount = state.enemies.length;

    // Position player right under first enemy and fire
    const target = state.enemies[0];
    target.vx = 0;
    target.y = 320;
    state.playerX = target.x;
    const { events } = stepSpaceDefender(state, { moveDir: 0, targetX: null, firing: true });
    expect(events).toContain('shoot');
    expect(state.bullets.length).toBeGreaterThan(0);

    // Simulate ticks until bullet hits target
    for (let i = 0; i < 45; i++) {
      stepSpaceDefender(state, { moveDir: 0, targetX: target.x, firing: true });
    }
    expect(state.score).toBeGreaterThan(0);
    expect(state.enemies.length).toBeLessThan(initialEnemyCount);

    // Verify Wave 3 spawns a Sector Boss
    const bossWave = spawnWaveEnemies(3, 440, 100);
    expect(bossWave.enemies.some((e) => e.kind === 'boss')).toBe(true);
  });

  it('Game 4: Brick Breaker launches ball, bounces, and shatters bricks', () => {
    const state = createBrickBreakerState(440, 520, 1);
    expect(state.bricks.length).toBeGreaterThan(20);
    launchStuckBalls(state);
    expect(state.balls[0].stuckToPaddle).toBe(false);

    // Aim ball directly below a brick
    const targetBrick = state.bricks[state.bricks.length - 1];
    state.balls[0].x = targetBrick.x + targetBrick.w / 2;
    state.balls[0].y = targetBrick.y + targetBrick.h + 4;
    state.balls[0].vx = 0;
    state.balls[0].vy = -5;

    const { events } = stepBrickBreaker(state, { moveDir: 0, targetX: null, launch: false });
    expect(events).toContain('break');
    expect(state.score).toBeGreaterThan(0);
  });

  it('Game 5: Pong Duel supports AI and Local 2P scoring to match victory', () => {
    const state = createPongDuelState('1p-ai', 'easy', 2);
    state.serveCooldown = 0;
    state.ballX = state.width + 5;
    state.ballVx = 10;
    const r1 = stepPongDuel(state, { p1Dir: 0, p2Dir: 0, p1TargetY: null, p2TargetY: null });
    expect(r1.event).toBe('score');
    expect(state.p1Score).toBe(1);

    state.serveCooldown = 0;
    state.ballX = state.width + 5;
    state.ballVx = 10;
    const r2 = stepPongDuel(state, { p1Dir: 0, p2Dir: 0, p1TargetY: null, p2TargetY: null });
    expect(r2.event).toBe('win');
    expect(state.winner).toBe('p1');
  });

  it('Game 6: Road Rush shifts lanes, accumulates distance, and detects traffic collision', () => {
    const state = createRoadRushState('neon-highway');
    shiftRoadLane(state, 1);
    expect(state.playerLane).toBe(2);

    for (let i = 0; i < 30; i++) {
      stepRoadRush(state, true);
    }
    expect(state.distanceMeters).toBeGreaterThan(20);
    expect(state.score).toBeGreaterThan(0);

    // Force collision without shield
    state.shieldTicks = 0;
    state.nitroTicks = 0;
    state.traffic.push({
      id: 999,
      lane: state.playerLane,
      targetLane: state.playerLane,
      xOffset: 0,
      shiftSignalTicks: 0,
      y: state.playerY,
      w: 36,
      h: 62,
      speed: 2,
      kind: 'sedan',
      color: '#fff',
      nearMissed: false,
    });
    const { events } = stepRoadRush(state, false);
    expect(events).toContain('crash');
    expect(state.gameOver).toBe(true);
  });

  it('Game 7: Maze Escape generates solvable maze with key, locked door, and exit', () => {
    const state = createMazeLevelState(1, 0);
    expect(state.size).toBe(9);
    expect(state.grid[state.exitY][state.exitX]).toBe(5);
    const hasKeyTile = state.grid.some((row) => row.includes(2));
    expect(hasKeyTile).toBe(true);

    // Direct exit test once unlocked
    state.hasKey = true;
    state.playerX = state.exitX - 1;
    state.playerY = state.exitY;
    state.grid[state.playerY][state.playerX] = 0;
    const { event } = moveMazePlayer(state, 'RIGHT');
    expect(event).toBe('clear');
    expect(state.status).toBe('level-clear');
  });

  it('Game 8: Memory Master matches pairs, handles mismatches, and wins board', () => {
    let state = createMemoryMasterState('4x3');
    expect(state.cards.length).toBe(12);

    // Find a mismatch first
    const firstSym = state.cards[0].symbolId;
    const diffIdx = state.cards.findIndex((c) => c.symbolId !== firstSym);
    state = flipMemoryCard(state, 0).nextState;
    const mismatchRes = flipMemoryCard(state, diffIdx);
    expect(mismatchRes.outcome).toBe('mismatch');
    state = clearMismatchedCards(mismatchRes.nextState);
    expect(state.flippedIndices.length).toBe(0);

    // Match every pair cleanly
    const bySym = new Map<string, number[]>();
    state.cards.forEach((c, idx) => {
      const list = bySym.get(c.symbolId) ?? [];
      list.push(idx);
      bySym.set(c.symbolId, list);
    });
    for (const [a, b] of bySym.values()) {
      state = flipMemoryCard(state, a).nextState;
      state = flipMemoryCard(state, b).nextState;
    }
    expect(state.status).toBe('won');
    expect(state.score).toBeGreaterThan(0);
  });

  it('Progression: validates scores, completes missions, prevents duplicate claims, and deducts store coins', () => {
    let state = createInitialState();

    // Invalid tampered score must be rejected
    expect(
      validateSessionResult({
        gameId: 'snake-classic',
        score: 9999999,
        durationSeconds: 10,
        completed: false,
        metrics: {},
        timestamp: Date.now(),
      }).valid
    ).toBe(false);

    // Verified Snake Classic 150-pt run should complete 'beg-snake-100' mission and 'ach-first-coin'
    const run = recordVerifiedSession(state, {
      gameId: 'snake-classic',
      score: 150,
      durationSeconds: 45,
      completed: false,
      metrics: { foodEaten: 15 },
      timestamp: Date.now(),
    });
    expect(run.summary).not.toBeNull();
    expect(run.summary?.isNewHighScore).toBe(true);
    state = run.nextState;
    expect(state.missions['beg-snake-100'].completed).toBe(true);
    expect(state.achievements['ach-first-coin']).toBeDefined();

    // Claim mission reward once; second attempt must be blocked
    const claim1 = claimMissionRewardState(state, 'beg-snake-100');
    expect(claim1.claimed).toBe(true);
    expect(claim1.coins).toBe(75);
    const claim2 = claimMissionRewardState(claim1.nextState, 'beg-snake-100');
    expect(claim2.claimed).toBe(false);
    state = claim1.nextState;

    // Purchase store item & verify actual coin deduction + ownership check
    const coinsBefore = state.profile.coins;
    const buy1 = purchaseStoreItemState(state, 'avatar-pixel-knight'); // 150 coins
    expect(buy1.ok).toBe(true);
    expect(buy1.nextState.profile.coins).toBe(coinsBefore - 150);
    expect(buy1.nextState.inventory).toContain('avatar-pixel-knight');

    const buyDuplicate = purchaseStoreItemState(buy1.nextState, 'avatar-pixel-knight');
    expect(buyDuplicate.ok).toBe(false);

    // Insufficient coins must reject purchase cleanly without deducting coins
    const poorState = {
      ...buy1.nextState,
      profile: { ...buy1.nextState.profile, coins: 10 },
    };
    const buyTooExpensive = purchaseStoreItemState(poorState, 'avatar-crown-master');
    expect(buyTooExpensive.ok).toBe(false);
    expect(buyTooExpensive.nextState.profile.coins).toBe(10);
  });

  it('Backup & Rollover: exports/restores valid backups and safely rejects corrupted or tampered JSON', () => {
    let state = createInitialState();
    state.profile.displayName = 'SARDAR BACKUP';
    state = recordVerifiedSession(state, {
      gameId: 'road-rush',
      score: 640,
      durationSeconds: 32,
      completed: false,
      metrics: { distanceMeters: 920, coinsCollected: 12 },
      timestamp: Date.now(),
    }).nextState;

    // Valid roundtrip export -> parse
    const exported = exportProfileBackup(state);
    const parsed = validateAndParseBackup(exported);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.state.profile.displayName).toBe('SARDAR BACKUP');
      expect(parsed.state.stats['road-rush'].highScore).toBe(640);
    }

    // Corrupted JSON syntax
    expect(validateAndParseBackup('{not valid json').ok).toBe(false);
    // Wrong platform
    expect(validateAndParseBackup(JSON.stringify({ platform: 'OTHER', data: state })).ok).toBe(false);
    // Negative coins tampering
    const negCoins = JSON.parse(exported);
    negCoins.data.profile.coins = -500;
    expect(validateAndParseBackup(JSON.stringify(negCoins)).ok).toBe(false);
    // Out-of-bounds tampered high score
    const badScore = JSON.parse(exported);
    badScore.data.stats['snake-classic'].highScore = 9999999;
    expect(validateAndParseBackup(JSON.stringify(badScore)).ok).toBe(false);

    // Daily & weekly rollover resets daily/weekly counters while preserving high scores & coins
    const staleDateState = {
      ...state,
      dailyDateKey: '2020-01-01',
      weeklyDateKey: '2020-W01',
      dailyGamesPlayed: 5,
      weeklyGamesPlayed: 15,
    };
    const rolled = normalizeDateRollovers(staleDateState);
    expect(rolled.dailyGamesPlayed).toBe(0);
    expect(rolled.weeklyGamesPlayed).toBe(0);
    expect(rolled.stats['road-rush'].highScore).toBe(640);
  });

  it('800-Level Expansion: validates 100 progressive levels for all 8 games, 100 unique solvable mazes, and 108+ missions', () => {
    expect(TOTAL_LEVELS_PER_GAME).toBe(100);
    expect(MISSIONS_CATALOG.length).toBeGreaterThanOrEqual(100);
    expect(STORE_CATALOG.length).toBeGreaterThanOrEqual(30);

    // Every one of the 8 games must generate 100 valid levels with Boss/Special on every 10th
    for (const game of GAMES_CATALOG) {
      for (let lvl = 1; lvl <= 100; lvl++) {
        const meta = getLevelMeta(game.id, lvl);
        expect(meta.level).toBe(lvl);
        expect(meta.isBossOrSpecial).toBe(lvl % 10 === 0);
        expect(meta.xpReward).toBeGreaterThan(0);
        expect(meta.coinReward).toBeGreaterThan(0);
      }
    }

    // All 100 Brick Breaker levels generate breakable bricks
    for (let lvl = 1; lvl <= 100; lvl++) {
      const bricks = buildBrickStage(lvl, 440);
      expect(bricks.filter((b) => b.kind !== 'steel').length).toBeGreaterThan(0);
    }

    // All 100 Maze Escape levels are genuinely unique AND BFS-solvable (key reachable before door, exit reachable after unlock)
    const mazeSignatures = new Set<string>();
    for (let lvl = 1; lvl <= 100; lvl++) {
      const m = createMazeLevelState(lvl, 0);
      const sig = m.grid.map((row) => row.join('')).join('|');
      mazeSignatures.add(sig);

      // Verify Gold Key exists and is reachable without crossing locked doors
      const preDoor = bfsReachable(m.grid, 1, 1, new Set([1, 3, 5]));
      let keyFoundAndReachable = false;
      for (let y = 0; y < m.size; y++) {
        for (let x = 0; x < m.size; x++) {
          if (m.grid[y][x] === 2 && preDoor.has(`${x},${y}`)) {
            keyFoundAndReachable = true;
          }
        }
      }
      expect(keyFoundAndReachable).toBe(true);

      // Verify Exit is reachable once locked doors are opened
      const postDoor = bfsReachable(m.grid, 1, 1, new Set([1]));
      expect(postDoor.has(`${m.exitX},${m.exitY}`)).toBe(true);
    }
    expect(mazeSignatures.size).toBe(100);
  });

  it('Level Unlocking, 10th-Level Milestone Bonus Non-Duplication & v1->v2 Save Backward Compatibility', () => {
    // Simulate legacy v1 save (no levelProgress field)
    const legacyV1Save = {
      version: 1,
      profile: {
        id: 'guest-legacy',
        displayName: 'LEGACY MOBEEN',
        title: 'Arcade Ace',
        mode: 'guest' as const,
        createdAt: 1700000000000,
        xp: 1250,
        coins: 540,
        totalCoinsEarned: 900,
        badges: ['Guest Founder', 'Snake Ace'],
      },
      inventory: ['snake-skin-cyber-cyan', 'avatar-pixel-knight'],
      equipped: {
        'snake-skin': 'snake-skin-cyber-cyan',
        'ship-skin': 'ship-skin-vanguard',
        'vehicle-skin': 'vehicle-skin-crimson-gt',
        'pixel-theme': 'pixel-theme-obsidian',
        avatar: 'avatar-pixel-knight',
        background: 'bg-obsidian',
        effect: 'fx-standard',
      },
      stats: {
        'snake-classic': { plays: 9, highScore: 340, totalScore: 1800 },
      },
    };

    let state = sanitizeAndHydrateSnapshot(legacyV1Save as never);
    // All existing player data preserved intact!
    expect(state.profile.displayName).toBe('LEGACY MOBEEN');
    expect(state.profile.xp).toBe(1250);
    expect(state.profile.coins).toBe(540);
    expect(state.inventory).toContain('avatar-pixel-knight');
    expect(state.equipped.avatar).toBe('avatar-pixel-knight');
    expect(state.equipped['paddle-skin']).toBe('paddle-skin-neon-edge');
    expect(state.stats['snake-classic'].highScore).toBe(340);
    expect(state.levelProgress['snake-classic'].highestUnlockedLevel).toBe(1);

    // Completing Level 1 unlocks Level 2
    const clear1 = recordVerifiedSession(state, {
      gameId: 'snake-classic',
      score: 180,
      durationSeconds: 30,
      completed: true,
      metrics: { levelNumber: 1, levelCompleted: true, perfectRun: true, foodEaten: 6 },
      timestamp: Date.now(),
    });
    expect(clear1.summary?.unlockedNextLevel).toBe(2);
    expect(clear1.summary?.perfectBonusCoins).toBeGreaterThan(0);
    expect(clear1.nextState.levelProgress['snake-classic'].highestUnlockedLevel).toBe(2);

    // Unlock up to Level 10 and verify Boss Milestone bonus is awarded ONCE and never duplicated on replay
    state = {
      ...clear1.nextState,
      levelProgress: {
        ...clear1.nextState.levelProgress,
        'snake-classic': {
          ...clear1.nextState.levelProgress['snake-classic'],
          highestUnlockedLevel: 10,
          currentLevel: 10,
        },
      },
    };
    const bossFirst = recordVerifiedSession(state, {
      gameId: 'snake-classic',
      score: 480,
      durationSeconds: 45,
      completed: true,
      metrics: { levelNumber: 10, levelCompleted: true, perfectRun: true, foodEaten: 11 },
      timestamp: Date.now(),
    });
    expect(bossFirst.summary?.milestoneBonusCoins).toBeGreaterThan(0);
    expect(bossFirst.nextState.levelProgress['snake-classic'].highestUnlockedLevel).toBe(11);

    // Replaying Boss Level 10 must NOT award duplicate milestone bonus
    const bossReplay = recordVerifiedSession(bossFirst.nextState, {
      gameId: 'snake-classic',
      score: 520,
      durationSeconds: 42,
      completed: true,
      metrics: { levelNumber: 10, levelCompleted: true, perfectRun: true, foodEaten: 11 },
      timestamp: Date.now(),
    });
    expect(bossReplay.summary?.milestoneBonusCoins).toBe(0);
  });
});
