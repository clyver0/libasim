import { PHYSICS } from '../../constants/physics.js';

export function stepSquashStretch(scaleX, scaleY, deltaMs, returnSpeed = 12) {
  const dt = Math.max(0, deltaMs) / 1000;
  const factor = 1 - Math.exp(-returnSpeed * dt);
  const nextX = scaleX + (1 - scaleX) * factor;
  const nextY = scaleY + (1 - scaleY) * factor;
  return {
    scaleX: Math.abs(1 - nextX) < 0.002 ? 1 : nextX,
    scaleY: Math.abs(1 - nextY) < 0.002 ? 1 : nextY,
  };
}

/**
 * Componente de locomoção, pulo, gravidade assimétrica, dash/air-dash e ciclo `update()` do Player.
 */
export class PlayerLocomotionComponent {
  constructor(player) {
    this.player = player;
  }

  emitDust(type, direction = this.player.facing || 1) {
    const p = this.player;
    if (!p.scene?.events?.emit || !p.body) return;
    p.scene.events.emit('player:dust', {
      x: p.body.x + p.body.halfWidth,
      y: p.body.y + p.body.height,
      type,
      direction,
    });
  }

  resetAirDash() {
    const p = this.player;
    const dashCfg = p.physicsConfig.DASH ?? PHYSICS.DASH;
    p.airDashesRemaining = dashCfg.MAX_AIR_DASHES ?? 1;
  }

  endDash() {
    const p = this.player;
    p.dashTimerMs = 0;
    if (p.isAirDash) {
      p.isAirDash = false;
      p.body?.setAllowGravity?.(true);
    }
  }

  canDash() {
    const p = this.player;
    const grounded = p.isGrounded();
    return (
      !p.isDead() &&
      !p.introAutoWalk &&
      p.dashTimerMs <= 0 &&
      p.dashCooldownMs <= 0 &&
      p.hurtKnockbackTimerMs <= 0 &&
      p.abilityForm !== 'car' &&
      p.abilityForm !== 'car_loaded' &&
      p.abilityForm !== 'mobi_dash' &&
      (grounded || p.airDashesRemaining > 0)
    );
  }

  cancelDashForChord() {
    const p = this.player;
    const wasActive = p.dashTimerMs > 0;
    const wasAir = p.isAirDash;
    if (wasActive) {
      this.endDash();
    }
    if (wasActive || p.dashCooldownMs > 0) {
      p.dashCooldownMs = 0;
    }
    if (wasAir) {
      const maxAir = (p.physicsConfig.DASH ?? PHYSICS.DASH).MAX_AIR_DASHES ?? 1;
      p.airDashesRemaining = Math.min(maxAir, (p.airDashesRemaining ?? 0) + 1);
    }
    p.squashScaleX = 1;
    p.squashScaleY = 1;
    p._applyVisualScale?.();
    return wasActive;
  }

  startDash(directionHint = 0) {
    const p = this.player;
    if (!this.canDash()) return false;

    const dashCfg = p.physicsConfig.DASH ?? PHYSICS.DASH;
    const dir = directionHint !== 0 ? Math.sign(directionHint) : p.facing || 1;
    const grounded = p.isGrounded();

    const speedMultiplier =
      p.state.gameplayModifiers?.moveSpeedMultiplier ?? 1;
    const baseSpeed =
      p.abilityMoveSpeed ??
      p.physicsConfig.PLAYER_MOVE_SPEED * speedMultiplier;

    p.facing = dir;
    p.dashDirection = dir;
    p.isSlideDash = grounded;
    p.isAirDash = !grounded;
    if (p.isAirDash) {
      p.airDashesRemaining = Math.max(0, p.airDashesRemaining - 1);
      p.body?.setAllowGravity?.(false);
      p.body?.setVelocityY?.(0);
    }
    p.dashSpeed = Math.max(
      dashCfg.MIN_SPEED,
      baseSpeed * dashCfg.SPEED_MULTIPLIER
    );
    p.dashTimerMs = dashCfg.DURATION_MS;
    p.dashCooldownMs = dashCfg.COOLDOWN_MS;
    p.afterimageTimerMs = 0;
    p.invulnerabilityTimerMs = Math.max(
      p.invulnerabilityTimerMs,
      dashCfg.INVULNERABILITY_MS
    );
    p.setSquashStretch(1.32, 0.74);
    p.body.setVelocityX(dir * p.dashSpeed);

    const origin = p.getCombatOrigin();
    p.scene?.events?.emit?.('player:dash', {
      x: origin.x,
      y: origin.y,
      direction: p.facing,
      slide: p.isSlideDash,
      airDash: p.isAirDash,
    });
    this.emitDashAfterimage();
    p._redrawVisual();
    return true;
  }

  emitDashAfterimage() {
    const p = this.player;
    const origin = p.getCombatOrigin();
    p.scene?.events?.emit?.('player:dash-afterimage', {
      x: origin.x,
      y: origin.y,
      color: p.state?.color ?? 0x38bdf8,
      width: p.body?.width ?? p.physicsConfig.PLAYER_BODY_WIDTH,
      height: p.body?.height ?? p.physicsConfig.PLAYER_BODY_HEIGHT,
    });
  }

  getDashSnapshot() {
    const p = this.player;
    const dashCfg = p.physicsConfig.DASH ?? PHYSICS.DASH;
    const total = Math.max(1, dashCfg.COOLDOWN_MS);
    const progress =
      p.dashTimerMs > 0
        ? 1
        : Math.max(0, Math.min(1, 1 - p.dashCooldownMs / total));
    return {
      active: p.dashTimerMs > 0,
      ready: this.canDash(),
      cooldownRemainingMs: Math.max(0, p.dashCooldownMs),
      cooldownTotalMs: total,
      progress,
    };
  }

  startDropThrough() {
    const p = this.player;
    if (!p.isGrounded() || p.isDead()) {
      return false;
    }
    const jumpCfg = p.physicsConfig.JUMP ?? PHYSICS.JUMP;
    p.dropThroughTimerMs = jumpCfg.DROP_THROUGH_DURATION_MS;
    p.coyoteTimerMs = 0;
    p.jumpBufferTimerMs = 0;
    p.jumpCutEligible = false;
    const vy = p.body?.velocity?.y ?? 0;
    if (vy < jumpCfg.DROP_THROUGH_NUDGE_VY) {
      p.body.setVelocityY?.(jumpCfg.DROP_THROUGH_NUDGE_VY);
    }
    return true;
  }

  moveHorizontal(direction, deltaMs = null) {
    const p = this.player;
    const clampedDir = Math.sign(direction);
    const speedMultiplier =
      p.state.gameplayModifiers?.moveSpeedMultiplier ?? 1;
    const speed =
      p.abilityMoveSpeed ??
      p.physicsConfig.PLAYER_MOVE_SPEED * speedMultiplier;
    const targetVx = clampedDir * speed;

    const moveCfg = p.physicsConfig.MOVEMENT ?? PHYSICS.MOVEMENT;
    const grounded = p.isGrounded();
    const currentVx = p.body?.velocity?.x ?? 0;

    if (!grounded && p.dashJumpMomentumVx !== 0) {
      if (clampedDir !== 0 && clampedDir !== Math.sign(p.dashJumpMomentumVx)) {
        p.dashJumpMomentumVx = 0;
      } else if (clampedDir === Math.sign(p.dashJumpMomentumVx)) {
        p.body.setVelocityX(p.dashJumpMomentumVx);
        if (clampedDir !== 0 && clampedDir !== p.facing) {
          p.facing = clampedDir;
          p._redrawVisual();
        }
        return;
      }
    }

    if (deltaMs == null || deltaMs <= 0) {
      p.body.setVelocityX(targetVx);
    } else {
      let rate;
      if (clampedDir === 0) {
        rate = grounded ? moveCfg.GROUND_DECEL : moveCfg.AIR_DECEL;
      } else {
        rate = grounded ? moveCfg.GROUND_ACCEL : moveCfg.AIR_ACCEL;
        if (currentVx !== 0 && Math.sign(currentVx) !== clampedDir) {
          rate *= moveCfg.TURN_MULTIPLIER ?? 1.5;
        }
      }
      const maxDelta = rate * (deltaMs / 1000);
      const diff = targetVx - currentVx;
      const nextVx =
        Math.abs(diff) <= maxDelta
          ? targetVx
          : currentVx + Math.sign(diff) * maxDelta;
      p.body.setVelocityX(nextVx);
    }

    if (clampedDir !== 0 && clampedDir !== p.facing) {
      p.facing = clampedDir;
      p._redrawVisual();
    }
  }

  jump() {
    const p = this.player;
    const canGroundJump = p.isGrounded() || p.coyoteTimerMs > 0;
    if (!canGroundJump && p.airJumpsRemaining <= 0) {
      return false;
    }

    if (!canGroundJump) {
      p.airJumpsRemaining = Math.max(0, p.airJumpsRemaining - 1);
      p.scene?.events?.emit?.('player:double-jump', {
        x: p.collider?.x ?? 0,
        y: (p.collider?.y ?? 0) + (p.collider?.height ?? 48) * 0.4,
        color: p.state?.color ?? 0x38bdf8,
        facing: p.facing ?? 1,
      });
    }

    const wasDashingOnGround = p.dashTimerMs > 0 && p.isGrounded();
    if (wasDashingOnGround) {
      const dashCfg = p.physicsConfig.DASH ?? PHYSICS.DASH;
      const boostVx =
        p.dashDirection *
        p.dashSpeed *
        (dashCfg.DASH_JUMP_BOOST_X ?? 1.15);
      this.endDash();
      p.dashJumpMomentumVx = boostVx;
      p.body.setVelocityX(boostVx);
    }

    const jumpMultiplier = p.state.gameplayModifiers?.jumpMultiplier ?? 1;
    p.body.setVelocityY(
      p.physicsConfig.PLAYER_JUMP_VELOCITY * jumpMultiplier
    );
    p.coyoteTimerMs = 0;
    p.jumpBufferTimerMs = 0;
    p.jumpCutEligible = true;
    p.setSquashStretch(0.78, 1.26);
    if (canGroundJump) {
      this.emitDust('takeoff', p.facing || 1);
    }
    return true;
  }

  updateAsymmetricGravity(downHeld = false) {
    const p = this.player;
    const jumpCfg = p.physicsConfig.JUMP ?? PHYSICS.JUMP;
    const baseGravity = p.physicsConfig.GRAVITY_Y ?? PHYSICS.GRAVITY_Y;
    const grounded = p.isGrounded();
    const vy = p.body?.velocity?.y ?? 0;

    let multiplier = 1;
    let maxFallSpeed = jumpCfg.MAX_FALL_SPEED;

    if (!grounded && !p.isDead()) {
      if (downHeld && vy >= 0) {
        multiplier = jumpCfg.FAST_FALL_GRAVITY_MULTIPLIER;
        maxFallSpeed = jumpCfg.FAST_FALL_MAX_SPEED;
      } else if (Math.abs(vy) < jumpCfg.APEX_VELOCITY_THRESHOLD) {
        multiplier = jumpCfg.APEX_GRAVITY_MULTIPLIER;
      } else if (vy > 0) {
        multiplier = jumpCfg.FALL_GRAVITY_MULTIPLIER;
      }
    }

    const offset = baseGravity * (multiplier - 1);
    p.currentGravityMultiplier = multiplier;
    p.currentGravityOffset = offset;
    p.body?.setGravityY?.(offset);

    if (!grounded && vy > maxFallSpeed) {
      p.body?.setVelocityY?.(maxFallSpeed);
    }
  }

  applyInput(intent, deltaMs = null) {
    const p = this.player;
    if (p.introAutoWalk) {
      const walkSpeed = (
        p.physicsConfig.CONTINUOUS_RUN ?? PHYSICS.CONTINUOUS_RUN
      ).INTRO_WALK_SPEED;
      p.facing = 1;
      p.body.setVelocityX(walkSpeed);
      return;
    }

    if (!intent) return;

    const jumpCfg = p.physicsConfig.JUMP ?? PHYSICS.JUMP;
    const jumpJustPressed =
      intent.jumpJustPressed !== undefined
        ? Boolean(intent.jumpJustPressed)
        : Boolean(intent.jump) && !p._prevJumpHeld;
    const jumpHeld =
      intent.jumpHeld !== undefined
        ? Boolean(intent.jumpHeld)
        : Boolean(intent.jump);
    const downHeld = Boolean(intent.down || (intent.vertical ?? 0) > 0);

    let droppedThrough = false;
    if (downHeld && p.isGrounded()) {
      droppedThrough = this.startDropThrough();
    } else if (jumpJustPressed) {
      p.jumpBufferTimerMs = jumpCfg.JUMP_BUFFER_MS;
    }

    if (intent.dash && !droppedThrough) {
      const dirHint =
        intent.horizontal !== 0 ? intent.horizontal : p.facing || 1;
      this.startDash(dirHint);
    }

    if (p.dashTimerMs > 0) {
      if (
        (p.dashDirection > 0 && p.body?.blocked?.right) ||
        (p.dashDirection < 0 && p.body?.blocked?.left)
      ) {
        this.endDash();
        p.body.setVelocityX(0);
      } else {
        p.body.setVelocityX(p.dashDirection * p.dashSpeed);
        if (p.isAirDash) {
          p.body.setVelocityY?.(0);
        }
      }
      if (
        !droppedThrough &&
        (p.jumpBufferTimerMs > 0 || (deltaMs == null && intent.jump))
      ) {
        this.jump();
      }
      p._prevJumpHeld = jumpHeld;
      return;
    }

    let horizontal = intent.horizontal ?? 0;
    if (p.abilityForm === 'mobi_dash') {
      return;
    }
    if (p.abilityAutoRun) {
      const originX = p.body ? p.body.x + p.body.halfWidth : 0;
      const cam = p.scene?.cameras?.main;
      const logicalW = p.scene?.logicalWidth ?? 960;
      const camLeft = cam?.scrollX ?? 0;
      const brenoLocked = Boolean(
        (p.scene?.brenoBoss && !p.scene.brenoBoss.isDead?.()) ||
          (p.scene?.boss &&
            !p.scene.boss.isDead?.() &&
            typeof p.scene.bossArenaLeft === 'number')
      );
      if (p.body?.blocked?.left || (brenoLocked && originX <= camLeft + 48)) {
        p.facing = 1;
      } else if (
        p.body?.blocked?.right ||
        (brenoLocked && originX >= camLeft + logicalW - 48)
      ) {
        p.facing = -1;
      }
      if (horizontal === 0) {
        horizontal = p.facing || 1;
      } else {
        p.facing = Math.sign(horizontal);
      }
    }
    this.moveHorizontal(horizontal, deltaMs);

    if (!droppedThrough) {
      if (p.jumpBufferTimerMs > 0) {
        this.jump();
      } else if (deltaMs == null && intent.jump) {
        this.jump();
      }
    }

    if (
      !jumpHeld &&
      p.jumpCutEligible &&
      (p.body?.velocity?.y ?? 0) < 0
    ) {
      p.body.setVelocityY?.(p.body.velocity.y * jumpCfg.CUT_MULTIPLIER);
      p.jumpCutEligible = false;
    }

    p._prevJumpHeld = jumpHeld;
  }

  syncVisualToBody() {
    const p = this.player;
    const centerX = p.body.x + p.body.halfWidth;
    const centerY = p.body.y + p.body.halfHeight;
    if (p.useSpritesheet) {
      const footY = p.body.y + p.body.height;
      p.visual.setPosition(centerX, footY - (p._walkBobY ?? 0));
      p.spriteUnderlay?.setPosition?.(centerX, footY);
      p.abilityGraphics?.setPosition?.(centerX, centerY);
      p.vehicleSprite?.setPosition?.(centerX, footY);
      return;
    }
    p.visual.setPosition(centerX, centerY);
    if (p.face) {
      const charScale = p.state?.multipliers?.bodyScale ?? 1;
      const portraitScale =
        (p.upgradeAppearance?.scale ?? 1) *
        charScale *
        p.abilityVisualScale *
        (p.powerMode ? 1.1 : 1);
      p.face.setPosition(centerX, centerY - 18 * portraitScale);
      p.face.setFlipX(p.facing < 0);
    }
  }

  stepUpdate(intent, deltaMs = 16.67) {
    const p = this.player;
    p.animTimeMs += deltaMs;

    if (p.invulnerabilityTimerMs > 0) {
      p.invulnerabilityTimerMs = Math.max(0, p.invulnerabilityTimerMs - deltaMs);
    }

    if (p.pitRecoveryTimerMs > 0) {
      p.pitRecoveryTimerMs = Math.max(0, p.pitRecoveryTimerMs - deltaMs);
    }
    if (p.pitContactLocked && p.isGrounded() && p.pitRecoveryTimerMs <= 0) {
      p.pitContactLocked = false;
    }

    if (p.dashCooldownMs > 0) {
      p.dashCooldownMs = Math.max(0, p.dashCooldownMs - deltaMs);
    }
    if (p.dashTimerMs > 0) {
      p.dashTimerMs = Math.max(0, p.dashTimerMs - deltaMs);
      const interval =
        (p.physicsConfig.DASH ?? PHYSICS.DASH).AFTERIMAGE_INTERVAL_MS ?? 35;
      p.afterimageTimerMs += deltaMs;
      if (p.afterimageTimerMs >= interval && p.dashTimerMs > 0) {
        p.afterimageTimerMs -= interval;
        this.emitDashAfterimage();
      }
      if (p.dashTimerMs === 0) {
        this.endDash();
      }
    }

    if (p.flashTimerMs > 0) {
      p.flashTimerMs = Math.max(0, p.flashTimerMs - deltaMs);
      if (p.flashTimerMs === 0) {
        p._redrawVisual();
      }
    }
    if (p.specialPoseTimerMs > 0) {
      p.specialPoseTimerMs = Math.max(0, p.specialPoseTimerMs - deltaMs);
      if (p.specialPoseTimerMs === 0) {
        p.specialPose = null;
      }
    }

    const jumpCfg = p.physicsConfig.JUMP ?? PHYSICS.JUMP;
    const groundedNow = p.isGrounded();
    if (groundedNow && !p._wasGrounded) {
      p.setSquashStretch(1.26, 0.76);
      this.emitDust('land', p.facing || 1);
    }
    const moveDir = Math.sign(intent?.horizontal ?? 0);
    if (
      groundedNow &&
      moveDir !== 0 &&
      p._lastMoveDir !== 0 &&
      moveDir !== p._lastMoveDir
    ) {
      this.emitDust('turn', moveDir);
    }
    if (moveDir !== 0) {
      p._lastMoveDir = moveDir;
    }
    p._wasGrounded = groundedNow;

    if (p.squashScaleX !== 1 || p.squashScaleY !== 1) {
      const nextSquash = stepSquashStretch(
        p.squashScaleX,
        p.squashScaleY,
        deltaMs
      );
      p.squashScaleX = nextSquash.scaleX;
      p.squashScaleY = nextSquash.scaleY;
      p._applyVisualScale();
    }

    if (groundedNow) {
      p.coyoteTimerMs = jumpCfg.COYOTE_TIME_MS;
      p.jumpCutEligible = false;
      p.airJumpsRemaining = Math.max(0, (jumpCfg.MAX_JUMPS ?? 2) - 1);
      this.resetAirDash();
      p.dashJumpMomentumVx = 0;
    } else if (p.coyoteTimerMs > 0) {
      p.coyoteTimerMs = Math.max(0, p.coyoteTimerMs - deltaMs);
    }

    if (p.jumpBufferTimerMs > 0) {
      p.jumpBufferTimerMs = Math.max(0, p.jumpBufferTimerMs - deltaMs);
    }

    if (p.dropThroughTimerMs > 0) {
      p.dropThroughTimerMs = Math.max(0, p.dropThroughTimerMs - deltaMs);
    }
    if (p.airAttackStallTimerMs > 0) {
      p.airAttackStallTimerMs = Math.max(0, p.airAttackStallTimerMs - deltaMs);
      if (!p.isGrounded() && p.body) {
        const maxFall = jumpCfg.AIR_ATTACK_MAX_FALL_VY ?? 60;
        if (p.body.velocity.y > maxFall) {
          p.body?.setVelocityY?.(maxFall);
        }
      }
    }

    if (p.isDead()) {
      p.body.setVelocityX(0);
      this.updateAsymmetricGravity(false);
      this.syncVisualToBody();
      return;
    }

    if (p.grabbed) {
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
      this.syncVisualToBody();
      return;
    }

    if (p.knockdownTimerMs > 0) {
      p.knockdownTimerMs = Math.max(0, p.knockdownTimerMs - deltaMs);
      p.body.setVelocityX(0);
      this.updateAsymmetricGravity(false);
      this.syncVisualToBody();
      return;
    }

    if (p.hurtKnockbackTimerMs > 0) {
      p.hurtKnockbackTimerMs = Math.max(0, p.hurtKnockbackTimerMs - deltaMs);
      p.body.setVelocityX(p.hurtKnockbackVx);
    } else {
      this.applyInput(intent, deltaMs);
    }

    this.updateAsymmetricGravity(
      Boolean(intent?.down || (intent?.vertical ?? 0) > 0)
    );

    const movingHorizontally =
      Math.abs(p.body?.velocity?.x ?? 0) > 10 && p.isGrounded();
    let nextLocomotionPose = 'idle';
    if (movingHorizontally) {
      p.walkAnimTimerMs += deltaMs;
      const step = Math.floor(p.walkAnimTimerMs / 130) % 2;
      nextLocomotionPose = step === 0 ? 'walk_1' : 'walk_2';
    } else {
      p.walkAnimTimerMs = 0;
    }

    if (nextLocomotionPose !== p.locomotionPose) {
      p.locomotionPose = nextLocomotionPose;
    }

    p._redrawVisual();
    if (p.powerMode) {
      p._applyVisualScale();
      p._drawPowerFx();
    }
    this.syncVisualToBody();
  }
}
