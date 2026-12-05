/**
 * Sistema centralizado e desacoplado de carregamento e registro de spritesheets
 * para personagens e inimigos no Phaser.
 */

export const STANDARD_ANIM_NAMES = Object.freeze([
  'idle',
  'walk',
  'jump',
  'dash',
  'light',
  'heavy',
  'special',
  'hurt',
  'ko',
]);

export function getSpritesheetAnimKey(sheetKey, animName) {
  return `${sheetKey}:${animName}`;
}

/**
 * Carrega no `preload()` todas as spritesheets configuradas em uma lista de definições
 * (ex.: CHARACTERS, ENEMY_TYPES). Ignora silenciosamente entradas sem `spritesheet`.
 */
export function preloadSpritesheets(scene, definitions = []) {
  if (!scene?.load || typeof scene.load.spritesheet !== 'function') {
    return 0;
  }

  let loadedCount = 0;
  for (const def of definitions) {
    const sheet = def?.spritesheet;
    if (!sheet?.key || !sheet?.src) continue;
    scene.load.spritesheet(sheet.key, sheet.src, {
      frameWidth: sheet.frameWidth ?? 128,
      frameHeight: sheet.frameHeight ?? 128,
    });
    loadedCount += 1;
  }
  return loadedCount;
}

/**
 * Registra no `scene.anims` todas as animações configuradas nas spritesheets carregadas.
 * Idempotente: não recria animações já registradas.
 */
export function registerSpritesheetAnimations(scene, definitions = []) {
  if (
    !scene?.anims ||
    typeof scene.anims.create !== 'function' ||
    typeof scene.anims.generateFrameNumbers !== 'function'
  ) {
    return [];
  }

  const registered = [];
  for (const def of definitions) {
    const sheet = def?.spritesheet;
    if (!sheet?.key || !sheet?.animations) continue;
    if (scene.textures?.exists && !scene.textures.exists(sheet.key)) {
      continue;
    }

    for (const [animName, cfg] of Object.entries(sheet.animations)) {
      if (!cfg) continue;
      const animKey = getSpritesheetAnimKey(sheet.key, animName);
      if (scene.anims.exists?.(animKey)) {
        registered.push(animKey);
        continue;
      }

      let frames;
      if (Array.isArray(cfg.frames)) {
        const hasObjectEntries = cfg.frames.some(
          (entry) => entry && typeof entry === 'object'
        );
        frames = hasObjectEntries
          ? cfg.frames.map((entry) =>
              entry && typeof entry === 'object'
                ? {
                    key: sheet.key,
                    frame: entry.frame,
                    duration: entry.duration ?? 0,
                  }
                : { key: sheet.key, frame: entry, duration: 0 }
            )
          : scene.anims.generateFrameNumbers(sheet.key, { frames: cfg.frames });
      } else {
        frames = scene.anims.generateFrameNumbers(sheet.key, {
          start: cfg.start ?? 0,
          end: cfg.end ?? cfg.start ?? 0,
        });
      }

      scene.anims.create({
        key: animKey,
        frames,
        frameRate: cfg.frameRate ?? 10,
        repeat: cfg.repeat ?? 0,
        yoyo: Boolean(cfg.yoyo),
      });
      registered.push(animKey);
    }
  }
  return registered;
}

/**
 * Resolve qual animação padrão (`idle`, `walk`, `jump`, `dash`, `light`, `heavy`,
 * `special`, `hurt`, `ko`) deve tocar com base no estado atual da entidade.
 */
export function resolveFighterAnimName({
  isDead = false,
  hurtActive = false,
  combatPose = 'idle',
  isDashing = false,
  isGrounded = true,
  velocityX = 0,
  currentAnim = 'idle',
} = {}) {
  if (isDead) return 'ko';
  if (hurtActive) return 'hurt';

  if (combatPose === 'light' || combatPose === 'combo_fast') return 'light';
  if (combatPose === 'heavy' || combatPose === 'combo_heavy') return 'heavy';
  if (combatPose === 'special' || combatPose === 'combo_special') return 'special';

  if (isDashing) return 'dash';
  if (!isGrounded) return 'jump';
  const walkThreshold = currentAnim === 'walk' ? 4 : 14;
  if (Math.abs(velocityX) > walkThreshold) return 'walk';
  return 'idle';
}

/**
 * Verifica se a cena suporta renderização via Sprite para a configuração informada.
 */
export function canUseSpritesheet(scene, spritesheetConfig) {
  return Boolean(
    spritesheetConfig?.key &&
      typeof scene?.add?.sprite === 'function' &&
      scene?.textures?.exists?.(spritesheetConfig.key)
  );
}
