import { describe, expect, it } from 'vitest';
import { ENEMY_CONFIG } from '../src/constants/enemies.js';
import { PHASE_CONFIG } from '../src/constants/expansion.js';
import { ENEMY_TYPES, getEnemyTypeById } from '../src/data/enemies.js';
import { Enemy } from '../src/entities/Enemy.js';
import { DifficultySystem } from '../src/systems/DifficultySystem.js';
import { EnemyAI, resolveMaxAttackTokensForPhase } from '../src/systems/EnemyAI.js';
import { PhaseSystem } from '../src/systems/PhaseSystem.js';
import { SpawnSystem } from '../src/systems/SpawnSystem.js';

describe('Balanceamento de Inimigos & IA por Fase (Issue #12)', () => {
  it('dobra o HP base (2x) para todos os 5 arquétipos', () => {
    const expectedHp = {
      common: 112,
      jumper: 88,
      ranged: 92,
      duo: 192,
      tank: 360,
    };

    expect(ENEMY_TYPES).toHaveLength(5);
    for (const [id, maxHp] of Object.entries(expectedHp)) {
      expect(getEnemyTypeById(id).baseStats.maxHp).toBe(maxHp);
    }
  });

  it('corta pela metade recoveryMs, hesitationMs e rangedConfig.cooldownMs mantendo windupMs', () => {
    const expected = {
      common: { windupMs: 260, recoveryMs: 260, hesitationMs: 90 },
      jumper: { windupMs: 200, recoveryMs: 210, hesitationMs: 60 },
      ranged: { windupMs: 360, recoveryMs: 310, hesitationMs: 120, rangedCooldownMs: 800 },
      duo: { windupMs: 290, recoveryMs: 280, hesitationMs: 110 },
      tank: { windupMs: 480, recoveryMs: 450, hesitationMs: 160 },
    };

    expect(ENEMY_CONFIG.AI.HESITATION_DEFAULT_MS).toBe(90);
    for (const [id, spec] of Object.entries(expected)) {
      const enemy = getEnemyTypeById(id);
      expect(enemy.attack.windupMs).toBe(spec.windupMs);
      expect(enemy.attack.recoveryMs).toBe(spec.recoveryMs);
      expect(enemy.aiProfile.hesitationMs).toBe(spec.hesitationMs);
      if (spec.rangedCooldownMs !== undefined) {
        expect(enemy.aiProfile.rangedConfig.cooldownMs).toBe(spec.rangedCooldownMs);
      }
    }
  });

  it('escala MAX_ATTACK_TOKENS por fase (2 / 2 / 3 / 4)', () => {
    expect(resolveMaxAttackTokensForPhase(1)).toBe(2);
    expect(resolveMaxAttackTokensForPhase(2)).toBe(2);
    expect(resolveMaxAttackTokensForPhase(3)).toBe(3);
    expect(resolveMaxAttackTokensForPhase(4)).toBe(4);
    expect(resolveMaxAttackTokensForPhase(99)).toBe(4);
  });

  it('usa escalonamento linear por fase (1.0 / 1.25 / 1.5 / 1.75), loja neutra e limite por fase (5 / 6 / 7 / 9)', () => {
    expect(ENEMY_CONFIG.SIMULTANEOUS_LIMITS.BY_PHASE).toEqual({ 1: 5, 2: 6, 3: 7, 4: 9 });
    expect(PHASE_CONFIG.PHASES.map((p) => p.scaling.hp)).toEqual([1, 1.25, 1.5, 1.75]);

    const spawn = new SpawnSystem({ seed: 123 });
    spawn.defeatedCount = 0;
    expect(spawn.getMaxSimultaneous()).toBe(5);
    spawn.defeatedCount = 24;
    expect(spawn.getMaxSimultaneous()).toBe(5);
    spawn.defeatedCount = 25;
    expect(spawn.getMaxSimultaneous()).toBe(6);
    spawn.defeatedCount = 49;
    expect(spawn.getMaxSimultaneous()).toBe(6);
    spawn.defeatedCount = 50;
    expect(spawn.getMaxSimultaneous()).toBe(7);
    spawn.defeatedCount = 74;
    expect(spawn.getMaxSimultaneous()).toBe(7);
    spawn.defeatedCount = 75;
    expect(spawn.getMaxSimultaneous()).toBe(9);
    spawn.defeatedCount = 99;
    expect(spawn.getMaxSimultaneous()).toBe(9);

    const difficulty = new DifficultySystem();
    difficulty.registerOfficialShopVisit();
    difficulty.registerOfficialShopVisit();
    difficulty.registerOfficialShopVisit();

    const base = getEnemyTypeById('common');
    const afterShop = difficulty.scaleEnemyData(base);
    expect(afterShop.scaledStats.maxHp).toBe(base.baseStats.maxHp);
    expect(afterShop.scaledStats.strength).toBe(base.baseStats.strength);
    expect(afterShop.scaledStats.moveSpeed).toBe(base.baseStats.moveSpeed);

    const phases = new PhaseSystem();
    phases.update(75); // Fase 4
    const afterPhase4 = phases.scaleEnemyData(afterShop);
    expect(afterPhase4.scaledStats.maxHp).toBe(Math.round(base.baseStats.maxHp * 1.75));
  });

  it('EnemyAI.decide respeita o limite de tokens da fase recebida', () => {
    const ai = new EnemyAI();
    const layout = { groundY: 500, worldBounds: { left: 0, right: 1200 }, holes: [], platforms: [] };
    const player = {
      isDead: () => false,
      isGrounded: () => true,
      getCombatOrigin: () => ({ x: 500, y: 470 }),
      getHurtbox: () => ({ x: 488, y: 440, width: 24, height: 60 }),
      body: { blocked: { down: true }, velocity: { x: 0, y: 0 } },
    };

    const makeEnemy = (id, x) => ({
      id,
      facing: 1,
      attackCooldownMs: 0,
      isDead: () => false,
      isTrapped: () => false,
      isGrounded: () => true,
      getCombatOrigin: () => ({ x, y: 470 }),
      getHurtbox: () => ({ x: x - 12, y: 440, width: 24, height: 60 }),
      body: { blocked: { down: true }, velocity: { x: 0, y: 0 } },
      aiMemory: {
        jumpCooldownMs: 0,
        leapCooldownMs: 0,
        decisionTimerMs: 0,
        hesitationTimerMs: 0,
        role: 'attacker',
      },
      state: {
        behaviorState: ENEMY_CONFIG.STATES.CHASING,
        moveSpeed: 172,
        jumpVelocity: -500,
        attack: getEnemyTypeById('common').attack,
        aiProfile: getEnemyTypeById('common').aiProfile,
        setBehaviorState(next) {
          this.behaviorState = next;
        },
      },
    });

    const enemies = [
      makeEnemy('e1', 460),
      makeEnemy('e2', 450),
      makeEnemy('e3', 440),
      makeEnemy('e4', 430),
    ];

    // Fase 1: e3 fica em flanking (máx 2 tokens)
    const intentPhase1 = ai.decide(enemies[2], player, layout, enemies, 16, [], 1);
    expect(intentPhase1.role).toBe('flanking');

    // Fase 2: e3 continua em flanking (máx 2 tokens)
    const intentPhase2 = ai.decide(enemies[2], player, layout, enemies, 16, [], 2);
    expect(intentPhase2.role).toBe('flanking');

    // Fase 3: e3 ganha token de atacante (máx 3 tokens)
    const intentPhase3 = ai.decide(enemies[2], player, layout, enemies, 16, [], 3);
    expect(intentPhase3.role).toBe('attacker');

    // Fase 4: e4 também ganha token de atacante (máx 4 tokens)
    const intentPhase4 = ai.decide(enemies[3], player, layout, enemies, 16, [], 4);
    expect(intentPhase4.role).toBe('attacker');
  });

  it('ativa Revenge Armor (anti-stunlock) após 4 hits consecutivos e permite contra-ataque', () => {
    const mockScene = {
      add: {
        rectangle: (x, y, w, h) => ({
          x,
          y,
          width: w,
          height: h,
          body: {
            x: x - w / 2,
            y: y - h / 2,
            width: w,
            height: h,
            halfWidth: w / 2,
            halfHeight: h / 2,
            blocked: { down: true },
            touching: { down: false },
            velocity: { x: 0, y: 0 },
            setCollideWorldBounds() {},
            setSize() {},
            setVelocityX(vx) {
              this.velocity.x = vx;
            },
            setVelocityY(vy) {
              this.velocity.y = vy;
            },
          },
          destroy() {},
        }),
        graphics: () =>
          new Proxy(
            {},
            {
              get: () => () => {},
            }
          ),
      },
      physics: { add: { existing() {} } },
      events: { on() {}, off() {} },
    };

    const enemy = new Enemy(mockScene, 200, 400, getEnemyTypeById('common'));
    const lightHit = {
      damage: 10,
      direction: 1,
      knockback: 18,
      attack: { type: 'LIGHT', name: 'Soco', isCombo: false, hitstunMs: 160 },
    };

    // Primeiros 3 hits aplicam HURT normalmente
    for (let i = 0; i < 3; i += 1) {
      enemy.onHit(lightHit);
      expect(enemy.state.behaviorState).toBe(ENEMY_CONFIG.STATES.HURT);
      expect(enemy.hasActiveSuperArmor()).toBe(false);
    }

    // 4º hit seguido ativa Backdash de Escape + Invulnerabilidade + Revenge Armor
    enemy.onHit(lightHit);
    expect(enemy.isInvulnerable()).toBe(true);
    expect(enemy.hasActiveSuperArmor()).toBe(true);
    expect(enemy.revengeArmorTimerMs).toBe(
      ENEMY_CONFIG.ANTI_STUNLOCK.SUPER_ARMOR_DURATION_MS
    );
    expect(enemy.state.behaviorState).toBe(ENEMY_CONFIG.STATES.FALLING);
    expect(enemy.body.velocity.x).toBe(ENEMY_CONFIG.ANTI_STUNLOCK.ESCAPE_DASH_VX);
    expect(enemy.body.velocity.y).toBe(ENEMY_CONFIG.ANTI_STUNLOCK.ESCAPE_JUMP_VY);
    expect(enemy.attackCooldownMs).toBe(0);

    // Durante a invulnerabilidade do backdash, ataques não causam dano nem aplicam HURT
    const hpDuringInvuln = enemy.state.currentHp;
    enemy.onHit({
      damage: 18,
      direction: 1,
      knockback: 32,
      attack: { type: 'HEAVY', name: 'Chute', isCombo: true, hitstunMs: 260 },
    });
    expect(enemy.state.currentHp).toBe(hpDuringInvuln);

    // Após expirar a invulnerabilidade (ainda em Revenge Armor), toma dano mas não sofre HURT
    enemy.update(ENEMY_CONFIG.ANTI_STUNLOCK.ESCAPE_INVULN_MS + 20, null, null);
    expect(enemy.isInvulnerable()).toBe(false);
    expect(enemy.hasActiveSuperArmor()).toBe(true);
    const hpBefore = enemy.state.currentHp;
    enemy.onHit({
      damage: 18,
      direction: 1,
      knockback: 32,
      attack: { type: 'HEAVY', name: 'Chute', isCombo: true, hitstunMs: 260 },
    });
    expect(enemy.state.currentHp).toBe(hpBefore - 18);
    expect(enemy.state.behaviorState).not.toBe(ENEMY_CONFIG.STATES.HURT);

    // Após expirar a janela de Revenge Armor, volta a sofrer HURT normalmente
    enemy.update(ENEMY_CONFIG.ANTI_STUNLOCK.SUPER_ARMOR_DURATION_MS + 50, null, null);
    expect(enemy.hasActiveSuperArmor()).toBe(false);
    enemy.onHit(lightHit);
    expect(enemy.state.behaviorState).toBe(ENEMY_CONFIG.STATES.HURT);
  });
});
