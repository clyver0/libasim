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

export function extractAnimName(activeAnimKey) {
  return typeof activeAnimKey === 'string' && activeAnimKey.includes(':')
    ? activeAnimKey.split(':').pop()
    : 'idle';
}

export function applyWalkLocomotionPolish(
  sprite,
  {
    isWalking = false,
    velocityX = 0,
    maxWalkSpeed = 240,
    facing = 1,
    animTimeMs = 0,
    minTimeScale = 0.65,
    maxTimeScale = 1.25,
    tiltRad = 0.035,
    tiltLerp = 0.2,
    bobPx = 3,
    bobFreq = 0.015,
    squashAmp = 0.035,
  } = {}
) {
  const safeMaxSpeed = Math.max(1, maxWalkSpeed);
  const speedRatio = Math.abs(velocityX) / safeMaxSpeed;
  const clampFn = globalThis.Phaser?.Math?.Clamp;
  const linearFn = globalThis.Phaser?.Math?.Linear;
  const clamp = (v, min, max) =>
    typeof clampFn === 'function'
      ? clampFn(v, min, max)
      : Math.min(max, Math.max(min, v));
  const lerp = (a, b, t) =>
    typeof linearFn === 'function' ? linearFn(a, b, t) : a + (b - a) * t;

  if (sprite?.anims) {
    sprite.anims.timeScale = isWalking
      ? clamp(speedRatio, minTimeScale, maxTimeScale)
      : 1;
  }

  if (sprite && typeof sprite.rotation === 'number') {
    const dir =
      velocityX !== 0 ? Math.sign(velocityX) : facing >= 0 ? 1 : -1;
    const targetRotation = isWalking ? dir * tiltRad : 0;
    sprite.rotation = lerp(sprite.rotation, targetRotation, tiltLerp);
  }

  if (!isWalking) {
    return { walkBobY: 0, walkScaleX: 1, walkScaleY: 1 };
  }

  const amp = clamp(speedRatio, 0.35, 1.15);
  const wave = Math.abs(Math.sin(animTimeMs * bobFreq));
  const signed = (wave - 0.45) * 2;
  return {
    walkBobY: wave * bobPx * amp,
    walkScaleX: 1 - signed * squashAmp * 0.55 * amp,
    walkScaleY: 1 + signed * squashAmp * 0.8 * amp,
  };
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
