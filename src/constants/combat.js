/**
 * Parâmetros centralizados do sistema de combate.
 * Valores marcados como PROVISÓRIOS até definição final de balanceamento em TECHNICAL_DECISIONS.md.
 */
export const COMBAT = {
  // Janela máxima (ms) entre o momento de inserção de um comando e o próximo para manter o combo
  COMBO_WINDOW_MS: 850,

  // Janela máxima (ms) de validade de um comando armazenado no buffer antecipado
  INPUT_BUFFER_WINDOW_MS: 180,

  // Fração mínima do activeMs antes de permitir hit-cancel antecipado ainda na fase ativa
  HIT_CANCEL_MIN_ELAPSED_RATIO: 0.5,

  // Multiplicadores provisórios de dano
  STRENGTH_DAMAGE_FACTOR: 1.0,
  BASE_STRENGTH_REFERENCE: 10,

  // Knockback visual padrão (pixels)
  DEFAULT_KNOCKBACK_DURATION_MS: 120,

  // Estados de combate
  STATES: {
    IDLE: 'idle',
    ATTACKING: 'attacking',
    RECOVERING: 'recovering',
  },
};
