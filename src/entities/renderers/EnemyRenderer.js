import { ENEMY_CONFIG } from '../../constants/enemies.js';
import { resolveFighterAnimName } from '../../systems/SpriteAnimationSystem.js';
import {
  applySpriteFlashOrTint,
  applyWalkLocomotionPolish,
  drawGroundShadow,
  extractAnimName,
  playFighterSpriteAnim,
} from './HumanoidSpriteHelper.js';
import { drawStickFigure } from './PlayerRenderer.js';

/**
 * Renderizador desacoplado da entidade Enemy:
 * - Sincronização de spritesheet + sombra + Super Armor aura (reutilizando HumanoidSpriteHelper)
 * - Fallback procedural (stick figure, Duplo de mãos dadas, cordas do Malbec, telegraph de WINDUP)
 * - Barra de HP sobre o inimigo
 */
export class EnemyRenderer {
  constructor(enemy) {
    this.enemy = enemy;
  }

  getPoseAndColor() {
    const e = this.enemy;
    const behavior = e.state.behaviorState;
    if (e.flashTimerMs > 0) {
      return { pose: 'idle', color: 0xffffff };
    }
    if (behavior === ENEMY_CONFIG.STATES.WINDUP) {
      return { pose: 'special', color: 0xfbbf24 };
    }
    if (behavior === ENEMY_CONFIG.STATES.ATTACKING) {
      return { pose: 'light', color: e.state.color };
    }
    return { pose: 'idle', color: e.state.color };
  }

  updateSpriteVisual() {
    const e = this.enemy;
    e.visual?.setFlipX?.(e.facing < 0);

    const baseScale = e.spritesheetConfig?.baseScale ?? 1;
    const presetScale = e.state.visualPreset?.scale ?? 1;
    let sx = (e.state.visualPreset?.scaleX ?? presetScale) * baseScale;
    let sy = (e.state.visualPreset?.scaleY ?? presetScale) * baseScale;

    if (e.state.typeId === 'tank' && !e.isDead()) {
      const pulse = 1 + Math.sin((e.animTimeMs ?? 0) * 0.005) * 0.04;
      sx *= pulse;
      sy *= pulse;
    } else if (e.state.typeId === 'jumper' && !e.isGrounded()) {
      sx *= 0.92;
      sy *= 1.1;
    } else if (
      e.state.typeId === 'ranged' &&
      e.state.behaviorState === ENEMY_CONFIG.STATES.ATTACKING
    ) {
      sx *= 0.92;
      sy *= 1.05;
    }
    applySpriteFlashOrTint(e.visual, {
      flashActive: e.flashTimerMs > 0,
    });

    const behavior = e.state.behaviorState;
    const combatPose =
      behavior === ENEMY_CONFIG.STATES.WINDUP
        ? 'special'
        : behavior === ENEMY_CONFIG.STATES.ATTACKING ||
            behavior === ENEMY_CONFIG.STATES.RECOVERING
          ? 'light'
          : 'idle';

    const velocityX = e.body?.velocity?.x ?? 0;
    const currentAnim = extractAnimName(e._activeSpriteAnim);
    const animName = resolveFighterAnimName({
      isDead: e.isDead(),
      hurtActive: e.hurtTimerMs > 0 || e.flashTimerMs > 0,
      combatPose,
      isDashing: false,
      isGrounded: e.isGrounded(),
      velocityX,
      currentAnim,
    });
    e._activeSpriteAnim = playFighterSpriteAnim(
      e.scene,
      e.visual,
      e.spritesheetConfig?.key,
      animName,
      { activeAnimKey: e._activeSpriteAnim }
    );

    const isAgile =
      e.state.typeId === 'agile' || e.state.typeId === 'jumper';
    const walkPolish = applyWalkLocomotionPolish(e.visual, {
      isWalking: animName === 'walk',
      velocityX,
      maxWalkSpeed: e.state.speed ?? 120,
      facing: e.facing,
      animTimeMs: e.animTimeMs ?? 0,
      minTimeScale: 0.7,
      maxTimeScale: 1.3,
      tiltRad: isAgile ? 0.055 : 0.035,
      tiltLerp: 0.2,
      bobPx: isAgile ? 4 : 3,
      bobFreq: isAgile ? 0.018 : 0.014,
      squashAmp: isAgile ? 0.045 : 0.035,
    });
    e._walkBobY = walkPolish.walkBobY;
    sx *= walkPolish.walkScaleX;
    sy *= walkPolish.walkScaleY;
    e.visual?.setScale?.(sx, sy);

    if (e.spriteUnderlay) {
      const g = e.spriteUnderlay;
      g.clear();
      const grounded = e.isGrounded();
      const scale = e.state.visualPreset?.scale ?? 1;
      drawGroundShadow(g, {
        grounded,
        scale,
        baseWidthGrounded: 30,
        baseWidthAir: 20,
        baseHeight: 7,
        heightFactor: 1,
        minHeightScale: 0,
        fallbackRadius: 14 * scale,
      });
      if (!e.isDead() && e.hasActiveSuperArmor()) {
        g.lineStyle(2.5, 0xfbbf24, 0.85);
        g.strokeEllipse?.(
          0,
          -e.state.bodyHeight * 0.5,
          e.state.bodyWidth * 1.4,
          e.state.bodyHeight * 1.15
        );
      }
      if (!e.isDead() && (e.sleepyStacks ?? 0) > 0) {
        this._drawSleepyIndicator(g, -e.state.bodyHeight - 16, e.animTimeMs);
      }
    }
  }

  _drawSleepyIndicator(g, headY, timeMs = 0) {
    if (!g?.fillCircle) return;
    const t = timeMs * 0.004;
    for (let i = 0; i < 3; i += 1) {
      const phase = (t + i * 0.33) % 1;
      const bx = 6 + i * 6 + Math.sin(phase * Math.PI * 2) * 2.5;
      const by = headY - phase * 18;
      const alpha = Math.max(0.15, (1 - phase) * 0.9);
      g.fillStyle?.(0xd8b4fe, alpha);
      g.fillCircle(bx, by, 2.2 + i * 0.6);
    }
  }

  redrawVisual() {
    const e = this.enemy;
    if (!e.visual || e.destroyed) return;
    if (e.useSpritesheet) {
      this.updateSpriteVisual();
      return;
    }

    const base = this.getPoseAndColor();
    const behavior = e.state.behaviorState;
    let attackProgress = 0.5;
    if (
      behavior === ENEMY_CONFIG.STATES.ATTACKING &&
      e.state.attack.activeMs > 0
    ) {
      const elapsed = Math.max(0, e.state.attack.activeMs - e.attackTimerMs);
      attackProgress = Math.min(
        0.68,
        (elapsed / e.state.attack.activeMs) * 0.68
      );
    } else if (
      behavior === ENEMY_CONFIG.STATES.RECOVERING &&
      e.state.attack.recoveryMs > 0
    ) {
      const elapsed = Math.max(0, e.state.attack.recoveryMs - e.attackTimerMs);
      attackProgress = Math.min(
        1,
        0.68 + (elapsed / e.state.attack.recoveryMs) * 0.32
      );
    }

    const pose =
      behavior === ENEMY_CONFIG.STATES.RECOVERING ? 'light' : base.pose;
    const preset = e.state.visualPreset;
    const appearanceOpts = {
      scale: preset?.scale ?? 1,
      armStrokeWidth: preset?.armStrokeWidth ?? 3.4,
      torsoStrokeWidth: preset?.torsoStrokeWidth ?? 3.4,
      extraFat: Boolean(preset?.extraFat),
      activeTypes: preset?.activeTypes ?? ['ninja_headband'],
      hasHardHat: false,
      hasLuckyHat: false,
      hasChaosCrown: false,
      headStack: { hardHatOffsetY: 0, luckyHatOffsetY: 0, crownOffsetY: 0 },
    };
    const motionOpts = {
      animTimeMs: e.animTimeMs,
      vx: e.body?.velocity?.x ?? 0,
      vy: e.body?.velocity?.y ?? 0,
      grounded: e.isGrounded(),
      attackProgress,
    };

    const superArmorActive = e.hasActiveSuperArmor();
    const auraColor = superArmorActive ? 0xfbbf24 : null;

    drawStickFigure(
      e.visual,
      base.color,
      e.facing,
      pose,
      auraColor,
      appearanceOpts,
      motionOpts
    );

    if (e.isDuo && e.visualPartner) {
      drawStickFigure(
        e.visualPartner,
        base.color,
        e.facing,
        pose,
        auraColor,
        appearanceOpts,
        motionOpts
      );
      if (e.visual?.lineBetween) {
        const handY = 1;
        e.visual.lineStyle?.(6, 0x020617, 0.92);
        e.visual.lineBetween(4, handY, 20, handY);
        e.visual.lineStyle?.(3.4, base.color, 1);
        e.visual.lineBetween(4, handY, 20, handY);
        e.visual.fillStyle?.(0xfef08a, 0.95);
        e.visual.fillCircle?.(12, handY, 3.5);
      }
    }

    if (e.isTrapped() && e.visual?.lineStyle) {
      const halfW = Math.max(12, e.state.bodyWidth * 0.42);
      const halfH = Math.max(18, e.state.bodyHeight * 0.36);
      e.visual.lineStyle(3.5, 0x78350f, 0.95);
      for (let i = -2; i <= 2; i += 1) {
        const ry = i * (halfH * 0.38);
        e.visual.lineBetween(-halfW, ry - 3, halfW, ry + 3);
      }
      e.visual.lineStyle(2.2, 0xd97706, 0.95);
      for (let i = -2; i <= 2; i += 1) {
        const ry = i * (halfH * 0.38);
        e.visual.lineBetween(-halfW, ry + 2, halfW, ry - 2);
      }
      e.visual.fillStyle?.(0x9f1239, 0.95);
      e.visual.fillCircle?.(0, 0, 5);
    }

    if (behavior === ENEMY_CONFIG.STATES.WINDUP && e.visual?.fillStyle) {
      const headY = -(e.state.bodyHeight / 2) - 22;
      const pulse = 1 + Math.sin(e.animTimeMs * 0.04) * 0.25;
      if (superArmorActive) {
        e.visual.lineStyle?.(3, 0xfbbf24, 0.95);
        e.visual.strokeCircle?.(0, headY - 2, 16 * pulse);
      }
      e.visual.fillStyle(0xfef08a, 0.95);
      e.visual.fillRect(
        -2 * pulse,
        headY - 10 * pulse,
        4 * pulse,
        10 * pulse
      );
      e.visual.fillCircle(0, headY + 4 * pulse, 2.5 * pulse);
      e.visual.lineStyle?.(2, 0xef4444, 0.9);
      e.visual.strokeCircle?.(0, headY - 2, 11 * pulse);
    }
    if (!e.isDead() && (e.sleepyStacks ?? 0) > 0 && e.visual) {
      this._drawSleepyIndicator(e.visual, -(e.state.bodyHeight / 2) - 22, e.animTimeMs);
    }
  }

  redrawHpBar() {
    const e = this.enemy;
    if (!e.hpBar || e.destroyed) return;
    const key = `${e.state.currentHp}/${e.state.maxHp}`;
    if (key === e._lastHpKey) return;

    e._lastHpKey = key;
    e.hpBar.clear();
    const barWidth = 34;
    const barHeight = 5;
    const ratio = Math.max(0, e.state.currentHp / e.state.maxHp);
    const offsetY = -e.state.bodyHeight / 2 - 12;

    e.hpBar.fillStyle(0x020617, 0.92);
    e.hpBar.fillRect(
      -barWidth / 2 - 1,
      offsetY - 1,
      barWidth + 2,
      barHeight + 2
    );
    e.hpBar.fillStyle(0x1e293b, 0.95);
    e.hpBar.fillRect(-barWidth / 2, offsetY, barWidth, barHeight);
    e.hpBar.fillStyle(e.state.color ?? 0xf43f5e, 1);
    e.hpBar.fillRect(-barWidth / 2, offsetY, barWidth * ratio, barHeight);
  }
}
