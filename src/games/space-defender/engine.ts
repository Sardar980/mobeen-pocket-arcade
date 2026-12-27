import { createSeededRng, getSpaceDefenderLevel } from '../../data/levels';
import type { SpaceDefenderLevelConfig } from '../../data/levels';

export interface SpaceBullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fromPlayer: boolean;
  color: string;
}

export interface SpaceEnemy {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  vx: number;
  vy: number;
  kind: 'scout' | 'zig' | 'heavy' | 'asteroid' | 'boss';
  fireCooldown: number;
  phase: number;
}

export interface SpacePowerUp {
  x: number;
  y: number;
  vy: number;
  kind: 'triple' | 'shield' | 'rapid' | 'heal';
}

export interface SpaceParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export interface SpaceDefenderState {
  level: number;
  levelConfig: SpaceDefenderLevelConfig;
  width: number;
  height: number;
  playerX: number;
  playerY: number;
  playerW: number;
  playerH: number;
  hp: number;
  maxHp: number;
  shieldTicks: number;
  tripleTicks: number;
  rapidTicks: number;
  fireCooldown: number;
  wave: number;
  totalWaves: number;
  wavesCleared: number;
  bossesDefeated: number;
  score: number;
  enemies: SpaceEnemy[];
  bullets: SpaceBullet[];
  powerUps: SpacePowerUp[];
  particles: SpaceParticle[];
  stars: Array<{ x: number; y: number; spd: number; size: number }>;
  nextEnemyId: number;
  weaponColor: string;
  missionComplete: boolean;
  gameOver: boolean;
}

export function spawnWaveEnemies(
  wave: number,
  width: number,
  nextIdStart: number,
  cfg?: SpaceDefenderLevelConfig
): { enemies: SpaceEnemy[]; nextId: number } {
  const enemies: SpaceEnemy[] = [];
  let id = nextIdStart;
  const rng = createSeededRng((cfg?.seed ?? 3000) + wave * 37);

  const isBossWave = cfg ? cfg.hasBoss && wave === cfg.wavesInMission : wave % 3 === 0;
  const speedScale = cfg?.enemySpeedScale ?? 1;
  const hpScale = cfg?.enemyHpScale ?? 1;

  if (isBossWave) {
    const bossHp = cfg ? cfg.bossHp : 28 + wave * 8;
    enemies.push({
      id: id++,
      x: width / 2,
      y: 78,
      w: 98,
      h: 48,
      hp: bossHp,
      maxHp: bossHp,
      vx: 2.0 * speedScale,
      vy: 0,
      kind: 'boss',
      fireCooldown: 42,
      phase: 0,
    });
    for (let i = 0; i < 4; i++) {
      enemies.push({
        id: id++,
        x: 70 + i * ((width - 140) / 3),
        y: 146,
        w: 30,
        h: 24,
        hp: Math.max(2, Math.round(2 * hpScale)),
        maxHp: Math.max(2, Math.round(2 * hpScale)),
        vx: (i % 2 === 0 ? 1 : -1) * 1.5 * speedScale,
        vy: 0.14,
        kind: 'scout',
        fireCooldown: 55 + i * 20,
        phase: i,
      });
    }
    return { enemies, nextId: id };
  }

  const levelNum = cfg?.level ?? wave;
  const cols = Math.min(7, 4 + Math.floor(levelNum / 18) + (wave > 1 ? 1 : 0));
  const rows = Math.min(4, 2 + Math.floor((levelNum + 10) / 30));
  const spacingX = (width - 96) / Math.max(1, cols - 1);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const kind: SpaceEnemy['kind'] =
        r === 0 && (levelNum >= 3 || wave >= 2) ? 'heavy' : r === 1 || cfg?.missionKind === 'swarm-blitz' ? 'zig' : 'scout';
      const baseHp = kind === 'heavy' ? 3 : kind === 'zig' ? 2 : 1;
      const hp = Math.max(1, Math.round(baseHp * hpScale));
      enemies.push({
        id: id++,
        x: 48 + c * spacingX,
        y: 52 + r * 40,
        w: kind === 'heavy' ? 36 : 28,
        h: 24,
        hp,
        maxHp: hp,
        vx: (1.05 + (cfg?.missionKind === 'swarm-blitz' ? 0.55 : 0)) * speedScale * (r % 2 === 0 ? 1 : -1),
        vy: (0.1 + levelNum * 0.002) * speedScale,
        kind,
        fireCooldown: Math.max(45, 130 - levelNum) + Math.floor(rng() * 80),
        phase: c * 0.7 + r,
      });
    }
  }

  // Spawn tumbling asteroids on Asteroid Field missions
  const asteroidCount = cfg?.asteroidCount ?? 0;
  for (let i = 0; i < asteroidCount; i++) {
    enemies.push({
      id: id++,
      x: 36 + rng() * (width - 72),
      y: -20 - i * 48,
      w: 28,
      h: 28,
      hp: 2,
      maxHp: 2,
      vx: (rng() - 0.5) * 1.4,
      vy: 1.5 + rng() * 1.1,
      kind: 'asteroid',
      fireCooldown: 99999,
      phase: rng() * 6,
    });
  }

  return { enemies, nextId: id };
}

export function createSpaceDefenderState(
  width = 440,
  height = 540,
  level = 1,
  weaponColor = '#00f5d4'
): SpaceDefenderState {
  const cfg = getSpaceDefenderLevel(level);
  const { enemies, nextId } = spawnWaveEnemies(1, width, 1, cfg);
  const stars = Array.from({ length: 48 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    spd: 0.5 + Math.random() * 2.2,
    size: Math.random() > 0.75 ? 2 : 1,
  }));

  return {
    level: cfg.level,
    levelConfig: cfg,
    width,
    height,
    playerX: width / 2,
    playerY: height - 48,
    playerW: 36,
    playerH: 28,
    hp: 5,
    maxHp: 5,
    shieldTicks: cfg.isBossOrSpecial ? 240 : 0,
    tripleTicks: 0,
    rapidTicks: 0,
    fireCooldown: 0,
    wave: 1,
    totalWaves: cfg.wavesInMission,
    wavesCleared: 0,
    bossesDefeated: 0,
    score: 0,
    enemies,
    bullets: [],
    powerUps: [],
    particles: [],
    stars,
    nextEnemyId: nextId,
    weaponColor,
    missionComplete: false,
    gameOver: false,
  };
}

export interface SpaceInput {
  moveDir: -1 | 0 | 1;
  targetX: number | null;
  firing: boolean;
}

export function stepSpaceDefender(
  state: SpaceDefenderState,
  input: SpaceInput,
  hyperFx = false
): {
  events: Array<'shoot' | 'hit' | 'explode' | 'powerup' | 'wave' | 'clear' | 'gameover'>;
} {
  const events: Array<'shoot' | 'hit' | 'explode' | 'powerup' | 'wave' | 'clear' | 'gameover'> = [];
  if (state.gameOver || state.missionComplete) return { events };

  for (const st of state.stars) {
    st.y += st.spd;
    if (st.y > state.height) {
      st.y = 0;
      st.x = Math.random() * state.width;
    }
  }

  if (input.targetX !== null) {
    const diff = input.targetX - state.playerX;
    state.playerX += Math.sign(diff) * Math.min(Math.abs(diff), 9);
  } else {
    state.playerX += input.moveDir * 6.4;
  }
  state.playerX = Math.max(24, Math.min(state.width - 24, state.playerX));

  if (state.shieldTicks > 0) state.shieldTicks--;
  if (state.tripleTicks > 0) state.tripleTicks--;
  if (state.rapidTicks > 0) state.rapidTicks--;
  if (state.fireCooldown > 0) state.fireCooldown--;

  if (input.firing && state.fireCooldown <= 0) {
    state.fireCooldown = state.rapidTicks > 0 ? 6 : 11;
    events.push('shoot');
    if (state.tripleTicks > 0) {
      state.bullets.push(
        { x: state.playerX, y: state.playerY - 16, vx: 0, vy: -9.8, fromPlayer: true, color: state.weaponColor },
        { x: state.playerX - 10, y: state.playerY - 12, vx: -1.8, vy: -9.2, fromPlayer: true, color: '#ffd166' },
        { x: state.playerX + 10, y: state.playerY - 12, vx: 1.8, vy: -9.2, fromPlayer: true, color: '#ffd166' }
      );
    } else {
      state.bullets.push({
        x: state.playerX,
        y: state.playerY - 16,
        vx: 0,
        vy: -9.8,
        fromPlayer: true,
        color: state.weaponColor,
      });
    }
  }

  for (const b of state.bullets) {
    b.x += b.vx;
    b.y += b.vy;
  }
  state.bullets = state.bullets.filter(
    (b) => b.y > -20 && b.y < state.height + 20 && b.x > -20 && b.x < state.width + 20
  );

  // Update enemies & asteroids
  for (const en of state.enemies) {
    en.phase += 0.06;
    en.x += en.vx + (en.kind === 'zig' ? Math.sin(en.phase) * 1.4 : 0);
    en.y += en.vy;

    if (en.x < en.w / 2 + 10 || en.x > state.width - en.w / 2 - 10) {
      en.vx = -en.vx;
      en.x = Math.max(en.w / 2 + 10, Math.min(state.width - en.w / 2 - 10, en.x));
    }

    if (en.kind === 'asteroid') {
      if (en.y > state.height + 25) {
        en.hp = 0; // Asteroid passed safely
      } else if (
        Math.abs(en.x - state.playerX) < (en.w + state.playerW) * 0.42 &&
        Math.abs(en.y - state.playerY) < (en.h + state.playerH) * 0.42
      ) {
        en.hp = 0;
        if (state.shieldTicks > 0) {
          state.shieldTicks = Math.max(0, state.shieldTicks - 120);
        } else {
          state.hp -= 1;
          events.push('hit');
          if (state.hp <= 0) {
            state.hp = 0;
            state.gameOver = true;
            events.push('gameover');
          }
        }
      }
      continue;
    }

    if (en.kind !== 'boss' && en.y > state.height - 95) {
      en.y = 55;
    }

    en.fireCooldown--;
    if (en.fireCooldown <= 0) {
      const fScale = state.levelConfig.enemyFireRateScale;
      if (en.kind === 'boss') {
        en.fireCooldown = Math.max(24, Math.round(46 / Math.sqrt(fScale)));
        state.bullets.push(
          { x: en.x, y: en.y + 24, vx: 0, vy: 4.5, fromPlayer: false, color: '#ff3e8a' },
          { x: en.x - 24, y: en.y + 20, vx: -1.5, vy: 4.1, fromPlayer: false, color: '#a855f7' },
          { x: en.x + 24, y: en.y + 20, vx: 1.5, vy: 4.1, fromPlayer: false, color: '#a855f7' }
        );
      } else {
        en.fireCooldown = Math.max(52, Math.round(150 / fScale)) + Math.floor(Math.random() * 80);
        state.bullets.push({
          x: en.x,
          y: en.y + 12,
          vx: 0,
          vy: 3.6 + state.level * 0.025,
          fromPlayer: false,
          color: '#fb7185',
        });
      }
    }
  }

  // Player bullets vs enemies & asteroids
  const remainingBullets: SpaceBullet[] = [];
  for (const b of state.bullets) {
    if (!b.fromPlayer) {
      remainingBullets.push(b);
      continue;
    }
    let hit = false;
    for (const en of state.enemies) {
      if (en.hp <= 0) continue;
      if (Math.abs(b.x - en.x) < en.w / 2 + 4 && Math.abs(b.y - en.y) < en.h / 2 + 6) {
        en.hp -= 1;
        hit = true;
        if (en.hp <= 0) {
          events.push('explode');
          const pts =
            en.kind === 'boss' ? 550 : en.kind === 'heavy' ? 65 : en.kind === 'zig' ? 45 : en.kind === 'asteroid' ? 35 : 25;
          state.score += pts;
          if (en.kind === 'boss') state.bossesDefeated += 1;

          const pCount = (en.kind === 'boss' ? 28 : 10) * (hyperFx ? 2 : 1);
          for (let i = 0; i < pCount; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 1 + Math.random() * 4;
            state.particles.push({
              x: en.x,
              y: en.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              life: 1,
              color: en.kind === 'boss' ? '#ffd166' : en.kind === 'asteroid' ? '#94a3b8' : '#a855f7',
            });
          }

          if (en.kind === 'boss' || Math.random() < 0.2) {
            const kinds: SpacePowerUp['kind'][] = ['triple', 'shield', 'rapid', 'heal'];
            state.powerUps.push({
              x: en.x,
              y: en.y,
              vy: 2.2,
              kind: kinds[Math.floor(Math.random() * kinds.length)],
            });
          }
        }
        break;
      }
    }
    if (!hit) remainingBullets.push(b);
  }
  state.bullets = remainingBullets;
  state.enemies = state.enemies.filter((e) => e.hp > 0);

  // Enemy bullets vs player
  state.bullets = state.bullets.filter((b) => {
    if (b.fromPlayer) return true;
    const hitPlayer =
      Math.abs(b.x - state.playerX) < state.playerW / 2 - 2 &&
      Math.abs(b.y - state.playerY) < state.playerH / 2;
    if (hitPlayer) {
      if (state.shieldTicks > 0) {
        state.shieldTicks = Math.max(0, state.shieldTicks - 120);
      } else {
        state.hp -= 1;
        events.push('hit');
        if (state.hp <= 0) {
          state.hp = 0;
          state.gameOver = true;
          events.push('gameover');
        }
      }
      return false;
    }
    return true;
  });

  // Power-ups
  state.powerUps = state.powerUps.filter((p) => {
    p.y += p.vy;
    if (p.y > state.height + 20) return false;
    if (Math.abs(p.x - state.playerX) < 28 && Math.abs(p.y - state.playerY) < 26) {
      events.push('powerup');
      state.score += 40;
      if (p.kind === 'triple') state.tripleTicks = 420;
      else if (p.kind === 'shield') state.shieldTicks = 450;
      else if (p.kind === 'rapid') state.rapidTicks = 380;
      else if (p.kind === 'heal') state.hp = Math.min(state.maxHp, state.hp + 1);
      return false;
    }
    return true;
  });

  state.particles = state.particles.filter((p) => p.life > 0.04);
  for (const p of state.particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 0.04;
  }

  // Wave progression & Mission Clear!
  if (state.enemies.length === 0 && !state.gameOver) {
    state.wavesCleared += 1;
    state.score += 120;
    if (state.wave >= state.totalWaves) {
      state.missionComplete = true;
      state.score += 200 + state.level * 15;
      events.push('clear');
    } else {
      state.wave += 1;
      const spawned = spawnWaveEnemies(state.wave, state.width, state.nextEnemyId, state.levelConfig);
      state.enemies = spawned.enemies;
      state.nextEnemyId = spawned.nextId;
      events.push('wave');
    }
  }

  return { events };
}
