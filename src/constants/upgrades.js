/**
 * Configurações centralizadas do Sistema de Upgrades (Fase 6).
 * Valores limites e parâmetros de seleção configuráveis.
 */
export const UPGRADE_CONFIG = {
  DEFAULT_SHOP_OPTIONS_COUNT: 3,

  LIMITS: {
    MIN_MOVE_SPEED_MULTIPLIER: 0.15,
    MAX_MOVE_SPEED_MULTIPLIER: 2.4,
    MIN_JUMP_MULTIPLIER: 0.65,
    MAX_JUMP_MULTIPLIER: 1.85,
    MIN_ATTACK_SPEED_MULTIPLIER: 0.25,
    MAX_ATTACK_SPEED_MULTIPLIER: 2.4,
    MIN_RECOVERY_MULTIPLIER: 0.35,
    MAX_RECOVERY_MULTIPLIER: 2.2,
    MIN_DAMAGE_MULTIPLIER: 0.3,
    MAX_DAMAGE_MULTIPLIER: 4.0,
    MIN_RANGE_MULTIPLIER: 0.6,
    MAX_RANGE_MULTIPLIER: 2.2,
    MAX_DAMAGE_REDUCTION: 0.75,
    MAX_KNOCKBACK_RESISTANCE: 0.85,
    MIN_DAMAGE_TAKEN_MULTIPLIER: 0.5,
    MAX_DAMAGE_TAKEN_MULTIPLIER: 2.5,
    MIN_ENEMY_SPEED_MULTIPLIER: 0.6,
    MAX_ENEMY_SPEED_MULTIPLIER: 1.5,
    MAX_SPECIAL_SHOP_CHANCE_BONUS: 0.45,
    // Limites ampliados na Expansão: personagens têm tamanho próprio (Tonegi ~0.72, Açougue ~1.55),
    // a habilidade do Tonegi encolhe ainda mais e o Especial Gigante da USP multiplica o Açougue em 4x (6.2).
    MIN_BODY_SCALE: 0.3,
    MAX_BODY_SCALE: 6.5,
    MIN_DRINK_RARITY_BONUS: -0.8,
    MAX_DRINK_RARITY_BONUS: 3.0,
    MAX_DRINK_MAGNET_BONUS: 420,
  },
};
