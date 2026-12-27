export type RoadTheme = 'neon-highway' | 'desert-canyon' | 'midnight-rain';

export interface TrafficCar {
  id: number;
  lane: number; // 0..3
  y: number;
  w: number;
  h: number;
  speed: number;
  kind: 'sedan' | 'truck' | 'racer';
  color: string;
}

export interface RoadPickup {
  id: number;
  lane: number;
  y: number;
  kind: 'coin' | 'shield' | 'magnet' | 'nitro';
}

export interface RoadRushState {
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
  shieldTicks: number;
  magnetTicks: number;
  nitroTicks: number;
  scrollOffset: number;
  spawnTimer: number;
  pickupTimer: number;
  traffic: TrafficCar[];
  pickups: RoadPickup[];
  theme: RoadTheme;
  nextId: number;
  gameOver: boolean;
}

export function laneToX(lane: number, roadLeft: number, roadWidth: number, lanes = 4): number {
  const laneW = roadWidth / lanes;
  return roadLeft + laneW * (lane + 0.5);
}

export function createRoadRushState(theme: RoadTheme = 'neon-highway', width = 420, height = 540): RoadRushState {
  const roadLeft = 50;
  const roadWidth = width - 100;
  return {
    width,
    height,
    roadLeft,
    roadWidth,
    lanes: 4,
    playerLane: 1,
    playerX: laneToX(1, roadLeft, roadWidth, 4),
    playerY: height - 86,
    speed: 5.4,
    distanceMeters: 0,
    score: 0,
    coinsCollected: 0,
    shieldTicks: 0,
    magnetTicks: 0,
    nitroTicks: 0,
    scrollOffset: 0,
    spawnTimer: 35,
    pickupTimer: 55,
    traffic: [],
    pickups: [],
    theme,
    nextId: 1,
    gameOver: false,
  };
}

export function shiftRoadLane(state: RoadRushState, delta: -1 | 1): void {
  if (state.gameOver) return;
  state.playerLane = Math.max(0, Math.min(state.lanes - 1, state.playerLane + delta));
}

export function stepRoadRush(
  state: RoadRushState,
  turboHeld: boolean
): { events: Array<'coin' | 'powerup' | 'shield-hit' | 'crash'> } {
  const events: Array<'coin' | 'powerup' | 'shield-hit' | 'crash'> = [];
  if (state.gameOver) return { events };

  if (state.shieldTicks > 0) state.shieldTicks--;
  if (state.magnetTicks > 0) state.magnetTicks--;
  if (state.nitroTicks > 0) state.nitroTicks--;

  const baseSpeed = Math.min(13.5, 5.4 + state.distanceMeters / 340);
  const effectiveSpeed = baseSpeed * (state.nitroTicks > 0 ? 1.5 : turboHeld ? 1.25 : 1);
  state.speed = effectiveSpeed;

  state.scrollOffset = (state.scrollOffset + effectiveSpeed * 1.4) % 48;
  state.distanceMeters += effectiveSpeed * 0.28;
  state.score += effectiveSpeed * (turboHeld || state.nitroTicks > 0 ? 0.45 : 0.25);

  // Smooth lateral lane interpolation
  const targetX = laneToX(state.playerLane, state.roadLeft, state.roadWidth, state.lanes);
  state.playerX += (targetX - state.playerX) * 0.24;

  // Spawn traffic
  state.spawnTimer--;
  if (state.spawnTimer <= 0) {
    state.spawnTimer = Math.max(22, Math.round(58 - state.distanceMeters / 90));
    const lane = Math.floor(Math.random() * state.lanes);
    // Avoid spawning impossibly blocked 4-lane wall
    const recentInY = state.traffic.filter((c) => c.y < 140);
    const blockedLanes = new Set(recentInY.map((c) => c.lane));
    if (blockedLanes.size < 3 && !blockedLanes.has(lane)) {
      const roll = Math.random();
      const kind: TrafficCar['kind'] = roll < 0.25 ? 'truck' : roll < 0.55 ? 'racer' : 'sedan';
      const palette = ['#38bdf8', '#a855f7', '#fb7185', '#f59e0b', '#94a3b8'];
      state.traffic.push({
        id: state.nextId++,
        lane,
        y: -85,
        w: kind === 'truck' ? 42 : 36,
        h: kind === 'truck' ? 88 : 62,
        speed: kind === 'racer' ? 3.2 : kind === 'truck' ? 1.8 : 2.4,
        kind,
        color: palette[Math.floor(Math.random() * palette.length)],
      });
    }
  }

  // Spawn pickups
  state.pickupTimer--;
  if (state.pickupTimer <= 0) {
    state.pickupTimer = 42 + Math.floor(Math.random() * 35);
    const lane = Math.floor(Math.random() * state.lanes);
    const r = Math.random();
    const kind: RoadPickup['kind'] =
      r < 0.72 ? 'coin' : r < 0.83 ? 'shield' : r < 0.92 ? 'magnet' : 'nitro';
    state.pickups.push({
      id: state.nextId++,
      lane,
      y: -30,
      kind,
    });
  }

  // Update traffic & check collisions
  const remainingTraffic: TrafficCar[] = [];
  for (const car of state.traffic) {
    car.y += effectiveSpeed - car.speed * 0.45;
    if (car.y > state.height + 100) continue;

    const cx = laneToX(car.lane, state.roadLeft, state.roadWidth, state.lanes);
    const hitX = Math.abs(cx - state.playerX) < (car.w + 34) * 0.44;
    const hitY = Math.abs(car.y - state.playerY) < (car.h + 58) * 0.43;

    if (hitX && hitY) {
      if (state.shieldTicks > 0 || state.nitroTicks > 0) {
        if (state.shieldTicks > 0) state.shieldTicks = 0;
        state.score += 60;
        events.push('shield-hit');
        continue; // Smash car safely
      } else {
        state.gameOver = true;
        events.push('crash');
        remainingTraffic.push(car);
        continue;
      }
    }
    remainingTraffic.push(car);
  }
  state.traffic = remainingTraffic;

  // Update pickups
  state.pickups = state.pickups.filter((pk) => {
    pk.y += effectiveSpeed * 0.92;
    if (pk.y > state.height + 40) return false;
    const px = laneToX(pk.lane, state.roadLeft, state.roadWidth, state.lanes);
    const catchDistX = state.magnetTicks > 0 && pk.kind === 'coin' ? 140 : 32;
    if (Math.abs(px - state.playerX) < catchDistX && Math.abs(pk.y - state.playerY) < 42) {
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

  return { events };
}
