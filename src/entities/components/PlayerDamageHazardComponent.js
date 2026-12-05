import { ENEMY_CONFIG } from '../../constants/enemies.js';
import { PHYSICS } from '../../constants/physics.js';

/**
 * Componente de dano recebido, estados de controle (knockdown, agarrão, lunge, pogo, air-stall),
 * queda em buraco, animação de morte e escala física do corpo do Player.
 */
export class PlayerDamageHazardComponent {
  constructor(player) {
    this.player = player;
  }

  applyKnockdown(durationMs = 1200) {
    const p = this.player;
    if (p.isDead() || !(durationMs > 0)) return false;
    p.knockdownTimerMs = Math.max(p.knockdownTimerMs, durationMs);
    p.dashTimerMs = 0;
    p.body?.setVelocityX?.(0);
    return true;
  }

  setGrabbed(grabbed, holdPosition = null, { invulnerabilityMs = 0 } = {}) {
    const p = this.player;
    p.grabbed = Boolean(grabbed);
    p.grabHoldPosition =
      p.grabbed && holdPosition ? { ...holdPosition } : null;
    if (p.grabbed) {
      p.dashTimerMs = 0;
      p.hurtKnockbackTimerMs = 0;
      p.knockdownTimerMs = 0;
      p.body?.setVelocity?.(0, 0);
      if (p.grabHoldPosition && p.body) {
        const halfW =
          p.body.halfWidth ?? p.physicsConfig.PLAYER_BODY_WIDTH / 2;
        const halfH =
          p.body.halfHeight ?? p.physicsConfig.PLAYER_BODY_HEIGHT / 2;
        p.body.x = p.grabHoldPosition.x - halfW;
        p.body.y = p.grabHoldPosition.y - halfH;
        p.collider?.setPosition?.(p.grabHoldPosition.x, p.grabHoldPosition.y);
      }
    } else if (invulnerabilityMs > 0) {
      p.invulnerabilityTimerMs = Math.max(
        p.invulnerabilityTimerMs,
        invulnerabilityMs
      );
    }
    p.syncVisualToBody?.();
  }

  applyAttackLunge(attack) {
    const p = this.player;
    if (!attack?.lungeSpeed || p.isDead()) return;
    const dir = p.facing || 1;
    p.body?.setVelocityX?.(dir * attack.lungeSpeed);
  }

  startAirAttackStall() {
    const p = this.player;
    if (p.isGrounded() || p.isDead()) return;
    const jumpCfg = p.physicsConfig.JUMP ?? PHYSICS.JUMP;
    p.airAttackStallTimerMs = jumpCfg.AIR_ATTACK_STALL_MS ?? 120;
  }

  applyPogoBounce() {
    const p = this.player;
    if (p.isDead()) return;
    const jumpCfg = p.physicsConfig.JUMP ?? PHYSICS.JUMP;
    p.body?.setVelocityY?.(jumpCfg.POGO_BOUNCE_VELOCITY ?? -480);
    p.airAttackStallTimerMs = 0;
  }

  handlePitFall({ groundTopY = 500, safeLandingX = null } = {}) {
    const p = this.player;
    if (p.isDead()) {
      return { triggered: false, damaged: false, damageApplied: 0 };
    }

    const pitCfg = p.physicsConfig.PIT_HAZARD ?? PHYSICS.PIT_HAZARD;
    const protectedFromDamage =
      p.pitContactLocked || p.pitRecoveryTimerMs > 0;

    p.pitContactLocked = true;
    p.dashTimerMs = 0;

    let damageApplied = 0;
    let damaged = false;
    if (!protectedFromDamage) {
      p.pitRecoveryTimerMs = pitCfg.RECOVERY_PROTECTION_MS;
      p.invulnerabilityTimerMs = Math.max(
        p.invulnerabilityTimerMs,
        pitCfg.RECOVERY_PROTECTION_MS
      );
      p.flashTimerMs = 240;
      if (!p.cheatMode) {
        damageApplied = p.state.applyDamage(pitCfg.DAMAGE);
        damaged = damageApplied > 0;
      }
    }

    if (p.isDead()) {
      p.body.setVelocityX(0);
      p.body.setVelocityY?.(0);
      p._redrawVisual();
      return { triggered: true, damaged, damageApplied, fatal: true };
    }

    p.body.y = groundTopY - p.body.height - 6;
    const centerX = p.body.x + p.body.halfWidth;
    const desiredVx =
      typeof safeLandingX === 'number' && safeLandingX > centerX
        ? Math.min(
            430,
            Math.max(pitCfg.BOUNCE_FORWARD_VX, (safeLandingX - centerX) * 2.1)
          )
        : pitCfg.BOUNCE_FORWARD_VX;

    p.facing = 1;
    p.hurtKnockbackVx = desiredVx;
    p.hurtKnockbackVy = 0;
    p.hurtKnockbackTimerMs = 230;
    p.body.setVelocityX(desiredVx);
    p.body.setVelocityY?.(pitCfg.BOUNCE_VELOCITY_Y);
    p.syncVisualToBody();
    p._redrawVisual();

    return { triggered: true, damaged, damageApplied, fatal: false };
  }

  playDeathAnimation(onComplete = null) {
    const p = this.player;
    p.visual?.setVisible?.(true);
    if (p.useSpritesheet) {
      p._redrawVisual();
    }
    const targets = [p.visual, p.face, p.spriteUnderlay].filter(Boolean);
    if (!targets.length || typeof p.scene?.tweens?.add !== 'function') {
      onComplete?.();
      return null;
    }

    if (p.useSpritesheet) {
      return p.scene.tweens.add({
        targets,
        alpha: 0,
        delay: 260,
        duration: 520,
        ease: 'Cubic.In',
        onComplete: () => onComplete?.(),
      });
    }

    return p.scene.tweens.add({
      targets,
      alpha: 0,
      angle: '+=260',
      duration: 720,
      ease: 'Cubic.In',
      onComplete: () => onComplete?.(),
    });
  }

  onHit(hitInfo) {
    const p = this.player;
    if (
      p.isDead() ||
      !hitInfo ||
      (!hitInfo.bypassInvulnerability && p.isInvulnerable())
    ) {
      return false;
    }

    p.state.applyDamage(hitInfo.damage);
    if (!hitInfo.bypassInvulnerability) {
      p.invulnerabilityTimerMs = ENEMY_CONFIG.PLAYER_INVULNERABILITY_MS;
    }
    p.flashTimerMs = 150;

    const dir = hitInfo.direction ?? 1;
    const kbResistance = Math.min(
      0.9,
      Math.max(0, p.state.gameplayModifiers?.knockbackResistance ?? 0)
    );
    const effectiveKnockback = (hitInfo.knockback ?? 0) * (1 - kbResistance);
    const isHeavyThrow = Boolean(hitInfo.attack?.launchesPlayer);
    const throwCfg = ENEMY_CONFIG.TANK_THROW ?? {};

    let kbSpeed = effectiveKnockback * ENEMY_CONFIG.KNOCKBACK_VELOCITY_SCALE;
    if (isHeavyThrow) {
      const minThrowVx = (throwCfg.LAUNCH_VX ?? 540) * (1 - kbResistance);
      kbSpeed = Math.max(kbSpeed, minThrowVx);
    }

    p.hurtKnockbackVx = dir * kbSpeed;
    p.hurtKnockbackVy = isHeavyThrow
      ? (throwCfg.LAUNCH_VY ?? -320) * (1 - kbResistance * 0.5)
      : 0;
    p.hurtKnockbackTimerMs = isHeavyThrow
      ? (throwCfg.KNOCKBACK_DURATION_MS ?? 320)
      : ENEMY_CONFIG.PLAYER_HURT_KNOCKBACK_DURATION_MS;
    p.body.setVelocityX(p.hurtKnockbackVx);
    if (p.hurtKnockbackVy < 0) {
      p.body.setVelocityY?.(p.hurtKnockbackVy);
    }

    p._redrawVisual();
    return true;
  }

  syncBodyScale() {
    const p = this.player;
    const targetScale = p.state.gameplayModifiers?.bodyScale ?? 1;
    if (targetScale === p.currentBodyScale || !p.body) {
      return;
    }

    const prevHeight =
      p.body.height ?? p.physicsConfig.PLAYER_BODY_HEIGHT;
    const footBottomY = p.body.y + prevHeight;

    const newWidth = Math.max(
      8,
      Math.round(p.physicsConfig.PLAYER_BODY_WIDTH * targetScale)
    );
    const newHeight = Math.max(
      12,
      Math.round(p.physicsConfig.PLAYER_BODY_HEIGHT * targetScale)
    );

    const newBodyY = footBottomY - newHeight;
    const originY = p.collider?.originY ?? 0.5;
    const newColliderY = newBodyY + newHeight * originY;

    p.currentBodyScale = targetScale;
    if (typeof p.collider.setSize === 'function') {
      p.collider.setSize(newWidth, newHeight);
    } else {
      p.collider.width = newWidth;
      p.collider.height = newHeight;
    }
    if (p.collider) {
      p.collider.y = newColliderY;
    }
    p.body.setSize(newWidth, newHeight);
    p.body.y = newBodyY;
    if (p.body.prev && typeof p.body.prev.y === 'number') {
      p.body.prev.y = newBodyY;
    }

    p._applyVisualScale();
    p.syncVisualToBody();
  }
}
