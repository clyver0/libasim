import { ENEMY_CONFIG } from "../constants/enemies.js";
import { ASSET_BASE } from "../utils/assetUrl.js";
import {
  CHARACTER_BASE_SPRITE_SCALE,
  CHARACTER_BODY_SCALE,
} from "./characters.js";

export const ENEMY_BODY_SCALE = CHARACTER_BODY_SCALE.STANDARD;

function scaleEnemyDim(value) {
  return Math.round(value * ENEMY_BODY_SCALE);
}

const ENEMY_SHEET_ANIMS = Object.freeze({
  idle: Object.freeze({ start: 0, end: 1, frameRate: 6, repeat: -1 }),
  walk: Object.freeze({
    frames: Object.freeze([
      Object.freeze({ frame: 2, duration: 40 }),
      Object.freeze({ frame: 4, duration: 0 }),
      Object.freeze({ frame: 3, duration: 40 }),
      Object.freeze({ frame: 4, duration: 0 }),
    ]),
    frameRate: 9,
    repeat: -1,
  }),
  jump: Object.freeze({ start: 4, end: 5, frameRate: 8, repeat: 0 }),
  dash: Object.freeze({ start: 4, end: 5, frameRate: 12, repeat: -1 }),
  light: Object.freeze({ start: 6, end: 7, frameRate: 14, repeat: 0 }),
  heavy: Object.freeze({ start: 8, end: 9, frameRate: 12, repeat: 0 }),
  special: Object.freeze({ start: 8, end: 9, frameRate: 12, repeat: 0 }),
  hurt: Object.freeze({ frames: [10], frameRate: 10, repeat: 0 }),
  ko: Object.freeze({ frames: [11], frameRate: 6, repeat: 0 }),
});

const ENEMY_AGILE_SHEET_ANIMS = Object.freeze({
  ...ENEMY_SHEET_ANIMS,
  walk: Object.freeze({
    frames: Object.freeze([
      Object.freeze({ frame: 2, duration: 30 }),
      Object.freeze({ frame: 3, duration: 20 }),
    ]),
    frameRate: 10,
    repeat: -1,
  }),
});

export const ENEMY_BASE_SPRITESHEETS = Object.freeze([
  Object.freeze({
    id: "enemy_standard_base",
    spritesheet: Object.freeze({
      key: "enemy_standard_base",
      src: `${ASSET_BASE}enemies/enemy_standard_sheet.png`,
      frameWidth: 128,
      frameHeight: 128,
    }),
  }),
  Object.freeze({
    id: "enemy_agile_base",
    spritesheet: Object.freeze({
      key: "enemy_agile_base",
      src: `${ASSET_BASE}enemies/enemy_agile_sheet.png`,
      frameWidth: 128,
      frameHeight: 128,
    }),
  }),
  Object.freeze({
    id: "enemy_heavy_base",
    spritesheet: Object.freeze({
      key: "enemy_heavy_base",
      src: `${ASSET_BASE}enemies/enemy_heavy_sheet.png`,
      frameWidth: 128,
      frameHeight: 128,
    }),
  }),
]);

function createEnemySpritesheetConfig(key, baseKey) {
  return Object.freeze({
    key,
    baseKey,
    frameWidth: 128,
    frameHeight: 128,
    baseScale: CHARACTER_BASE_SPRITE_SCALE * ENEMY_BODY_SCALE,
    originX: 0.5,
    originY: 122 / 128,
    animations:
      baseKey === "enemy_agile_base"
        ? ENEMY_AGILE_SHEET_ANIMS
        : ENEMY_SHEET_ANIMS,
  });
}

/**
 * Catálogo dos 5 arquétipos de inimigos comuns (Etapa 5 — Streets of Rage / Fight'N Rage / Ninja Gaiden).
 * Cada arquétipo possui atributos base, hitbox/ataque, identidade visual e `aiProfile`.
 */
export const DEFAULT_ENEMY_TYPE_ID = "common";

export const ENEMY_TYPES = [
  {
    id: "common",
    name: "Comum",
    color: 0xf43f5e,
    bodyWidth: scaleEnemyDim(24),
    bodyHeight: scaleEnemyDim(56),
    unlockAtDefeated: 0,
    spawnWeight: 80,
    visualPreset: {
      scale: 1,
      scaleX: 1,
      scaleY: 1,
      eyeColor: 0xf43f5e,
      armStrokeWidth: 3.4,
      torsoStrokeWidth: 3.4,
      activeTypes: ["ninja_headband"],
    },
    spritesheet: createEnemySpritesheetConfig(
      "sprite_enemy_common",
      "enemy_standard_base"
    ),
    aiProfile: {
      preferredRange: scaleEnemyDim(44),
      hesitationMs: 180,
      superArmor: false,
      canJumpPlatforms: true,
      attackStyle: "melee",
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
      id: "common_strike",
      name: "Golpe Direto",
      isCombo: false,
      baseDamage: 10,
      windupMs: 260,
      activeMs: 110,
      recoveryMs: 520,
      knockback: 22,
      rangeX: scaleEnemyDim(44),
      rangeY: scaleEnemyDim(40),
      hitbox: {
        width: scaleEnemyDim(34),
        height: scaleEnemyDim(26),
        offsetX: scaleEnemyDim(22),
        offsetY: scaleEnemyDim(-4),
      },
    },
  },
  {
    id: "jumper",
    name: "Saltador",
    color: 0xeab308,
    bodyWidth: scaleEnemyDim(22),
    bodyHeight: scaleEnemyDim(52),
    unlockAtDefeated: 0,
    spawnWeight: 20,
    visualPreset: {
      scale: 0.92,
      scaleX: 0.9,
      scaleY: 0.96,
      eyeColor: 0xeab308,
      armStrokeWidth: 3.0,
      torsoStrokeWidth: 3.1,
      activeTypes: ["spring_legs", "ninja_headband"],
    },
    spritesheet: createEnemySpritesheetConfig(
      "sprite_enemy_jumper",
      "enemy_agile_base"
    ),
    aiProfile: {
      preferredRange: scaleEnemyDim(120),
      hesitationMs: 120,
      superArmor: false,
      canJumpPlatforms: true,
      attackStyle: "aerial_leap",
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
      id: "jumper_dive",
      name: "Voadora Aérea",
      isCombo: false,
      baseDamage: 10,
      windupMs: 200,
      activeMs: 115,
      recoveryMs: 420,
      knockback: 20,
      rangeX: scaleEnemyDim(48),
      rangeY: scaleEnemyDim(48),
      hitbox: {
        width: scaleEnemyDim(38),
        height: scaleEnemyDim(30),
        offsetX: scaleEnemyDim(22),
        offsetY: scaleEnemyDim(-2),
      },
    },
  },
  {
    id: "ranged",
    name: "Atirador",
    color: 0x22d3ee,
    bodyWidth: scaleEnemyDim(22),
    bodyHeight: scaleEnemyDim(56),
    unlockAtDefeated: 25,
    spawnWeight: 18,
    visualPreset: {
      scale: 0.96,
      scaleX: 0.98,
      scaleY: 0.98,
      eyeColor: 0xa855f7,
      armStrokeWidth: 2.8,
      torsoStrokeWidth: 3.2,
      activeTypes: ["precision_glasses"],
    },
    spritesheet: createEnemySpritesheetConfig(
      "sprite_enemy_ranged",
      "enemy_agile_base"
    ),
    aiProfile: {
      preferredRange: ENEMY_CONFIG.AI.RANGED_PREFERRED_RANGE,
      retreatRange: ENEMY_CONFIG.AI.RANGED_RETREAT_RANGE,
      hesitationMs: 240,
      superArmor: false,
      canJumpPlatforms: true,
      attackStyle: "ranged",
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
      id: "ranged_shot",
      name: "Disparo Telegrafado",
      isCombo: false,
      isRanged: true,
      baseDamage: 11,
      windupMs: 360,
      activeMs: 120,
      recoveryMs: 620,
      knockback: 18,
      rangeX: 340,
      rangeY: scaleEnemyDim(64),
      hitbox: {
        width: scaleEnemyDim(28),
        height: scaleEnemyDim(20),
        offsetX: scaleEnemyDim(24),
        offsetY: scaleEnemyDim(-6),
      },
    },
  },
  {
    id: "duo",
    name: "Duplo",
    color: 0xa855f7,
    bodyWidth: scaleEnemyDim(48),
    bodyHeight: scaleEnemyDim(56),
    unlockAtDefeated: 25,
    spawnWeight: 16,
    visualPreset: {
      scale: 1,
      scaleX: 1.04,
      scaleY: 1,
      eyeColor: 0x38bdf8,
      armStrokeWidth: 3.4,
      torsoStrokeWidth: 3.4,
      activeTypes: ["ninja_headband"],
      isDuo: true,
    },
    spritesheet: createEnemySpritesheetConfig(
      "sprite_enemy_duo",
      "enemy_standard_base"
    ),
    aiProfile: {
      preferredRange: scaleEnemyDim(54),
      hesitationMs: 220,
      superArmor: false,
      canJumpPlatforms: true,
      attackStyle: "duo_sweep",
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
      id: "duo_sweep",
      name: "Varredura Dupla",
      isCombo: false,
      lungeSpeedMultiplier: 1.15,
      baseDamage: 13,
      windupMs: 290,
      activeMs: 140,
      recoveryMs: 560,
      knockback: 32,
      rangeX: scaleEnemyDim(62),
      rangeY: scaleEnemyDim(44),
      hitbox: {
        width: scaleEnemyDim(62),
        height: scaleEnemyDim(32),
        offsetX: scaleEnemyDim(28),
        offsetY: scaleEnemyDim(-4),
      },
    },
  },
  {
    id: "tank",
    name: "Tank",
    color: 0x9333ea,
    colorVariants: [0x9333ea, 0xec4899, 0xd8b4fe], // roxo, rosa, lilás claro
    bodyWidth: scaleEnemyDim(60),
    bodyHeight: scaleEnemyDim(86),
    unlockAtDefeated: 50,
    spawnWeight: 12,
    visualPreset: {
      scale: 1.65,
      scaleX: 1.25,
      scaleY: 1.18,
      eyeColor: 0xf97316,
      armStrokeWidth: 9.0,
      torsoStrokeWidth: 9.5,
      extraFat: true,
      activeTypes: ["concrete_shoulders", "beer_belly"],
    },
    spritesheet: createEnemySpritesheetConfig(
      "sprite_enemy_tank",
      "enemy_heavy_base"
    ),
    aiProfile: {
      preferredRange: scaleEnemyDim(56),
      hesitationMs: 320,
      superArmor: true,
      canJumpPlatforms: false,
      attackStyle: "heavy_throw",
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
      id: "tank_throw",
      name: "Arremesso Pesado",
      isCombo: false,
      launchesPlayer: true,
      baseDamage: 20,
      windupMs: 480,
      activeMs: 150,
      recoveryMs: 900,
      knockback: 86,
      rangeX: scaleEnemyDim(72),
      rangeY: scaleEnemyDim(64),
      hitbox: {
        width: scaleEnemyDim(68),
        height: scaleEnemyDim(50),
        offsetX: scaleEnemyDim(38),
        offsetY: scaleEnemyDim(-4),
      },
    },
  },
];

export const TANK_VARIANTS = [
  { name: "Camilão do Pneu", color: 0x9333ea }, // roxo
  { name: "Walitaverso afeminado", color: 0xec4899 }, // rosa
  { name: "Gordona punk", color: 0xd8b4fe }, // lilás claro
];

/**
 * Nomes por fase (1..4) e por arquétipo para manter consistência entre comportamento e identidade.
 */
export const PHASE_ENEMY_NAMES = {
  1: {
    common: ["Véia cagona", "Paulinho liba", "Nakata", "Amice"],
    jumper: ["Garoto loló", "Yan pé de vidro"],
    ranged: ["Entregador de pizza idoso"],
    duo: ["Sayuri e Kekinha (fizeram as pazes!)"],
  },
  2: {
    common: [
      "Enzo do vagas",
      "Thalles da KEK",
      "Paula Chan",
      "Neonazista do Vagabaile",
    ],
    jumper: ["Yumi SemRivotril", "Elle Vagabaile"],
    ranged: ["Entregador geleia da pizza do @Walisson Kek"],
  },
  3: {
    common: ["Loirinha da vergs", "Tadalafella", "Lucca (o retorno?)"],
    jumper: [
      "João Cardoso (the renegade)",
      "Cortador de pulso da ponte do extra",
    ],
    ranged: ["Dono do bar da cobra"],
    duo: [
      "Lucca e Julia (o fruto do pecado)",
      "Malandrão e Laurindo (fizeram amizade!)",
    ],
  },
  4: {
    common: [
      "Gótica",
      "Bia Jardim",
      "Pai do Tonegi (versão madame)",
      "Lucas José",
    ],
    jumper: ["Espirito do Gugu 2", "Arthur esvael", "Perna"],
    ranged: ["Amice Shotgirl", "Loirinha da Vergs atualizada (caloteira?)"],
  },
};

export function resolveEnemyIdentity(enemyType, phaseId = 1, rng = null) {
  if (!enemyType) return enemyType;
  const pickFrom = (list) => {
    const roll = rng ? rng.next() : Math.random();
    const idx = Math.min(list.length - 1, Math.floor(roll * list.length));
    return list[idx];
  };

  if (enemyType.id === "tank") {
    const variant = pickFrom(TANK_VARIANTS);
    return {
      ...enemyType,
      name: variant.name,
      color: variant.color,
    };
  }

  const clampedPhase = Math.max(1, Math.min(4, Math.floor(phaseId || 1)));
  let pool = PHASE_ENEMY_NAMES[clampedPhase]?.[enemyType.id];
  if (!Array.isArray(pool) || pool.length === 0) {
    pool = Object.values(PHASE_ENEMY_NAMES)
      .flatMap((phaseMap) => phaseMap[enemyType.id] ?? [])
      .filter(Boolean);
  }

  if (!pool.length) {
    return enemyType;
  }

  return {
    ...enemyType,
    name: pickFrom(pool),
  };
}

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
  spawnTable = ENEMY_CONFIG.PHASE_SPAWN_TABLE,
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
    if (typeof cap === "number" && (activeCounts[enemyType.id] ?? 0) >= cap) {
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
      return resolveEnemyIdentity(entry.enemyType, clampedPhase, rng);
    }
  }

  return resolveEnemyIdentity(
    eligible[eligible.length - 1].enemyType,
    clampedPhase,
    rng,
  );
}

/**
 * Compatibilidade: seleciona um arquétipo de inimigo a partir de `defeatedCount`,
 * delegando para a tabela da fase correspondente.
 */
export function pickEnemyTypeForProgress(
  defeatedCount = 0,
  rng = null,
  activeEnemies = [],
) {
  const phaseId = resolvePhaseIdFromDefeated(defeatedCount);
  return pickEnemyTypeForPhase(phaseId, activeEnemies, rng);
}
