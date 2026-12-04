import { describe, expect, it, vi } from 'vitest';
import { CombatSystem } from '../src/combat/CombatSystem.js';
import { ComboSystem } from '../src/combat/ComboSystem.js';
import {
  ATTACK_TYPES,
  BASIC_ATTACKS,
  COMBOS,
  SIMPLE_COMBOS,
  getComboById,
} from '../src/data/attacks.js';
import { getCharacterById } from '../src/data/characters.js';
import { PlayerState } from '../src/entities/PlayerState.js';
import { ComboEffectRuntime } from '../src/systems/ComboEffectRuntime.js';

function createAttacker(x = 100, y = 200, facing = 1) {
  return {
    x,
    y,
    facing,
    state: new PlayerState(getCharacterById('piri')),
    getCombatOrigin: () => ({ x, y }),
  };
}

function createEnemy(id, x, y = 200, hp = 100) {
  let currentHp = hp;
  return {
    id,
    x,
    y,
    getHurtbox: () => ({ x: x - 15, y: y - 25, width: 30, height: 50 }),
    isDead: () => currentHp <= 0,
    isInvulnerable: () => false,
    onHit: vi.fn((hitInfo) => {
      currentHp = Math.max(0, currentHp - hitInfo.damage);
    }),
  };
}

describe('Single-target em ataques comuns e combos comuns', () => {
  it('ataques básicos (Soco, Chute, Pogo) atingem apenas o inimigo mais próximo durante toda a janela ativa', () => {
    for (const type of [ATTACK_TYPES.LIGHT, ATTACK_TYPES.HEAVY, ATTACK_TYPES.POGO]) {
      const onHit = vi.fn();
      const combat = new CombatSystem({ onHit });
      const attacker = createAttacker(100, 200, 1);

      const offsetX = BASIC_ATTACKS[type].hitbox.offsetX ?? 0;
      const farEnemy = createEnemy('far', 100 + offsetX + 12, 200);
      const closestEnemy = createEnemy('closest', 100 + offsetX - 4, 200);

      expect(combat.requestAttack(type, 100, attacker)).toBe(true);

      // Ordem do array coloca `farEnemy` primeiro, mas `closestEnemy` está mais próximo do atacante
      combat.update(20, attacker, [farEnemy, closestEnemy]);
      // Segundo frame na mesma janela ativa não pode acertar o outro inimigo
      combat.update(20, attacker, [farEnemy, closestEnemy]);

      expect(closestEnemy.onHit).toHaveBeenCalledTimes(1);
      expect(farEnemy.onHit).not.toHaveBeenCalled();
      expect(onHit).toHaveBeenCalledTimes(1);
    }
  });

  it('combos comuns corpo a corpo (Soco Espanca Noia e Chute Mata Professora) atingem apenas 1 inimigo mais próximo', () => {
    const sequences = [
      { type: ATTACK_TYPES.LIGHT, expectedComboId: 'soco_espanca_noia' },
      { type: ATTACK_TYPES.HEAVY, expectedComboId: 'chute_mata_professora' },
    ];

    for (const { type, expectedComboId } of sequences) {
      const combat = new CombatSystem({
        comboSystem: new ComboSystem(SIMPLE_COMBOS, undefined, { characterId: 'piri' }),
      });
      const attacker = createAttacker(100, 200, 1);
      // 1º e 2º golpes sem acertar ninguém (1 frame para activeMs + 1 frame para recoveryMs)
      const atk = BASIC_ATTACKS[type];
      let t = 100;
      combat.requestAttack(type, t, attacker);
      combat.update(atk.activeMs + 50, attacker, []);
      combat.update(atk.recoveryMs + 50, attacker, []);

      t += atk.activeMs + atk.recoveryMs + 100;
      combat.requestAttack(type, t, attacker);
      combat.update(atk.activeMs + 50, attacker, []);
      combat.update(atk.recoveryMs + 50, attacker, []);

      // 3º golpe fecha o combo comum
      t += atk.activeMs + atk.recoveryMs + 100;
      combat.requestAttack(type, t, attacker);
      expect(combat.activeAttack?.id).toBe(expectedComboId);

      const enemyFar = createEnemy('far', 142, 200);
      const enemyNear = createEnemy('near', 120, 200);
      combat.update(20, attacker, [enemyFar, enemyNear]);
      combat.update(20, attacker, [enemyFar, enemyNear]);

      expect(enemyNear.onHit).toHaveBeenCalledTimes(1);
      expect(enemyFar.onHit).not.toHaveBeenCalled();
    }
  });

  it('não acerta um segundo inimigo em outro frame caso o primeiro morra no primeiro frame do mesmo golpe', () => {
    const combat = new CombatSystem();
    const attacker = createAttacker(100, 200, 1);
    const fragileNear = createEnemy('near', 118, 200, 1);
    const survivorFar = createEnemy('far', 132, 200, 100);

    combat.requestAttack(ATTACK_TYPES.LIGHT, 100, attacker);
    combat.update(20, attacker, [survivorFar, fragileNear]);
    expect(fragileNear.isDead()).toBe(true);

    // Mesmo após o alvo abatido ficar morto no frame seguinte, o golpe já consumiu seu único acerto
    combat.update(20, attacker, [survivorFar, fragileNear]);
    expect(fragileNear.onHit).toHaveBeenCalledTimes(1);
    expect(survivorFar.onHit).not.toHaveBeenCalled();
  });

  it('mantém Explosão Anti Passarinho (Z->X->C) acertando múltiplos inimigos em área', () => {
    const attacker = createAttacker(100, 200, 1);
    const runtime = new ComboEffectRuntime({ scene: null, player: attacker });
    const explosao = getComboById('explosao_anti_passarinho');

    runtime.handleAttackStart(explosao, { player: attacker });
    expect(runtime.projectiles).toHaveLength(1);

    const enemy1 = createEnemy('e1', 150, 200);
    const enemy2 = createEnemy('e2', 200, 200);

    for (let i = 0; i < 10; i += 1) {
      runtime.update(20, { targets: [enemy1, enemy2] });
    }

    expect(enemy1.onHit).toHaveBeenCalledTimes(1);
    expect(enemy2.onHit).toHaveBeenCalledTimes(1);
  });

  it('preserva AoE em CombatSystem.resolveHits sem limite explícito (ex.: Super, Boss, Inimigos) e em combos difíceis', () => {
    const attacker = createAttacker(100, 200, 1);
    const enemy1 = createEnemy('e1', 120, 200);
    const enemy2 = createEnemy('e2', 135, 200);
    const hitboxBounds = { x: 100, y: 170, width: 80, height: 60 };

    const hits = CombatSystem.resolveHits({
      attacker,
      attack: { baseDamage: 20 },
      hitboxBounds,
      targets: [enemy1, enemy2],
      hitTargetIds: new Set(),
    });

    expect(hits).toHaveLength(2);
    expect(enemy1.onHit).toHaveBeenCalledTimes(1);
    expect(enemy2.onHit).toHaveBeenCalledTimes(1);

    const hardCombo = COMBOS.find((c) => c.id === 'pirotecnia');
    expect(CombatSystem.getMaxTargetsForAttack(hardCombo)).toBe(Infinity);
    expect(CombatSystem.getMaxTargetsForAttack(BASIC_ATTACKS.LIGHT)).toBe(1);
    expect(CombatSystem.getMaxTargetsForAttack(getComboById('soco_espanca_noia'))).toBe(1);
  });
});
