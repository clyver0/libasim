/**
 * Parâmetros centralizados do sistema de combate.
 * Valores marcados como PROVISÓRIOS até definição final de balanceamento em TECHNICAL_DECISIONS.md.
 */
export const COMBAT = {
  // Janela máxima (ms) entre o momento de inserção de um comando e o próximo para manter o combo
  COMBO_WINDOW_MS: 1050,

  // Janela máxima (ms) de validade de um comando armazenado no buffer antecipado
  INPUT_BUFFER_WINDOW_MS: 180,

  // Fração mínima do activeMs antes de permitir hit-cancel antecipado ainda na fase ativa
  HIT_CANCEL_MIN_ELAPSED_RATIO: 0.5,

  // Multiplicadores de dano
  STRENGTH_DAMAGE_FACTOR: 1.0,
  BASE_STRENGTH_REFERENCE: 10,

  // Knockback visual padrão (pixels)
  DEFAULT_KNOCKBACK_DURATION_MS: 120,

  // Parâmetros padrão de projéteis do jogador (Tiro / C)
  PLAYER_PROJECTILE: {
    DEFAULT_SPEED: 720,
    DEFAULT_RADIUS: 7,
    DEFAULT_MAX_RANGE: 620,
    DEFAULT_LIFETIME_MS: 1100,
    DEFAULT_COLOR: 0x38bdf8,
  },

  // Estados de combate
  STATES: {
    IDLE: 'idle',
    ATTACKING: 'attacking',
    RECOVERING: 'recovering',
  },
};
