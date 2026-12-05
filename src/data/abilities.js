/**
 * Catálogo configurável de habilidades especiais (Super).
 * Etapa 7: recarga unificada por tempo (`chargeType: 'cooldown'`, 60s = 60000ms),
 * com maior impacto e duração (Piri com duração ampliada; Tonegi invocando mini-tonegis;
 * Açougue mantendo a chuva de Cantinho do Vale).
 * Toda habilidade tem `durationMs` finito: nenhuma invulnerabilidade/velocidade é permanente.
 */
export const SUPER_COOLDOWN_MS = 60000;

export const ABILITIES = {
  terca_do_cantinho: {
    id: 'terca_do_cantinho',
    name: 'Terça do Cantinho',
    chargeType: 'meter',
    meterCostSegments: 6,
    cooldownMs: SUPER_COOLDOWN_MS,
    initialCooldownMs: SUPER_COOLDOWN_MS,
    durationMs: 9000,
    invulnerable: false,
    color: 0xa855f7,
    colorHex: '#a855f7',
    rain: {
      drinkId: 'cantinho_do_vale',
      intervalMs: 260,
      perTick: 1,
      maxDrinks: 28,
      spawnY: -24,
      marginX: 48,
    },
  },
  o_fit_se_calou: {
    id: 'o_fit_se_calou',
    name: 'O Fit se Calou',
    chargeType: 'meter',
    meterCostSegments: 6,
    cooldownMs: SUPER_COOLDOWN_MS,
    initialCooldownMs: SUPER_COOLDOWN_MS,
    durationMs: 10000,
    invulnerable: true,
    moveSpeed: 680,
    overlayTexture: 'piri_super',
    color: 0x22c55e,
    colorHex: '#22c55e',
    ram: {
      name: 'Atropelamento do Fit',
      baseDamage: 34,
      knockback: 82,
      width: 96,
      height: 52,
      offsetY: 6,
      rehitMs: 280,
    },
    explosion: {
      radius: 260,
      baseDamage: 85,
      knockback: 96,
    },
  },
  revolucao: {
    id: 'revolucao',
    name: 'Revolução Armada',
    chargeType: 'meter',
    meterCostSegments: 6,
    cooldownMs: SUPER_COOLDOWN_MS,
    initialCooldownMs: SUPER_COOLDOWN_MS,
    startupMs: 700,
    durationMs: 10000,
    invulnerable: true,
    moveSpeedMultiplier: 1.5,
    attackSpeedMultiplier: 1.5,
    targetBodyScaleCharacterId: 'acougue',
    blocksSpecialSlots: true,
    videoKey: 'tonegi_revolucao_video',
    musicKey: 'tonegi_revolucao_music',
    color: 0xdc2626,
    colorHex: '#dc2626',
  },
  velha_barreira: {
    id: 'velha_barreira',
    name: 'Velha Barreira',
    chargeType: 'meter',
    meterCostSegments: 6,
    cooldownMs: SUPER_COOLDOWN_MS,
    initialCooldownMs: SUPER_COOLDOWN_MS,
    doseCount: 10,
    doseSequenceMs: 2200,
    durationMs: 30000,
    invulnerable: false,
    oldMoveSpeedMultiplier: 0.68,
    oldStrengthMultiplier: 3.0,
    color: 0xec4899,
    colorHex: '#ec4899',
  },
  pisa_ligeiro: {
    id: 'pisa_ligeiro',
    name: 'Pisa ligeiro, pisa ligeiro',
    chargeType: 'cooldown',
    cooldownMs: SUPER_COOLDOWN_MS,
    initialCooldownMs: SUPER_COOLDOWN_MS,
    durationMs: 9000,
    invulnerable: true,
    moveSpeed: 540,
    bodyScaleMultiplier: 0.55,
    color: 0xfbbf24,
    colorHex: '#fbbf24',
    helpers: {
      variant: 'mini_tonegi',
      spawnIntervalMs: 320,
      maxActive: 14,
      lifetimeMs: 6000,
      baseDamage: 20,
      hpRatio: 0.4,
    },
  },
};

export function getAbilityById(id) {
  return ABILITIES[id] ?? null;
}
