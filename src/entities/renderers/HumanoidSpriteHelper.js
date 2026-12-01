import { getSpritesheetAnimKey } from '../../systems/SpriteAnimationSystem.js';

/**
 * Helpers compartilhados de renderização para entidades com spritesheet
 * (`Player`, `Enemy`, etc.), evitando duplicação de tint/flash, troca de animação e sombra.
 */
export function applySpriteFlashOrTint(
  sprite,
  { flashActive = false, tintColor = null } = {}
) {
  if (!sprite) return;
  if (flashActive) {
    if (typeof sprite.setTintFill === 'function') {
      sprite.setTintFill(0xffffff);
    } else {
      sprite.setTint?.(0xffffff);
    }
    return;
  }
  if (tintColor !== null && tintColor !== undefined) {
    sprite.setTint?.(tintColor);
    return;
  }
  sprite.clearTint?.();
}

export function playFighterSpriteAnim(
  scene,
  sprite,
  spritesheetKey,
  animName,
  { activeAnimKey = null, oneShotAnims = null } = {}
) {
  if (!spritesheetKey || typeof sprite?.anims?.play !== 'function') {
    return activeAnimKey;
  }
  const animKey = getSpritesheetAnimKey(spritesheetKey, animName);
  const animExists = !scene?.anims?.exists || scene.anims.exists(animKey);
  if (!animExists) return activeAnimKey;

  const isOneShot = Boolean(oneShotAnims && oneShotAnims.includes(animName));
  const ignoreIfPlaying = !(isOneShot && activeAnimKey !== animKey);
  sprite.anims.play(animKey, ignoreIfPlaying);
  return animKey;
}

export function drawGroundShadow(
  graphics,
  {
    grounded = true,
    scale = 1,
    baseWidthGrounded = 34,
    baseWidthAir = 22,
    baseHeight = 8,
    heightFactor = 0.85,
    minHeightScale = 0.8,
    fallbackRadius = null,
  } = {}
) {
  if (!graphics) return;
  const shadowW = (grounded ? baseWidthGrounded : baseWidthAir) * scale;
  const shadowH =
    baseHeight * Math.max(minHeightScale, scale * heightFactor);
  const shadowAlpha = grounded ? 0.44 : 0.22;
  graphics.fillStyle(0x020617, shadowAlpha);
  if (typeof graphics.fillEllipse === 'function') {
    graphics.fillEllipse(0, 1, shadowW, shadowH);
  } else {
    graphics.fillCircle?.(0, 1, fallbackRadius ?? shadowW / 2);
  }
}
