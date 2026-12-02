/**
 * Styleguide centralizado do LibaSim (cores, ícones Lucide e opacidade de modais).
 * Fonte única de verdade para manter consistência entre HUD, menus, lojas e modais.
 */

export const MODAL_BACKDROP_COLOR = 0x020617;
export const MODAL_BACKDROP_ALPHA = 0.25;

export const HUD_PANEL_FILL_COLOR = 0x000000;
export const HUD_PANEL_FILL_ALPHA = 0.25;
export const UI_CORNER_RADIUS = 12;
export const UI_GLASS_BORDER_COLOR = 0xffffff;
export const UI_GLASS_BORDER_ALPHA = 0.18;

export const ATTRIBUTE_STYLE = Object.freeze({
  hp: Object.freeze({
    key: 'hp',
    label: 'HP',
    fullLabel: 'HP Máximo',
    colorHex: '#22c55e',
    color: 0x22c55e,
    icon: 'Heart',
  }),
  strength: Object.freeze({
    key: 'strength',
    label: 'Força',
    fullLabel: 'Força',
    colorHex: '#ef4444',
    color: 0xef4444,
    icon: 'Sword',
  }),
  drinkResistance: Object.freeze({
    key: 'drinkResistance',
    label: 'Resist.',
    fullLabel: 'Resist. Bebidas',
    colorHex: '#38bdf8',
    color: 0x38bdf8,
    icon: 'Beer',
  }),
  moveSpeed: Object.freeze({
    key: 'moveSpeed',
    label: 'Veloc.',
    fullLabel: 'Velocidade',
    colorHex: '#facc15',
    color: 0xfacc15,
    icon: 'Footprints',
  }),
  damage: Object.freeze({
    key: 'damage',
    label: 'Dano',
    fullLabel: 'Dano',
    colorHex: '#f97316',
    color: 0xf97316,
    icon: 'Swords',
  }),
  defense: Object.freeze({
    key: 'defense',
    label: 'Defesa',
    fullLabel: 'Defesa',
    colorHex: '#60a5fa',
    color: 0x60a5fa,
    icon: 'ShieldCheck',
  }),
  attackSpeed: Object.freeze({
    key: 'attackSpeed',
    label: 'Vel.Atk',
    fullLabel: 'Veloc. Ataque',
    colorHex: '#f59e0b',
    color: 0xf59e0b,
    icon: 'Flame',
  }),
  recovery: Object.freeze({
    key: 'recovery',
    label: 'Recup.',
    fullLabel: 'Recuperação',
    colorHex: '#2dd4bf',
    color: 0x2dd4bf,
    icon: 'Zap',
  }),
  jump: Object.freeze({
    key: 'jump',
    label: 'Pulo',
    fullLabel: 'Pulo',
    colorHex: '#34d399',
    color: 0x34d399,
    icon: 'ArrowUp',
  }),
  attackRange: Object.freeze({
    key: 'attackRange',
    label: 'Alcance',
    fullLabel: 'Alcance',
    colorHex: '#a78bfa',
    color: 0xa78bfa,
    icon: 'Maximize2',
  }),
  drinkMagnet: Object.freeze({
    key: 'drinkMagnet',
    label: 'Ímã',
    fullLabel: 'Ímã de Bebidas',
    colorHex: '#f472b6',
    color: 0xf472b6,
    icon: 'Magnet',
  }),
  luck: Object.freeze({
    key: 'luck',
    label: 'Sorte',
    fullLabel: 'Sorte',
    colorHex: '#fde047',
    color: 0xfde047,
    icon: 'Clover',
  }),
  specialShop: Object.freeze({
    key: 'specialShop',
    label: 'Noia',
    fullLabel: 'Loja Especial',
    colorHex: '#e879f9',
    color: 0xe879f9,
    icon: 'Sparkles',
  }),
  enemySpeed: Object.freeze({
    key: 'enemySpeed',
    label: 'Inimigos',
    fullLabel: 'Vel. Inimigos',
    colorHex: '#fb7185',
    color: 0xfb7185,
    icon: 'Gauge',
  }),
  knockbackResistance: Object.freeze({
    key: 'knockbackResistance',
    label: 'Empurrão',
    fullLabel: 'Resist. Empurrão',
    colorHex: '#94a3b8',
    color: 0x94a3b8,
    icon: 'Anchor',
  }),
  bodyScale: Object.freeze({
    key: 'bodyScale',
    label: 'Porte',
    fullLabel: 'Porte Físico',
    colorHex: '#c084fc',
    color: 0xc084fc,
    icon: 'Maximize2',
  }),
  temporaryDrink: Object.freeze({
    key: 'temporaryDrink',
    label: '15s',
    fullLabel: 'Efeito Especial (15s)',
    colorHex: '#38bdf8',
    color: 0x38bdf8,
    icon: 'CupSoda',
  }),
  special: Object.freeze({
    key: 'special',
    label: 'Especial',
    fullLabel: 'Especial',
    colorHex: '#38bdf8',
    color: 0x38bdf8,
    icon: 'Sparkles',
  }),
});

export const ABILITY_ICON_BY_ID = Object.freeze({
  terca_do_cantinho: 'Wine',
  o_fit_se_calou: 'CarFront',
  pisa_ligeiro: 'Bug',
  revolucao: 'Flame',
  velha_barreira: 'Beer',
  marmitao_coffee_corner: 'Utensils',
  gorfo_secreto_da_cobra: 'Zap',
  pirotecnia: 'Flame',
  piri_e_o_parque: 'Users',
  chamar_cipaquers: 'Users',
  chamar_perna: 'Swords',
  queijo_com_pelos: 'Sparkles',
  pisa_ligeiro_formiga: 'Clock',
  mobizilla: 'CarFront',
  milo_hoje: 'Music',
  paulissa: 'Gift',
  privilegio_woke: 'Crown',
});

export const UI_ICONS = Object.freeze({
  drink: 'CupSoda',
  upgrades: 'Zap',
  combat: 'Swords',
  audioOn: 'Volume2',
  audioOff: 'VolumeX',
  play: 'Play',
  victory: 'Trophy',
  gameover: 'Skull',
  warning: 'AlertTriangle',
  impact: 'Flame',
});

export function getAttributeStyle(key) {
  return ATTRIBUTE_STYLE[key] ?? ATTRIBUTE_STYLE.special;
}

export function getAbilityIconName(abilityId) {
  return ABILITY_ICON_BY_ID[abilityId] ?? ATTRIBUTE_STYLE.special.icon;
}

export function hexIntToCss(colorInt, fallback = '#f8fafc') {
  if (typeof colorInt === 'string' && colorInt.startsWith('#')) {
    return colorInt;
  }
  if (typeof colorInt === 'number' && Number.isFinite(colorInt)) {
    return `#${(colorInt & 0xffffff).toString(16).padStart(6, '0')}`;
  }
  return fallback;
}
