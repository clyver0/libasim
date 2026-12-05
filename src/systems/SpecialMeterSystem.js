/**
 * Medidor vertical de hits (Seção 5 — Reformulação do Sistema de Especiais).
 *
 * Opção A (Custos Escalonados):
 * - Barra total de 6 segmentos (6/6).
 * - Especial 1: 1/6 | Especial 2: 2/6 | Especial 3: 3/6 | Super: 6/6.
 * - Preenche por acertos (hits) em combate e nunca depende do Phaser.
 */

export const SPECIAL_METER_CONFIG = Object.freeze({
  MAX_SEGMENTS: 6,
  CHARGE_DIVISOR: 3,
  // Carga rebalanceada em 3x: requer 3x mais acertos que os valores originais (0.34 / 0.58 / 0.17)
  HIT_GAIN_BASIC: 0.34 / 3,
  HIT_GAIN_COMBO: 0.58 / 3,
  HIT_GAIN_SUMMON: 0.17 / 3,
  SUMMON_GAIN_MULTIPLIER: 0.5,
  COSTS: Object.freeze({
    1: 1,
    2: 2,
    3: 3,
    SUPER: 6,
  }),
});

export class SpecialMeterSystem {
  constructor(config = SPECIAL_METER_CONFIG) {
    this.config = {
      ...SPECIAL_METER_CONFIG,
      ...config,
      COSTS: {
        ...SPECIAL_METER_CONFIG.COSTS,
        ...(config?.COSTS ?? {}),
      },
    };
    this.value = 0;
  }

  get maxSegments() {
    return this.config.MAX_SEGMENTS;
  }

  addHit({ isCombo = false, fromSummon = false, amount = null } = {}) {
    const baseGain = isCombo
      ? this.config.HIT_GAIN_COMBO
      : this.config.HIT_GAIN_BASIC;
    const summonMultiplier = this.config.SUMMON_GAIN_MULTIPLIER ?? 0.5;
    const gain =
      typeof amount === 'number' && Number.isFinite(amount)
        ? Math.max(0, amount)
        : fromSummon
          ? baseGain * summonMultiplier
          : baseGain;

    if (gain <= 0) return this.value;
    this.value = Math.min(this.maxSegments, this.value + gain);
    return this.value;
  }

  fill(segments = this.maxSegments) {
    this.value = Math.max(0, Math.min(this.maxSegments, Number(segments) || 0));
    return this.value;
  }

  getCostForSlot(slot) {
    if (slot === 'super' || slot === 'SUPER') {
      return this.config.COSTS.SUPER ?? 6;
    }
    return this.config.COSTS[slot] ?? 1;
  }

  canAfford(costSegments) {
    const cost = Math.max(0, Number(costSegments) || 0);
    return this.value + 1e-6 >= cost;
  }

  canActivateSlot(slot, overrideCost = null) {
    const cost = overrideCost ?? this.getCostForSlot(slot);
    return this.canAfford(cost);
  }

  spend(costSegments) {
    const cost = Math.max(0, Number(costSegments) || 0);
    if (!this.canAfford(cost)) return false;
    this.value = Math.max(0, this.value - cost);
    return true;
  }

  spendSlot(slot, overrideCost = null) {
    const cost = overrideCost ?? this.getCostForSlot(slot);
    return this.spend(cost);
  }

  reset() {
    this.value = 0;
  }

  getSnapshot() {
    const max = this.maxSegments;
    const filledSegments = Math.floor(this.value + 1e-6);
    return {
      value: this.value,
      max,
      ratio: max > 0 ? Math.max(0, Math.min(1, this.value / max)) : 0,
      filledSegments,
      slotReady: {
        1: this.canActivateSlot(1),
        2: this.canActivateSlot(2),
        3: this.canActivateSlot(3),
        super: this.canActivateSlot('super'),
      },
    };
  }
}
