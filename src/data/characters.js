import { ABILITIES } from './abilities.js';
import { ASSET_BASE as base } from '../utils/assetUrl.js';

/**
 * Catálogo dos três personagens jogáveis. Todos os atributos são multiplicadores
 * configuráveis aplicados pelo StatCalculator sobre os atributos-base (sem lógica duplicada).
 *
 * - Açougue: gigante, forte, muito resistente às bebidas e muito lento.
 * - Piri: porte médio/grande, muito forte, muito resistente e lento.
 * - Tonegi: minúsculo, relativamente rápido, muito forte e quase sem resistência às bebidas.
 *
 * `bodyScale` altera hitbox e visual; `visualTypes` define o visual-base (acessórios).
 * `drinkSynergies` aplica multiplicadores extras apenas enquanto o efeito da bebida está ativo.
 * `antImmunity` é uma propriedade do personagem (independe de estar usando a habilidade).
 */
export const CHARACTER_BASE_SPRITE_SCALE = 0.62;

export const CHARACTER_BODY_SCALE = Object.freeze({
  REFERENCE: 1.55,
  STANDARD: 1.55 * (4 / 5), // 1.24 (4/5 do Açougueiro)
  SMALL: 1.55 * (3 / 5), // 0.93 (3/5 do Açougueiro)
});

export const DEFAULT_BASE_STATS = Object.freeze({
  maxHp: 100,
  strength: 10,
  drinkResistance: 1,
});

export const CHARACTERS = Object.freeze([
  Object.freeze({
    id: 'acougue',
    name: 'Açougue',
    role: 'Gigante lento | Cantinho aumenta a força',
    portraitKey: 'portrait_acougue',
    portraitSrc: `${base}characters/acougue.png`,
    spritesheet: Object.freeze({
      key: 'sprite_acougue',
      src: `${base}characters/acougue_sheet.png`,
      frameWidth: 128,
      frameHeight: 128,
      baseScale: CHARACTER_BASE_SPRITE_SCALE,
      originX: 0.5,
      originY: 122 / 128,
      animations: Object.freeze({
        idle: Object.freeze({ start: 0, end: 3, frameRate: 7, repeat: -1 }),
        walk: Object.freeze({
          frames: Object.freeze([
            Object.freeze({ frame: 4, duration: 0 }),
            Object.freeze({ frame: 5, duration: 0 }),
            Object.freeze({ frame: 6, duration: 0 }),
            Object.freeze({ frame: 7, duration: 0 }),
          ]),
          frameRate: 7,
          repeat: -1,
        }),
        jump: Object.freeze({ start: 8, end: 9, frameRate: 8, repeat: 0 }),
        dash: Object.freeze({ start: 10, end: 11, frameRate: 12, repeat: -1 }),
        light: Object.freeze({ start: 12, end: 15, frameRate: 16, repeat: 0 }),
        heavy: Object.freeze({ start: 16, end: 19, frameRate: 14, repeat: 0 }),
        special: Object.freeze({ start: 20, end: 23, frameRate: 12, repeat: 0 }),
        hurt: Object.freeze({ start: 24, end: 25, frameRate: 10, repeat: 0 }),
        ko: Object.freeze({ start: 26, end: 27, frameRate: 6, repeat: 0 }),
      }),
    }),
    color: 0xef4444,
    colorHex: '#ef4444',
    baseStats: { ...DEFAULT_BASE_STATS },
    multipliers: Object.freeze({
      maxHp: 1.4,
      strength: 1.3,
      drinkResistance: 1.8,
      moveSpeed: 0.62,
      bodyScale: CHARACTER_BODY_SCALE.REFERENCE,
    }),
    visualTypes: Object.freeze(['beer_belly', 'concrete_shoulders']),
    drinkSynergies: Object.freeze({
      cantinho_do_vale: Object.freeze({
        flat: Object.freeze({ strength: 0 }),
        multiplierPerStack: Object.freeze({ strength: 1 }),
        maxStacks: 9,
      }),
    }),
    antImmunity: false,
    ability: ABILITIES.terca_do_cantinho,
  }),
  Object.freeze({
    id: 'piri',
    name: 'Piri',
    role: 'Clones e Invocações | Super: O Fit se Calou (10s)',
    portraitKey: 'portrait_piri',
    portraitSrc: `${base}characters/piri.png`,
    spritesheet: Object.freeze({
      key: 'sprite_piri',
      src: `${base}characters/piri_sheet.png`,
      frameWidth: 128,
      frameHeight: 128,
      baseScale: CHARACTER_BASE_SPRITE_SCALE,
      originX: 0.5,
      originY: 122 / 128,
      animations: Object.freeze({
        idle: Object.freeze({ start: 0, end: 3, frameRate: 7, repeat: -1 }),
        walk: Object.freeze({
          frames: Object.freeze([
            Object.freeze({ frame: 4, duration: 0 }),
            Object.freeze({ frame: 5, duration: 0 }),
            Object.freeze({ frame: 6, duration: 0 }),
            Object.freeze({ frame: 7, duration: 0 }),
          ]),
          frameRate: 8,
          repeat: -1,
        }),
        jump: Object.freeze({ start: 8, end: 9, frameRate: 8, repeat: 0 }),
        dash: Object.freeze({ start: 10, end: 11, frameRate: 12, repeat: -1 }),
        light: Object.freeze({ start: 12, end: 15, frameRate: 16, repeat: 0 }),
        heavy: Object.freeze({ start: 16, end: 19, frameRate: 14, repeat: 0 }),
        special: Object.freeze({ start: 20, end: 23, frameRate: 12, repeat: 0 }),
        hurt: Object.freeze({ start: 24, end: 25, frameRate: 10, repeat: 0 }),
        ko: Object.freeze({ start: 26, end: 27, frameRate: 6, repeat: 0 }),
      }),
    }),
    color: 0x10b981,
    colorHex: '#10b981',
    baseStats: { ...DEFAULT_BASE_STATS },
    multipliers: Object.freeze({
      maxHp: 1.25,
      strength: 1.7,
      drinkResistance: 1.7,
      moveSpeed: 0.78,
      bodyScale: CHARACTER_BODY_SCALE.STANDARD,
    }),
    visualTypes: Object.freeze(['boxing_gloves', 'hero_cape']),
    drinkSynergies: Object.freeze({}),
    antImmunity: false,
    ability: ABILITIES.o_fit_se_calou,
  }),
  Object.freeze({
    id: 'tonegi',
    name: 'Tonegi',
    role: 'Pequeno e veloz | Multi-Hit & Revolução Armada (10s)',
    portraitKey: 'portrait_tonegi',
    portraitSrc: `${base}characters/tonegi.png`,
    spritesheet: Object.freeze({
      key: 'sprite_tonegi',
      src: `${base}characters/tonegi_sheet.png`,
      frameWidth: 128,
      frameHeight: 128,
      baseScale: CHARACTER_BASE_SPRITE_SCALE,
      originX: 0.5,
      originY: 122 / 128,
      animations: Object.freeze({
        idle: Object.freeze({ start: 0, end: 3, frameRate: 8, repeat: -1 }),
        walk: Object.freeze({
          frames: Object.freeze([
            Object.freeze({ frame: 4, duration: 0 }),
            Object.freeze({ frame: 5, duration: 0 }),
            Object.freeze({ frame: 6, duration: 0 }),
            Object.freeze({ frame: 7, duration: 0 }),
          ]),
          frameRate: 9,
          repeat: -1,
        }),
        jump: Object.freeze({ start: 8, end: 9, frameRate: 8, repeat: 0 }),
        dash: Object.freeze({ start: 10, end: 11, frameRate: 14, repeat: -1 }),
        light: Object.freeze({ start: 12, end: 15, frameRate: 18, repeat: 0 }),
        heavy: Object.freeze({ start: 16, end: 19, frameRate: 16, repeat: 0 }),
        special: Object.freeze({ start: 20, end: 23, frameRate: 14, repeat: 0 }),
        hurt: Object.freeze({ start: 24, end: 25, frameRate: 10, repeat: 0 }),
        ko: Object.freeze({ start: 26, end: 27, frameRate: 6, repeat: 0 }),
        revolution_idle: Object.freeze({ start: 28, end: 29, frameRate: 8, repeat: -1 }),
        revolution_walk: Object.freeze({
          frames: Object.freeze([
            Object.freeze({ frame: 30, duration: 30 }),
            Object.freeze({ frame: 29, duration: 0 }),
          ]),
          frameRate: 11,
          repeat: -1,
        }),
        revolution_attack: Object.freeze({ start: 30, end: 31, frameRate: 16, repeat: 0 }),
      }),
    }),
    color: 0xfbbf24,
    colorHex: '#fbbf24',
    baseStats: { ...DEFAULT_BASE_STATS },
    multipliers: Object.freeze({
      maxHp: 0.85,
      strength: 1.6,
      drinkResistance: 0.45,
      moveSpeed: 1,
      attackSpeed: 1.35,
      bodyScale: CHARACTER_BODY_SCALE.SMALL,
    }),
    visualTypes: Object.freeze(['ninja_headband', 'rocket_shoes']),
    drinkSynergies: Object.freeze({}),
    antImmunity: true,
    ability: ABILITIES.revolucao,
  }),
  Object.freeze({
    id: 'melissa',
    name: 'Melissa',
    role: 'Power-ups e Cura | Super: Velha Barreira (30s)',
    portraitKey: 'portrait_melissa',
    portraitSrc: `${base}characters/melissa.png`,
    spritesheet: Object.freeze({
      key: 'sprite_melissa',
      src: `${base}characters/melissa_sheet.png`,
      frameWidth: 128,
      frameHeight: 128,
      baseScale: CHARACTER_BASE_SPRITE_SCALE,
      originX: 0.5,
      originY: 122 / 128,
      animations: Object.freeze({
        idle: Object.freeze({ start: 0, end: 3, frameRate: 7, repeat: -1 }),
        walk: Object.freeze({
          frames: Object.freeze([
            Object.freeze({ frame: 4, duration: 0 }),
            Object.freeze({ frame: 5, duration: 0 }),
            Object.freeze({ frame: 6, duration: 0 }),
            Object.freeze({ frame: 7, duration: 0 }),
          ]),
          frameRate: 8,
          repeat: -1,
        }),
        jump: Object.freeze({ start: 8, end: 9, frameRate: 8, repeat: 0 }),
        dash: Object.freeze({ start: 10, end: 11, frameRate: 12, repeat: -1 }),
        light: Object.freeze({ start: 12, end: 15, frameRate: 16, repeat: 0 }),
        heavy: Object.freeze({ start: 16, end: 19, frameRate: 14, repeat: 0 }),
        special: Object.freeze({ start: 20, end: 23, frameRate: 12, repeat: 0 }),
        hurt: Object.freeze({ start: 24, end: 25, frameRate: 10, repeat: 0 }),
        ko: Object.freeze({ start: 26, end: 27, frameRate: 6, repeat: 0 }),
        velha_drink: Object.freeze({ start: 28, end: 29, frameRate: 8, repeat: -1 }),
        old_idle: Object.freeze({ start: 30, end: 30, frameRate: 4, repeat: -1 }),
        old_walk: Object.freeze({
          frames: Object.freeze([
            Object.freeze({ frame: 30, duration: 35 }),
            Object.freeze({ frame: 31, duration: 0 }),
          ]),
          frameRate: 9,
          repeat: -1,
        }),
      }),
    }),
    color: 0xec4899,
    colorHex: '#ec4899',
    baseStats: { ...DEFAULT_BASE_STATS },
    multipliers: Object.freeze({
      maxHp: 1.05,
      strength: 1.25,
      drinkResistance: 1.35,
      moveSpeed: 0.8,
      bodyScale: CHARACTER_BODY_SCALE.STANDARD,
    }),
    visualTypes: Object.freeze([]),
    drinkSynergies: Object.freeze({}),
    antImmunity: false,
    ability: ABILITIES.velha_barreira,
  }),
]);

export const DEFAULT_CHARACTER_ID = CHARACTERS[0].id;

export const EXTRA_SPRITESHEETS = Object.freeze({
  melissa_old: Object.freeze({
    id: 'melissa_old',
    spritesheet: Object.freeze({
      key: 'sprite_melissa_old',
      src: `${base}characters/melissa_old_sheet.png`,
      frameWidth: 128,
      frameHeight: 128,
      baseScale: 0.58,
      originX: 0.5,
      originY: 122 / 128,
      animations: Object.freeze({
        idle: Object.freeze({ start: 0, end: 3, frameRate: 7, repeat: -1 }),
        walk: Object.freeze({
          frames: Object.freeze([
            Object.freeze({ frame: 4, duration: 0 }),
            Object.freeze({ frame: 5, duration: 0 }),
            Object.freeze({ frame: 6, duration: 0 }),
            Object.freeze({ frame: 7, duration: 0 }),
          ]),
          frameRate: 8,
          repeat: -1,
        }),
        jump: Object.freeze({ start: 8, end: 9, frameRate: 8, repeat: 0 }),
        dash: Object.freeze({ start: 10, end: 11, frameRate: 12, repeat: -1 }),
        light: Object.freeze({ start: 12, end: 15, frameRate: 16, repeat: 0 }),
        heavy: Object.freeze({ start: 16, end: 19, frameRate: 14, repeat: 0 }),
        special: Object.freeze({ start: 20, end: 23, frameRate: 12, repeat: 0 }),
        hurt: Object.freeze({ start: 24, end: 25, frameRate: 10, repeat: 0 }),
        ko: Object.freeze({ start: 26, end: 27, frameRate: 6, repeat: 0 }),
      }),
    }),
  }),
  paulo: Object.freeze({
    id: 'paulo',
    spritesheet: Object.freeze({
      key: 'sprite_paulo',
      src: `${base}characters/paulo_sheet.png`,
      frameWidth: 128,
      frameHeight: 128,
      baseScale: 0.58,
      originX: 0.5,
      originY: 122 / 128,
      animations: Object.freeze({
        walk_gift: Object.freeze({
          frames: Object.freeze([
            Object.freeze({ frame: 0, duration: 40 }),
            Object.freeze({ frame: 1, duration: 0 }),
          ]),
          frameRate: 9,
          repeat: -1,
        }),
        present_gift: Object.freeze({ start: 2, end: 3, frameRate: 6, repeat: 0 }),
      }),
    }),
  }),
  mari: Object.freeze({
    id: 'mari',
    spritesheet: Object.freeze({
      key: 'sprite_mari',
      src: `${base}characters/mari_sheet.png`,
      frameWidth: 128,
      frameHeight: 128,
      baseScale: 0.58,
      originX: 0.5,
      originY: 122 / 128,
      animations: Object.freeze({
        idle: Object.freeze({ start: 0, end: 1, frameRate: 6, repeat: -1 }),
        walk: Object.freeze({
          frames: Object.freeze([
            Object.freeze({ frame: 2, duration: 40 }),
            Object.freeze({ frame: 3, duration: 15 }),
          ]),
          frameRate: 9,
          repeat: -1,
        }),
        jump: Object.freeze({ frames: [2, 3], frameRate: 8, repeat: 0 }),
        dash: Object.freeze({ frames: [2, 3], frameRate: 12, repeat: -1 }),
        light: Object.freeze({ start: 4, end: 5, frameRate: 14, repeat: 0 }),
        heavy: Object.freeze({ start: 6, end: 7, frameRate: 14, repeat: 0 }),
        special: Object.freeze({ start: 6, end: 7, frameRate: 12, repeat: 0 }),
        hurt: Object.freeze({ frames: [0, 1], frameRate: 10, repeat: 0 }),
        ko: Object.freeze({ frames: [0, 1], frameRate: 6, repeat: 0 }),
      }),
    }),
  }),
  roger: Object.freeze({
    id: 'roger',
    spritesheet: Object.freeze({
      key: 'sprite_roger',
      src: `${base}characters/roger_sheet.png`,
      frameWidth: 128,
      frameHeight: 128,
      baseScale: 0.6,
      originX: 0.5,
      originY: 122 / 128,
      animations: Object.freeze({
        idle: Object.freeze({ start: 0, end: 1, frameRate: 6, repeat: -1 }),
        walk: Object.freeze({
          frames: Object.freeze([
            Object.freeze({ frame: 2, duration: 40 }),
            Object.freeze({ frame: 3, duration: 15 }),
          ]),
          frameRate: 9,
          repeat: -1,
        }),
        jump: Object.freeze({ frames: [2, 3], frameRate: 8, repeat: 0 }),
        dash: Object.freeze({ frames: [2, 3], frameRate: 12, repeat: -1 }),
        light: Object.freeze({ start: 4, end: 5, frameRate: 14, repeat: 0 }),
        heavy: Object.freeze({ start: 6, end: 7, frameRate: 14, repeat: 0 }),
        special: Object.freeze({ start: 6, end: 7, frameRate: 12, repeat: 0 }),
        hurt: Object.freeze({ frames: [0, 1], frameRate: 10, repeat: 0 }),
        ko: Object.freeze({ frames: [0, 1], frameRate: 6, repeat: 0 }),
      }),
    }),
  }),
  perna: Object.freeze({
    id: 'perna',
    spritesheet: Object.freeze({
      key: 'sprite_perna',
      src: `${base}characters/perna_sheet.png`,
      frameWidth: 128,
      frameHeight: 128,
      baseScale: 0.62,
      originX: 0.5,
      originY: 122 / 128,
      animations: Object.freeze({
        idle: Object.freeze({ start: 0, end: 1, frameRate: 6, repeat: -1 }),
        walk: Object.freeze({
          frames: Object.freeze([
            Object.freeze({ frame: 3, duration: 35 }),
            Object.freeze({ frame: 1, duration: 0 }),
            Object.freeze({ frame: 2, duration: 20 }),
          ]),
          frameRate: 10,
          repeat: -1,
        }),
        jump: Object.freeze({ frames: [2, 3], frameRate: 8, repeat: 0 }),
        dash: Object.freeze({ frames: [2, 3], frameRate: 12, repeat: -1 }),
        light: Object.freeze({ start: 4, end: 5, frameRate: 14, repeat: 0 }),
        heavy: Object.freeze({ start: 6, end: 7, frameRate: 14, repeat: 0 }),
        special: Object.freeze({ start: 4, end: 7, frameRate: 12, repeat: 0 }),
        hurt: Object.freeze({ frames: [0, 1], frameRate: 10, repeat: 0 }),
        ko: Object.freeze({ frames: [0, 1], frameRate: 6, repeat: 0 }),
      }),
    }),
  }),
  fit_car: Object.freeze({
    id: 'fit_car',
    spritesheet: Object.freeze({
      key: 'sprite_fit_car',
      src: `${base}characters/fit_car_sheet.png`,
      frameWidth: 256,
      frameHeight: 128,
      baseScale: 0.72,
      originX: 0.5,
      originY: 122 / 128,
      animations: Object.freeze({
        drive_empty: Object.freeze({ start: 0, end: 1, frameRate: 8, repeat: -1 }),
        drive_loaded: Object.freeze({ start: 2, end: 3, frameRate: 10, repeat: -1 }),
      }),
    }),
  }),
  tonegi_mobi: Object.freeze({
    id: 'tonegi_mobi',
    spritesheet: Object.freeze({
      key: 'sprite_tonegi_mobi',
      src: `${base}characters/tonegi_mobi_sheet.png`,
      frameWidth: 256,
      frameHeight: 128,
      baseScale: 0.68,
      originX: 0.5,
      originY: 122 / 128,
      animations: Object.freeze({
        drive: Object.freeze({ start: 0, end: 1, frameRate: 10, repeat: -1 }),
        turbo: Object.freeze({ start: 2, end: 3, frameRate: 14, repeat: -1 }),
      }),
    }),
  }),
});

export const EXTRA_SPRITESHEET_LIST = Object.freeze(
  Object.values(EXTRA_SPRITESHEETS)
);

export function getCharacterById(id) {
  return CHARACTERS.find((character) => character.id === id) ?? CHARACTERS[0];
}
