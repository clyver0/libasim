import { describe, expect, it, vi } from 'vitest';
import { ENEMY_CONFIG } from '../src/constants/enemies.js';
import { getCharacterById } from '../src/data/characters.js';
import { getEnemyTypeById } from '../src/data/enemies.js';
import { Enemy } from '../src/entities/Enemy.js';
import { Player } from '../src/entities/Player.js';
import { SummonFighter } from '../src/entities/SummonFighter.js';
import { EnemyAI } from '../src/systems/EnemyAI.js';
import {
  configureOneWayPlatform,
  shouldCollideWithPlatform,
} from '../src/systems/PlatformCollision.js';
import {
  computeTakeoffPoint,
  resolveHorizontalHysteresis,
} from '../src/systems/PlatformNavigation.js';

function createMockScene() {
  const makeGraphics = (x = 0, y = 0) => ({
    x,
    y,
    alpha: 1,
    rotation: 0,
    scale: 1,
    clear: vi.fn(),
    lineStyle: vi.fn(),
    lineBetween: vi.fn(),
    fillStyle: vi.fn(),
    fillCircle: vi.fn(),
    strokeCircle: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fillTriangle: vi.fn(),
    strokeTriangle: vi.fn(),
    fillPoints: vi.fn(),
    strokePoints: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    strokePath: vi.fn(),
    fillPath: vi.fn(),
    fillRoundedRect: vi.fn(),
    strokeRoundedRect: vi.fn(),
    fillEllipse: vi.fn(),
    strokeEllipse: vi.fn(),
    setPosition(nx, ny) {
      this.x = nx;
      this.y = ny;
      return this;
    },
    setScale(s) {
      this.scale = s;
      return this;
    },
    setAlpha(a) {
      this.alpha = a;
      return this;
    },
    setRotation(r) {
      this.rotation = r;
      return this;
    },
    setDepth: vi.fn().mockReturnThis(),
    setVisible: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
  });

  return {
    add: {
      rectangle: (x, y, width, height) => ({
        x,
        y,
        width,
        height,
        body: null,
        setPosition(nx, ny) {
          this.x = nx;
          this.y = ny;
          return this;
        },
        destroy: vi.fn(),
      }),
      graphics: ({ x = 0, y = 0 } = {}) => makeGraphics(x, y),
    },
    physics: {
      add: {
        existing: (obj) => {
          obj.body = {
            x: obj.x - obj.width / 2,
            y: obj.y - obj.height / 2,
            width: obj.width,
            height: obj.height,
            halfWidth: obj.width / 2,
            halfHeight: obj.height / 2,
            velocity: { x: 0, y: 0 },
            blocked: { down: false, up: false, left: false, right: false },
            touching: { down: false, up: false, left: false, right: false },
            setCollideWorldBounds: vi.fn(),
            setSize(w, h) {
              this.width = w;
              this.height = h;
              this.halfWidth = w / 2;
              this.halfHeight = h / 2;
            },
            setVelocityX(vx) {
              this.velocity.x = vx;
            },
            setVelocityY(vy) {
              this.velocity.y = vy;
            },
            setAllowGravity: vi.fn(),
          };
          return obj;
        },
      },
    },
    events: {
      on: vi.fn(),
      off: vi.fn(),
    },
  };
}

function makeLayout() {
  return {
    ground: { id: 'ground', x: 480, y: 520, width: 960, height: 40, isGround: true },
    platforms: [
      { id: 'plat_mid', x: 480, y: 430, width: 220, height: 18, isGround: false },
      { id: 'plat_high', x: 480, y: 120, width: 200, height: 18, isGround: false },
    ],
    holes: [],
  };
}

describe('Issue #11 — Correção de oscilação da IA de inimigos e clones', () => {
  it('1. resolveHorizontalHysteresis aplica zona morta e margem de retomada sem oscilar', () => {
    const memory = { horizontalLocked: false, facingLockTimerMs: 0 };

    // Entra em deadzone ao ficar dentro de stopThreshold (18px)
    const stopped = resolveHorizontalHysteresis(12, memory, {
      stopThreshold: 18,
      resumeThreshold: 36,
      facingDeadzone: 16,
      currentFacing: 1,
    });
    expect(stopped.moveDir).toBe(0);
    expect(stopped.locked).toBe(true);
    expect(stopped.facing).toBe(1);

    // Pequeno desvio para o outro lado (-25px < 36px) continua travado sem inverter movimento
    const stillLocked = resolveHorizontalHysteresis(-25, memory, {
      stopThreshold: 18,
      resumeThreshold: 36,
      facingDeadzone: 16,
      currentFacing: 1,
    });
    expect(stillLocked.moveDir).toBe(0);
    expect(stillLocked.locked).toBe(true);

    // Só retoma movimento ao ultrapassar resumeThreshold (> 36px)
    const resumed = resolveHorizontalHysteresis(-42, memory, {
      stopThreshold: 18,
      resumeThreshold: 36,
      facingDeadzone: 16,
      currentFacing: 1,
    });
    expect(resumed.moveDir).toBe(-1);
    expect(resumed.locked).toBe(false);
  });

  it('2. inimigo sob plataforma one-way alcançável pula direto por baixo sem vai-e-vem lateral', () => {
    const scene = createMockScene();
    const layout = makeLayout();
    const player = new Player(scene, 480, 393, getCharacterById('piri'));
    const enemy = new Enemy(scene, 480, 472, getEnemyTypeById('common'), { id: 'e1' });
    enemy.body.blocked.down = true;
    enemy.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);

    const takeoff = computeTakeoffPoint(layout.ground, layout.platforms[0], 480, 28);
    expect(takeoff).toBe(480);

    const ai = new EnemyAI();
    const intent = ai.decide(enemy, player, layout, [enemy], 200);
    expect(intent.jump).toBe(true);
    expect(intent.moveDir).toBe(0);

    // Em cooldown de pulo no mesmo lugar, permanece parado sem oscilar
    const waitIntent = ai.decide(enemy, player, layout, [enemy], 16);
    expect(waitIntent.jump).toBe(false);
    expect(waitIntent.moveDir).toBe(0);
  });

  it('3. Tank (e inimigos sob plataforma inalcançável) param estáveis sem flipar mesmo com separação', () => {
    const scene = createMockScene();
    const layout = makeLayout();
    const player = new Player(scene, 480, 83, getCharacterById('piri'));
    const tank1 = new Enemy(scene, 476, 472, getEnemyTypeById('tank'), { id: 't1' });
    const tank2 = new Enemy(scene, 484, 472, getEnemyTypeById('tank'), { id: 't2' });
    tank1.body.blocked.down = true;
    tank2.body.blocked.down = true;
    tank1.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);
    tank2.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);

    const ai = new EnemyAI();
    for (let i = 0; i < 15; i += 1) {
      const i1 = ai.decide(tank1, player, layout, [tank1, tank2], 16);
      const i2 = ai.decide(tank2, player, layout, [tank1, tank2], 16);
      expect(i1.moveDir).toBe(0);
      expect(i2.moveDir).toBe(0);
    }
  });

  it('4. inimigo em plataforma one-way acima do jogador ativa drop-through seguro (e respeita buraco abaixo)', () => {
    const scene = createMockScene();
    const layout = makeLayout();
    const player = new Player(scene, 480, 472, getCharacterById('piri'));
    const enemy = new Enemy(scene, 480, 393, getEnemyTypeById('common'), { id: 'e_drop' });
    enemy.body.blocked.down = true;
    enemy.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);

    const ai = new EnemyAI();
    const intent = ai.decide(enemy, player, layout, [enemy], 16);
    expect(intent.dropThrough).toBe(true);
    expect(intent.moveDir).toBe(0);

    // Aplicar no Enemy ativa isDroppingThrough e libera colisão com plataforma one-way
    enemy.update(16, intent, player, [player]);
    expect(enemy.isDroppingThrough()).toBe(true);

    const oneWayBody = { checkCollision: {} };
    configureOneWayPlatform(oneWayBody);
    expect(shouldCollideWithPlatform(enemy, oneWayBody)).toBe(false);

    // Se houver buraco diretamente abaixo da plataforma, NÃO faz drop-through no buraco
    const enemyOverHole = new Enemy(scene, 480, 393, getEnemyTypeById('common'), {
      id: 'e_hole',
    });
    enemyOverHole.body.blocked.down = true;
    enemyOverHole.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);
    const holeLayout = {
      ...layout,
      holes: [{ id: 'h1', left: 420, right: 540, width: 120 }],
    };
    const safeIntent = ai.decide(enemyOverHole, player, holeLayout, [enemyOverHole], 16);
    expect(safeIntent.dropThrough).toBe(false);
  });

  it('5. Ranged e Flanker encurralados no canto da arena param de raspar a parede', () => {
    const scene = createMockScene();
    const layout = makeLayout();
    const player = new Player(scene, 95, 472, getCharacterById('piri'));

    // Ranged encurralado no canto esquerdo (x = 24)
    const ranged = new Enemy(scene, 24, 472, getEnemyTypeById('ranged'), { id: 'r1' });
    ranged.body.blocked.down = true;
    ranged.body.blocked.left = true;
    ranged.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);

    const ai = new EnemyAI();
    const rangedIntent = ai.decide(ranged, player, layout, [ranged], 16);
    expect(rangedIntent.moveDir).toBe(0);
    expect(rangedIntent.shouldAttack).toBe(true);
    expect(rangedIntent.fireProjectile).toBe(true);

    // Flanker com lado esquerdo bloqueado pelo canto troca para o lado direito seguro
    const a1 = new Enemy(scene, 110, 472, getEnemyTypeById('common'), { id: 'a1' });
    const a2 = new Enemy(scene, 120, 472, getEnemyTypeById('common'), { id: 'a2' });
    const flanker = new Enemy(scene, 30, 472, getEnemyTypeById('common'), { id: 'f1' });
    for (const e of [a1, a2, flanker]) {
      e.body.blocked.down = true;
      e.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);
    }
    const flankIntent = ai.decide(flanker, player, layout, [a1, a2, flanker], 16);
    expect(flankIntent.role).toBe('flanking');
    expect(flankIntent.moveDir).toBeGreaterThanOrEqual(0);
  });

  it('6. SummonFighter (clone) não oscila embaixo de inimigo em plataforma e usa navegação/drop-through compartilhados', () => {
    const scene = createMockScene();
    const layout = makeLayout();
    const owner = new Player(scene, 200, 472, getCharacterById('piri'));

    // Alvo em plataforma inalcançável diretamente acima do clone: clone para sem loop esquerda-direita
    const highTarget = new Enemy(scene, 480, 83, getEnemyTypeById('common'), {
      id: 'e_high',
    });
    highTarget.body.blocked.down = true;

    const clone = new SummonFighter(scene, 476, 472, {
      id: 's1',
      owner,
      kind: 'piri_clone',
    });
    clone.body.blocked.down = true;

    const facings = [];
    for (let i = 0; i < 12; i += 1) {
      clone.update(16, { targets: [highTarget], layout });
      facings.push(clone.facing);
      expect(clone.body.velocity.x).toBe(0);
    }
    expect(new Set(facings).size).toBe(1);

    // Clone em plataforma acima do alvo ativa drop-through
    const groundTarget = new Enemy(scene, 480, 472, getEnemyTypeById('common'), {
      id: 'e_ground',
    });
    groundTarget.body.blocked.down = true;
    const cloneAbove = new SummonFighter(scene, 480, 353, {
      id: 's2',
      owner,
      kind: 'piri_clone',
    });
    cloneAbove.body.blocked.down = true;
    cloneAbove.update(16, { targets: [groundTarget], layout });
    expect(cloneAbove.isDroppingThrough()).toBe(true);
    expect(cloneAbove.body.velocity.x).toBe(0);
  });

  it('7. chão contínuo dividido em chunks adjacentes (sem buraco) nunca faz inimigo pular na divisa ou em plataformas intermediárias', () => {
    const scene = createMockScene();
    const chunkedLayout = {
      ground: { id: 'ground', x: 960, y: 520, width: 1920, height: 40, isGround: true },
      groundSegments: [
        { id: 'ground_chunk0_0', x: 480, y: 520, width: 960, height: 40, isGround: true },
        { id: 'ground_chunk1_0', x: 1440, y: 520, width: 960, height: 40, isGround: true },
      ],
      platforms: [
        { id: 'plat_mid_1', x: 920, y: 430, width: 220, height: 18, isGround: false },
      ],
      holes: [],
    };

    const player = new Player(scene, 1180, 472, getCharacterById('piri'));
    player.body.blocked.down = true;
    const enemy = new Enemy(scene, 945, 472, getEnemyTypeById('common'), { id: 'e_chunk' });
    enemy.body.blocked.down = true;
    enemy.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);

    const ai = new EnemyAI();
    for (let i = 0; i < 6; i += 1) {
      const intent = ai.decide(enemy, player, chunkedLayout, [enemy], 200);
      expect(intent.jump).toBe(false);
      expect(intent.moveDir).toBeGreaterThan(0);
    }
  });

  it('8. pulo passageiro do jogador no ar perto de plataforma não faz inimigos no chão escalarem plataformas à toa', () => {
    const scene = createMockScene();
    const layout = makeLayout();
    const player = new Player(scene, 480, 405, getCharacterById('piri'));
    player.body.blocked.down = false;
    player.body.velocity.y = -240;

    const enemy = new Enemy(scene, 420, 472, getEnemyTypeById('common'), { id: 'e_air_target' });
    enemy.body.blocked.down = true;
    enemy.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);

    const ai = new EnemyAI();
    const intent = ai.decide(enemy, player, layout, [enemy], 16);
    expect(intent.jump).toBe(false);
  });

  it('9. em buracos: pula com impulso horizontal se alcançável (inclusive flanker e via ponte), mas nunca pula no lugar se inalcançável', () => {
    const scene = createMockScene();
    const ai = new EnemyAI();

    // (a) Buraco alcançável (80px) com 3 inimigos: até o 3º (sem attack token) deve pular o buraco com moveDir > 0
    const jumpableHoleLayout = {
      ground: { id: 'ground', x: 480, y: 520, width: 960, height: 40, isGround: true },
      groundSegments: [
        { id: 'seg_left', x: 200, y: 520, width: 400, height: 40, isGround: true },
        { id: 'seg_right', x: 720, y: 520, width: 480, height: 40, isGround: true },
      ],
      platforms: [],
      holes: [{ id: 'h_small', left: 400, right: 480, width: 80 }],
    };

    const player = new Player(scene, 620, 472, getCharacterById('piri'));
    player.body.blocked.down = true;
    const e1 = new Enemy(scene, 560, 472, getEnemyTypeById('common'), { id: 'e_close1' });
    const e2 = new Enemy(scene, 580, 472, getEnemyTypeById('common'), { id: 'e_close2' });
    const flankerLeft = new Enemy(scene, 382, 472, getEnemyTypeById('common'), { id: 'e_flank_hole' });
    e1.body.blocked.down = true;
    e2.body.blocked.down = true;
    flankerLeft.body.blocked.down = true;
    flankerLeft.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);

    const leapIntent = ai.decide(flankerLeft, player, jumpableHoleLayout, [e1, e2, flankerLeft], 200);
    expect(leapIntent.jump).toBe(true);
    expect(leapIntent.moveDir).toBeGreaterThan(0);

    // (b) Buraco largo (260px) MAS com plataforma-ponte alcançável -> usa a ponte
    const bridgeLayout = {
      ground: { id: 'ground', x: 480, y: 520, width: 960, height: 40, isGround: true },
      groundSegments: [
        { id: 'seg_left', x: 180, y: 520, width: 360, height: 40, isGround: true },
        { id: 'seg_right', x: 790, y: 520, width: 340, height: 40, isGround: true },
      ],
      platforms: [
        { id: 'plat_bridge', x: 490, y: 455, width: 220, height: 18, isGround: false },
      ],
      holes: [{ id: 'h_bridge', left: 360, right: 620, width: 260 }],
    };

    const bridgeEnemy = new Enemy(scene, 342, 472, getEnemyTypeById('common'), { id: 'e_bridge' });
    bridgeEnemy.body.blocked.down = true;
    bridgeEnemy.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);
    const bridgeIntent = ai.decide(bridgeEnemy, player, bridgeLayout, [bridgeEnemy], 200);
    expect(bridgeIntent.jump).toBe(true);
    expect(bridgeIntent.moveDir).toBeGreaterThan(0);

    // (c) Buraco largo (320px) SEM ponte -> para estável na beira e NUNCA pula no lugar (sem anti-stuck jump)
    const impossibleHoleLayout = {
      ground: { id: 'ground', x: 480, y: 520, width: 960, height: 40, isGround: true },
      groundSegments: [
        { id: 'seg_left', x: 150, y: 520, width: 300, height: 40, isGround: true },
        { id: 'seg_right', x: 790, y: 520, width: 340, height: 40, isGround: true },
      ],
      platforms: [],
      holes: [{ id: 'h_huge', left: 300, right: 620, width: 320 }],
    };

    const stuckEnemy = new Enemy(scene, 286, 472, getEnemyTypeById('common'), { id: 'e_edge' });
    stuckEnemy.body.blocked.down = true;
    stuckEnemy.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);

    for (let i = 0; i < 12; i += 1) {
      const waitEdge = ai.decide(stuckEnemy, player, impossibleHoleLayout, [stuckEnemy], 250);
      expect(waitEdge.jump).toBe(false);
      expect(waitEdge.moveDir).toBe(0);
    }
  });

  it('10. inimigo em plataforma elevada sobre buraco não trava na ponta: sai andando pela borda segura ou pula até o chão do jogador', () => {
    const scene = createMockScene();
    const ai = new EnemyAI();

    // Plataforma sobre buraco [120..260], terminando em x=250 (10px antes do chão da direita)
    const bridgeOverHoleLayout = {
      ground: { id: 'ground', x: 480, y: 520, width: 960, height: 40, isGround: true },
      groundSegments: [
        { id: 'seg_l', x: 60, y: 520, width: 120, height: 40, isGround: true },
        { id: 'seg_r', x: 610, y: 520, width: 700, height: 40, isGround: true },
      ],
      platforms: [
        { id: 'plat_over_hole', x: 150, y: 420, width: 200, height: 18, isGround: false },
      ],
      holes: [{ id: 'h_under', left: 120, right: 260, width: 140 }],
    };

    const player = new Player(scene, 480, 472, getCharacterById('piri'));
    player.body.blocked.down = true;

    const enemyOnPlat = new Enemy(scene, 232, 383, getEnemyTypeById('common'), {
      id: 'e_over_hole',
    });
    enemyOnPlat.body.blocked.down = true;
    enemyOnPlat.body.y = 420 - 9 - enemyOnPlat.body.height;
    enemyOnPlat.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);

    const intent = ai.decide(enemyOnPlat, player, bridgeOverHoleLayout, [enemyOnPlat], 200);
    // Deve avançar/pular para a direita em direção ao jogador (nunca ficar travado com moveDir === 0)
    expect(intent.moveDir).toBeGreaterThan(0);
  });
});
