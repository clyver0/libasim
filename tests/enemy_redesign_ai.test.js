import { describe, expect, it, vi } from 'vitest';
import { ENEMY_CONFIG } from '../src/constants/enemies.js';
import { getCharacterById } from '../src/data/characters.js';
import {
  DEFAULT_ENEMY_TYPE_ID,
  ENEMY_TYPES,
  getEnemyTypeById,
  pickEnemyTypeForPhase,
} from '../src/data/enemies.js';
import { Enemy } from '../src/entities/Enemy.js';
import { Player } from '../src/entities/Player.js';
import {
  EnemyAI,
  assignFlankSide,
  resolveAttackTokens,
} from '../src/systems/EnemyAI.js';
import { SpawnSystem } from '../src/systems/SpawnSystem.js';
import { SeededRandom } from '../src/utils/SeededRandom.js';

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

function makeEnemy(scene, typeId, x, y, id) {
  const enemy = new Enemy(scene, x, y, getEnemyTypeById(typeId), { id });
  enemy.body.blocked.down = true;
  enemy.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);
  return enemy;
}

describe('Etapa 5 — Catálogo dos 5 Arquétipos, Spawn Director por Fase e IA Coordenada', () => {
  it('1. define os 5 arquétipos com aiProfile completo e tabela das 4 fases', () => {
    expect(DEFAULT_ENEMY_TYPE_ID).toBe('common');
    expect(ENEMY_TYPES.map((e) => e.id)).toEqual([
      'common',
      'jumper',
      'ranged',
      'duo',
      'tank',
    ]);

    for (const enemyType of ENEMY_TYPES) {
      expect(enemyType.aiProfile).toBeDefined();
      expect(typeof enemyType.aiProfile.preferredRange).toBe('number');
      expect(typeof enemyType.aiProfile.hesitationMs).toBe('number');
      expect(typeof enemyType.aiProfile.superArmor).toBe('boolean');
      expect(typeof enemyType.aiProfile.canJumpPlatforms).toBe('boolean');
      expect(typeof enemyType.aiProfile.attackStyle).toBe('string');
    }

    const common = getEnemyTypeById('common');
    const jumper = getEnemyTypeById('jumper');
    const ranged = getEnemyTypeById('ranged');
    const duo = getEnemyTypeById('duo');
    const tank = getEnemyTypeById('tank');

    expect(jumper.aiProfile.attackStyle).toBe('aerial_leap');
    expect(jumper.baseStats.moveSpeed).toBeGreaterThan(common.baseStats.moveSpeed);
    expect(ranged.aiProfile.attackStyle).toBe('ranged');
    expect(ranged.aiProfile.rangedConfig).toBeDefined();
    expect(duo.bodyWidth).toBeGreaterThan(common.bodyWidth);
    expect(duo.aiProfile.isDuo).toBe(true);
    expect(tank.aiProfile.superArmor).toBe(true);
    expect(tank.aiProfile.canJumpPlatforms).toBe(false);
    expect(tank.baseStats.maxHp).toBeGreaterThan(common.baseStats.maxHp * 2);
    expect(tank.baseStats.moveSpeed).toBeLessThan(common.baseStats.moveSpeed);

    // Pesos de cada fase somam 100 e limites simultâneos batem com PLANNING.md
    for (const phaseId of [1, 2, 3, 4]) {
      const cfg = ENEMY_CONFIG.PHASE_SPAWN_TABLE[phaseId];
      const total = Object.values(cfg.weights).reduce((a, b) => a + b, 0);
      expect(total).toBe(100);
    }
    expect(ENEMY_CONFIG.PHASE_SPAWN_TABLE[1].maxSimultaneousByType).toEqual({
      ranged: 0,
      duo: 0,
      tank: 0,
    });
    expect(ENEMY_CONFIG.PHASE_SPAWN_TABLE[2].maxSimultaneousByType).toEqual({
      ranged: 1,
      duo: 1,
      tank: 0,
    });
    expect(ENEMY_CONFIG.PHASE_SPAWN_TABLE[3].maxSimultaneousByType).toEqual({
      ranged: 2,
      duo: 1,
      tank: 1,
    });
    expect(ENEMY_CONFIG.PHASE_SPAWN_TABLE[4].maxSimultaneousByType).toEqual({
      ranged: 2,
      duo: 2,
      tank: 1,
    });
  });

  it('2. Spawn Director respeita pesos por fase e limites simultâneos de especiais', () => {
    const rng = new SeededRandom(42);

    // Fase 1: apenas common e jumper
    const phase1Seen = new Set();
    for (let i = 0; i < 200; i += 1) {
      phase1Seen.add(pickEnemyTypeForPhase(1, [], rng).id);
    }
    expect([...phase1Seen].sort()).toEqual(['common', 'jumper']);

    // Fase 2: sem tank; respeita cap de 1 ranged e 1 duo
    const activePhase2Capped = [
      { id: 'r1', typeId: 'ranged', isDead: () => false },
      { id: 'd1', typeId: 'duo', isDead: () => false },
    ];
    for (let i = 0; i < 150; i += 1) {
      const picked = pickEnemyTypeForPhase(2, activePhase2Capped, rng);
      expect(['ranged', 'duo', 'tank']).not.toContain(picked.id);
    }

    // Fase 3: respeita cap de 1 tank e 2 ranged
    const activePhase3TankCapped = [
      { id: 't1', typeId: 'tank', isDead: () => false },
      { id: 'r1', typeId: 'ranged', isDead: () => false },
      { id: 'r2', typeId: 'ranged', isDead: () => false },
    ];
    for (let i = 0; i < 150; i += 1) {
      const picked = pickEnemyTypeForPhase(3, activePhase3TankCapped, rng);
      expect(['tank', 'ranged']).not.toContain(picked.id);
    }

    // Fase 4: permite até 2 duos simultâneos, mas bloqueia o 3º
    const activePhase4OneDuo = [
      { id: 'd1', typeId: 'duo', isDead: () => false },
    ];
    const phase4WithOneDuoSeen = new Set();
    for (let i = 0; i < 200; i += 1) {
      phase4WithOneDuoSeen.add(
        pickEnemyTypeForPhase(4, activePhase4OneDuo, rng).id
      );
    }
    expect(phase4WithOneDuoSeen.has('duo')).toBe(true);

    const activePhase4TwoDuos = [
      { id: 'd1', typeId: 'duo', isDead: () => false },
      { id: 'd2', typeId: 'duo', isDead: () => false },
    ];
    for (let i = 0; i < 150; i += 1) {
      expect(pickEnemyTypeForPhase(4, activePhase4TwoDuos, rng).id).not.toBe(
        'duo'
      );
    }

    // SpawnSystem.update retorna enemyType e phaseId coerentes
    const spawner = new SpawnSystem({ seed: 99 });
    const req = spawner.update(ENEMY_CONFIG.SPAWN.INITIAL_DELAY_MS, {
      playerX: 480,
      activeEnemies: [],
      phaseId: 1,
    });
    expect(req).not.toBeNull();
    expect(req.phaseId).toBe(1);
    expect(['common', 'jumper']).toContain(req.enemyType.id);
  });

  it('3. IA Coordenada limita agressão direta a 2 tokens e coloca excedentes em FLANKING esquerda/direita', () => {
    const scene = createMockScene();
    const player = new Player(scene, 480, 472, getCharacterById('char_a'));
    player.body.blocked.down = true;

    const px = player.getCombatOrigin().x;
    const py = player.getCombatOrigin().y;
    const enemies = [
      makeEnemy(scene, 'common', px + 26, py, 'e1'), // +26 (token)
      makeEnemy(scene, 'common', px - 26, py, 'e2'), // -26 (token)
      makeEnemy(scene, 'common', px + 40, py, 'e3'), // +40 (flank)
      makeEnemy(scene, 'common', px - 42, py, 'e4'), // -42 (flank)
      makeEnemy(scene, 'common', px + 54, py, 'e5'), // +54 (flank)
    ];

    const { tokenIds, flankers } = resolveAttackTokens(
      enemies,
      player.getCombatOrigin(),
      ENEMY_CONFIG.AI.MAX_ATTACK_TOKENS
    );
    expect(tokenIds.size).toBe(2);
    expect(tokenIds.has('e1')).toBe(true);
    expect(tokenIds.has('e2')).toBe(true);
    expect(flankers.length).toBe(3);

    const ai = new EnemyAI();
    const intents = enemies.map((enemy) =>
      ai.decide(enemy, player, null, enemies, 16)
    );

    const attackers = intents.filter((i) => i.shouldAttack);
    const flanking = intents.filter((i) => i.role === 'flanking');

    expect(attackers.length).toBeLessThanOrEqual(2);
    expect(attackers.length).toBe(2);
    expect(flanking.length).toBe(3);

    // Flankers se distribuem pelos dois lados (esquerda -1 e direita +1)
    const sides = new Set(
      flankers.map((f) => assignFlankSide(f, flankers, player.getCombatOrigin()))
    );
    expect(sides.has(-1)).toBe(true);
    expect(sides.has(1)).toBe(true);

    // Ao sair de FLANKING para attacker, aplica hesitationMs antes de golpear
    const promoted = enemies[2];
    expect(promoted.aiMemory.role).toBe('flanking');
    const firstPromotedIntent = ai.decide(promoted, player, null, [promoted], 16);
    expect(firstPromotedIntent.role).toBe('attacker');
    expect(firstPromotedIntent.shouldAttack).toBe(false);
    expect(promoted.aiMemory.hesitationTimerMs).toBeGreaterThan(0);

    // Após esgotar hesitationMs, ataca normalmente
    const afterHesitation = ai.decide(
      promoted,
      player,
      null,
      [promoted],
      promoted.state.aiProfile.hesitationMs + 10
    );
    expect(afterHesitation.shouldAttack).toBe(true);
  });

  it('4. Saltador prioriza saltos/investidas aéreas na faixa de leap', () => {
    const scene = createMockScene();
    const player = new Player(scene, 500, 472, getCharacterById('char_a'));
    const jumper = makeEnemy(scene, 'jumper', 360, 472, 'j1'); // 140px de distância
    player.body.blocked.down = true;

    const ai = new EnemyAI();
    const leapIntent = ai.decide(jumper, player, null, [jumper], 16);
    expect(leapIntent.jump).toBe(true);
    expect(leapIntent.aerialLeap).toBe(true);
    expect(leapIntent.moveDir).toBe(1);

    // No ar próximo ao player, continua guiando e pode atacar no ar
    jumper.body.blocked.down = false;
    jumper.body.x = 468;
    const airAttackIntent = ai.decide(jumper, player, null, [jumper], 16);
    expect(airAttackIntent.shouldAttack).toBe(true);
  });

  it('5. Ranged mantém distância preferencial, recua se o player colar e dispara na faixa segura', () => {
    const scene = createMockScene();
    const player = new Player(scene, 400, 472, getCharacterById('char_a'));
    const ranged = makeEnemy(scene, 'ranged', 470, 472, 'r1'); // 70px (< retreatRange 130)
    player.body.blocked.down = true;

    const ai = new EnemyAI();

    // Muito perto -> recua para longe do player, olhando para ele
    const retreatIntent = ai.decide(ranged, player, null, [ranged], 16);
    expect(retreatIntent.role).toBe('retreating');
    expect(retreatIntent.moveDir).toBe(1); // player à esquerda, recua para direita
    expect(retreatIntent.facing).toBe(-1);
    expect(retreatIntent.shouldAttack).toBe(false);

    // Na faixa segura (~220px) com token -> dispara projétil
    ranged.body.x = 620;
    const fireIntent = ai.decide(ranged, player, null, [ranged], 16);
    expect(fireIntent.shouldAttack).toBe(true);
    expect(fireIntent.fireProjectile).toBe(true);
    expect(fireIntent.moveDir).toBe(0);
    expect(fireIntent.facing).toBe(-1);
  });

  it('6. Tank marcha pesado no chão sem ficar pulando plataformas como ninja', () => {
    const scene = createMockScene();
    const ground = { id: 'ground', x: 480, y: 520, width: 960, height: 40, isGround: true };
    const platform = { id: 'plat_1', x: 340, y: 426, width: 160, height: 18 };
    const layout = { ground, platforms: [platform] };

    const player = new Player(scene, platform.x, platform.y - 9 - 28, getCharacterById('char_a'));
    const tank = makeEnemy(scene, 'tank', 220, ground.y - 20 - 34, 't1');
    player.body.blocked.down = true;
    tank.body.blocked.down = true;

    const ai = new EnemyAI();
    const intent = ai.decide(tank, player, layout, [tank], 200);
    expect(intent.jump).toBe(false);
    expect(intent.moveDir).toBeGreaterThan(0);

    // Mesmo parado por tempo suficiente para disparar anti-stuck, Tank não pula
    const stuckIntent = ai.decide(tank, player, layout, [tank], 900);
    expect(stuckIntent.jump).toBe(false);
  });
});
