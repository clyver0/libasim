/**
 * Catálogo orientado a dados dos 30 upgrades da partida (GAME_DESIGN.md §8).
 * Todos os upgrades possuem benefícios reais claros (mesmo os de risco/retorno).
 */
export const UPGRADES = [
  {
    id: 'aliado_chiquinho_promos',
    number: 1,
    name: 'Aliado Chiquinho das Promos',
    description: 'Chama mais atenção de vendedores suspeitos: aumenta a chance da loja especial do Noia.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      gameplay: {
        specialShopChanceBonus: 0.25,
      },
    },
    visual: {
      slot: 'badge',
      type: 'chiquinho_badge',
      color: 0x10b981,
    },
  },
  {
    id: 'capacete_de_obra',
    number: 2,
    name: 'Capacete de Obra do Tonegi',
    description: 'Aumenta o HP máximo e reduz levemente o dano recebido.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { maxHp: 25 },
      gameplay: { damageReduction: 0.08 },
    },
    visual: {
      slot: 'head_helmet',
      type: 'hard_hat',
      color: 0xfacc15,
    },
  },
  {
    id: 'marmita_ketchup',
    number: 3,
    name: 'Marmita com Ketchup',
    description: 'Energia pesada: ganha força e HP máximo, mas os inimigos ficam mais agressivos e rápidos.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: {
        maxHp: 25,
        strength: 3,
      },
      gameplay: {
        enemyMoveSpeedMultiplier: 1.12,
      },
    },
    visual: {
      slot: 'badge',
      type: 'ketchup_stain',
      color: 0xdc2626,
    },
  },
  {
    id: 'chines_do_gab',
    number: 4,
    name: 'Chinês do Gab',
    description: 'Ritmo cadenciado: melhora a sorte nos copos e desacelera levemente os inimigos, mas reduz sua força.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { strength: -2 },
      gameplay: {
        drinkRarityBonus: 0.12,
        enemyMoveSpeedMultiplier: 0.9,
      },
    },
    visual: {
      slot: 'badge',
      type: 'gab_charm',
      color: 0xf59e0b,
    },
  },
  {
    id: 'miniatura',
    number: 5,
    name: 'Tonegizar',
    description: 'Alvo menor e mais rápido: reduz tamanho/hitbox e ganha velocidade, com menos HP.',
    stackable: false,
    incompatibleWith: ['gigantismo'],
    requirements: [],
    modifiers: {
      flat: { maxHp: -20 },
      gameplay: {
        bodyScale: 0.75,
        moveSpeedMultiplier: 1.18,
      },
    },
    visual: {
      slot: 'aura',
      type: 'miniature',
      color: 0x38bdf8,
    },
  },
  {
    id: 'gigantismo',
    number: 6,
    name: 'Gigantismo',
    description: 'Alvo maior e mais brutal: aumenta tamanho/hitbox, HP máximo e força, mas perde velocidade.',
    stackable: false,
    incompatibleWith: ['miniatura'],
    requirements: [],
    modifiers: {
      flat: {
        maxHp: 45,
        strength: 5,
      },
      gameplay: {
        bodyScale: 1.32,
        moveSpeedMultiplier: 0.88,
      },
    },
    visual: {
      slot: 'aura',
      type: 'giant',
      color: 0xef4444,
    },
  },
  {
    id: 'faixa_branca_jiu_emy',
    number: 7,
    name: 'Faixa Branca de Jiu do Emy',
    description: 'Postura de treino: melhora defesa, resistência a empurrão e força de golpe.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { strength: 2 },
      gameplay: {
        damageReduction: 0.08,
        knockbackResistance: 0.25,
      },
    },
    visual: {
      slot: 'belt',
      type: 'white_belt',
      color: 0xf8fafc,
    },
  },
  {
    id: 'cachaca_de_cobra',
    number: 8,
    name: 'Cachaça de Cobra',
    description: 'Cachaça bem ferrada que deixa loucão: muito mais força, dano e velocidade, mas reduz resistência a bebidas e aumenta dano recebido.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: {
        strength: 6,
        drinkResistance: -0.25,
      },
      gameplay: {
        damageMultiplier: 1.25,
        moveSpeedMultiplier: 1.15,
        damageTakenMultiplier: 1.25,
      },
    },
    visual: {
      slot: 'tattoo',
      type: 'snake_tattoo',
      color: 0x84cc16,
    },
  },
  {
    id: 'bicicleta_rasgou_calca_dureg',
    number: 9,
    name: 'Bicicleta que rasgou a calça do Dureg',
    description: 'Pedalada nervosa: aumenta bastante a velocidade e reduz dano recebido, mas perde HP máximo.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { maxHp: -10 },
      gameplay: {
        moveSpeedMultiplier: 1.22,
        damageReduction: 0.1,
      },
    },
    visual: {
      slot: 'legs',
      type: 'torn_pants',
      color: 0x3b82f6,
    },
  },
  {
    id: 'pizza_de_10_entregador',
    number: 10,
    name: 'Pizza de 10 do Entregador',
    description: 'Reforço barato e pesado: aumenta bastante o HP máximo e melhora a sorte, mas deixa mais lento.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { maxHp: 30 },
      gameplay: {
        drinkRarityBonus: 0.1,
        moveSpeedMultiplier: 0.92,
      },
    },
    visual: {
      slot: 'badge',
      type: 'pizza_slice',
      color: 0xf97316,
    },
  },
  {
    id: 'po_da_loirinha_vergs',
    number: 11,
    name: 'Pó da Loirinha da Vergs',
    description: 'Aceleração absurda: aumenta muito velocidade de ataque e movimento, mas reduz HP e aumenta dano recebido.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { maxHp: -15 },
      gameplay: {
        attackSpeedMultiplier: 1.3,
        moveSpeedMultiplier: 1.18,
        damageTakenMultiplier: 1.15,
      },
    },
    visual: {
      slot: 'aura',
      type: 'vergs_powder',
      color: 0xfef08a,
    },
  },
  {
    id: 'geleia_do_henrique',
    number: 12,
    name: 'Geleia do Henrique',
    description: 'Aumenta sua defesa pela metade, mas você fica extremamente lento.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      gameplay: {
        damageReduction: 0.5,
        moveSpeedMultiplier: 0.65,
      },
    },
    visual: {
      slot: 'aura',
      type: 'henrique_jelly',
      color: 0xa855f7,
    },
  },
  {
    id: 'pinga_azul',
    number: 13,
    name: 'Pinga Azul',
    description: 'Você ganha muito mais sorte, velocidade e resistência a bebidas, mas os inimigos ficam mais fortes.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { drinkResistance: 0.25 },
      gameplay: {
        drinkRarityBonus: 0.35,
        moveSpeedMultiplier: 1.25,
        enemyDamageMultiplier: 1.2,
      },
    },
    visual: {
      slot: 'aura',
      type: 'blue_pinga',
      color: 0x06b6d4,
    },
  },
  {
    id: 'tatuagem_rato_fumando',
    number: 14,
    name: 'Tatuagem do Rato Fumando',
    description: 'Você perde sorte, mas os inimigos ficam mais fracos e alguns até te evitam.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      gameplay: {
        drinkRarityBonus: -0.25,
        enemyDamageMultiplier: 0.85,
        enemyAvoidChance: 0.2,
      },
    },
    visual: {
      slot: 'tattoo',
      type: 'smoking_rat',
      color: 0x64748b,
    },
  },
  {
    id: 'garrafa_walita_bozo',
    number: 15,
    name: 'Garrafa do Walita que quebrou no carro do Bozo',
    description: 'Você ganha força e dano, mas os inimigos ficam mais velozes.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { strength: 5 },
      gameplay: {
        damageMultiplier: 1.15,
        enemyMoveSpeedMultiplier: 1.2,
      },
    },
    visual: {
      slot: 'hands',
      type: 'broken_bottle',
      color: 0x22c55e,
    },
  },
  {
    id: 'largarto',
    number: 16,
    name: 'Largarto',
    description: 'Pele resistente: aumenta HP máximo e resistência a bebidas, com leve queda no dano.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: {
        maxHp: 15,
        drinkResistance: 0.12,
      },
      gameplay: {
        damageMultiplier: 0.95,
      },
    },
    visual: {
      slot: 'badge',
      type: 'lizard',
      color: 0x4ade80,
    },
  },
  {
    id: 'luva_box_faria_lima',
    number: 17,
    name: 'Luva de Box da Faria Lima',
    description: 'Soco de executivo: aumenta força e dano corpo a corpo, mas reduz velocidade de ataque.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { strength: 4 },
      gameplay: {
        damageMultiplier: 1.2,
        attackSpeedMultiplier: 0.9,
      },
    },
    visual: {
      slot: 'hands',
      type: 'boxing_gloves',
      color: 0xe11d48,
    },
  },
  {
    id: 'tenis_sonic_casa_da_luz',
    number: 18,
    name: 'Tênis do Sonic da Casa da Luz',
    description: 'Corre muito mais rápido, mas toma mais dano quando acerta o muro.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      gameplay: {
        moveSpeedMultiplier: 1.3,
        damageTakenMultiplier: 1.15,
      },
    },
    visual: {
      slot: 'feet',
      type: 'sonic_shoes',
      color: 0x2563eb,
    },
  },
  {
    id: 'piroca_de_brisadeiro',
    number: 19,
    name: 'Piroca de Brisadeiro',
    description: 'Aumenta sorte e dano, mas reduz resistência a bebidas.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { drinkResistance: -0.2 },
      gameplay: {
        drinkRarityBonus: 0.2,
        damageMultiplier: 1.2,
      },
    },
    visual: {
      slot: 'badge',
      type: 'brisadeiro',
      color: 0x78350f,
    },
  },
  {
    id: 'coca_de_2l',
    number: 20,
    name: 'Coca de 2l',
    description: 'Gás e açúcar: aumenta HP máximo e velocidade de ataque, mas reduz velocidade de movimento.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { maxHp: 35 },
      gameplay: {
        attackSpeedMultiplier: 1.1,
        moveSpeedMultiplier: 0.9,
      },
    },
    visual: {
      slot: 'badge',
      type: 'coca_2l',
      color: 0x991b1b,
    },
  },
  {
    id: 'nunchaku_noia_combo',
    number: 21,
    name: 'Nunchaku do Noia do combo brisadeiro + baseado',
    description: 'Ataques frenéticos: aumenta muito velocidade de ataque e alcance, mas aumenta dano recebido.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      gameplay: {
        attackSpeedMultiplier: 1.25,
        attackRangeMultiplier: 1.15,
        damageTakenMultiplier: 1.15,
      },
    },
    visual: {
      slot: 'hands',
      type: 'nunchaku',
      color: 0xf59e0b,
    },
  },
  {
    id: 'dente_do_bluezao',
    number: 22,
    name: 'Dente do Bluezao',
    description: 'Mordida bruta: aumenta força e dano, mas reduz sua sorte.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { strength: 3 },
      gameplay: {
        damageMultiplier: 1.15,
        drinkRarityBonus: -0.15,
      },
    },
    visual: {
      slot: 'badge',
      type: 'bluezao_tooth',
      color: 0xfef9c3,
    },
  },
  {
    id: 'cogumelo_do_lalau',
    number: 23,
    name: 'Cogumelo do Lalau',
    description: 'Visão psicodélica: aumenta bastante a sorte e velocidade, mas reduz HP máximo.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { maxHp: -15 },
      gameplay: {
        drinkRarityBonus: 0.25,
        moveSpeedMultiplier: 1.1,
      },
    },
    visual: {
      slot: 'aura',
      type: 'lalau_mushroom',
      color: 0xec4899,
    },
  },
  {
    id: 'fantasia_homem_aranha_faria_lima',
    number: 24,
    name: 'Fantasia do Homem Aranha da Faria Lima',
    description: 'Agilidade corporativa: aumenta velocidade e força, mas reduz HP máximo.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: {
        maxHp: -15,
        strength: 3,
      },
      gameplay: {
        moveSpeedMultiplier: 1.18,
      },
    },
    visual: {
      slot: 'body',
      type: 'spider_suit',
      color: 0xdc2626,
    },
  },
  {
    id: 'cigarro_cachorro_butanta',
    number: 25,
    name: 'Cigarro do Cachorro fumante do instituto Butantã',
    description: 'Resistência de laboratório: aumenta dano e resistência a bebidas, mas reduz HP máximo.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: {
        maxHp: -20,
        drinkResistance: 0.15,
      },
      gameplay: {
        damageMultiplier: 1.15,
      },
    },
    visual: {
      slot: 'badge',
      type: 'butanta_cigarette',
      color: 0x94a3b8,
    },
  },
  {
    id: 'bandeira_sao_paulo_tonegi',
    number: 26,
    name: 'Bandeira do São Paulo do Tonegi',
    description: 'Manto tricolor: aumenta HP máximo e reduz dano recebido.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { maxHp: 20 },
      gameplay: {
        damageReduction: 0.1,
      },
    },
    visual: {
      slot: 'cape',
      type: 'spfc_flag',
      color: 0xef4444,
    },
  },
  {
    id: 'copo_da_milo',
    number: 27,
    name: 'Copo da Milo',
    description: 'Copo abençoado: aumenta muito a resistência a bebidas e melhora a sorte.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { drinkResistance: 0.3 },
      gameplay: {
        drinkRarityBonus: 0.1,
      },
    },
    visual: {
      slot: 'badge',
      type: 'milo_cup',
      color: 0x14b8a6,
    },
  },
  {
    id: 'extintor_incendio_madame',
    number: 28,
    name: 'Extintor de Incêndio do Madame',
    description: 'Blindagem pesada: aumenta HP máximo e defesa, mas reduz velocidade de movimento.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { maxHp: 25 },
      gameplay: {
        damageReduction: 0.15,
        moveSpeedMultiplier: 0.88,
      },
    },
    visual: {
      slot: 'backpack',
      type: 'fire_extinguisher',
      color: 0xb91c1c,
    },
  },
  {
    id: 'vidro_furou_pe_yan',
    number: 29,
    name: 'Vidro que furou o pé do Yan',
    description: 'Raiva cortante: aumenta bastante o dano e força, mas reduz velocidade de movimento.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      flat: { strength: 4 },
      gameplay: {
        damageMultiplier: 1.2,
        moveSpeedMultiplier: 0.88,
      },
    },
    visual: {
      slot: 'feet',
      type: 'glass_shard',
      color: 0xbae6fd,
    },
  },
  {
    id: 'escova_paula_chan',
    number: 30,
    name: 'Escova da Paula Chan',
    description: 'Estilo impecável: aumenta sorte e velocidade de ataque.',
    stackable: false,
    incompatibleWith: [],
    requirements: [],
    modifiers: {
      gameplay: {
        drinkRarityBonus: 0.2,
        attackSpeedMultiplier: 1.1,
      },
    },
    visual: {
      slot: 'badge',
      type: 'paula_brush',
      color: 0xf472b6,
    },
  },
];

/**
 * Retorna os modificadores mecânicos de um upgrade de forma estruturada
 * (`{ attrKey, valueText, label }`) para renderização com ícones e cores do Styleguide.
 */
export function getUpgradeEffectEntries(upgrade, { maxItems = 3 } = {}) {
  const entries = [];
  const flat = upgrade?.modifiers?.flat ?? {};
  const multiplier = upgrade?.modifiers?.multiplier ?? {};
  const gp = upgrade?.modifiers?.gameplay ?? {};

  if (upgrade?.temporaryDrinkEffect) {
    entries.push({ attrKey: 'temporaryDrink', valueText: '15s', label: 'Efeito especial • 15s' });
  }
  if (flat.strength) {
    const val = `${flat.strength > 0 ? '+' : ''}${flat.strength}`;
    entries.push({ attrKey: 'strength', valueText: val, label: `${val} Força` });
  }
  if (flat.maxHp) {
    const val = `${flat.maxHp > 0 ? '+' : ''}${flat.maxHp}`;
    entries.push({ attrKey: 'hp', valueText: val, label: `${val} Vida` });
  }
  if (gp.damageMultiplier && gp.damageMultiplier !== 1) {
    const pct = Math.round((gp.damageMultiplier - 1) * 100);
    const val = `${pct > 0 ? '+' : ''}${pct}%`;
    entries.push({ attrKey: 'damage', valueText: val, label: `${val} Dano` });
  }
  if (gp.lightDamageMultiplier && gp.lightDamageMultiplier > 1) {
    const val = `+${Math.round((gp.lightDamageMultiplier - 1) * 100)}%`;
    entries.push({ attrKey: 'damage', valueText: val, label: `${val} Leve` });
  }
  if (gp.comboDamageMultiplier && gp.comboDamageMultiplier > 1) {
    const val = `+${Math.round((gp.comboDamageMultiplier - 1) * 100)}%`;
    entries.push({ attrKey: 'damage', valueText: val, label: `${val} Combos` });
  }
  if (gp.attackSpeedMultiplier && gp.attackSpeedMultiplier !== 1) {
    const pct = Math.round((gp.attackSpeedMultiplier - 1) * 100);
    const val = `${pct > 0 ? '+' : ''}${pct}%`;
    entries.push({ attrKey: 'attackSpeed', valueText: val, label: `${val} Vel.Atk` });
  }
  if (gp.recoveryMultiplier && gp.recoveryMultiplier < 1) {
    const val = `-${Math.round((1 - gp.recoveryMultiplier) * 100)}%`;
    entries.push({ attrKey: 'recovery', valueText: val, label: `${val} Recup.` });
  }
  if (gp.moveSpeedMultiplier && gp.moveSpeedMultiplier !== 1) {
    const pct = Math.round((gp.moveSpeedMultiplier - 1) * 100);
    const val = `${pct > 0 ? '+' : ''}${pct}%`;
    entries.push({ attrKey: 'moveSpeed', valueText: val, label: `${val} Veloc.` });
  }
  if (gp.jumpMultiplier && gp.jumpMultiplier > 1) {
    const val = `+${Math.round((gp.jumpMultiplier - 1) * 100)}%`;
    entries.push({ attrKey: 'jump', valueText: val, label: `${val} Pulo` });
  }
  if (gp.damageReduction) {
    const val = `+${Math.round(gp.damageReduction * 100)}%`;
    entries.push({ attrKey: 'defense', valueText: val, label: `${val} Defesa` });
  }
  if (gp.attackRangeMultiplier && gp.attackRangeMultiplier > 1) {
    const val = `+${Math.round((gp.attackRangeMultiplier - 1) * 100)}%`;
    entries.push({ attrKey: 'attackRange', valueText: val, label: `${val} Alcance` });
  }
  if (gp.drinkMagnetBonus) {
    const val = `+${gp.drinkMagnetBonus}px`;
    entries.push({ attrKey: 'drinkMagnet', valueText: val, label: `${val} Ímã` });
  }
  if (gp.drinkRarityBonus) {
    const val = gp.drinkRarityBonus > 0 ? '+' : '-';
    entries.push({
      attrKey: 'luck',
      valueText: val,
      label: gp.drinkRarityBonus > 0 ? '+Sorte' : '-Sorte',
    });
  }
  if (gp.specialShopChanceBonus) {
    const val = `+${Math.round(gp.specialShopChanceBonus * 100)}%`;
    entries.push({ attrKey: 'specialShop', valueText: val, label: `${val} Noia` });
  }
  if (gp.enemyMoveSpeedMultiplier && gp.enemyMoveSpeedMultiplier !== 1) {
    const pct = Math.round((gp.enemyMoveSpeedMultiplier - 1) * 100);
    const val = `${pct > 0 ? '+' : ''}${pct}%`;
    entries.push({ attrKey: 'enemySpeed', valueText: val, label: `${val} Veloc. Inimigos` });
  }
  if (gp.enemyDamageMultiplier && gp.enemyDamageMultiplier !== 1) {
    const pct = Math.round((gp.enemyDamageMultiplier - 1) * 100);
    const val = `${pct > 0 ? '+' : ''}${pct}%`;
    entries.push({ attrKey: 'enemyDamage', valueText: val, label: `${val} Dano Inimigos` });
  }
  if (gp.enemyAvoidChance) {
    const val = `${Math.round(gp.enemyAvoidChance * 100)}%`;
    entries.push({ attrKey: 'enemyAvoid', valueText: val, label: `${val} Intimidação` });
  }
  if (gp.knockbackResistance) {
    const val = `-${Math.round(gp.knockbackResistance * 100)}%`;
    entries.push({ attrKey: 'knockbackResistance', valueText: val, label: `${val} Empurrão` });
  }
  if (gp.bodyScale && gp.bodyScale !== 1) {
    const val = gp.bodyScale > 1 ? 'G' : 'P';
    entries.push({
      attrKey: 'bodyScale',
      valueText: val,
      label: gp.bodyScale > 1 ? 'Gigante' : 'Mini',
    });
  }
  if (flat.drinkResistance) {
    const sign = flat.drinkResistance > 0 ? '+' : '';
    const val = `${sign}${Math.round(flat.drinkResistance * 100)}%`;
    entries.push({ attrKey: 'drinkResistance', valueText: val, label: `${val} Resist.` });
  }
  if (multiplier.drinkResistance && multiplier.drinkResistance !== 1) {
    const val = `${Math.round((multiplier.drinkResistance - 1) * 100)}%`;
    entries.push({ attrKey: 'drinkResistance', valueText: val, label: `${val} Resist.` });
  }

  return entries.slice(0, maxItems);
}

/**
 * Resume os modificadores mecânicos de um upgrade em texto curto legível para HUD e Loja.
 */
export function summarizeUpgradeEffects(upgrade, { separator = ' • ', maxItems = 3 } = {}) {
  return getUpgradeEffectEntries(upgrade, { maxItems })
    .map((entry) => entry.label)
    .join(separator);
}

export function getAllUpgrades() {
  return UPGRADES;
}

export function getUpgradeById(id) {
  return UPGRADES.find((upgrade) => upgrade.id === id) ?? null;
}
