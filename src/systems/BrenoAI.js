import { BRENO_CONFIG } from '../constants/boss.js';

/**
 * Inteligência Artificial dedicada do Boss 1 — Breno.
 * - No pool normal (e na fase constante pós-50%), alterna entre Bater no Chão, Fetinho e Roubar 20 Reais.
 * - "Cheirar Pó" NÃO entra mais no pool normal aleatório: é acionado exclusivamente quando Breno
 *   atinge <= 50% de HP (`brenoState.shouldTriggerCheirarPo()`) e dura pelo resto da batalha.
 */
export class BrenoAI {
  constructor({ rng = Math.random, config = BRENO_CONFIG } = {}) {
    this.rng = rng;
    this.config = config;
    this.lastAttackKey = null;
    this.turnsSinceSteal = 0;
  }

  chooseNextAttack(brenoState) {
    if (!brenoState || !brenoState.canChooseNextAttack()) {
      return null;
    }

    const KEYS = this.config.ATTACK_KEYS;

    // Gatilho único aos <= 50% de vida: Breno cheira pó e entra em fúria constante pelo resto da luta
    if (brenoState.shouldTriggerCheirarPo()) {
      this.lastAttackKey = KEYS.CHEIRAR_PO;
      return KEYS.CHEIRAR_PO;
    }

    // Garante que "Roubar 20 Reais" apareça periodicamente
    if (this.turnsSinceSteal >= 3) {
      this.turnsSinceSteal = 0;
      this.lastAttackKey = KEYS.STEAL_20_REAIS;
      return KEYS.STEAL_20_REAIS;
    }

    // Pool de golpes (sem Cheirar Pó aleatório)
    const weightedPool = [
      { key: KEYS.GROUND_SLAM, weight: 36 },
      { key: KEYS.FETINHO, weight: 34 },
      { key: KEYS.STEAL_20_REAIS, weight: 30 },
    ].filter((entry) => entry.key !== this.lastAttackKey);

    const totalWeight = weightedPool.reduce((sum, entry) => sum + entry.weight, 0);
    let roll = this.rng() * totalWeight;
    let selected = weightedPool[0].key;
    for (const entry of weightedPool) {
      roll -= entry.weight;
      if (roll <= 0) {
        selected = entry.key;
        break;
      }
    }

    if (selected === KEYS.STEAL_20_REAIS) {
      this.turnsSinceSteal = 0;
    } else {
      this.turnsSinceSteal += 1;
    }

    this.lastAttackKey = selected;
    return selected;
  }

  reset() {
    this.lastAttackKey = null;
    this.turnsSinceSteal = 0;
  }
}
