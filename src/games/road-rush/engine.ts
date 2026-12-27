import { getRoadRushLevel } from '../../data/levels';
import type { RoadEnvTheme, RoadRushLevelConfig } from '../../data/levels';

export type RoadTheme = RoadEnvTheme;

export interface TrafficCar {
  id: number;
  lane: number; // 0..3
  targetLane: number;
  xOffset: number; // smooth visual shift
  shiftSignalTicks: number; // blinks amber before shifting
  y: number;
  w: number;
  h: number;
  speed: number;
  kind: 'sedan' | 'truck' | 'racer';
  color: string;
  nearMissed: boolean;
}

export interface RoadPickup {
  id: number;
  lane: number;
  y: number;
  kind: 'coin' | 'shield' | 'magnet' | 'nitro';
}

export interface RoadRushState {
  level: number;
  levelConfig: RoadRushLevelConfig;
  width: number;
  height: number;
  roadLeft: number;
  roadWidth: number;
  lanes: number;
  playerLane: number;
  playerX: number;
  playerY: number;
  speed: number;
  distanceMeters: number;
  score: number;
  coinsCollected: number;
  nearMisses: number;
  shieldTicks: number;
  shieldUsed: boolean;
  magnetTicks: number;
  nitroTicks: number;
  scrollOffset: number;
  spawnTimer: number;
  pickupTimer: number;
  timeLeftSec: number | null;
  traffic: TrafficCar[];
  pickups: RoadPickup[];
  theme: RoadTheme;
  nextId: number;
  stageCleared: boolean;
  gameOver: boolean;
}

export function laneToX(lane: number, roadLeft: number, roadWidth: number, lanes = 4): number {
  const laneW = roadWidth / lanes;
  return roadLeft + laneW * (lane + 0.5);
}

export function createRoadRushLevelState(level = 1, width = 420, height = 540): RoadRushState {
  const cfg = getRoadRushLevel(level);
  const roadLeft = 50;
  const roadWidth = width - 100;
  return {
    level: cfg.level,
    levelConfig: cfg,
    width,
    height,
    roadLeft,
    roadWidth,
    lanes: 4,
    playerLane: 1,
    playerX: laneToX(1, roadLeft, roadWidth, 4),
    playerY: height - 86,
    speed: cfg.baseSpeed,
    distanceMeters: 0,
    score: 0,
    coinsCollected: 0,
    nearMisses: 0,
    shieldTicks: cfg.isBossOrSpecial ? 240 : 0,
    shieldUsed: false,
    magnetTicks: 0,
    nitroTicks: 0,
    scrollOffset: 0,
    spawnTimer: 32,
    pickupTimer: 45,
    timeLeftSec: cfg.timeLimitSec,
    traffic: [],
    pickups: [],
    theme: cfg.envTheme,
    nextId: 1,
    stageCleared: false,
    gameOver: false,
  };
}

/**
 * Backward-compatible factory signature for existing unit tests.
 */
export function createRoadRushState(theme: RoadTheme = 'neon-highway', width = 420, height = 540): RoadRushState {
  const s = createRoadRushLevelState(1, width, height);
  return { ...s, theme };
}

export function shiftRoadLane(state: RoadRushState, delta: -1 | 1): void {
  if (state.gameOver || state.stageCleared) return;
  state.playerLane = Math.max(0, Math.min(state.lanes - 1, state.playerLane + delta));
}

function checkRoadObjective(s: RoadRushState): boolean {
  const cfg = s.levelConfig;
  switch (cfg.objectiveType) {
    case 'distance':
    case 'time-trial':
    case 'boss-sprint':
      return s.distanceMeters >= cfg.targetDistance;
    case 'coins':
      return s.coinsCollected >= cfg.targetCoins;
    case 'near-miss':
      return s.nearMisses >= cfg.targetNearMisses;
  }
}

export function stepRoadRush(
  state: RoadRushState,
  turboHeld: boolean
): { events: Array<'coin' | 'powerup' | 'near-miss' | 'shield-hit' | 'clear' | 'crash'> } {
  const events: Array<'coin' | 'powerup' | 'near-miss' | 'shield-hit' | 'clear' | 'crash'> = [];
  if (state.gameOver || state.stageCleared) return { events };

  if (state.shieldTicks > 0) state.shieldTicks--;
  if (state.magnetTicks > 0) state.magnetTicks--;
  if (state.nitroTicks > 0) state.nitroTicks--;

  const baseSpeed = Math.min(14, state.levelConfig.baseSpeed + state.distanceMeters / 420);
  const effectiveSpeed = baseSpeed * (state.nitroTicks > 0 ? 1.48 : turboHeld ? 1.25 : 1);
  state.speed = effectiveSpeed;

  state.scrollOffset = (state.scrollOffset + effectiveSpeed * 1.4) % 48;
  state.distanceMeters += effectiveSpeed * 0.3;
  state.score += effectiveSpeed * (turboHeld || state.nitroTicks > 0 ? 0.45 : 0.25);

  const targetX = laneToX(state.playerLane, state.roadLeft, state.roadWidth, state.lanes);
  state.playerX += (targetX - state.playerX) * 0.25;

  // Spawn traffic respecting stage density
  state.spawnTimer--;
  if (state.spawnTimer <= 0) {
    state.spawnTimer = Math.max(20, Math.round(state.levelConfig.trafficDensity - state.distanceMeters / 180));
    const lane = Math.floor(Math.random() * state.lanes);
    const recentInY = state.traffic.filter((c) => c.y < 145);
    const blockedLanes = new Set(recentInY.map((c) => c.lane));
    if (blockedLanes.size < 3 && !blockedLanes.has(lane)) {
      const roll = Math.random();
      const kind: TrafficCar['kind'] = roll < 0.25 ? 'truck' : roll < 0.55 ? 'racer' : 'sedan';
      const palette = ['#38bdf8', '#a855f7', '#fb7185', '#f59e0b', '#94a3b8'];

      // Lane-changing traffic signals fairly before shifting
      let targetLane = lane;
      let shiftSignalTicks = 0;
      if (state.levelConfig.laneChangers && kind !== 'truck' && Math.random() < 0.24) {
        const candidates = [lane - 1, lane + 1].filter((l) => l >= 0 && l < state.lanes && !blockedLanes.has(l));
        if (candidates.length > 0) {
          targetLane = candidates[Math.floor(Math.random() * candidates.length)];
          shiftSignalTicks = 42;
        }
      }

      state.traffic.push({
        id: state.nextId++,
        lane,
        targetLane,
        xOffset: 0,
        shiftSignalTicks,
        y: -85,
        w: kind === 'truck' ? 42 : 36,
        h: kind === 'truck' ? 88 : 62,
        speed: kind === 'racer' ? 3.2 : kind === 'truck' ? 1.8 : 2.4,
        kind,
        color: palette[Math.floor(Math.random() * palette.length)],
        nearMissed: false,
      });
    }
  }

  // Spawn pickups (extra coins on coin-objective stages)
  state.pickupTimer--;
  if (state.pickupTimer <= 0) {
    const coinStage = state.levelConfig.objectiveType === 'coins';
    state.pickupTimer = (coinStage ? 26 : 40) + Math.floor(Math.random() * 28);
    const lane = Math.floor(Math.random() * state.lanes);
    const r = Math.random();
    const kind: RoadPickup['kind'] =
      r < (coinStage ? 0.82 : 0.72) ? 'coin' : r < 0.85 ? 'shield' : r < 0.93 ? 'magnet' : 'nitro';
    state.pickups.push({ id: state.nextId++, lane, y: -30, kind });
  }

  // Update traffic, lane-changers, near-misses & collisions
  const laneW = state.roadWidth / state.lanes;
  const remainingTraffic: TrafficCar[] = [];
  for (const car of state.traffic) {
    car.y += effectiveSpeed - car.speed * 0.45;
    if (car.y > state.height + 100) continue;

    if (car.targetLane !== car.lane && car.y > 40 && car.y < state.playerY - 120) {
      if (car.shiftSignalTicks > 0) {
        car.shiftSignalTicks--;
      } else {
        const dir = Math.sign(car.targetLane - car.lane);
        car.xOffset += dir * 2.2;
        if (Math.abs(car.xOffset) >= laneW) {
          car.lane = car.targetLane;
          car.xOffset = 0;
        }
      }
    }

    const cx = laneToX(car.lane, state.roadLeft, state.roadWidth, state.lanes) + car.xOffset;
    const dx = Math.abs(cx - state.playerX);
    const dy = Math.abs(car.y - state.playerY);
    const hitX = dx < (car.w + 32) * 0.43;
    const hitY = dy < (car.h + 56) * 0.42;

    if (hitX && hitY) {
      if (state.shieldTicks > 0 || state.nitroTicks > 0) {
        if (state.shieldTicks > 0) {
          state.shieldTicks = 0;
          state.shieldUsed = true;
        }
        state.score += 60;
        events.push('shield-hit');
        continue;
      } else {
        state.gameOver = true;
        events.push('crash');
        remainingTraffic.push(car);
        continue;
      }
    }

    // Near-miss detection when cleanly passing close alongside traffic
    if (!car.nearMissed && car.y > state.playerY + 12 && dx < laneW * 1.25) {
      car.nearMissed = true;
      state.nearMisses += 1;
      state.score += 35;
      events.push('near-miss');
    }

    remainingTraffic.push(car);
  }
  state.traffic = remainingTraffic;

  // Update pickups
  state.pickups = state.pickups.filter((pk) => {
    pk.y += effectiveSpeed * 0.92;
    if (pk.y > state.height + 40) return false;
    const px = laneToX(pk.lane, state.roadLeft, state.roadWidth, state.lanes);
    const catchDistX = state.magnetTicks > 0 && pk.kind === 'coin' ? 150 : 34;
    if (Math.abs(px - state.playerX) < catchDistX && Math.abs(pk.y - state.playerY) < 44) {
      if (pk.kind === 'coin') {
        state.coinsCollected += 1;
        state.score += 45;
        events.push('coin');
      } else {
        state.score += 80;
        events.push('powerup');
        if (pk.kind === 'shield') state.shieldTicks = 480;
        else if (pk.kind === 'magnet') state.magnetTicks = 420;
        else if (pk.kind === 'nitro') state.nitroTicks = 240;
      }
      return false;
    }
    return true;
  });

  if (!state.gameOver && checkRoadObjective(state)) {
    state.stageCleared = true;
    state.score += 200 + state.level * 12;
    events.push('clear');
  }

  return { events };
}
