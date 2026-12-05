import { PHYSICS } from './physics.js';

/**
 * Parâmetros centralizados para inimigos, IA, spawn e progressão de dificuldade.
 * PROVISÓRIO: Todos os valores numéricos aguardam balanceamento definitivo
 * conforme docs/TECHNICAL_DECISIONS.md (Seção 15).
 */
export const ENEMY_CONFIG = {
  TOTAL_COMMON_ENEMIES: 100,

  SIMULTANEOUS_LIMITS: {
    BY_PHASE: {
      1: 5,
      2: 6,
      3: 7,
      4: 9,
    },
    EARLY_MAX_DEFEATED: 33,
    EARLY_LIMIT: 5,
    MID_MAX_DEFEATED: 66,
    MID_LIMIT: 7,
    LATE_LIMIT: 9,
  },

  SPAWN: {
    TOP_Y: 32,
    MARGIN_X: 48,
    INITIAL_DELAY_MS: 450,
    INTERVAL_MS: 1400,
    MIN_PLAYER_DISTANCE_X: 140,
    MIN_ACTIVE_TOP_SPACING_X: 60,
    TOP_CHECK_Y: 130,
    MAX_POSITION_ATTEMPTS: 12,
  },

  DIFFICULTY: {
    HP_STEP_PER_VISIT: 0,
    STRENGTH_STEP_PER_VISIT: 0,
    SPEED_STEP_PER_VISIT: 0,
    MAX_SPEED_MULTIPLIER: 1.6,
  },

  AI: {
    DECISION_INTERVAL_MS: 180,
    JUMP_COOLDOWN_MS: 450,
    STUCK_CHECK_WINDOW_MS: 750,
    STUCK_MIN_DISTANCE_X: 12,
    UNSTICK_DURATION_MS: 450,
    SEPARATION_RADIUS_X: 34,
    SEPARATION_STRENGTH: 0.55,
    EDGE_DROP_MARGIN: 10,
    CLEARANCE_MARGIN: 14,
    SURFACE_TOLERANCE_Y: 12,
    // Histerese anti-oscilação e drop-through (issue #11)
    HORIZONTAL_STOP_DEADZONE: 18,
    HORIZONTAL_RESUME_THRESHOLD: 36,
    UNREACHABLE_STOP_DEADZONE: 26,
    UNREACHABLE_RESUME_THRESHOLD: 52,
    FACING_DEADZONE: 16,
    FACING_LOCK_MS: 140,
    FLANK_SWITCH_COOLDOWN_MS: 450,
    TARGET_LOCK_MS: 450,
    DROP_THROUGH_DURATION_MS: 240,
    DROP_THROUGH_COOLDOWN_MS: 420,
    // IA Coordenada (Streets of Rage / Fight'N Rage)
    MAX_ATTACK_TOKENS: 2,
    MAX_ATTACK_TOKENS_BY_PHASE: {
      1: 2,
      2: 2,
      3: 3,
      4: 4,
    },
    FLANK_DISTANCE_MIN: 95,
    FLANK_DISTANCE_MAX: 165,
    FLANK_TARGET_DISTANCE: 130,
    FLANK_REPOSITION_TOLERANCE: 20,
    HESITATION_DEFAULT_MS: 90,
    JUMPER_LEAP_RANGE_MIN: 70,
    JUMPER_LEAP_RANGE_MAX: 220,
    JUMPER_LEAP_COOLDOWN_MS: 1100,
    RANGED_RETREAT_RANGE: 130,
    RANGED_PREFERRED_RANGE: 230,
  },

  /**
   * Tabela de pesos de raridade e limites simultâneos por tipo para as 4 fases.
   * Fase 1: 80% Comum, 20% Saltador (sem Ranged/Duplo/Tank)
   * Fase 2: 50% Comum, 20% Saltador, 18% Ranged, 12% Duplo (máx 1 Ranged, 1 Duplo)
   * Fase 3: 38% Comum, 18% Saltador, 18% Ranged, 16% Duplo, 10% Tank (máx 2 Ranged, 1 Duplo, 1 Tank)
   * Fase 4: 28% Comum, 18% Saltador, 20% Ranged, 20% Duplo, 14% Tank (máx 2 Ranged, 2 Duplos, 1 Tank)
   */
  PHASE_SPAWN_TABLE: {
    1: {
      weights: { common: 80, jumper: 20, ranged: 0, duo: 0, tank: 0 },
      maxSimultaneousByType: { ranged: 0, duo: 0, tank: 0 },
    },
    2: {
      weights: { common: 50, jumper: 20, ranged: 18, duo: 12, tank: 0 },
      maxSimultaneousByType: { ranged: 1, duo: 1, tank: 0 },
    },
    3: {
      weights: { common: 38, jumper: 18, ranged: 18, duo: 16, tank: 10 },
      maxSimultaneousByType: { ranged: 2, duo: 1, tank: 1 },
    },
    4: {
      weights: { common: 28, jumper: 18, ranged: 20, duo: 20, tank: 14 },
      maxSimultaneousByType: { ranged: 2, duo: 2, tank: 1 },
    },
  },

  HURT_DURATION_MS: 180,
  HURT_FRICTION_PER_SEC: 9,
  ANTI_STUNLOCK: {
    MAX_CONSECUTIVE_HITS: 4,
    COMBO_WINDOW_MS: 1200,
    SUPER_ARMOR_DURATION_MS: 850,
    ESCAPE_INVULN_MS: 380,
    ESCAPE_DASH_VX: 340,
    ESCAPE_JUMP_VY: -260,
  },
  AIR_JUGGLE_LIFT_VY: -220,
  HIT_SHAKE_AMPLITUDE_PX: 4,
  HIT_SHAKE_DURATION_MS: 110,
  KNOCKBACK_VELOCITY_SCALE: 6,

  KO: {
    LAUNCH_VX_MIN: 320,
    LAUNCH_VX_SCALE: 10,
    LAUNCH_VY: -380,
    GROUND_FRICTION_PER_SEC: 10,
    GROUND_STAY_MS: 650,
    FADE_OUT_MS: 450,
    FALL_SPIN_SPEED: 7.5,
  },

  PLAYER_INVULNERABILITY_MS: 550,
  PLAYER_HURT_KNOCKBACK_DURATION_MS: 140,

  TANK_THROW: {
    LAUNCH_VX: 540,
    LAUNCH_VY: -320,
    KNOCKBACK_DURATION_MS: 320,
  },

  PROJECTILE: {
    DEFAULT_SPEED: 260,
    DEFAULT_RADIUS: 8,
    DEFAULT_MAX_RANGE: 420,
    DEFAULT_LIFETIME_MS: 2400,
    DEFAULT_COLOR: 0x22d3ee,
  },

  DEFAULT_JUMP_VELOCITY: PHYSICS.PLAYER_JUMP_VELOCITY,

  STATES: {
    FALLING: 'falling',
    CHASING: 'chasing',
    FLANKING: 'flanking',
    WINDUP: 'windup',
    ATTACKING: 'attacking',
    RECOVERING: 'recovering',
    HURT: 'hurt',
    DEAD: 'dead',
  },
};
