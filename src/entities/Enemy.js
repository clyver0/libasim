import { CombatSystem } from '../combat/CombatSystem.js';
import { Hitbox } from '../combat/Hitbox.js';
import { ENEMY_CONFIG } from '../constants/enemies.js';
import { canUseSpritesheet } from '../systems/SpriteAnimationSystem.js';
import { EnemyState } from './EnemyState.js';
import { EnemyRenderer } from './renderers/EnemyRenderer.js';

/**
 * Entidade de inimigo comum.
 * Separa estado (`this.state`), corpo físico Arcade (`this.collider` / `this.body`)
 * e representação visual (`this.visual` + `this.hpBar`).
 */
export class Enemy {
  constructor(
    scene,
    x,
    y,
    enemyData,
    { id = null, onDefeated = null, onFireProjectile = null } = {}
  ) {
    this.scene = scene;
    this.state = new EnemyState(enemyData, {
      id,
      scaledStats: enemyData?.scaledStats ?? null,
    });
    this.id = this.state.id;
    this.onDefeated = onDefeated;
    this.onFireProjectile = onFireProjectile;
    this.pendingProjectile = null;
    this.lastHitAbsorbedBySuperArmor = false;

    this.facing = -1;
    this.animTimeMs = Math.random() * 600;
    this.hurtTimerMs = 0;
    this.trappedTimerMs = 0;
    this.hitShakeTimerMs = 0;
    this.flashTimerMs = 0;
    this.attackTimerMs = 0;
    this.attackCooldownMs = 0;
    this.dropThroughTimerMs = 0;
    this.consecutiveHits = 0;
    this.consecutiveHitWindowMs = 0;
    this.revengeArmorTimerMs = 0;
    this.invulnerableTimerMs = 0;
    this.attackInstanceId = 0;
    this.hitTargetIds = new Set();
    this.currentHitboxBounds = null;
    this.destroyed = false;
    this.moveSpeedMultiplier = 1;
    this.koPhase = null;
    this.koTimerMs = 0;
    this.koAlpha = 1;
    this.koDirection = 1;
    this.koRotation = 0;

    // Estado interno por inimigo para IA sem alocações por frame
    this.aiMemory = {
      decisionTimerMs: 0,
      jumpCooldownMs: 0,
      leapCooldownMs: 0,
      hesitationTimerMs: 0,
      facingLockTimerMs: 0,
      flankSwitchCooldownMs: 0,
      targetLockTimerMs: 0,
      dropCooldownMs: 0,
      lockedTargetId: null,
      horizontalLocked: false,
      role: 'attacker',
      flankSide: 0,
      stuckTimerMs: 0,
      lastCheckX: x,
      unstickTimerMs: 0,
      unstickDir: 0,
      cachedFromId: null,
      cachedTargetId: null,
      cachedNextStep: null,
      dropSurfaceId: null,
      dropTargetX: 0,
      jumpTarget: null,
      jumpFromTop: 0,
    };

    // Corpo físico dedicado
    this.collider = scene.add.rectangle(
      x,
      y,
      this.state.bodyWidth,
      this.state.bodyHeight,
      0xffffff,
      0
    );
    scene.physics.add.existing(this.collider);

    this.body = this.collider.body;
    this.collider.entityRef = this;
    this.body.setCollideWorldBounds(true);
    this.body.setSize(this.state.bodyWidth, this.state.bodyHeight);

    // Visual desacoplado da física (com escala própria por arquétipo de inimigo)
    this.spritesheetConfig = enemyData?.spritesheet ?? null;
    this.useSpritesheet = canUseSpritesheet(scene, this.spritesheetConfig);
    this._activeSpriteAnim = null;
    this.spriteUnderlay = null;

    const presetScale = this.state.visualPreset?.scale ?? 1;
    if (this.useSpritesheet) {
      this.spriteUnderlay =
        typeof scene?.add?.graphics === 'function'
          ? scene.add.graphics({ x, y })
          : null;
      this.spriteUnderlay?.setDepth?.(8);
      this.visual = scene.add.sprite(x, y, this.spritesheetConfig.key, 0);
      this.visual.setOrigin?.(
        this.spritesheetConfig.originX ?? 0.5,
        this.spritesheetConfig.originY ?? 1
      );
      const baseScale = this.spritesheetConfig.baseScale ?? 1;
      const sx = (this.state.visualPreset?.scaleX ?? presetScale) * baseScale;
      const sy = (this.state.visualPreset?.scaleY ?? presetScale) * baseScale;
      this.visual.setScale?.(sx, sy);
      this.isDuo = false;
      this.visualPartner = null;
    } else {
      this.visual = scene.add.graphics({ x, y });
      this.isDuo = Boolean(this.state.visualPreset?.isDuo || this.state.aiProfile?.isDuo);
      this.visualPartner = this.isDuo ? scene.add.graphics({ x, y }) : null;
      if (presetScale !== 1) {
        this.visual.setScale?.(presetScale);
        this.visualPartner?.setScale?.(presetScale);
      }
    }
    this.hpBar = scene.add.graphics({ x, y });
    this.nameLabel = scene?.add?.text
      ? scene.add
          .text(x, y - this.state.bodyHeight / 2 - 16, this.state.name, {
            fontFamily: 'sans-serif',
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#f8fafc',
            stroke: '#020617',
            strokeThickness: 3.5,
            align: 'center',
          })
          .setOrigin?.(0.5, 1)
          ?.setDepth?.(52) ?? null
      : null;
    this._lastVisualKey = '';
    this._lastHpKey = '';
    this._redrawVisual();
    this._redrawHpBar();
    this.syncVisualToBody();

    this._onPostUpdate = () => this.syncVisualToBody();
    if (scene?.events?.on) {
      scene.events.on('postupdate', this._onPostUpdate);
    }
  }

  get stats() {
    return this.state.stats;
  }

  isDead() {
    return this.state.isDead();
  }

  isGrounded() {
    return Boolean(this.body?.blocked?.down || this.body?.touching?.down);
  }

  isDroppingThrough() {
    return this.dropThroughTimerMs > 0;
  }

  triggerDropThrough(
    durationMs = ENEMY_CONFIG.AI.DROP_THROUGH_DURATION_MS ?? 240
  ) {
    if (this.isDead() || this.isTrapped() || !this.isGrounded()) {
      return false;
    }
    this.dropThroughTimerMs = Math.max(this.dropThroughTimerMs, durationMs);
    if (this.body) {
      this.body.y += 2;
      this.body.setVelocityY?.(Math.max(this.body.velocity?.y ?? 0, 60));
    }
    return true;
  }

  getCombatOrigin() {
    return {
      x: this.body.x + this.body.halfWidth,
      y: this.body.y + this.body.halfHeight,
    };
  }

  getHurtbox() {
    return {
      x: this.body.x,
      y: this.body.y,
      width: this.body.width,
      height: this.body.height,
    };
  }

  _getRenderer() {
    if (!this.renderer) {
      this.renderer = new EnemyRenderer(this);
    }
    return this.renderer;
  }

  _getPoseAndColor() {
    return this._getRenderer().getPoseAndColor();
  }

  _updateSpriteVisual() {
    this._getRenderer().updateSpriteVisual();
  }

  _redrawVisual() {
    this._getRenderer().redrawVisual();
  }

  _redrawHpBar() {
    this._getRenderer().redrawHpBar();
  }

  isTrapped() {
    return !this.isDead() && this.trappedTimerMs > 0;
  }

  trap(durationMs = 3000) {
    if (this.isDead() || !(durationMs > 0)) return false;
    this.trappedTimerMs = Math.max(this.trappedTimerMs, durationMs);
    this.currentHitboxBounds = null;
    this.attackTimerMs = 0;
    this.body?.setVelocityX?.(0);
    if (this.state.behaviorState !== ENEMY_CONFIG.STATES.DEAD) {
      this.state.setBehaviorState(ENEMY_CONFIG.STATES.IDLE);
    }
    this._redrawVisual();
    return true;
  }

  moveHorizontal(moveDir, explicitFacing = null) {
    if (this.isDead() || this.isTrapped()) return;
    const velocityX =
      moveDir * this.state.moveSpeed * this.moveSpeedMultiplier;
    this.body.setVelocityX(velocityX);

    if (Math.abs(moveDir) > 0.1) {
      this.facing = moveDir >= 0 ? 1 : -1;
    } else if (explicitFacing === 1 || explicitFacing === -1) {
      this.facing = explicitFacing;
    }
  }

  setMoveSpeedMultiplier(multiplier = 1) {
    this.moveSpeedMultiplier = Number.isFinite(multiplier)
      ? multiplier
      : 1;
  }

  jump() {
    if (this.isDead() || this.isTrapped() || !this.isGrounded()) {
      return false;
    }
    this.body.setVelocityY(this.state.jumpVelocity);
    return true;
  }

  startAttack(facing) {
    if (this.isDead() || this.isTrapped()) return false;
    this.facing = facing ?? this.facing;
    this.state.setBehaviorState(ENEMY_CONFIG.STATES.WINDUP);
    this.attackTimerMs = this.state.attack.windupMs;
    this.currentHitboxBounds = null;
    this.body.setVelocityX(0);
    return true;
  }

  _spawnHitFeedbackText(hitInfo) {
    if (!this.scene?.add?.text || !hitInfo?.attack) return;

    const origin = this.getCombatOrigin();
    const isCombo = Boolean(hitInfo.attack.isCombo);
    const label = isCombo
      ? `COMBO! ${hitInfo.attack.name}\n-${hitInfo.damage}`
      : `${hitInfo.attack.name}\n-${hitInfo.damage}`;

    const text = this.scene.add
      .text(origin.x, origin.y - 34, label, {
        fontFamily: 'sans-serif',
        fontSize: isCombo ? '15px' : '12px',
        fontStyle: isCombo ? 'bold' : 'normal',
        color: isCombo ? '#facc15' : '#f8fafc',
        stroke: '#0f172a',
        strokeThickness: 3,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(55);

    if (this.scene.tweens?.add) {
      this.scene.tweens.add({
        targets: text,
        y: text.y - 28,
        alpha: 0,
        duration: 700,
        onComplete: () => text.destroy(),
      });
    } else {
      text.destroy();
    }
  }

  isInvulnerable() {
    return !this.isDead() && this.invulnerableTimerMs > 0;
  }

  hasActiveSuperArmor() {
    if (this.isDead()) return false;
    if (this.revengeArmorTimerMs > 0) return true;
    if (!this.state.superArmor) return false;
    const behavior = this.state.behaviorState;
    return (
      behavior === ENEMY_CONFIG.STATES.WINDUP ||
      behavior === ENEMY_CONFIG.STATES.ATTACKING
    );
  }

  breaksSuperArmor(hitInfo) {
    const attack = hitInfo?.attack;
    if (!attack) return false;
    return Boolean(
      attack.isCombo ||
        attack.type === 'HEAVY' ||
        attack.breaksSuperArmor
    );
  }

  consumePendingProjectile() {
    const proj = this.pendingProjectile;
    this.pendingProjectile = null;
    return proj;
  }

  onHit(hitInfo) {
    if (this.isDead() || !hitInfo || this.isInvulnerable()) return;

    const revengeArmorActive = this.revengeArmorTimerMs > 0;
    const superArmorActive = this.hasActiveSuperArmor();
    const armorBroken = !revengeArmorActive && this.breaksSuperArmor(hitInfo);

    const applied = this.state.applyDamage(hitInfo.damage);
    this.flashTimerMs = 110;
    this._redrawHpBar();
    this._spawnHitFeedbackText({ ...hitInfo, damage: applied || hitInfo.damage });

    if (this.state.isDead()) {
      this.currentHitboxBounds = null;
      this.lastHitAbsorbedBySuperArmor = false;
      if (!this.koPhase) {
        const koCfg = ENEMY_CONFIG.KO ?? {};
        this.koPhase = 'airborne';
        this.koDirection = hitInfo.direction ?? 1;
        this.koTimerMs = 0;
        this.koAlpha = 1;
        this.koRotation = 0;
        const launchVx = Math.max(
          koCfg.LAUNCH_VX_MIN ?? 320,
          (hitInfo.knockback ?? 0) * (koCfg.LAUNCH_VX_SCALE ?? 10)
        );
        const launchVy = Math.min(
          koCfg.LAUNCH_VY ?? -380,
          hitInfo.attack?.knockbackY ?? (koCfg.LAUNCH_VY ?? -380)
        );
        this.body?.setVelocityX?.(this.koDirection * launchVx);
        this.body?.setVelocityY?.(launchVy);
        this.hpBar?.setVisible?.(false);
        this.nameLabel?.setVisible?.(false);
        this._redrawVisual();
      }
      if (!this.state.defeatedHandled) {
        this.state.defeatedHandled = true;
        if (typeof this.onDefeated === 'function') {
          this.onDefeated(this, hitInfo);
        }
      }
      return;
    }

    // Anti-stunlock (Revenge Armor): após N golpes consecutivos na janela, ativa Super Armor temporária
    const antiStunlock = ENEMY_CONFIG.ANTI_STUNLOCK;
    if (!revengeArmorActive && antiStunlock?.MAX_CONSECUTIVE_HITS > 0) {
      this.consecutiveHits += 1;
      this.consecutiveHitWindowMs = antiStunlock.COMBO_WINDOW_MS ?? 1200;
      if (this.consecutiveHits >= antiStunlock.MAX_CONSECUTIVE_HITS) {
        this.consecutiveHits = 0;
        this.consecutiveHitWindowMs = 0;
        this.revengeArmorTimerMs = antiStunlock.SUPER_ARMOR_DURATION_MS ?? 850;
        this.invulnerableTimerMs = antiStunlock.ESCAPE_INVULN_MS ?? 380;
        this.lastHitAbsorbedBySuperArmor = true;
        this.hurtTimerMs = 0;
        this.attackCooldownMs = 0;
        this.currentHitboxBounds = null;

        let escapeDir = hitInfo.direction
          ? Math.sign(hitInfo.direction)
          : -(this.facing || 1);
        if (
          (escapeDir > 0 && this.body?.blocked?.right) ||
          (escapeDir < 0 && this.body?.blocked?.left)
        ) {
          escapeDir = -escapeDir;
        }
        const escapeVx = antiStunlock.ESCAPE_DASH_VX ?? 340;
        const escapeVy = antiStunlock.ESCAPE_JUMP_VY ?? -260;
        this.body?.setVelocityX?.(escapeDir * escapeVx);
        this.body?.setVelocityY?.(escapeVy);
        this.state.setBehaviorState(ENEMY_CONFIG.STATES.FALLING);

        this.hitShakeTimerMs = Math.round(
          (ENEMY_CONFIG.HIT_SHAKE_DURATION_MS ?? 110) * 0.5
        );
        this._redrawVisual();
        return;
      }
    }

    // Super Armor (Tank em WINDUP/ATTACKING ou Revenge Armor ativa): causa dano mas não interrompe nem aplica HURT
    if (superArmorActive && !armorBroken) {
      this.lastHitAbsorbedBySuperArmor = true;
      this.hitShakeTimerMs = Math.round(
        (ENEMY_CONFIG.HIT_SHAKE_DURATION_MS ?? 110) * 0.5
      );
      this._redrawVisual();
      return;
    }

    this.lastHitAbsorbedBySuperArmor = false;
    this.currentHitboxBounds = null;
    this.state.setBehaviorState(ENEMY_CONFIG.STATES.HURT);
    this.hurtTimerMs =
      hitInfo.attack?.hitstunMs ?? ENEMY_CONFIG.HURT_DURATION_MS;
    this.hitShakeTimerMs = ENEMY_CONFIG.HIT_SHAKE_DURATION_MS ?? 110;
    const dir = hitInfo.direction ?? 1;
    const knockbackSpeed =
      (hitInfo.knockback ?? 0) * ENEMY_CONFIG.KNOCKBACK_VELOCITY_SCALE;
    this.body.setVelocityX(dir * knockbackSpeed);

    const knockbackY = hitInfo.attack?.knockbackY ?? 0;
    if (knockbackY < 0) {
      this.body.setVelocityY?.(knockbackY);
    } else if (!this.isGrounded()) {
      const currentVy = this.body?.velocity?.y ?? 0;
      const liftVy = ENEMY_CONFIG.AIR_JUGGLE_LIFT_VY ?? -220;
      this.body.setVelocityY?.(Math.min(currentVy, liftVy));
    }
  }

  stopCombat() {
    this.currentHitboxBounds = null;
    this.attackTimerMs = 0;
    this.hitTargetIds.clear();
    this.body?.setVelocityX?.(0);

    const behavior = this.state.behaviorState;
    if (
      !this.isDead() &&
      (behavior === ENEMY_CONFIG.STATES.WINDUP ||
        behavior === ENEMY_CONFIG.STATES.ATTACKING ||
        behavior === ENEMY_CONFIG.STATES.RECOVERING)
    ) {
      this.state.setBehaviorState(
        this.isGrounded()
          ? ENEMY_CONFIG.STATES.CHASING
          : ENEMY_CONFIG.STATES.FALLING
      );
      this._redrawVisual();
    }
  }

  isReadyForCleanup() {
    if (this.destroyed) return true;
    if (!this.isDead()) return false;
    return !this.koPhase || this.koPhase === 'done';
  }

  updateKO(deltaMs) {
    if (this.destroyed || !this.isDead() || !this.koPhase || this.koPhase === 'done') {
      return;
    }
    const koCfg = ENEMY_CONFIG.KO ?? {};
    const dt = Math.max(0, deltaMs) / 1000;
    const targetLyingRot = this.koDirection * (Math.PI / 2);

    if (this.koPhase === 'airborne') {
      const spinStep = (koCfg.FALL_SPIN_SPEED ?? 7.5) * dt * this.koDirection;
      const nextRot = this.koRotation + spinStep;
      this.koRotation =
        this.koDirection > 0
          ? Math.min(targetLyingRot, nextRot)
          : Math.max(targetLyingRot, nextRot);
      this.visual?.setRotation?.(this.koRotation);
      this.visualPartner?.setRotation?.(this.koRotation);

      if (this.isGrounded() && (this.body?.velocity?.y ?? 0) >= 0) {
        this.koPhase = 'grounded';
        this.koTimerMs = koCfg.GROUND_STAY_MS ?? 650;
        this.koRotation = targetLyingRot;
        this.visual?.setRotation?.(this.koRotation);
        this.visualPartner?.setRotation?.(this.koRotation);
      }
      return;
    }

    if (this.koPhase === 'grounded') {
      const friction = koCfg.GROUND_FRICTION_PER_SEC ?? 10;
      const currentVx = this.body?.velocity?.x ?? 0;
      const decayedVx = currentVx * Math.exp(-friction * dt);
      this.body?.setVelocityX?.(Math.abs(decayedVx) < 4 ? 0 : decayedVx);

      this.koTimerMs = Math.max(0, this.koTimerMs - deltaMs);
      if (this.koTimerMs <= 0) {
        this.koPhase = 'fading';
        this.koTimerMs = koCfg.FADE_OUT_MS ?? 450;
        this.body?.setVelocityX?.(0);
      }
      return;
    }

    if (this.koPhase === 'fading') {
      const fadeDuration = koCfg.FADE_OUT_MS ?? 450;
      this.koTimerMs = Math.max(0, this.koTimerMs - deltaMs);
      this.koAlpha = fadeDuration > 0 ? this.koTimerMs / fadeDuration : 0;
      this.visual?.setAlpha?.(this.koAlpha);
      this.visualPartner?.setAlpha?.(this.koAlpha);
      if (this.koTimerMs <= 0) {
        this.koAlpha = 0;
        this.koPhase = 'done';
      }
    }
  }

  update(deltaMs, aiIntent, player, combatTargets = null) {
    if (this.destroyed) return;
    if (this.isDead()) {
      this.updateKO(deltaMs);
      return;
    }
    this.animTimeMs += deltaMs;

    if (player?.isDead?.()) {
      this.stopCombat();
      return;
    }

    if (this.flashTimerMs > 0) {
      this.flashTimerMs = Math.max(0, this.flashTimerMs - deltaMs);
    }

    if (this.hitShakeTimerMs > 0) {
      this.hitShakeTimerMs = Math.max(0, this.hitShakeTimerMs - deltaMs);
      if (this.visual && this.body) {
        const amp = ENEMY_CONFIG.HIT_SHAKE_AMPLITUDE_PX ?? 4;
        const offsetX =
          this.hitShakeTimerMs > 0
            ? Math.sin(this.animTimeMs * 0.18) * amp
            : 0;
        this.visual.x = this.body.x + this.body.halfWidth + offsetX;
      }
    }

    if (this.attackCooldownMs > 0) {
      this.attackCooldownMs = Math.max(0, this.attackCooldownMs - deltaMs);
    }

    if (this.dropThroughTimerMs > 0) {
      this.dropThroughTimerMs = Math.max(0, this.dropThroughTimerMs - deltaMs);
    }

    if (this.revengeArmorTimerMs > 0) {
      this.revengeArmorTimerMs = Math.max(0, this.revengeArmorTimerMs - deltaMs);
    }

    if (this.invulnerableTimerMs > 0) {
      this.invulnerableTimerMs = Math.max(0, this.invulnerableTimerMs - deltaMs);
      this.visual?.setAlpha?.(this.invulnerableTimerMs > 0 ? 0.55 : 1);
      this.visualPartner?.setAlpha?.(this.invulnerableTimerMs > 0 ? 0.55 : 1);
    }

    if (this.consecutiveHitWindowMs > 0) {
      this.consecutiveHitWindowMs = Math.max(
        0,
        this.consecutiveHitWindowMs - deltaMs
      );
      if (this.consecutiveHitWindowMs <= 0) {
        this.consecutiveHits = 0;
      }
    }

    if (this.trappedTimerMs > 0) {
      this.trappedTimerMs = Math.max(0, this.trappedTimerMs - deltaMs);
      this.currentHitboxBounds = null;
      this.body?.setVelocityX?.(0);
      this._redrawVisual();
      return;
    }

    const behavior = this.state.behaviorState;

    if (behavior === ENEMY_CONFIG.STATES.HURT) {
      this.hurtTimerMs -= deltaMs;
      const friction = ENEMY_CONFIG.HURT_FRICTION_PER_SEC ?? 9;
      const currentVx = this.body?.velocity?.x ?? 0;
      const decayedVx = currentVx * Math.exp(-friction * (Math.max(0, deltaMs) / 1000));
      this.body?.setVelocityX?.(Math.abs(decayedVx) < 4 ? 0 : decayedVx);
      if (this.hurtTimerMs <= 0) {
        this.state.setBehaviorState(
          this.isGrounded()
            ? ENEMY_CONFIG.STATES.CHASING
            : ENEMY_CONFIG.STATES.FALLING
        );
      }
      this._redrawVisual();
      return;
    }

    if (behavior === ENEMY_CONFIG.STATES.WINDUP) {
      this.body.setVelocityX(0);
      this.attackTimerMs -= deltaMs;
      if (this.attackTimerMs <= 0) {
        this.state.setBehaviorState(ENEMY_CONFIG.STATES.ATTACKING);
        this.attackTimerMs = this.state.attack.activeMs;
        this.attackInstanceId += 1;
        this.hitTargetIds.clear();

        if (this.state.attack.isRanged) {
          const origin = this.getCombatOrigin();
          const rangedCfg = this.state.aiProfile?.rangedConfig ?? {};
          const projectileSpec = {
            ownerId: this.id,
            x: origin.x + this.facing * (this.state.bodyWidth / 2 + 8),
            y: origin.y - 6,
            direction: this.facing,
            speed:
              rangedCfg.projectileSpeed ??
              ENEMY_CONFIG.PROJECTILE.DEFAULT_SPEED,
            radius:
              rangedCfg.projectileRadius ??
              ENEMY_CONFIG.PROJECTILE.DEFAULT_RADIUS,
            damage: Math.max(
              1,
              Math.round(
                (this.state.attack.baseDamage ?? 10) +
                  (this.state.strength ?? 0) * 0.35
              )
            ),
            knockback: this.state.attack.knockback ?? 18,
            maxRange:
              rangedCfg.maxRange ?? ENEMY_CONFIG.PROJECTILE.DEFAULT_MAX_RANGE,
            color: this.state.color ?? ENEMY_CONFIG.PROJECTILE.DEFAULT_COLOR,
            attack: this.state.attack,
          };
          this.pendingProjectile = projectileSpec;
          this.onFireProjectile?.(projectileSpec);
        }
      }
      this._redrawVisual();
      return;
    }

    if (behavior === ENEMY_CONFIG.STATES.ATTACKING) {
      const lungeMult = this.state.attack.lungeSpeedMultiplier ?? 0;
      if (lungeMult > 0) {
        this.body.setVelocityX(
          this.facing * this.state.moveSpeed * lungeMult * this.moveSpeedMultiplier
        );
      } else {
        this.body.setVelocityX(0);
      }

      if (!this.state.attack.isRanged) {
        this.currentHitboxBounds = Hitbox.getWorldBounds(
          this.getCombatOrigin(),
          this.state.attack.hitbox,
          this.facing
        );

        const activeTargets =
          Array.isArray(combatTargets) && combatTargets.length > 0
            ? combatTargets
            : player
              ? [player]
              : [];
        if (activeTargets.length > 0) {
          CombatSystem.resolveHits({
            attacker: this,
            attack: this.state.attack,
            hitboxBounds: this.currentHitboxBounds,
            targets: activeTargets,
            hitTargetIds: this.hitTargetIds,
            attackInstanceId: this.attackInstanceId,
          });
        }
      } else {
        this.currentHitboxBounds = null;
      }

      this.attackTimerMs -= deltaMs;
      if (this.attackTimerMs <= 0) {
        this.currentHitboxBounds = null;
        this.state.setBehaviorState(ENEMY_CONFIG.STATES.RECOVERING);
        this.attackTimerMs = this.state.attack.recoveryMs;
        this.attackCooldownMs =
          this.state.attack.isRanged &&
          this.state.aiProfile?.rangedConfig?.cooldownMs
            ? this.state.aiProfile.rangedConfig.cooldownMs
            : this.state.attack.recoveryMs;
      }
      this._redrawVisual();
      return;
    }

    if (behavior === ENEMY_CONFIG.STATES.RECOVERING) {
      this.body.setVelocityX(0);
      this.currentHitboxBounds = null;
      this.attackTimerMs -= deltaMs;
      if (this.attackTimerMs <= 0) {
        this.state.setBehaviorState(
          this.isGrounded()
            ? ENEMY_CONFIG.STATES.CHASING
            : ENEMY_CONFIG.STATES.FALLING
        );
      }
      this._redrawVisual();
      return;
    }

    // FALLING -> CHASING ao tocar superfície
    if (behavior === ENEMY_CONFIG.STATES.FALLING && this.isGrounded()) {
      this.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);
    }

    if (aiIntent && this.invulnerableTimerMs <= 0) {
      if (aiIntent.shouldAttack && this.attackCooldownMs <= 0) {
        this.startAttack(aiIntent.facing);
      } else {
        this.moveHorizontal(aiIntent.moveDir ?? 0, aiIntent.facing);
        if (aiIntent.dropThrough) {
          this.triggerDropThrough();
        } else if (aiIntent.jump) {
          this.jump();
        }
      }
    }

    this._redrawVisual();
  }

  syncVisualToBody() {
    if (this.destroyed || !this.body) return;
    const centerX = this.body.x + this.body.halfWidth;
    const centerY = this.body.y + this.body.halfHeight;
    let koOffsetY = 0;
    if (this.koPhase && this.koRotation) {
      const lieProgress = Math.min(1, Math.abs(this.koRotation) / (Math.PI / 2));
      koOffsetY = Math.max(0, this.body.halfHeight - 6) * lieProgress;
    }
    if (this.useSpritesheet) {
      const footY = this.body.y + this.body.height;
      this.visual?.setPosition(
        centerX,
        footY + koOffsetY - (this._walkBobY ?? 0)
      );
      this.spriteUnderlay?.setPosition?.(centerX, footY);
    } else if (this.isDuo && this.visualPartner) {
      this.visual?.setPosition(centerX - 11, centerY + koOffsetY);
      this.visualPartner?.setPosition(centerX + 11, centerY + koOffsetY);
    } else {
      this.visual?.setPosition(centerX, centerY + koOffsetY);
    }
    this.hpBar?.setPosition(centerX, centerY);
    this.nameLabel?.setPosition?.(
      centerX,
      centerY - this.state.bodyHeight / 2 - 16
    );
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.scene?.events?.off && this._onPostUpdate) {
      this.scene.events.off('postupdate', this._onPostUpdate);
    }
    this.spriteUnderlay?.destroy();
    this.spriteUnderlay = null;
    this.visual?.destroy();
    this.visualPartner?.destroy?.();
    this.hpBar?.destroy();
    this.nameLabel?.destroy?.();
    this.collider?.destroy();
  }
}
