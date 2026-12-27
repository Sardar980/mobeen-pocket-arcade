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
  kind: 'scout' | 'zig' | 'heavy' | 'boss';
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
  wavesCleared: number;
  bossesDefeated: number;
  score: number;
  enemies: SpaceEnemy[];
  bullets: SpaceBullet[];
  powerUps: SpacePowerUp[];
  particles: SpaceParticle[];
  stars: Array<{ x: number; y: number; spd: number; size: number }>;
  nextEnemyId: number;
  gameOver: boolean;
}

export function spawnWaveEnemies(
  wave: number,
  width: number,
  nextIdStart: number
): { enemies: SpaceEnemy[]; nextId: number } {
  const enemies: SpaceEnemy[] = [];
  let id = nextIdStart;

  if (wave % 3 === 0) {
    // Boss Wave!
    const bossHp = 28 + wave * 8;
    enemies.push({
      id: id++,
      x: width / 2,
      y: 78,
      w: 96,
      h: 48,
      hp: bossHp,
      maxHp: bossHp,
      vx: 2.1 + wave * 0.15,
      vy: 0,
      kind: 'boss',
      fireCooldown: 45,
      phase: 0,
    });
    // Escort scouts
    for (let i = 0; i < 4; i++) {
      enemies.push({
        id: id++,
        x: 70 + i * ((width - 140) / 3),
        y: 145,
        w: 30,
        h: 24,
        hp: 2,
        maxHp: 2,
        vx: (i % 2 === 0 ? 1 : -1) * 1.6,
        vy: 0.15,
        kind: 'scout',
        fireCooldown: 60 + i * 20,
        phase: i,
      });
    }
    return { enemies, nextId: id };
  }

  const cols = Math.min(7, 4 + Math.floor(wave / 2));
  const rows = Math.min(4, 2 + Math.floor((wave + 1) / 2));
  const spacingX = (width - 96) / Math.max(1, cols - 1);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const kind: SpaceEnemy['kind'] = r === 0 && wave >= 2 ? 'heavy' : r === 1 ? 'zig' : 'scout';
      const hp = kind === 'heavy' ? 3 + Math.floor(wave / 3) : kind === 'zig' ? 2 : 1;
      enemies.push({
        id: id++,
        x: 48 + c * spacingX,
        y: 52 + r * 42,
        w: kind === 'heavy' ? 36 : 28,
        h: 24,
        hp,
        maxHp: hp,
        vx: (1.1 + wave * 0.14) * (r % 2 === 0 ? 1 : -1),
        vy: 0.12 + wave * 0.02,
        kind,
        fireCooldown: 55 + Math.floor(Math.random() * 110),
        phase: c * 0.7 + r,
      });
    }
  }
  return { enemies, nextId: id };
}

export function createSpaceDefenderState(width = 440, height = 540): SpaceDefenderState {
  const { enemies, nextId } = spawnWaveEnemies(1, width, 1);
  const stars = Array.from({ length: 48 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    spd: 0.5 + Math.random() * 2.2,
    size: Math.random() > 0.75 ? 2 : 1,
  }));

  return {
    width,
    height,
    playerX: width / 2,
    playerY: height - 48,
    playerW: 36,
    playerH: 28,
    hp: 5,
    maxHp: 5,
    shieldTicks: 0,
    tripleTicks: 0,
    rapidTicks: 0,
    fireCooldown: 0,
    wave: 1,
    wavesCleared: 0,
    bossesDefeated: 0,
    score: 0,
    enemies,
    bullets: [],
    powerUps: [],
    particles: [],
    stars,
    nextEnemyId: nextId,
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
  events: Array<'shoot' | 'hit' | 'explode' | 'powerup' | 'wave' | 'gameover'>;
} {
  const events: Array<'shoot' | 'hit' | 'explode' | 'powerup' | 'wave' | 'gameover'> = [];
  if (state.gameOver) return { events };

  // Move stars
  for (const st of state.stars) {
    st.y += st.spd;
    if (st.y > state.height) {
      st.y = 0;
      st.x = Math.random() * state.width;
    }
  }

  // Player movement
  if (input.targetX !== null) {
    const diff = input.targetX - state.playerX;
    state.playerX += Math.sign(diff) * Math.min(Math.abs(diff), 9);
  } else {
    state.playerX += input.moveDir * 6.2;
  }
  state.playerX = Math.max(24, Math.min(state.width - 24, state.playerX));

  // Timers
  if (state.shieldTicks > 0) state.shieldTicks--;
  if (state.tripleTicks > 0) state.tripleTicks--;
  if (state.rapidTicks > 0) state.rapidTicks--;
  if (state.fireCooldown > 0) state.fireCooldown--;

  // Player firing
  if (input.firing && state.fireCooldown <= 0) {
    state.fireCooldown = state.rapidTicks > 0 ? 6 : 12;
    events.push('shoot');
    if (state.tripleTicks > 0) {
      state.bullets.push(
        { x: state.playerX, y: state.playerY - 16, vx: 0, vy: -9.5, fromPlayer: true, color: '#00f5d4' },
        { x: state.playerX - 10, y: state.playerY - 12, vx: -1.8, vy: -9, fromPlayer: true, color: '#ffd166' },
        { x: state.playerX + 10, y: state.playerY - 12, vx: 1.8, vy: -9, fromPlayer: true, color: '#ffd166' }
      );
    } else {
      state.bullets.push({
        x: state.playerX,
        y: state.playerY - 16,
        vx: 0,
        vy: -9.5,
        fromPlayer: true,
        color: '#00f5d4',
      });
    }
  }

  // Update bullets
  for (const b of state.bullets) {
    b.x += b.vx;
    b.y += b.vy;
  }
  state.bullets = state.bullets.filter(
    (b) => b.y > -20 && b.y < state.height + 20 && b.x > -20 && b.x < state.width + 20
  );

  // Update enemies & enemy firing
  for (const en of state.enemies) {
    en.phase += 0.06;
    en.x += en.vx + (en.kind === 'zig' ? Math.sin(en.phase) * 1.4 : 0);
    en.y += en.vy;

    if (en.x < en.w / 2 + 10 || en.x > state.width - en.w / 2 - 10) {
      en.vx = -en.vx;
      en.x = Math.max(en.w / 2 + 10, Math.min(state.width - en.w / 2 - 10, en.x));
    }
    if (en.kind !== 'boss' && en.y > state.height - 95) {
      en.y = 55;
    }

    en.fireCooldown--;
    if (en.fireCooldown <= 0) {
      if (en.kind === 'boss') {
        en.fireCooldown = Math.max(26, 48 - state.wave * 2);
        // 3-way boss plasma spread
        state.bullets.push(
          { x: en.x, y: en.y + 24, vx: 0, vy: 4.5, fromPlayer: false, color: '#ff3e8a' },
          { x: en.x - 24, y: en.y + 20, vx: -1.4, vy: 4.1, fromPlayer: false, color: '#a855f7' },
          { x: en.x + 24, y: en.y + 20, vx: 1.4, vy: 4.1, fromPlayer: false, color: '#a855f7' }
        );
      } else {
        en.fireCooldown = Math.max(60, 155 - state.wave * 8) + Math.floor(Math.random() * 80);
        state.bullets.push({
          x: en.x,
          y: en.y + 12,
          vx: 0,
          vy: 3.6 + state.wave * 0.16,
          fromPlayer: false,
          color: '#fb7185',
        });
      }
    }
  }

  // Player bullet vs enemies
  const remainingBullets: SpaceBullet[] = [];
  for (const b of state.bullets) {
    if (!b.fromPlayer) {
      remainingBullets.push(b);
      continue;
    }
    let hit = false;
    for (const en of state.enemies) {
      if (
        Math.abs(b.x - en.x) < en.w / 2 + 4 &&
        Math.abs(b.y - en.y) < en.h / 2 + 6
      ) {
        en.hp -= 1;
        hit = true;
        if (en.hp <= 0) {
          events.push('explode');
          const pts = en.kind === 'boss' ? 500 : en.kind === 'heavy' ? 60 : en.kind === 'zig' ? 40 : 25;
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
              color: en.kind === 'boss' ? '#ffd166' : '#a855f7',
            });
          }

          // Chance to drop power-up
          if (en.kind === 'boss' || Math.random() < 0.16) {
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
        for (let i = 0; i < 12; i++) {
          const a = Math.random() * Math.PI * 2;
          state.particles.push({
            x: state.playerX,
            y: state.playerY,
            vx: Math.cos(a) * 3,
            vy: Math.sin(a) * 3,
            life: 1,
            color: '#ff3e8a',
          });
        }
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

  // Update power-ups
  state.powerUps = state.powerUps.filter((p) => {
    p.y += p.vy;
    if (p.y > state.height + 20) return false;
    const caught = Math.abs(p.x - state.playerX) < 28 && Math.abs(p.y - state.playerY) < 26;
    if (caught) {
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

  // Update particles
  state.particles = state.particles.filter((p) => p.life > 0.04);
  for (const p of state.particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 0.04;
  }

  // Advance Wave when cleared
  if (state.enemies.length === 0 && !state.gameOver) {
    state.wavesCleared += 1;
    state.wave += 1;
    state.score += 120;
    const spawned = spawnWaveEnemies(state.wave, state.width, state.nextEnemyId);
    state.enemies = spawned.enemies;
    state.nextEnemyId = spawned.nextId;
    events.push('wave');
  }

  return { events };
}
