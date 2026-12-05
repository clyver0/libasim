import { CHARACTERS, EXTRA_SPRITESHEET_LIST } from '../../data/characters.js';
import { DRINKS } from '../../data/drinks.js';
import { ENEMY_BASE_SPRITESHEETS, ENEMY_TYPES } from '../../data/enemies.js';
import { preloadSpritesheets } from '../../systems/SpriteAnimationSystem.js';
import { ASSET_BASE } from '../../utils/assetUrl.js';

/**
 * Hook de pré-carregamento de todos os assets visuais da MainScene.
 */
export function preloadMainSceneAssets(scene) {
  for (const character of CHARACTERS) {
    if (character.portraitKey && character.portraitSrc) {
      scene.load.image(character.portraitKey, character.portraitSrc);
    }
  }
  preloadSpritesheets(scene, [
    ...CHARACTERS,
    ...ENEMY_BASE_SPRITESHEETS,
    ...ENEMY_TYPES,
    ...EXTRA_SPRITESHEET_LIST,
  ]);
  for (const drink of DRINKS) {
    if (drink.spriteKey && drink.spriteFile) {
      scene.load.image(
        drink.spriteKey,
        `${ASSET_BASE}drinks/${drink.spriteFile}`
      );
    }
  }
  scene.load.image(
    'shop_chiquinho_promos',
    `${ASSET_BASE}backgrounds/chiquinho-promos-shop.png`
  );
  scene.load.image(
    'shop_noia_background',
    `${ASSET_BASE}backgrounds/noia-shop.png`
  );
  scene.load.image(
    'phase1_role_da_liberdade',
    `${ASSET_BASE}backgrounds/phase1-role-da-liberdade.jpg`
  );
  scene.load.image(
    'phase2_vagabaile',
    `${ASSET_BASE}backgrounds/phase2-vagabaile.jpg`
  );
  scene.load.image(
    'phase3_vergueiro',
    `${ASSET_BASE}backgrounds/phase3-vergueiro.jpg`
  );
  scene.load.image(
    'phase4_madame',
    `${ASSET_BASE}backgrounds/phase4-madame.jpg`
  );
  scene.load.image('combo_67', `${ASSET_BASE}combos/combo-67.png`);
  scene.load.image('piri_super', `${ASSET_BASE}combos/piri-super.png`);
  scene.load.image(
    'tonegi_comunismo',
    `${ASSET_BASE}combos/tonegi-combo-comunismo.jpg`
  );
}
