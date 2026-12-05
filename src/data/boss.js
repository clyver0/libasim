import { DamageCalculator } from '../combat/DamageCalculator.js';
import { BOSS_CONFIG, BRENO_CONFIG, MIGUEL_CONFIG } from '../constants/boss.js';
import { ENEMY_CONFIG } from '../constants/enemies.js';
import { ATTACK_TYPES, BASIC_ATTACKS, COMBOS } from './attacks.js';
import {
  CHARACTERS,
  CHARACTER_BODY_SCALE,
  DEFAULT_BASE_STATS,
} from './characters.js';

/**
 * Catálogo configurável do Boss Final (independente da engine).
 * Valores provisórios superiores aos inimigos comuns (GAME_DESIGN.md §13).
 */
export const DEFAULT_BOSS_DATA = {
  id: 'final_boss',
  name: 'Rei da Ressaca',
  countsAsCommonEnemy: false,
  colorPhase1: 0xdc2626,
  colorPhase2: 0x9333ea,
  bodyWidth: 36,
  bodyHeight: 74,
  baseStats: {
    maxHp: 420,
    strength: 15,
    moveSpeed: 180,
    attackSpeed: 1.0,
    jumpVelocity: BOSS_CONFIG.DEFAULT_JUMP_VELOCITY,
    damageReduction: 0.12,
  },
  attacks: {
    crush: {
      id: 'boss_crush',
      name: 'Golpe Esmagador',
      isCombo: false,
      baseDamage: 16,
      windupMs: 320,
      activeMs: 140,
      recoveryMs: 520,
      knockback: 38,
      rangeX: 62,
      rangeY: 56,
      dashSpeed: 0,
      hitbox: {
        width: 56,
        height: 44,
        offsetX: 34,
        offsetY: -2,
      },
    },
    charge: {
      id: 'boss_charge',
      name: 'Investida Brutal',
      isCombo: false,
      baseDamage: 20,
      windupMs: 420,
      activeMs: 220,
      recoveryMs: 620,
      knockback: 52,
      rangeX: 165,
      rangeY: 52,
      dashSpeed: 340,
      hitbox: {
        width: 62,
        height: 46,
        offsetX: 30,
        offsetY: 0,
      },
    },
    shockwave: {
      id: 'boss_shockwave',
      name: 'Onda do Caos',
      isCombo: false,
      baseDamage: 24,
      windupMs: 460,
      activeMs: 190,
      recoveryMs: 660,
      knockback: 64,
      rangeX: 98,
      rangeY: 64,
      dashSpeed: 0,
      minPhase: 2,
      hitbox: {
        width: 156,
        height: 48,
        offsetX: 0,
        offsetY: 8,
      },
    },
  },
};

/**
 * Calcula o balanceamento próprio do Boss considerando o estágio da run.
 */
export function scaleBossData(
  bossData = DEFAULT_BOSS_DATA,
  { officialShopVisits = 3, scaling = BOSS_CONFIG.SCALING } = {}
) {
  const visits = Math.max(0, Number(officialShopVisits ?? 0));
  const base = bossData.baseStats;

  const hpMult = 1 + visits * scaling.HP_PER_OFFICIAL_VISIT;
  const strMult = 1 + visits * scaling.STRENGTH_PER_OFFICIAL_VISIT;
  const spdMult = 1 + visits * scaling.SPEED_PER_OFFICIAL_VISIT;

  return {
    ...bossData,
    baseStats: { ...base },
    officialShopVisits: visits,
    scaledStats: {
      maxHp: Math.max(1, Math.round(base.maxHp * hpMult)),
      strength: Math.max(1, Math.round(base.strength * strMult)),
      moveSpeed: Math.round(base.moveSpeed * spdMult),
      attackSpeed: base.attackSpeed ?? 1,
      jumpVelocity: base.jumpVelocity,
      damageReduction: base.damageReduction ?? 0,
    },
  };
}

/**
 * Calcula o HP máximo do Boss 1 — Breno dinamicamente a partir do combo normal mais simples
 * (`soco_espanca_noia`: Z -> Z -> Z) usando `DamageCalculator`, sem duplicar regras de dano.
 * Se o jogador usar apenas combos simples durante toda a janela de 5s, leva ~10 quedas.
 */
export function calculateBrenoMaxHp({
  simpleCombo = COMBOS.find((c) => c.id === 'soco_espanca_noia') ?? COMBOS[0],
  lightAttack = BASIC_ATTACKS[ATTACK_TYPES.LIGHT],
  damageWindowMs = BRENO_CONFIG.VULNERABLE_DURATION_MS,
  targetKnockdowns = BRENO_CONFIG.TARGET_SIMPLE_COMBO_KNOCKDOWNS,
  referenceStrength = BRENO_CONFIG.REFERENCE_STRENGTH,
} = {}) {
  const attackerStats = { strength: referenceStrength };
  const targetStats = { damageReduction: 0 };

  const lightDamage = DamageCalculator.calculateDamage({
    attack: lightAttack,
    attackerStats,
    targetStats,
  });
  const finisherDamage = DamageCalculator.calculateDamage({
    attack: simpleCombo,
    attackerStats,
    targetStats,
  });

  const leadHits = Math.max(1, (simpleCombo?.sequence?.length ?? 3) - 1);
  const comboDamage = lightDamage * leadHits + finisherDamage;
  const lightCycleMs = (lightAttack?.activeMs ?? 110) + (lightAttack?.recoveryMs ?? 130);
  const finisherCycleMs = (simpleCombo?.activeMs ?? 140) + (simpleCombo?.recoveryMs ?? 200);
  const fullComboCycleMs = Math.max(100, leadHits * lightCycleMs + finisherCycleMs);

  const combosPerWindow = damageWindowMs / fullComboCycleMs;
  const damagePerKnockdown = comboDamage * combosPerWindow;
  const rawMaxHp = damagePerKnockdown * targetKnockdowns;

  return Math.max(100, Math.round(rawMaxHp / 50) * 50);
}

/**
 * Catálogo configurável do Boss 1 — Breno.
 * Sem trava de dano por queda (`maxDamagePerKnockdown: null`).
 */
export const BRENO_BOSS_DATA = {
  id: 'boss_1_breno',
  name: 'Breno',
  isBackgroundBoss: true,
  countsAsCommonEnemy: false,
  maxDamagePerKnockdown: null,
  bodyWidth: BRENO_CONFIG.VULNERABLE_BODY_WIDTH,
  bodyHeight: BRENO_CONFIG.VULNERABLE_BODY_HEIGHT,
  baseStats: {
    maxHp: calculateBrenoMaxHp(),
    strength: 14,
    moveSpeed: 0,
    attackSpeed: 1,
    damageReduction: 0,
  },
};

/**
 * Calcula dinamicamente o dano de contato do Boss Final Miguel como 1/3 da média
 * de HP base real dos personagens jogáveis (`CHARACTERS`), sem hardcode em 30%.
 */
export function calculateMiguelContactDamage(characters = CHARACTERS) {
  const validChars = Array.isArray(characters) && characters.length > 0
    ? characters
    : CHARACTERS;
  const totalBaseHp = validChars.reduce((sum, char) => {
    const baseHp = char?.baseStats?.maxHp ?? DEFAULT_BASE_STATS.maxHp;
    const mult = char?.multipliers?.maxHp ?? 1;
    return sum + baseHp * mult;
  }, 0);
  const averageHp = totalBaseHp / validChars.length;
  return Math.max(1, Math.round(averageHp / 3));
}

/**
 * Calcula o HP máximo por seção do Boss Final Miguel na mesma medida do HP do Breno
 * (`calculateBrenoMaxHp`), sem duplicar regras de cálculo.
 */
export function calculateMiguelMaxHp(options = {}) {
  return calculateBrenoMaxHp(options);
}

/**
 * Catálogo do Boss Final — Miguel (substitui o boss final legado).
 */
export const MIGUEL_BOSS_DATA = {
  id: 'boss_final_miguel',
  name: 'Miguel',
  countsAsCommonEnemy: false,
  bodyScale: CHARACTER_BODY_SCALE.STANDARD,
  bodyWidth: MIGUEL_CONFIG.BODY_WIDTH,
  bodyHeight: MIGUEL_CONFIG.BODY_HEIGHT,
  contactDamage: calculateMiguelContactDamage(),
  baseStats: {
    maxHp: calculateMiguelMaxHp(),
    strength: 18,
    moveSpeed: 280,
    attackSpeed: 1,
    damageReduction: 0,
  },
};

/**
 * Arquétipo de Monstro-Banana invocado pelo golpe "Bananinha" do Miguel.
 * Mantido fora de `ENEMY_TYPES` para nunca entrar no pool aleatório das fases comuns.
 * Mais devagar, mais fraco e permanece pulando continuamente enquanto persegue o jogador.
 */
export const BANANA_MONSTER_DATA = {
  id: 'miguel_banana_monster',
  name: 'Monstro Banana',
  color: 0xfacc15,
  countsAsCommonEnemy: false,
  isSummonedByBoss: true,
  bodyWidth: Math.round(24 * CHARACTER_BODY_SCALE.STANDARD),
  bodyHeight: Math.round(52 * CHARACTER_BODY_SCALE.STANDARD),
  visualPreset: {
    scale: 1,
    scaleX: 1.05,
    scaleY: 0.96,
    eyeColor: 0xef4444,
    armStrokeWidth: 3.6,
    torsoStrokeWidth: 4.0,
    activeTypes: [],
  },
  aiProfile: {
    preferredRange: Math.round(38 * CHARACTER_BODY_SCALE.STANDARD),
    hesitationMs: 80,
    superArmor: false,
    canJumpPlatforms: false,
    attackStyle: 'melee',
    hopAlways: true,
    hopCooldownMs: 120,
  },
  baseStats: {
    maxHp: 75,
    strength: 7,
    moveSpeed: 105,
    attackSpeed: 1.0,
    jumpVelocity: Math.round(ENEMY_CONFIG.DEFAULT_JUMP_VELOCITY * 0.76),
    damageReduction: 0,
  },
  attack: {
    id: 'banana_chomp',
    name: 'Mordida de Banana',
    isCombo: false,
    baseDamage: 8,
    windupMs: 240,
    activeMs: 110,
    recoveryMs: 280,
    knockback: 14,
    rangeX: Math.round(42 * CHARACTER_BODY_SCALE.STANDARD),
    rangeY: Math.round(42 * CHARACTER_BODY_SCALE.STANDARD),
    hitbox: {
      width: Math.round(34 * CHARACTER_BODY_SCALE.STANDARD),
      height: Math.round(26 * CHARACTER_BODY_SCALE.STANDARD),
      offsetX: Math.round(20 * CHARACTER_BODY_SCALE.STANDARD),
      offsetY: Math.round(-4 * CHARACTER_BODY_SCALE.STANDARD),
    },
  },
};
