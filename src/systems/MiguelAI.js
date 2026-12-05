import { MIGUEL_CONFIG } from '../constants/boss.js';

export const MIGUEL_AI_ACTION_AMICE = 'trigger_amice';

/**
 * Inteligência Artificial dedicada do Boss Final — Miguel.
 *
 * - Seção 1 (Normal): alterna entre `dash_veloz` e `bananinha` (respeitando limite simultâneo de bananas).
 * - Seção 2 (Maconhado): rotaciona entre `dash_veloz`, `bananinha`, `quebrar_vidro` e `gosto_roxo`.
 * - Dispara o Evento da Amice com probabilidade ponderada após o 4º, 5º ou 6º ataque.
 */
export class MiguelAI {
  constructor({ rng = Math.random, config = MIGUEL_CONFIG } = {}) {
    this.rng = rng;
    this.config = config;
    this.lastAttackKey = null;
    this.section2Deck = [];
  }

  reset() {
    this.lastAttackKey = null;
    this.section2Deck = [];
  }

  /**
   * Retorna o próximo ataque (`MIGUEL_CONFIG.ATTACK_KEYS.*`), `MIGUEL_AI_ACTION_AMICE`
   * ou `null` quando Miguel não está pronto para decidir.
   */
  chooseNextAction(miguelState, { activeBananaCount = 0 } = {}) {
    if (!miguelState || !miguelState.canChooseNextAction()) {
      return null;
    }

    if (miguelState.evaluateAmiceTrigger(this.rng)) {
      return MIGUEL_AI_ACTION_AMICE;
    }

    const K = this.config.ATTACK_KEYS;
    const bananaCap = this.config.ATTACKS.bananinha.maxSimultaneous ?? 9;
    const canSpawnBananas = activeBananaCount < bananaCap;

    if (!miguelState.isStoned()) {
      const pool = canSpawnBananas
        ? [K.DASH_VELOZ, K.BANANINHA]
        : [K.DASH_VELOZ];
      const filtered =
        pool.length > 1 && this.lastAttackKey
          ? pool.filter((k) => k !== this.lastAttackKey)
          : pool;
      const chosen =
        filtered[Math.floor(this.rng() * filtered.length)] ?? K.DASH_VELOZ;
      this.lastAttackKey = chosen;
      return chosen;
    }

    // Seção 2 (Maconhado): usa um "bag/deck" embaralhado dos 4 golpes para garantir
    // que o jogador veja Quebrar o Vidro, Um Gosto Meio Roxo, Dash Veloz e Bananinha sem spam
    if (this.section2Deck.length === 0) {
      this.section2Deck = this._buildShuffledSection2Deck();
    }

    let chosenIndex = this.section2Deck.findIndex(
      (k) =>
        (canSpawnBananas || k !== K.BANANINHA) &&
        (this.section2Deck.length === 1 || k !== this.lastAttackKey)
    );
    if (chosenIndex === -1) {
      chosenIndex = this.section2Deck.findIndex(
        (k) => canSpawnBananas || k !== K.BANANINHA
      );
    }

    let chosen;
    if (chosenIndex >= 0) {
      [chosen] = this.section2Deck.splice(chosenIndex, 1);
    } else {
      const fallback = [K.QUEBRAR_VIDRO, K.GOSTO_ROXO, K.DASH_VELOZ];
      chosen = fallback[Math.floor(this.rng() * fallback.length)] ?? K.QUEBRAR_VIDRO;
    }

    this.lastAttackKey = chosen;
    return chosen;
  }

  _buildShuffledSection2Deck() {
    const K = this.config.ATTACK_KEYS;
    const deck = [K.QUEBRAR_VIDRO, K.GOSTO_ROXO, K.DASH_VELOZ, K.BANANINHA];
    for (let i = deck.length - 1; i > 0; i -= 1) {
      const j = Math.floor(this.rng() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }
}
