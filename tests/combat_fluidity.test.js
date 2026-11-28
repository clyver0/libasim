import { describe, it, expect, vi } from 'vitest';
import { CONTROLS } from '../src/constants/controls.js';
import { COMBAT } from '../src/constants/combat.js';
import { PHYSICS } from '../src/constants/physics.js';
import { ATTACK_TYPES, BASIC_ATTACKS } from '../src/data/attacks.js';
import { CombatSystem } from '../src/combat/CombatSystem.js';
import { Player } from '../src/entities/Player.js';

function createMockAttacker({ grounded = true } = {}) {
  const body = {
    x: 100,
    y: 100,
    width: 28,
    height: 48,
    halfWidth: 14,
    halfHeight: 24,
    velocity: { x: 0, y: 0 },
    blocked: { down: grounded, up: false, left: false, right: false },
    touching: { down: grounded, up: false, left: false, right: false },
    setVelocityX(vx) {
      this.velocity.x = vx;
    },
    setVelocityY(vy) {
      this.velocity.y = vy;
    },
  };
  return {
    id: 'player',
    facing: 1,
    body,
    state: {
      gameplayModifiers: {
        attackSpeedMultiplier: 1,
        recoveryMultiplier: 1,
        attackRangeMultiplier: 1,
      },
      effectiveStats: { strength: 10 },
    },
    isDead: () => false,
    isGrounded: () => body.blocked.down,
    getCombatOrigin: () => ({ x: body.x + body.halfWidth, y: body.y + body.halfHeight }),
    applyAttackLunge: vi.fn((atk) => {
      if (atk?.lungeSpeed) body.setVelocityX(atk.lungeSpeed);
    }),
  };
}

describe('Fluidez de Combate e Controles (Etapas 3 e 4)', () => {
  it('usa F e 0/NUMPAD_ZERO para Dash (sem SHIFT)', () => {
    expect(CONTROLS.DASH).toContain('F');
    expect(CONTROLS.DASH).toContain('ZERO');
    expect(CONTROLS.DASH).toContain('NUMPAD_ZERO');
    expect(CONTROLS.DASH).not.toContain('SHIFT');
  });

  it('ativa buffer de entrada durante ATTACKING e respeita expiração', () => {
    const combat = new CombatSystem();
    const attacker = createMockAttacker();

    combat.requestAttack(ATTACK_TYPES.LIGHT, 1000, attacker);
    expect(combat.isAttacking()).toBe(true);

    combat.requestAttack(ATTACK_TYPES.HEAVY, 1050, attacker);
    expect(combat.bufferedCommand).toEqual({
      attackType: ATTACK_TYPES.HEAVY,
      inputTime: 1050,
    });

    // Expirando além de INPUT_BUFFER_WINDOW_MS (180ms)
    combat.update(COMBAT.INPUT_BUFFER_WINDOW_MS + 50, attacker, []);
    expect(combat._isBufferedCommandValid()).toBe(false);
  });

  it('permite Hit-Cancel após acertar alvo na metade final do golpe', () => {
    const combat = new CombatSystem();
    const attacker = createMockAttacker();
    const target = {
      id: 'enemy-1',
      isDead: () => false,
      getHurtbox: () => ({ x: 110, y: 80, width: 40, height: 50 }),
      onHit: vi.fn(),
    };

    combat.requestAttack(ATTACK_TYPES.LIGHT, 0, attacker);
    combat.update(70, attacker, [target]);
    expect(combat.hitTargetIds.size).toBe(1);

    combat.requestAttack(ATTACK_TYPES.HEAVY, 70, attacker);
    combat.update(10, attacker, [target]);
    expect(combat.activeAttack.type).toBe(ATTACK_TYPES.HEAVY);
  });

  it('cancela ataque e limpa hitbox com dashCancel()', () => {
    const combat = new CombatSystem();
    const attacker = createMockAttacker();

    combat.requestAttack(ATTACK_TYPES.LIGHT, 0, attacker);
    combat.update(20, attacker, []);
    expect(combat.currentHitboxBounds).not.toBeNull();

    combat.dashCancel();
    expect(combat.isIdle()).toBe(true);
    expect(combat.currentHitboxBounds).toBeNull();
  });

  it('aplica Attack Lunge horizontal ao iniciar golpe', () => {
    const combat = new CombatSystem();
    const attacker = createMockAttacker();

    combat.requestAttack(ATTACK_TYPES.LIGHT, 0, attacker);
    expect(attacker.applyAttackLunge).toHaveBeenCalledWith(BASIC_ATTACKS[ATTACK_TYPES.LIGHT]);
    expect(attacker.body.velocity.x).toBe(BASIC_ATTACKS[ATTACK_TYPES.LIGHT].lungeSpeed);
  });

  it('permite encadear e fechar combo livremente mesmo sem acertar um inimigo', () => {
    const combat = new CombatSystem();
    const attacker = createMockAttacker({ grounded: true });

    // 1) Ataque no ar (sem alvos) mantém a sequência aberta na janela
    combat.requestAttack(ATTACK_TYPES.LIGHT, 0, attacker);
    combat.update(120, attacker, []);
    expect(combat.comboSystem.getCurrentSequence()).toEqual([ATTACK_TYPES.LIGHT]);

    // 2) Encadeando LIGHT -> LIGHT -> LIGHT sem alvos fecha Soco Espanca Noia
    combat.cancel();
    combat.requestAttack(ATTACK_TYPES.LIGHT, 1000, attacker);
    combat.update(BASIC_ATTACKS[ATTACK_TYPES.LIGHT].activeMs + 1, attacker, []);
    combat.requestAttack(ATTACK_TYPES.LIGHT, 1120, attacker);
    combat.update(BASIC_ATTACKS[ATTACK_TYPES.LIGHT].recoveryMs + 1, attacker, []);
    combat.update(BASIC_ATTACKS[ATTACK_TYPES.LIGHT].activeMs + 1, attacker, []);
    combat.requestAttack(ATTACK_TYPES.LIGHT, 1260, attacker);
    combat.update(BASIC_ATTACKS[ATTACK_TYPES.LIGHT].recoveryMs + 1, attacker, []);
    expect(combat.activeAttack.isCombo).toBe(true);
    expect(combat.activeAttack.id).toBe('soco_espanca_noia');
  });
});
