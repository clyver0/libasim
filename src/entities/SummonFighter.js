import { SOUND_KEYS } from '../audio/SoundBank.js';
import { DamageCalculator } from '../combat/DamageCalculator.js';
import { Hitbox } from '../combat/Hitbox.js';
import { ENEMY_CONFIG } from '../constants/enemies.js';
import { PHYSICS } from '../constants/physics.js';
import { ATTACK_TYPES, BASIC_ATTACKS, COMBOS } from '../data/attacks.js';
import { CharacterAppearanceSystem } from '../systems/CharacterAppearanceSystem.js';
import {
  getLayoutWorldBounds,
  isDirectionBlocked,
  planPlatformNavigation,
  resolveHorizontalHysteresis,
} from '../systems/PlatformNavigation.js';
import { canUseSpritesheet } from '../systems/SpriteAnimationSystem.js';
import { resolveFighterAnimName } from '../systems/SpriteAnimationSystem.js';
import {
  applySpriteFlashOrTint,
  applyWalkLocomotionPolish,
  drawGroundShadow,
  extractAnimName,
  playFighterSpriteAnim,
} from './renderers/HumanoidSpriteHelper.js';

/**
 * Aliado/clone de combate invocado por habilidades de personagem (ex.: Piri e o Parque,
 * União PiMary, Chamar Perna).
 *
 * - Herda atributos exatos do dono multiplicados por `statRatio` (0.5, 1.0, 1.25).
 * - Vive indefinidamente até o HP chegar a 0 (ou ser absorvido/explodido pelo Super do Piri).
 * - Pode sofrer dano real de inimigos, projéteis e chefes.
 * - Pula sobre buracos e acompanha a câmera do jogador sem ficar preso.
 */
export class SummonFighter {
  constructor(
    scene,
    x,
    y,
    {
      id,
      owner = null,
      kind = 'piri_clone',
      name = 'Clone',
      statRatio = 0.5,
      combatMode = 'basic_only',
      color = 0x10b981,
      tintColor = null,
      bodyScale = null,
      spritesheet = null,
      visualTypes = ['boxing_gloves'],
      formationOffsetX = 48,
      onDeath = null,
    } = {}
  ) {
    this.scene = scene;
    this.id = id;
    this.owner = owner;
    this.kind = kind;
    this.name = name;
    this.statRatio = Math.max(0.1, Number(statRatio) || 0.5);
    this.combatMode = combatMode;
    this.color = color;
    this.tintColor = tintColor;
    this.formationOffsetX = formationOffsetX;
    this.onDeath = onDeath;

    const ownerStats = owner?.state?.effectiveStats ?? {
      maxHp: 100,
      strength: 10,
      drinkResistance: 1,
    };
    const ownerMods = owner?.state?.gameplayModifiers ?? {
      moveSpeedMultiplier: 1,
      bodyScale: 1,
      attackSpeedMultiplier: 1,
    };
    const inheritedMaxHp = Math.max(
      1,
      Math.round(ownerStats.maxHp * this.statRatio)
    );
    const inheritedStrength = Math.max(
      1,
      Math.round(ownerStats.strength * this.statRatio * 100) / 100
    );
    const inheritedMoveSpeed = Math.max(
      70,
      Math.round(
        (PHYSICS.PLAYER_MOVE_SPEED *
          (ownerMods.moveSpeedMultiplier ?? 1) *
          Math.max(0.9, Math.min(1.4, 0.9 + this.statRatio * 0.28))) /
          2
      )
    );

    this.maxHp = inheritedMaxHp;
    this.currentHp = inheritedMaxHp;
    this.strength = inheritedStrength;
    this.moveSpeed = inheritedMoveSpeed;
    this.attackSpeedMultiplier = Math.max(
      0.425,
      ((ownerMods.attackSpeedMultiplier ?? 1) *
        Math.min(1.4, 0.9 + this.statRatio * 0.18)) /
        2
    );
    this.bodyScale =
      bodyScale ??
      Math.max(
        0.75,
        (ownerMods.bodyScale ?? 1) * (kind === 'piri_clone' ? 0.92 : 1)
      );
    this.visualTypes = visualTypes;

    this.facing = owner?.facing ?? 1;
    this.dead = false;
    this.destroyed = false;
    this.boarded = false;
    this.animTimeMs = Math.random() * 400;
    this.flashTimerMs = 0;
    this.hurtTimerMs = 0;
    this.pitRecoveryTimerMs = 0;
    this.pitContactLocked = false;
    this.attackCooldownMs = 220;
    this.attackAnimTimerMs = 0;
    this.attackPose = 'idle';
    this.activeAttack = null;
    this.currentHitboxBounds = null;
    this.jumpCooldownMs = 0;
    this.dropThroughTimerMs = 0;
    this.comboCounter = 0;
    this.navMemory = {
      decisionTimerMs: 0,
      jumpCooldownMs: 0,
      facingLockTimerMs: 0,
      dropCooldownMs: 0,
      targetLockTimerMs: 0,
      lockedTargetId: null,
      horizontalLocked: false,
      cachedFromId: null,
      cachedTargetId: null,
      cachedNextStep: null,
      dropSurfaceId: null,
      dropTargetX: 0,
      jumpTarget: null,
      jumpFromTop: 0,
    };

    const w = Math.max(20, Math.round(PHYSICS.PLAYER_BODY_WIDTH * this.bodyScale));
    const h = Math.max(
      32,
      Math.round(PHYSICS.PLAYER_BODY_HEIGHT * this.bodyScale)
    );
    this.collider = scene.add.rectangle(x, y, w, h, 0xffffff, 0);
    scene.physics.add.existing(this.collider);
    this.body = this.collider.body;
    this.body.setCollideWorldBounds?.(true);
    this.body.setSize(w, h);

    this.spritesheetConfig = spritesheet ?? null;
    this.useSpritesheet = canUseSpritesheet(scene, this.spritesheetConfig);
    this._activeSpriteAnim = null;
    this.spriteUnderlay = null;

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
      const s = this.bodyScale * (this.spritesheetConfig.baseScale ?? 0.6);
      this.visual.setScale?.(s);
      this.visual.setDepth?.(10);
      if (kind === 'piri_clone') {
        this.visual.setAlpha?.(0.86);
      }
    } else {
      this.visual = scene.add.graphics({ x, y });
      this.visual.setScale?.(this.bodyScale);
      this.visual.setDepth?.(10);
    }

    this.hpBar =
      typeof scene?.add?.graphics === 'function'
        ? scene.add.graphics({ x, y })
        : null;
    this.hpBar?.setDepth?.(15);

    this.nameLabel =
      name && typeof scene?.add?.text === 'function'
        ? scene.add
            .text(x, y - h / 2 - 14, name, {
              fontFamily: 'sans-serif',
              fontSize: '11px',
              fontStyle: 'bold',
              color:
                kind === 'mary' || kind === 'mari'
                  ? '#fbcfe8'
                  : kind === 'roger'
                    ? '#93c5fd'
                    : kind === 'kiki'
                      ? '#fde68a'
                      : kind === 'tonegi'
                        ? '#fca5a5'
                        : kind === 'perna'
                          ? '#a7f3d0'
                          : '#e2e8f0',
              stroke: '#020617',
              strokeThickness: 3,
            })
            .setOrigin?.(0.5, 1)
            ?.setDepth?.(16) ?? null
        : null;

    this._redrawVisual();
    this._redrawHpBar();
    this.syncVisualToBody();

    this._onPostUpdate = () => this.syncVisualToBody();
    scene?.events?.on?.('postupdate', this._onPostUpdate);
  }

  get state() {
    return {
      effectiveStats: {
        maxHp: this.maxHp,
        strength: this.strength,
        drinkResistance: 1,
      },
      getCombatStats: () => ({
        maxHp: this.maxHp,
        strength: this.strength,
        damageMultiplier: 1,
        lightDamageMultiplier: 1,
        comboDamageMultiplier: 1,
      }),
    };
  }

  isDead() {
    return this.dead || this.currentHp <= 0;
  }

  isInvulnerable() {
    return this.boarded;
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
    if (this.dead || this.destroyed || this.boarded || !this.isGrounded()) {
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

  setBoarded(boarded) {
    this.boarded = Boolean(boarded);
    this.currentHitboxBounds = null;
    this.visual?.setVisible?.(!this.boarded);
    this.spriteUnderlay?.setVisible?.(!this.boarded);
    this.hpBar?.setVisible?.(!this.boarded);
    this.nameLabel?.setVisible?.(!this.boarded);
    if (this.boarded) {
      this.body?.setVelocityX?.(0);
      this.body?.setVelocityY?.(0);
      this.body?.setAllowGravity?.(false);
    } else {
      this.body?.setAllowGravity?.(true);
    }
  }

  selectNextAttack(rng = Math.random) {
    const basicPool = [
      BASIC_ATTACKS[ATTACK_TYPES.LIGHT],
      BASIC_ATTACKS[ATTACK_TYPES.HEAVY],
    ];
    const simpleCombos = COMBOS.filter((c) => c.tier === 'simple' && !c.isRanged);
    const comboPool = simpleCombos.length > 0 ? simpleCombos : basicPool;

    if (this.combatMode === 'combos_only') {
      const idx = this.comboCounter % comboPool.length;
      this.comboCounter += 1;
      return comboPool[idx];
    }

    if (this.combatMode === 'mixed_combos') {
      const useCombo = rng() < 0.35;
      if (useCombo) {
        const idx = this.comboCounter % comboPool.length;
        this.comboCounter += 1;
        return comboPool[idx];
      }
    }

    const idx = this.comboCounter % basicPool.length;
    this.comboCounter += 1;
    return basicPool[idx];
  }

  onHit(hitInfo) {
    if (this.dead || this.boarded || !hitInfo) return false;
    const dmg = Math.max(1, Math.round(hitInfo.damage ?? 1));
    this.currentHp = Math.max(0, this.currentHp - dmg);
    this.flashTimerMs = 140;
    this.hurtTimerMs = 180;
    this.currentHitboxBounds = null;
    const dir = hitInfo.direction ?? 1;
    this.body?.setVelocityX?.(
      dir * Math.min(280, Math.max(80, (hitInfo.knockback ?? 20) * 5))
    );
    this._redrawHpBar();
    this._redrawVisual();
    if (this.currentHp <= 0) {
      this.kill('hit');
    }
    return true;
  }

  kill(reason = 'hit') {
    if (this.dead) return;
    this.dead = true;
    this.currentHp = 0;
    this.currentHitboxBounds = null;
    this.onDeath?.(this, reason);
  }

  _hasHoleAhead(pos, dir, holes) {
    if (!Array.isArray(holes) || holes.length === 0) return false;
    const probeX = pos.x + dir * 28;
    return holes.some((h) => probeX >= h.left - 8 && probeX <= h.right + 8);
  }

  handlePitFall({ groundTopY = 500, safeLandingX = null } = {}) {
    if (this.dead || this.destroyed || this.boarded) {
      return { triggered: false, damaged: false, damageApplied: 0 };
    }

    const pitCfg = PHYSICS.PIT_HAZARD;
    const protectedFromDamage =
      this.pitContactLocked || this.pitRecoveryTimerMs > 0;

    this.pitContactLocked = true;

    let damageApplied = 0;
    let damaged = false;
    if (!protectedFromDamage) {
      this.pitRecoveryTimerMs = pitCfg.RECOVERY_PROTECTION_MS;
      this.flashTimerMs = 240;
      this.hurtTimerMs = 230;
      const beforeHp = this.currentHp;
      this.currentHp = Math.max(0, this.currentHp - pitCfg.DAMAGE);
      damageApplied = Math.max(0, beforeHp - this.currentHp);
      damaged = damageApplied > 0;
      this._redrawHpBar();
    }

    if (this.currentHp <= 0) {
      this.body?.setVelocityX?.(0);
      this.body?.setVelocityY?.(0);
      this._redrawVisual();
      this.kill('pit');
      return { triggered: true, damaged, damageApplied, fatal: true };
    }

    const bodyHeight = this.body?.height ?? 48;
    const halfWidth = this.body?.halfWidth ?? 14;
    if (this.body) {
      this.body.y = groundTopY - bodyHeight - 6;
    }
    const centerX = (this.body?.x ?? this.collider?.x ?? 0) + halfWidth;
    const desiredVx =
      typeof safeLandingX === 'number' && safeLandingX > centerX
        ? Math.min(
            430,
            Math.max(pitCfg.BOUNCE_FORWARD_VX, (safeLandingX - centerX) * 2.1)
          )
        : pitCfg.BOUNCE_FORWARD_VX;

    this.facing = 1;
    this.body?.setVelocityX?.(desiredVx);
    this.body?.setVelocityY?.(pitCfg.BOUNCE_VELOCITY_Y);
    this.syncVisualToBody();
    this._redrawVisual();

    return { triggered: true, damaged, damageApplied, fatal: false };
  }

  _tryRecoverFromOutOfBounds(pos, layout, cameraScrollX) {
    if (!this.owner || this.owner.isDead?.()) return;
    const groundY = layout?.ground
      ? layout.ground.y - layout.ground.height / 2
      : 500;
    const box = this.getHurtbox();
    const fellInPit =
      box.y + box.height >=
      groundY + PHYSICS.PIT_HAZARD.TRIGGER_DEPTH_BELOW_GROUND;

    if (fellInPit) {
      const centerX = box.x + box.width / 2;
      const safeLandingX =
        this.scene?.trackSystem?.findSafeGroundXAfter?.(centerX) ?? null;
      const pitResult = this.handlePitFall({
        groundTopY: groundY,
        safeLandingX,
      });
      if (pitResult.triggered) {
        if (pitResult.damaged) {
          this.scene?.audio?.play?.(SOUND_KEYS.PIT_BOUNCE);
        }
        this.scene?.effects?.pitBounce?.(
          this.getCombatOrigin(),
          pitResult.damaged
        );
      }
      return;
    }

    const tooFarBehind =
      typeof cameraScrollX === 'number' && pos.x < cameraScrollX - 240;
    if (!tooFarBehind) return;

    const ownerPos = this.owner.getCombatOrigin();
    const targetX = ownerPos.x + this.formationOffsetX * 0.5;
    const targetY = Math.min(ownerPos.y, groundY - (this.body?.height ?? 48));
    this.body.x = targetX - (this.body.halfWidth ?? 14);
    this.body.y = targetY - (this.body.halfHeight ?? 24);
    this.collider?.setPosition?.(targetX, targetY);
    this.body?.setVelocityX?.(0);
    this.body?.setVelocityY?.(-120);
    this.syncVisualToBody();
  }

  update(
    deltaMs,
    {
      targets = [],
      onDealDamage = null,
      rng = Math.random,
      layout = null,
      cameraScrollX = null,
    } = {}
  ) {
    if (this.dead || this.destroyed || this.boarded) return;

    this.animTimeMs += deltaMs;
    if (this.flashTimerMs > 0) {
      this.flashTimerMs = Math.max(0, this.flashTimerMs - deltaMs);
    }
    if (this.hurtTimerMs > 0) {
      this.hurtTimerMs = Math.max(0, this.hurtTimerMs - deltaMs);
    }
    if (this.pitRecoveryTimerMs > 0) {
      this.pitRecoveryTimerMs = Math.max(0, this.pitRecoveryTimerMs - deltaMs);
    }
    if (this.isGrounded()) {
      this.pitContactLocked = false;
    }
    if (this.attackCooldownMs > 0) {
      this.attackCooldownMs = Math.max(0, this.attackCooldownMs - deltaMs);
    }
    if (this.attackAnimTimerMs > 0) {
      this.attackAnimTimerMs = Math.max(0, this.attackAnimTimerMs - deltaMs);
      if (this.attackAnimTimerMs === 0) {
        this.attackPose = 'idle';
        this.activeAttack = null;
        this.currentHitboxBounds = null;
      }
    }
    if (this.jumpCooldownMs > 0) {
      this.jumpCooldownMs = Math.max(0, this.jumpCooldownMs - deltaMs);
    }
    if (this.dropThroughTimerMs > 0) {
      this.dropThroughTimerMs = Math.max(0, this.dropThroughTimerMs - deltaMs);
    }

    const navMem = this.navMemory;
    if (navMem.decisionTimerMs > 0) {
      navMem.decisionTimerMs = Math.max(0, navMem.decisionTimerMs - deltaMs);
    }
    if (navMem.jumpCooldownMs > 0) {
      navMem.jumpCooldownMs = Math.max(0, navMem.jumpCooldownMs - deltaMs);
    }
    if (navMem.facingLockTimerMs > 0) {
      navMem.facingLockTimerMs = Math.max(0, navMem.facingLockTimerMs - deltaMs);
    }
    if (navMem.dropCooldownMs > 0) {
      navMem.dropCooldownMs = Math.max(0, navMem.dropCooldownMs - deltaMs);
    }
    if (navMem.targetLockTimerMs > 0) {
      navMem.targetLockTimerMs = Math.max(0, navMem.targetLockTimerMs - deltaMs);
    }
    navMem.jumpCooldownMs = Math.max(navMem.jumpCooldownMs, this.jumpCooldownMs);

    const pos = this.getCombatOrigin();
    this._tryRecoverFromOutOfBounds(pos, layout, cameraScrollX);
    if (this.dead) return;

    if (this.hurtTimerMs > 0) {
      this._redrawVisual();
      return;
    }

    const livingTargets = [];
    for (const target of targets) {
      if (!target || target.destroyed || target.isDead?.()) continue;
      if (!target.getCombatOrigin?.()) continue;
      livingTargets.push(target);
    }

    let nearest = null;
    if (navMem.lockedTargetId && navMem.targetLockTimerMs > 0) {
      nearest =
        livingTargets.find((t) => t.id === navMem.lockedTargetId) ?? null;
    }
    if (!nearest) {
      let bestDist = Infinity;
      for (const target of livingTargets) {
        const tp = target.getCombatOrigin();
        const dist = Math.hypot(tp.x - pos.x, tp.y - pos.y);
        if (dist < bestDist) {
          bestDist = dist;
          nearest = target;
        }
      }
      if (nearest) {
        navMem.lockedTargetId = nearest.id ?? null;
        navMem.targetLockTimerMs = ENEMY_CONFIG.AI.TARGET_LOCK_MS ?? 450;
      }
    }

    const summonBox = this.getHurtbox();
    const summonPhysics = {
      GRAVITY_Y: PHYSICS.GRAVITY_Y,
      PLAYER_MOVE_SPEED: this.moveSpeed,
      PLAYER_JUMP_VELOCITY: PHYSICS.PLAYER_JUMP_VELOCITY * 0.95,
    };
    const worldBounds = getLayoutWorldBounds(layout);
    const holes = layout?.holes ?? [];

    if (nearest) {
      const tp = nearest.getCombatOrigin();
      const dx = tp.x - pos.x;
      const dy = tp.y - pos.y;
      const attackRange = 58 * Math.max(0.95, this.bodyScale * 0.9);

      if (Math.abs(dx) <= attackRange && Math.abs(dy) <= 64) {
        if (Math.abs(dx) >= (ENEMY_CONFIG.AI.FACING_DEADZONE ?? 16)) {
          this.facing = dx >= 0 ? 1 : -1;
        }
        navMem.horizontalLocked = true;
        if (this.attackAnimTimerMs <= 0) {
          this.body.setVelocityX(0);
        }
        if (this.attackCooldownMs <= 0) {
          this._performAttack(nearest, targets, onDealDamage, rng);
        }
      } else {
        const targetBox = nearest.getHurtbox?.() ?? {
          x: tp.x - 14,
          y: tp.y - 24,
          width: 28,
          height: 48,
        };
        const nav = planPlatformNavigation({
          entityBox: summonBox,
          entityOrigin: pos,
          targetBox,
          targetOrigin: tp,
          isGrounded: this.isGrounded(),
          targetGrounded: Boolean(
            nearest?.isGrounded?.() ??
              (nearest?.body?.blocked?.down || nearest?.body?.touching?.down)
          ),
          targetVelocityY: nearest?.body?.velocity?.y ?? 0,
          canJumpPlatforms: true,
          canDropThrough: true,
          layout,
          entityPhysics: summonPhysics,
          aiConfig: ENEMY_CONFIG.AI,
          memory: navMem,
          currentFacing: this.facing,
        });

        this.facing = nav.facing;

        if (nav.dropThrough) {
          this.body.setVelocityX(0);
          this.triggerDropThrough();
        } else if (nav.jump && this.isGrounded()) {
          this.body.setVelocityX(nav.moveDir * this.moveSpeed);
          this.body.setVelocityY?.(PHYSICS.PLAYER_JUMP_VELOCITY * 0.95);
          this.jumpCooldownMs = Math.max(450, navMem.jumpCooldownMs);
          navMem.jumpCooldownMs = this.jumpCooldownMs;
        } else {
          let moveDir = nav.moveDir;
          const holeAhead =
            moveDir !== 0 && this._hasHoleAhead(pos, moveDir, holes);

          if (
            this.isGrounded() &&
            this.jumpCooldownMs <= 0 &&
            moveDir !== 0 &&
            holeAhead
          ) {
            this.body.setVelocityX(moveDir * this.moveSpeed);
            this.body.setVelocityY?.(PHYSICS.PLAYER_JUMP_VELOCITY * 0.95);
            this.jumpCooldownMs = 640;
            navMem.jumpCooldownMs = 640;
          } else {
            if (
              moveDir !== 0 &&
              this.isGrounded() &&
              isDirectionBlocked({
                x: pos.x,
                dir: moveDir,
                body: this.body,
                worldBounds,
                holes: nav.onPlatform ? [] : holes,
                bodyWidth: summonBox.width,
              })
            ) {
              moveDir = 0;
            }
            this.body.setVelocityX(moveDir * this.moveSpeed);
          }
        }
      }
    } else if (this.owner && !this.owner.isDead?.()) {
      const ownerPos = this.owner.getCombatOrigin();
      const desiredX = ownerPos.x + this.formationOffsetX;
      const desiredTargetBox = this.owner.getHurtbox?.()
        ? {
            ...this.owner.getHurtbox(),
            x: desiredX - (this.owner.getHurtbox().width ?? 28) / 2,
          }
        : {
            x: desiredX - 14,
            y: ownerPos.y - 24,
            width: 28,
            height: 48,
          };

      if (layout?.platforms?.length || layout?.groundSegments?.length) {
        const nav = planPlatformNavigation({
          entityBox: summonBox,
          entityOrigin: pos,
          targetBox: desiredTargetBox,
          targetOrigin: { x: desiredX, y: ownerPos.y },
          isGrounded: this.isGrounded(),
          targetGrounded: Boolean(
            this.owner?.isGrounded?.() ??
              (this.owner?.body?.blocked?.down || this.owner?.body?.touching?.down)
          ),
          targetVelocityY: this.owner?.body?.velocity?.y ?? 0,
          canJumpPlatforms: true,
          canDropThrough: true,
          layout,
          entityPhysics: summonPhysics,
          aiConfig: ENEMY_CONFIG.AI,
          memory: navMem,
          currentFacing: this.facing,
        });

        if (nav.dropThrough) {
          this.body.setVelocityX(0);
          this.triggerDropThrough();
        } else if (nav.jump && this.isGrounded()) {
          this.facing = nav.facing;
          this.body.setVelocityX(nav.moveDir * this.moveSpeed * 0.94);
          this.body.setVelocityY?.(PHYSICS.PLAYER_JUMP_VELOCITY * 0.95);
          this.jumpCooldownMs = Math.max(450, navMem.jumpCooldownMs);
          navMem.jumpCooldownMs = this.jumpCooldownMs;
        } else if (nav.moveDir !== 0) {
          let moveDir = nav.moveDir;
          if (
            this.isGrounded() &&
            this.jumpCooldownMs <= 0 &&
            this._hasHoleAhead(pos, moveDir, holes)
          ) {
            this.facing = moveDir;
            this.body.setVelocityX(moveDir * this.moveSpeed * 0.94);
            this.body.setVelocityY?.(PHYSICS.PLAYER_JUMP_VELOCITY * 0.95);
            this.jumpCooldownMs = 640;
            navMem.jumpCooldownMs = 640;
          } else {
            if (
              this.isGrounded() &&
              isDirectionBlocked({
                x: pos.x,
                dir: moveDir,
                body: this.body,
                worldBounds,
                holes,
                bodyWidth: summonBox.width,
              })
            ) {
              moveDir = 0;
            }
            this.facing = moveDir !== 0 ? moveDir : this.owner.facing ?? this.facing;
            this.body.setVelocityX(moveDir * this.moveSpeed * 0.94);
          }
        } else {
          this.body.setVelocityX(0);
          this.facing = this.owner.facing ?? this.facing;
        }
      } else {
        const dx = desiredX - pos.x;
        const hyst = resolveHorizontalHysteresis(dx, navMem, {
          stopThreshold: 20,
          resumeThreshold: 40,
          facingDeadzone: 16,
          currentFacing: this.facing,
        });
        if (hyst.moveDir !== 0) {
          this.facing = hyst.moveDir;
          this.body.setVelocityX(hyst.moveDir * this.moveSpeed * 0.94);
          if (
            this.isGrounded() &&
            this.jumpCooldownMs <= 0 &&
            (ownerPos.y - pos.y < -60 ||
              this._hasHoleAhead(pos, hyst.moveDir, holes))
          ) {
            this.body.setVelocityY?.(PHYSICS.PLAYER_JUMP_VELOCITY * 0.95);
            this.jumpCooldownMs = 640;
            navMem.jumpCooldownMs = 640;
          }
        } else {
          this.body.setVelocityX(0);
          this.facing = this.owner.facing ?? this.facing;
        }
      }
    } else {
      this.body.setVelocityX(0);
    }

    this._redrawVisual();
  }

  _performAttack(primaryTarget, allTargets, onDealDamage, rng) {
    const attack = this.selectNextAttack(rng);
    const cooldownBase = attack.isCombo ? 640 : 460;
    this.attackCooldownMs = Math.max(
      230,
      Math.round(cooldownBase / this.attackSpeedMultiplier)
    );
    this.attackAnimTimerMs = Math.max(180, (attack.activeMs ?? 130) + 90);
    this.attackPose = attack.pose ?? 'light';
    this.activeAttack = attack;

    if (attack.lungeSpeed) {
      this.body?.setVelocityX?.(this.facing * Math.min(220, attack.lungeSpeed));
    }

    const pos = this.getCombatOrigin();
    const hbCfg = attack.hitbox ?? { width: 46, height: 34, offsetX: 26, offsetY: 0 };
    const hitboxBounds = Hitbox.getWorldBounds(pos, hbCfg, this.facing);
    this.currentHitboxBounds = hitboxBounds;

    const candidates = allTargets?.length ? allTargets : [primaryTarget];
    const hitIds = new Set();

    for (const target of candidates) {
      if (!target || target.destroyed || target.isDead?.() || hitIds.has(target.id)) {
        continue;
      }
      const targetBox = target.getHurtbox?.();
      if (targetBox && !Hitbox.intersects(hitboxBounds, targetBox)) {
        continue;
      }
      hitIds.add(target.id);

      const targetStats = target.state?.getCombatStats
        ? target.state.getCombatStats()
        : target.state?.stats ?? {};
      const damage = DamageCalculator.calculateDamage({
        attack,
        attackerStats: this.state.getCombatStats(),
        targetStats,
      });

      const tp = target.getCombatOrigin?.() ?? pos;
      const dir = tp.x >= pos.x ? 1 : -1;
      const hitInfo = {
        attack,
        damage,
        knockback: attack.knockback ?? 22,
        direction: dir,
        directionVector: { x: dir, y: 0 },
        fromSummon: true,
        summonKind: this.kind,
      };

      target.onHit?.(hitInfo);
      onDealDamage?.(target, hitInfo, this);
    }
  }

  _drawCustomNamedPlaceholder(g) {
    const color = this.flashTimerMs > 0 ? 0xffffff : this.color;
    CharacterAppearanceSystem.renderCharacter(g, {
      color,
      facing: this.facing,
      pose: this.attackPose,
      footY: PHYSICS.PLAYER_BODY_HEIGHT / 2,
      baseVisualTypes: this.visualTypes,
      motion: {
        animTimeMs: this.animTimeMs,
        vx: this.body?.velocity?.x ?? 0,
        vy: this.body?.velocity?.y ?? 0,
        grounded: this.isGrounded(),
        attackProgress: this.attackAnimTimerMs > 0 ? 0.5 : 0,
      },
    });

    const d = this.facing >= 0 ? 1 : -1;
    if (this.kind === 'mary' || this.kind === 'mari') {
      // Cabelos longos castanhos e detalhe rosa característico da Mary
      g.fillStyle?.(0x5c3a21, 1);
      g.fillRoundedRect?.(-d * 9 - 6, -24, 14, 24, 5);
      g.fillCircle?.(0, -25, 8);
      g.fillStyle?.(0xf472b6, 0.95);
      g.fillCircle?.(-d * 5, -31, 3);
    } else if (this.kind === 'roger') {
      // Placeholder provisório do Roger (boné azul) até entrega da #21
      g.fillStyle?.(0x2563eb, 1);
      g.fillRoundedRect?.(-8, -32, 16, 6, 3);
      g.fillRect?.(d > 0 ? 2 : -12, -28, 10, 3);
    } else if (this.kind === 'kiki') {
      // Placeholder provisório da Kiki (faixa amarela) até entrega da #21
      g.fillStyle?.(0xf59e0b, 1);
      g.fillRoundedRect?.(-9, -29, 18, 5, 2);
      g.fillCircle?.(-d * 7, -27, 3);
    } else if (this.kind === 'perna') {
      // Cabelo cacheado preto volumoso, bigode e corrente prateada do Perna
      g.fillStyle?.(0x090d16, 1);
      g.fillCircle?.(0, -28, 10);
      g.fillCircle?.(-5, -26, 6);
      g.fillCircle?.(5, -26, 6);
      g.fillRect?.(d * 2 - 4, -20, 8, 2.5);
      g.lineStyle?.(1.6, 0xe2e8f0, 0.95);
      g.strokeCircle?.(0, -9, 5);
    }
  }

  _redrawVisual() {
    if (!this.visual || this.destroyed || this.boarded) return;

    if (this.useSpritesheet) {
      this.visual.setFlipX?.(this.facing < 0);
      applySpriteFlashOrTint(this.visual, {
        flashActive: this.flashTimerMs > 0,
        tintColor:
          this.tintColor ?? (this.kind === 'piri_clone' ? 0xa7f3d0 : null),
      });

      const velocityX = this.body?.velocity?.x ?? 0;
      const currentAnim = extractAnimName(this._activeSpriteAnim);
      const animName = resolveFighterAnimName({
        isDead: this.isDead(),
        hurtActive: this.hurtTimerMs > 0 || this.flashTimerMs > 0,
        combatPose: this.attackPose,
        isDashing: false,
        isGrounded: this.isGrounded(),
        velocityX,
        currentAnim,
      });
      this._activeSpriteAnim = playFighterSpriteAnim(
        this.scene,
        this.visual,
        this.spritesheetConfig?.key,
        animName,
        { activeAnimKey: this._activeSpriteAnim }
      );
      const isMari = this.kind === 'mary' || this.kind === 'mari';
      const walkPolish = applyWalkLocomotionPolish(this.visual, {
        isWalking: animName === 'walk',
        velocityX,
        maxWalkSpeed: this.speed ?? 150,
        facing: this.facing,
        animTimeMs: this.animTimeMs ?? 0,
        minTimeScale: 0.7,
        maxTimeScale: 1.25,
        tiltRad: isMari ? 0.045 : 0.035,
        tiltLerp: 0.2,
        bobPx: isMari ? 3.5 : 3,
        bobFreq: 0.015,
        squashAmp: isMari ? 0.045 : 0.035,
      });
      this._walkBobY = walkPolish.walkBobY;
      const baseS =
        this.bodyScale * (this.spritesheetConfig?.baseScale ?? 0.6);
      this.visual.setScale?.(
        baseS * walkPolish.walkScaleX,
        baseS * walkPolish.walkScaleY
      );
      if (this.spriteUnderlay) {
        const g = this.spriteUnderlay;
        g.clear();
        drawGroundShadow(g, {
          grounded: this.isGrounded(),
          scale: this.bodyScale,
          baseWidthGrounded: 28,
          baseWidthAir: 18,
          baseHeight: 7,
        });
      }
      return;
    }

    this._drawCustomNamedPlaceholder(this.visual);
  }

  _redrawHpBar() {
    if (!this.hpBar || this.destroyed) return;
    this.hpBar.clear();
    const w = 30;
    const h = 4;
    const ratio = Math.max(0, this.currentHp / Math.max(1, this.maxHp));
    const offsetY = -(this.body?.height ?? 56) / 2 - 10;
    this.hpBar.fillStyle(0x020617, 0.85);
    this.hpBar.fillRect(-w / 2 - 1, offsetY - 1, w + 2, h + 2);
    this.hpBar.fillStyle(0x1e293b, 0.9);
    this.hpBar.fillRect(-w / 2, offsetY, w, h);
    this.hpBar.fillStyle(this.color, 1);
    this.hpBar.fillRect(-w / 2, offsetY, w * ratio, h);
  }

  syncVisualToBody() {
    if (this.destroyed || !this.body || this.boarded) return;
    const cx = this.body.x + this.body.halfWidth;
    const cy = this.body.y + this.body.halfHeight;
    if (this.useSpritesheet) {
      const footY = this.body.y + this.body.height;
      this.visual?.setPosition(cx, footY - (this._walkBobY ?? 0));
      this.spriteUnderlay?.setPosition?.(cx, footY);
    } else {
      this.visual?.setPosition(cx, cy);
    }
    this.hpBar?.setPosition(cx, cy);
    this.nameLabel?.setPosition?.(cx, cy - this.body.height / 2 - 14);
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.currentHitboxBounds = null;
    if (this.scene?.events?.off && this._onPostUpdate) {
      this.scene.events.off('postupdate', this._onPostUpdate);
    }
    this.spriteUnderlay?.destroy?.();
    this.visual?.destroy?.();
    this.hpBar?.destroy?.();
    this.nameLabel?.destroy?.();
    this.collider?.destroy?.();
  }
}
