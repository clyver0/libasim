import { PHYSICS } from './physics.js';

/**
 * Parâmetros configuráveis e provisórios do Boss Final (Fase 9).
 * Valores centralizados para ajuste de balanceamento conforme TECHNICAL_DECISIONS.md (§15).
 */
export const BOSS_CONFIG = {
  MINI_BOSS_MILESTONE: 50,
  SPAWN_X_RATIO: 0.72,
  SPAWN_Y: 80,

  // Escalonamento próprio do boss considerando estágio da run (visitas oficiais)
  SCALING: {
    HP_PER_OFFICIAL_VISIT: 0.22,
    STRENGTH_PER_OFFICIAL_VISIT: 0.16,
    SPEED_PER_OFFICIAL_VISIT: 0.06,
  },

  // Transição para Fase 2 (Enfurecido) ao atingir 50% ou menos do HP máximo
  PHASE_2_HP_THRESHOLD_RATIO: 0.5,
  PHASE_2_SPEED_MULTIPLIER: 1.25,
  PHASE_2_ATTACK_SPEED_MULTIPLIER: 1.28,
  PHASE_2_STRENGTH_MULTIPLIER: 1.18,

  DEFAULT_JUMP_VELOCITY: PHYSICS.PLAYER_JUMP_VELOCITY * 1.06,
  HURT_FLASH_MS: 120,
  KNOCKBACK_RESISTANCE: 0.75,

  STATES: {
    FALLING: 'falling',
    CHASING: 'chasing',
    WINDUP: 'windup',
    ATTACKING: 'attacking',
    RECOVERING: 'recovering',
    DEAD: 'dead',
  },
};

/**
 * Parâmetros centralizados do Boss 1 — Breno (boss gigante estilo Momodora no fundo da arena).
 */
export const BRENO_CONFIG = {
  SPAWN_MILESTONE: 50,
  INTRO_DELAY_MS: 2400,
  VULNERABLE_DURATION_MS: 3125,
  RISING_DURATION_MS: 1100,
  POST_RISE_COOLDOWN_MS: 2400,
  EXPOSED_HURT_BEAT_MS: 1000,
  EXPOSED_DIALOGUE_DURATION_MS: 2600,
  EXPOSED_HIT_DURATION_MS: 1200,
  IDLE_COOLDOWN_MS: 2600,
  RAGE_IDLE_COOLDOWN_MS: 1050,
  DESPERATION_IDLE_COOLDOWN_MS: 550,
  CHEIRAR_PO_HP_THRESHOLD_RATIO: 0.5,
  DESPERATION_HP_THRESHOLD_RATIO: 0.25,
  HURT_FLASH_MS: 120,

  // Balanceamento de HP: janela de 3.125s + ~30 quedas no combo simples Z->Z->Z
  TARGET_SIMPLE_COMBO_KNOCKDOWNS: 30,
  REFERENCE_STRENGTH: 14,

  // Dimensões do corpo caído na arena (hurtbox vulnerável durante os 5s)
  VULNERABLE_BODY_WIDTH: 220,
  VULNERABLE_BODY_HEIGHT: 132,
  ARENA_MARGIN_X: 92,

  STATES: {
    IDLE_BG: 'idle_bg',
    TELEGRAPH: 'telegraph',
    TELEGRAPH_LOCK: 'telegraph_lock',
    ATTACKING: 'attacking',
    GRABBING_PLAYER: 'grabbing_player',
    EXPOSED_DIALOGUE: 'exposed_dialogue',
    EXPOSED_HIT: 'exposed_hit',
    VULNERABLE: 'vulnerable',
    RISING: 'rising',
    DEAD: 'dead',
  },

  ATTACK_KEYS: {
    GROUND_SLAM: 'ground_slam',
    FETINHO: 'fetinho',
    STEAL_20_REAIS: 'steal_20_reais',
    CHEIRAR_PO: 'cheirar_po',
  },

  ATTACKS: {
    ground_slam: {
      id: 'breno_ground_slam',
      name: 'Bater no Chão',
      aimMs: 1250,
      lockMs: 600,
      rageAimMs: 820,
      rageLockMs: 480,
      desperationAimMs: 580,
      desperationLockMs: 380,
      telegraphMs: 1850,
      rageTelegraphMs: 1300,
      activeMs: 1300,
      rageActiveMs: 1000,
      desperationActiveMs: 800,
      recoveryMs: 2500,
      rageRecoveryMs: 1050,
      desperationRecoveryMs: 550,
      directDamage: 25,
      quakeDamage: 10,
      knockback: 38,
      knockdownDurationMs: 1200,
      circleRadius: 78,
      handWidth: 156,
      handHeight: 112,
      dualHandOffset: 250,
    },
    fetinho: {
      id: 'breno_fetinho',
      name: 'Fetinho',
      telegraphMs: 950,
      rageTelegraphMs: 650,
      desperationTelegraphMs: 480,
      count: 5,
      rageWaves: 3,
      desperationWaves: 5,
      waveDelayMs: 340,
      rageWaveDelayMs: 340,
      desperationWaveDelayMs: 240,
      intervalMs: 140,
      rageIntervalMs: 115,
      desperationIntervalMs: 95,
      speed: 1250,
      rageSpeed: 1360,
      desperationSpeed: 1500,
      waveShiftPx: 48,
      radius: 13,
      explosionRadius: 64,
      screenSpanRatio: 1.0,
      damage: 18,
      knockback: 26,
      maxRange: 1200,
      lifetimeMs: 2200,
      recoveryMs: 2400,
      rageRecoveryMs: 1050,
      desperationRecoveryMs: 520,
    },
    steal_20_reais: {
      id: 'breno_steal_20_reais',
      name: 'Roubar 20 Reais',
      aimMs: 1300,
      lockMs: 650,
      rageAimMs: 900,
      rageLockMs: 500,
      desperationAimMs: 640,
      desperationLockMs: 420,
      telegraphMs: 1950,
      activeMs: 380,
      circleRadius: 64,
      handWidth: 124,
      handHeight: 98,
      dualHandOffset: 230,
      grabTickIntervalMs: 1500,
      grabTickDamage: 15,
      combosRequired: 3,
      recoveryMs: 2500,
      rageRecoveryMs: 1150,
      desperationRecoveryMs: 600,
    },
    cheirar_po: {
      id: 'breno_cheirar_po',
      name: 'Cheirar Pó',
      telegraphMs: 2200,
      permanent: true,
      overlayAlpha: 0.26,
      overlayColor: 0xdc2626,
      tremorIntensity: 0.005,
      desperationTremorIntensity: 0.013,
      desperationRotationRad: 0.048,
      desperationRotationSpeed: 0.0042,
    },
  },

  EXPOSED: {
    DIALOGUE_DURATION_MS: 1600,
    SONIC_EXPLOSION_DURATION_MS: 1200,
    TEXT: 'EXPOSED NO FACEBOOK!',
    STEAL_TEXT: '-20 reais',
    SLAM_TEXT: 'ME ESMAGOU?!',
    STEAL_DIALOGUE: 'ME ROUBOU 20 REAIS?! AGORA CHEGA!',
    SLAM_DIALOGUE: 'VOCÊ ME ESMAGOU, BRENO?! AGORA CHEGA!',
  },

  GIRLFRIEND: {
    NAME: 'Namorada do Breno',
    BODY_WIDTH: 34,
    BODY_HEIGHT: 62,
    GRAB_WIDTH: 74,
    GRAB_HEIGHT: 82,
    CHEER_LINES: ['Vai, Breno!', 'Você consegue!', 'Vai, amor!'],
    CHEER_INTERVAL_MIN_MS: 3400,
    CHEER_INTERVAL_MAX_MS: 5400,
    BUBBLE_DURATION_MS: 2300,
  },
};
