import { EXTRA_SPRITESHEETS } from '../../data/characters.js';
import { CharacterAppearanceSystem } from '../../systems/CharacterAppearanceSystem.js';
import { resolveFighterAnimName } from '../../systems/SpriteAnimationSystem.js';
import { drawAntForm, drawCar, drawFiatMobi } from '../../ui/AbilityVisuals.js';
import {
  applySpriteFlashOrTint,
  applyWalkLocomotionPolish,
  drawGroundShadow,
  extractAnimName,
  playFighterSpriteAnim,
} from './HumanoidSpriteHelper.js';

const PLAYER_ONE_SHOT_ANIMS = [
  'light',
  'heavy',
  'special',
  'revolution_attack',
  'hurt',
];

/**
 * Desenha um stick figure minimalista em um objeto Graphics do Phaser.
 * Reutiliza o CharacterAppearanceSystem para manter todas as poses, articulações
 * e upgrades visuais em um único ponto centralizado.
 */
export function drawStickFigure(
  graphics,
  color,
  facing = 1,
  pose = 'idle',
  auraColor = null,
  appearanceState = null,
  motion = null
) {
  CharacterAppearanceSystem.renderCharacter(graphics, {
    color,
    facing,
    pose,
    auraColor,
    appearanceState,
    motion,
  });
}

/**
 * Renderizador desacoplado da entidade Player:
 * - Escala visual (upgrades × personagem × habilidade × pulso de força × squash/stretch)
 * - Efeitos de modo de força (`powerFx`)
 * - Sombra/aura de bebida (`spriteUnderlay`)
 * - Sincronização de spritesheet + formas especiais (carro, formiga, Fiat Mobi, CSS) + fallback stick figure
 */
export class PlayerRenderer {
  constructor(player) {
    this.player = player;
  }

  applyVisualScale() {
    const p = this.player;
    if (!p.visual?.setScale) return;
    const baseCharScale = p.state?.multipliers?.bodyScale ?? 1;
    const dynamicBodyScale =
      p.state?.gameplayModifiers?.bodyScale ?? baseCharScale;
    const abilityScale = p.abilityVisualScale ?? 1;
    const charScale =
      abilityScale !== 1 ? baseCharScale * abilityScale : dynamicBodyScale;
    const pulse = p.powerMode
      ? 1.1 + Math.sin(p.animTimeMs * 0.012) * 0.04
      : 1;
    const scale =
      (p.upgradeAppearance?.scale ?? 1) *
      charScale *
      pulse;
    const spriteBaseScale = p.useSpritesheet
      ? (p.spritesheetConfig?.baseScale ?? 1)
      : 1;
    p.visual.setScale(
      scale * spriteBaseScale * (p.squashScaleX ?? 1) * (p._walkScaleX ?? 1),
      scale * spriteBaseScale * (p.squashScaleY ?? 1) * (p._walkScaleY ?? 1)
    );
    if (p.abilityGraphics?.setScale) {
      p.abilityGraphics.setScale(
        scale * (p.squashScaleX ?? 1),
        scale * (p.squashScaleY ?? 1)
      );
    }
    if (p.face) {
      p.face.setScale?.(scale * 0.105);
      p.face.setFlipX?.(p.facing < 0);
    }
  }

  drawPowerFx() {
    const p = this.player;
    if (!p.powerFx) return;
    p.powerFx.setVisible?.(true);
    const cx = p.body.x + p.body.halfWidth;
    const cy = p.body.y + p.body.halfHeight;
    const t = p.animTimeMs * 0.012;
    const h = p.body.height;
    const g = p.powerFx;
    const intensity = 0.35 + (p.powerStacks / 10) * 0.65;
    g.clear();
    g.setPosition(cx, cy);
    for (let i = 0; i < 3; i += 1) {
      const r = 1 + i * 0.22 + Math.sin(t + i) * 0.07;
      g.fillStyle(
        i === 0 ? 0xfacc15 : i === 1 ? 0xf97316 : 0xef4444,
        (0.2 - i * 0.04) * intensity
      );
      g.fillEllipse(0, 0, h * 0.95 * r, h * 1.3 * r);
    }
    g.lineStyle(3, 0xfacc15, 0.45 + intensity * 0.45);
    g.strokeEllipse(
      0,
      0,
      h * 0.95 + Math.sin(t * 1.3) * 4,
      h * 1.3 + Math.sin(t * 1.3) * 5
    );
    // Chamas subindo
    const flameCount = 5 + p.powerStacks;
    for (let i = 0; i < flameCount; i += 1) {
      const ph = (t * 0.7 + i / flameCount) % 1;
      const fx = (i - (flameCount - 1) / 2) * h * 0.13;
      g.fillStyle(0xfb923c, (1 - ph) * intensity);
      g.fillTriangle(
        fx - 4,
        h * 0.45 - ph * h,
        fx + 4,
        h * 0.45 - ph * h,
        fx,
        h * 0.45 - ph * h - 12 - ph * 6
      );
    }
  }

  getVisualFootOffset() {
    const p = this.player;
    const isGraphicsForm = Boolean(
      p.abilityForm === 'car' ||
        p.abilityForm === 'car_loaded' ||
        p.abilityForm === 'ant' ||
        p.abilityForm === 'mobi_dash'
    );
    const visualScale = isGraphicsForm
      ? Math.abs(p.abilityGraphics?.scaleY ?? p.state?.multipliers?.bodyScale ?? 1)
      : Math.abs(p.visual?.scaleY ?? p.visual?.scale ?? 1);
    return (
      (p.body?.halfHeight ?? p.physicsConfig.PLAYER_BODY_HEIGHT / 2) /
      Math.max(0.001, visualScale)
    );
  }

  redrawSpriteUnderlay() {
    const p = this.player;
    if (!p.spriteUnderlay) return;
    const g = p.spriteUnderlay;
    g.clear();

    const grounded = p.isGrounded();
    const baseCharScale = p.state?.multipliers?.bodyScale ?? 1;
    const dynamicBodyScale =
      p.state?.gameplayModifiers?.bodyScale ?? baseCharScale;
    const abilityScale = p.abilityVisualScale ?? 1;
    const charScale =
      abilityScale !== 1 ? baseCharScale * abilityScale : dynamicBodyScale;
    const scale = (p.upgradeAppearance?.scale ?? 1) * charScale;

    drawGroundShadow(g, {
      grounded,
      scale,
      baseWidthGrounded: 34,
      baseWidthAir: 22,
      baseHeight: 8,
    });

    // Aura especial da Melissa Velha (3x força)
    if (!p.isDead() && p.abilityForm === 'old_melissa') {
      const pulse = 1 + Math.sin(p.animTimeMs * 0.015) * 0.1;
      const bodyH = p.body?.height ?? p.physicsConfig.PLAYER_BODY_HEIGHT;
      const auraW = bodyH * 0.92 * pulse;
      const auraH = bodyH * 1.24 * pulse;
      const auraY = -bodyH * 0.52;
      g.fillStyle(0xec4899, 0.22);
      g.fillEllipse?.(0, auraY, auraW, auraH);
      g.lineStyle(2.6, 0xfacc15, 0.92);
      g.strokeEllipse?.(0, auraY, auraW, auraH);
    }

    // Aura pulsante de bebida ativa
    if (
      !p.isDead() &&
      p.activeAuraColor !== null &&
      p.activeAuraColor !== undefined
    ) {
      const pulse = 1 + Math.sin(p.animTimeMs * 0.01) * 0.08;
      const bodyH = p.body?.height ?? p.physicsConfig.PLAYER_BODY_HEIGHT;
      const auraW = bodyH * 0.82 * pulse;
      const auraH = bodyH * 1.12 * pulse;
      const auraY = -bodyH * 0.5;
      g.fillStyle(p.activeAuraColor, 0.16);
      if (typeof g.fillEllipse === 'function') {
        g.fillEllipse(0, auraY, auraW, auraH);
      } else {
        g.fillCircle?.(0, auraY, auraW / 2);
      }
      g.lineStyle(2.2, p.activeAuraColor, 0.85);
      if (typeof g.strokeEllipse === 'function') {
        g.strokeEllipse(0, auraY, auraW, auraH);
      } else {
        g.strokeCircle?.(0, auraY, auraW / 2);
      }
    }
  }

  updateSpriteVisual() {
    const p = this.player;

    // Formas CSS (Queijo com Pelos / Formiga Pisa Ligeiro): oculta sprite Phaser, mantém sombra
    if (p.abilityForm === 'cheese_css' || p.abilityForm === 'ant_css') {
      p._walkBobY = 0;
      p._walkScaleX = 1;
      p._walkScaleY = 1;
      p.visual?.setVisible?.(false);
      p.abilityGraphics?.setVisible?.(false);
      p.vehicleSprite?.setVisible?.(false);
      p.spriteUnderlay?.setVisible?.(true);
      this.redrawSpriteUnderlay();
      return;
    }

    if (
      p.abilityForm === 'car' ||
      p.abilityForm === 'car_loaded' ||
      p.abilityForm === 'ant' ||
      p.abilityForm === 'mobi_dash'
    ) {
      p._walkBobY = 0;
      p._walkScaleX = 1;
      p._walkScaleY = 1;
      p.visual?.setVisible?.(false);
      p.spriteUnderlay?.setVisible?.(false);

      // Tenta usar spritesheet de veículo (Fit Car / Tonegi Fiat Mobi) quando carregado
      const vehicleSpec =
        p.abilityForm === 'mobi_dash'
          ? EXTRA_SPRITESHEETS.tonegi_mobi?.spritesheet
          : p.abilityForm === 'car' || p.abilityForm === 'car_loaded'
            ? EXTRA_SPRITESHEETS.fit_car?.spritesheet
            : null;
      const canUseVehicleSprite = Boolean(
        vehicleSpec &&
          typeof p.scene?.add?.sprite === 'function' &&
          p.scene?.textures?.exists?.(vehicleSpec.key)
      );

      if (canUseVehicleSprite) {
        p.abilityGraphics?.setVisible?.(false);
        const footX = (p.body?.x ?? 0) + (p.body?.halfWidth ?? 0);
        const footY = (p.body?.y ?? 0) + (p.body?.height ?? 0);
        if (!p.vehicleSprite) {
          p.vehicleSprite = p.scene.add.sprite(footX, footY, vehicleSpec.key, 0);
          p.vehicleSprite.setDepth?.(10);
        } else if (p.vehicleSprite.texture?.key !== vehicleSpec.key) {
          p.vehicleSprite.setTexture?.(vehicleSpec.key, 0);
        }
        p.vehicleSprite.setOrigin?.(
          vehicleSpec.originX ?? 0.5,
          vehicleSpec.originY ?? 122 / 128
        );
        p.vehicleSprite.setPosition?.(footX, footY);
        const vScale = (vehicleSpec.baseScale ?? 0.7) * (p.abilityVisualScale ?? 1);
        p.vehicleSprite.setScale?.(
          vScale * (p.squashScaleX ?? 1),
          vScale * (p.squashScaleY ?? 1)
        );
        p.vehicleSprite.setFlipX?.(p.facing < 0);
        p.vehicleSprite.setVisible?.(true);
        const animName =
          p.abilityForm === 'mobi_dash'
            ? 'turbo'
            : p.abilityForm === 'car_loaded' || (p.abilityPassengersCount ?? 0) > 0
              ? 'drive_loaded'
              : 'drive_empty';
        const animKey = `${vehicleSpec.key}:${animName}`;
        if (
          p.scene?.anims?.exists?.(animKey) &&
          p.vehicleSprite.anims?.currentAnim?.key !== animKey
        ) {
          p.vehicleSprite.anims?.play?.(animKey, true);
        }
        return;
      }

      p.vehicleSprite?.setVisible?.(false);
      if (!p.abilityGraphics && typeof p.scene?.add?.graphics === 'function') {
        p.abilityGraphics = p.scene.add.graphics({
          x: p.body?.x ?? 0,
          y: p.body?.y ?? 0,
        });
        p.abilityGraphics.setDepth?.(10);
        this.applyVisualScale();
      }
      if (p.abilityGraphics) {
        p.abilityGraphics.setVisible?.(true);
        if (p.abilityForm === 'mobi_dash') {
          drawFiatMobi(p.abilityGraphics, {
            facing: p.facing,
            timeMs: p.animTimeMs,
            footOffset: this.getVisualFootOffset(),
          });
        } else if (p.abilityForm === 'ant') {
          drawAntForm(p.abilityGraphics, {
            color: p.state.color,
            facing: p.facing,
            timeMs: p.animTimeMs,
            footOffset: this.getVisualFootOffset(),
          });
        } else {
          drawCar(p.abilityGraphics, {
            color: p.state.color,
            facing: p.facing,
            timeMs: p.animTimeMs,
            footOffset: this.getVisualFootOffset(),
            passengersCount: p.abilityPassengersCount ?? 0,
            overheat: Boolean(p.abilityOverheat),
          });
        }
      }
      return;
    }

    if (p.abilityGraphics) {
      p.abilityGraphics.setVisible?.(false);
    }
    if (p.vehicleSprite) {
      p.vehicleSprite.setVisible?.(false);
    }
    p.visual?.setVisible?.(true);
    p.spriteUnderlay?.setVisible?.(true);
    p.visual?.setFlipX?.(p.facing < 0);

    const tintColor =
      p.abilityForm === 'old_melissa'
        ? 0xd8b4fe
        : p.abilityForm === 'drinking_velho_barreiro'
          ? 0xf9a8d4
          : null;
    applySpriteFlashOrTint(p.visual, {
      flashActive: p.flashTimerMs > 0,
      tintColor,
    });

    const velocityX = p.body?.velocity?.x ?? 0;
    const currentAnim = extractAnimName(p._activeSpriteAnim);

    let animName = resolveFighterAnimName({
      isDead: p.isDead(),
      hurtActive: p.hurtKnockbackTimerMs > 0 || p.flashTimerMs > 0,
      combatPose: p.combatPose,
      isDashing: p.dashTimerMs > 0,
      isGrounded: p.isGrounded(),
      velocityX,
      currentAnim,
    });

    // Forma Melissa Velha (Super Velha Barreira): usa spritesheet dedicado completo (7x4) quando carregado
    const oldMelissaSpec = EXTRA_SPRITESHEETS.melissa_old?.spritesheet;
    const useOldMelissaSheet = Boolean(
      p.abilityForm === 'old_melissa' &&
        oldMelissaSpec &&
        p.scene?.textures?.exists?.(oldMelissaSpec.key)
    );
    const activeSpritesheetKey = useOldMelissaSheet
      ? oldMelissaSpec.key
      : p.spritesheetConfig?.key;

    // Tonegi Super Revolução: utiliza os sprites de martelo e foice da linha 7
    if (p.abilityForm === 'revolution' && !p.isDead()) {
      if (animName === 'light' || animName === 'heavy' || animName === 'special') {
        animName = 'revolution_attack';
      } else if (animName === 'walk' || animName === 'dash') {
        animName = 'revolution_walk';
      } else {
        animName = 'revolution_idle';
      }
    } else if (
      p.abilityForm === 'drinking_velho_barreiro' &&
      !p.isDead() &&
      p.spritesheetConfig?.animations?.velha_drink
    ) {
      animName = 'velha_drink';
    } else if (
      p.abilityForm === 'old_melissa' &&
      !useOldMelissaSheet &&
      !p.isDead() &&
      p.spritesheetConfig?.animations?.old_walk
    ) {
      if (animName === 'idle' || animName === 'jump') {
        animName = 'old_idle';
      } else if (animName === 'walk' || animName === 'dash') {
        animName = 'old_walk';
      }
    }

    p._activeSpriteAnim = playFighterSpriteAnim(
      p.scene,
      p.visual,
      activeSpritesheetKey,
      animName,
      {
        activeAnimKey: p._activeSpriteAnim,
        oneShotAnims: PLAYER_ONE_SHOT_ANIMS,
      }
    );

    // Polimento unificado de caminhada (timeScale, micro-inclinação, walk-bob e squash/stretch)
    const isWalkAnim =
      animName === 'walk' ||
      animName === 'old_walk' ||
      animName === 'revolution_walk';
    const speedMultiplier =
      p.state?.gameplayModifiers?.moveSpeedMultiplier ?? 1;
    const maxWalkSpeed = Math.max(
      1,
      p.abilityMoveSpeed ??
        (p.physicsConfig?.PLAYER_MOVE_SPEED ?? 280) * speedMultiplier
    );
    const walkPolish = applyWalkLocomotionPolish(p.visual, {
      isWalking: isWalkAnim,
      velocityX,
      maxWalkSpeed,
      facing: p.facing,
      animTimeMs: p.animTimeMs ?? 0,
      minTimeScale: 0.65,
      maxTimeScale: 1.25,
      tiltRad: 0.035,
      tiltLerp: 0.2,
      bobPx: 3,
      bobFreq: 0.015,
      squashAmp: 0.035,
    });
    p._walkBobY = walkPolish.walkBobY;
    p._walkScaleX = walkPolish.walkScaleX;
    p._walkScaleY = walkPolish.walkScaleY;
    this.applyVisualScale();

    this.redrawSpriteUnderlay();
  }

  redrawVisual() {
    const p = this.player;
    if (p.useSpritesheet) {
      this.updateSpriteVisual();
      return;
    }

    p.visual?.setVisible?.(true);
    const color = p.isDead()
      ? 0x64748b
      : p.flashTimerMs > 0
        ? 0xffffff
        : p.state.color;
    const auraColor = p.isDead() ? null : p.activeAuraColor;
    const effectivePose =
      p.combatPose !== 'idle'
        ? p.combatPose
        : p.dashTimerMs > 0
          ? 'dash'
          : p.locomotionPose;

    const motion = {
      animTimeMs: p.animTimeMs,
      vx: p.body?.velocity?.x ?? 0,
      vy: p.body?.velocity?.y ?? 0,
      grounded: p.isGrounded(),
      attackProgress: p.attackProgress,
    };

    if (p.abilityForm === 'car') {
      drawCar(p.visual, {
        color: p.state.color,
        facing: p.facing,
        timeMs: p.animTimeMs,
        footOffset: this.getVisualFootOffset(),
      });
      p.face?.setVisible?.(false);
      return;
    }
    if (p.abilityForm === 'ant') {
      drawAntForm(p.visual, {
        color: p.state.color,
        facing: p.facing,
        timeMs: p.animTimeMs,
        footOffset: this.getVisualFootOffset(),
      });
      p.face?.setVisible?.(false);
      return;
    }

    p.face?.setVisible?.(true);
    drawStickFigure(
      p.visual,
      color,
      p.facing,
      effectivePose,
      auraColor,
      p.appearanceState,
      motion
    );
  }
}
