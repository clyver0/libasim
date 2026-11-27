import { ENEMY_CONFIG } from '../constants/enemies.js';

/**
 * Catálogo dos 5 arquétipos de inimigos comuns (Etapa 5 — Streets of Rage / Fight'N Rage / Ninja Gaiden).
 * Cada arquétipo possui atributos base, hitbox/ataque, identidade visual e `aiProfile`.
 */
export const DEFAULT_ENEMY_TYPE_ID = 'common';

export const ENEMY_TYPES = [
  {
    id: 'common',
    name: 'Comum',
    color: 0xf43f5e,
    bodyWidth: 24,
    bodyHeight: 56,
    unlockAtDefeated: 0,
    spawnWeight: 80,
    visualPreset: {
      scale: 1,
      armStrokeWidth: 3.4,
      torsoStrokeWidth: 3.4,
      activeTypes: ['ninja_headband'],
    },
    aiProfile: {
      preferredRange: 44,
      hesitationMs: 180,
      superArmor: false,
      canJumpPlatforms: true,
      attackStyle: 'melee',
    },
    baseStats: {
      maxHp: 56,
      strength: 9,
      moveSpeed: 172,
      attackSpeed: 1,
      jumpVelocity: ENEMY_CONFIG.DEFAULT_JUMP_VELOCITY,
      damageReduction: 0,
    },
    attack: {
      id: 'common_strike',
      name: 'Golpe Direto',
      isCombo: false,
      baseDamage: 10,
      windupMs: 260,
      activeMs: 110,
      recoveryMs: 520,
      knockback: 22,
      rangeX: 44,
      rangeY: 40,
      hitbox: {
        width: 34,
        height: 26,
        offsetX: 22,
        offsetY: -4,
      },
    },
  },
  {
    id: 'jumper',
    name: 'Saltador',
    color: 0xeab308,
    bodyWidth: 22,
    bodyHeight: 52,
    unlockAtDefeated: 0,
    spawnWeight: 20,
    visualPreset: {
      scale: 0.92,
      armStrokeWidth: 3.0,
      torsoStrokeWidth: 3.1,
      activeTypes: ['spring_legs', 'ninja_headband'],
    },
    aiProfile: {
      preferredRange: 120,
      hesitationMs: 120,
      superArmor: false,
      canJumpPlatforms: true,
      attackStyle: 'aerial_leap',
      leapRangeMin: ENEMY_CONFIG.AI.JUMPER_LEAP_RANGE_MIN,
      leapRangeMax: ENEMY_CONFIG.AI.JUMPER_LEAP_RANGE_MAX,
      leapCooldownMs: ENEMY_CONFIG.AI.JUMPER_LEAP_COOLDOWN_MS,
    },
    baseStats: {
      maxHp: 44,
      strength: 9,
      moveSpeed: 224,
      attackSpeed: 1.2,
      jumpVelocity: ENEMY_CONFIG.DEFAULT_JUMP_VELOCITY * 1.12,
      damageReduction: 0,
    },
    attack: {
      id: 'jumper_dive',
      name: 'Voadora Aérea',
      isCombo: false,
      baseDamage: 10,
      windupMs: 200,
      activeMs: 115,
      recoveryMs: 420,
      knockback: 20,
      rangeX: 48,
      rangeY: 48,
      hitbox: {
        width: 38,
        height: 30,
        offsetX: 22,
        offsetY: -2,
      },
    },
  },
  {
    id: 'ranged',
    name: 'Atirador',
    color: 0x22d3ee,
    bodyWidth: 22,
    bodyHeight: 56,
    unlockAtDefeated: 25,
    spawnWeight: 18,
    visualPreset: {
      scale: 0.96,
      armStrokeWidth: 2.8,
      torsoStrokeWidth: 3.2,
      activeTypes: ['precision_glasses'],
    },
    aiProfile: {
      preferredRange: ENEMY_CONFIG.AI.RANGED_PREFERRED_RANGE,
      retreatRange: ENEMY_CONFIG.AI.RANGED_RETREAT_RANGE,
      hesitationMs: 240,
      superArmor: false,
      canJumpPlatforms: true,
      attackStyle: 'ranged',
      rangedConfig: {
        projectileSpeed: 240,
        projectileRadius: 8,
        maxRange: 340,
        cooldownMs: 1600,
      },
    },
    baseStats: {
      maxHp: 46,
      strength: 9,
      moveSpeed: 160,
      attackSpeed: 0.95,
      jumpVelocity: ENEMY_CONFIG.DEFAULT_JUMP_VELOCITY,
      damageReduction: 0,
    },
    attack: {
      id: 'ranged_shot',
      name: 'Disparo Telegrafado',
      isCombo: false,
      isRanged: true,
      baseDamage: 11,
      windupMs: 360,
      activeMs: 120,
      recoveryMs: 620,
      knockback: 18,
      rangeX: 340,
      rangeY: 64,
      hitbox: {
        width: 28,
        height: 20,
        offsetX: 24,
        offsetY: -6,
      },
    },
  },
  {
    id: 'duo',
    name: 'Duplo',
    color: 0xa855f7,
    bodyWidth: 48,
    bodyHeight: 56,
    unlockAtDefeated: 25,
    spawnWeight: 16,
    visualPreset: {
      scale: 1,
      armStrokeWidth: 3.4,
      torsoStrokeWidth: 3.4,
      activeTypes: ['ninja_headband'],
      isDuo: true,
    },
    aiProfile: {
      preferredRange: 54,
      hesitationMs: 220,
      superArmor: false,
      canJumpPlatforms: true,
      attackStyle: 'duo_sweep',
      isDuo: true,
    },
    baseStats: {
      maxHp: 96,
      strength: 11,
      moveSpeed: 162,
      attackSpeed: 0.95,
      jumpVelocity: ENEMY_CONFIG.DEFAULT_JUMP_VELOCITY * 0.98,
      damageReduction: 0.05,
    },
    attack: {
      id: 'duo_sweep',
      name: 'Varredura Dupla',
      isCombo: false,
      baseDamage: 13,
      windupMs: 290,
      activeMs: 130,
      recoveryMs: 560,
      knockback: 30,
      rangeX: 60,
      rangeY: 44,
      hitbox: {
        width: 56,
        height: 30,
        offsetX: 28,
        offsetY: -4,
      },
    },
  },
  {
    id: 'tank',
    name: 'Tank',
    color: 0xea580c,
    bodyWidth: 40,
    bodyHeight: 68,
    unlockAtDefeated: 50,
    spawnWeight: 12,
    visualPreset: {
      scale: 1.28,
      armStrokeWidth: 6.4,
      torsoStrokeWidth: 5.4,
      activeTypes: ['concrete_shoulders', 'beer_belly'],
    },
    aiProfile: {
      preferredRange: 56,
      hesitationMs: 320,
      superArmor: true,
      canJumpPlatforms: false,
      attackStyle: 'heavy_throw',
    },
    baseStats: {
      maxHp: 180,
      strength: 16,
      moveSpeed: 98,
      attackSpeed: 0.72,
      jumpVelocity: ENEMY_CONFIG.DEFAULT_JUMP_VELOCITY * 0.85,
      damageReduction: 0.2,
    },
    attack: {
      id: 'tank_throw',
      name: 'Arremesso Pesado',
      isCombo: false,
      launchesPlayer: true,
      baseDamage: 20,
      windupMs: 460,
      activeMs: 150,
      recoveryMs: 820,
      knockback: 72,
      rangeX: 58,
      rangeY: 52,
      hitbox: {
        width: 54,
        height: 40,
        offsetX: 30,
        offsetY: -2,
      },
    },
  },
];

export function getEnemyTypeById(id) {
  return ENEMY_TYPES.find((enemy) => enemy.id === id) ?? ENEMY_TYPES[0];
}

export function getDefaultEnemyType() {
  return getEnemyTypeById(DEFAULT_ENEMY_TYPE_ID);
}

/**
 * Resolve o número da fase (1..4) a partir da contagem de inimigos derrotados (25 por fase).
 */
export function resolvePhaseIdFromDefeated(defeatedCount = 0) {
  const phase = Math.floor(Math.max(0, defeatedCount) / 25) + 1;
  return Math.max(1, Math.min(4, phase));
}

/**
 * Conta quantos inimigos vivos de cada arquétipo estão ativos na arena.
 */
export function countActiveEnemyTypes(activeEnemies = []) {
  const counts = {};
  if (!Array.isArray(activeEnemies)) return counts;

  for (const enemy of activeEnemies) {
    if (!enemy || enemy.isDead?.()) continue;
    const typeId = enemy.state?.typeId ?? enemy.typeId;
    if (!typeId) continue;
    counts[typeId] = (counts[typeId] ?? 0) + 1;
  }
  return counts;
}

/**
 * Seleciona um arquétipo de inimigo com base na tabela de pesos e limites simultâneos
 * da fase atual (`ENEMY_CONFIG.PHASE_SPAWN_TABLE`).
 */
export function pickEnemyTypeForPhase(
  phaseId = 1,
  activeEnemies = [],
  rng = null,
  spawnTable = ENEMY_CONFIG.PHASE_SPAWN_TABLE
) {
  const clampedPhase = Math.max(1, Math.min(4, Math.floor(phaseId || 1)));
  const phaseConfig = spawnTable?.[clampedPhase] ?? spawnTable?.[1];
  const weights = phaseConfig?.weights ?? { common: 100 };
  const caps = phaseConfig?.maxSimultaneousByType ?? {};
  const activeCounts = countActiveEnemyTypes(activeEnemies);

  const eligible = [];
  for (const enemyType of ENEMY_TYPES) {
    const weight = weights[enemyType.id] ?? 0;
    if (weight <= 0) continue;

    const cap = caps[enemyType.id];
    if (typeof cap === 'number' && (activeCounts[enemyType.id] ?? 0) >= cap) {
      continue;
    }

    eligible.push({ enemyType, weight });
  }

  if (eligible.length === 0) {
    return getDefaultEnemyType();
  }

  const totalWeight = eligible.reduce((sum, entry) => sum + entry.weight, 0);
  const rollValue = rng ? rng.next() : Math.random();
  let roll = rollValue * totalWeight;

  for (const entry of eligible) {
    roll -= entry.weight;
    if (roll <= 0) {
      return entry.enemyType;
    }
  }

  return eligible[eligible.length - 1].enemyType;
}

/**
 * Compatibilidade: seleciona um arquétipo de inimigo a partir de `defeatedCount`,
 * delegando para a tabela da fase correspondente.
 */
export function pickEnemyTypeForProgress(
  defeatedCount = 0,
  rng = null,
  activeEnemies = []
) {
  const phaseId = resolvePhaseIdFromDefeated(defeatedCount);
  return pickEnemyTypeForPhase(phaseId, activeEnemies, rng);
}
