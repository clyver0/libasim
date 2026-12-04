import { describe, expect, it } from 'vitest';
import { ENEMY_CONFIG } from '../src/constants/enemies.js';
import { ENEMY_TYPES, getEnemyTypeById } from '../src/data/enemies.js';
import { EnemyAI, resolveMaxAttackTokensForPhase } from '../src/systems/EnemyAI.js';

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

  it('escala MAX_ATTACK_TOKENS por fase (2 / 3 / 3 / 4)', () => {
    expect(resolveMaxAttackTokensForPhase(1)).toBe(2);
    expect(resolveMaxAttackTokensForPhase(2)).toBe(3);
    expect(resolveMaxAttackTokensForPhase(3)).toBe(3);
    expect(resolveMaxAttackTokensForPhase(4)).toBe(4);
    expect(resolveMaxAttackTokensForPhase(99)).toBe(4);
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

    // Fase 2: e3 ganha token de atacante (máx 3 tokens)
    const intentPhase2 = ai.decide(enemies[2], player, layout, enemies, 16, [], 2);
    expect(intentPhase2.role).toBe('attacker');

    // Fase 4: e4 também ganha token de atacante (máx 4 tokens)
    const intentPhase4 = ai.decide(enemies[3], player, layout, enemies, 16, [], 4);
    expect(intentPhase4.role).toBe('attacker');
  });
});
