import { DamageCalculator } from '../combat/DamageCalculator.js';
import { Hitbox } from '../combat/Hitbox.js';
import { PHYSICS } from '../constants/physics.js';
import { BASIC_ATTACKS, COMBOS, ATTACK_TYPES } from '../data/attacks.js';
import { CharacterAppearanceSystem } from '../systems/CharacterAppearanceSystem.js';
import {
  canUseSpritesheet,
  getSpritesheetAnimKey,
  resolveFighterAnimName,
} from '../systems/SpriteAnimationSystem.js';

/**
 * Aliado/clone de combate invocado por habilidades de personagem (ex.: Piri e o Parque,
 * União PiMary, Chamar Perna).
 *
 * - Herda atributos exatos do dono multiplicados por `statRatio` (0.5, 1.0, 1.25).
 * - Vive indefinidamente até o HP chegar a 0 (ou ser absorvido/explodido pelo Super do Piri).
 * - Suporta 3 modos de IA de combate:
 *   - `'basic_only'` (Clones do Piri): persegue inimigos continuamente e só usa ataques básicos.
 *   - `'mixed_combos'` (Mari): ataques básicos + combos ocasionais.
 *   - `'combos_only'` (Perna): assedia inimigos agressivamente usando exclusivamente combos.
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
    this.formationOffsetX = formationOffsetX;
    this.onDeath = onDeath;

    // Herança direta dos stats atuais do dono no momento da invocação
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
    const inheritedMaxHp = Math.max(1, Math.round(ownerStats.maxHp * this.statRatio));
    const inheritedStrength = Math.max(
      1,
      Math.round(ownerStats.strength * this.statRatio * 100) / 100
    );
    const inheritedMoveSpeed = Math.max(
      120,
      Math.round(
        PHYSICS.PLAYER_MOVE_SPEED *
          (ownerMods.moveSpeedMultiplier ?? 1) *
          Math.max(0.85, Math.min(1.35, 0.85 + this.statRatio * 0.25))
      )
    );

    this.maxHp = inheritedMaxHp;
    this.currentHp = inheritedMaxHp;
    this.strength = inheritedStrength;
    this.moveSpeed = inheritedMoveSpeed;
    this.attackSpeedMultiplier = Math.max(
      0.8,
      (ownerMods.attackSpeedMultiplier ?? 1) * Math.min(1.35, 0.9 + this.statRatio * 0.15)
    );
    this.bodyScale =
      bodyScale ??
      Math.max(0.75, (ownerMods.bodyScale ?? 1) * (kind === 'piri_clone' ? 0.92 : 1));
    this.visualTypes = visualTypes;

    this.facing = owner?.facing ?? 1;
    this.dead = false;
    this.destroyed = false;
    this.boarded = false;
    this.animTimeMs = Math.random() * 400;
    this.flashTimerMs = 0;
    this.hurtTimerMs = 0;
    this.attackCooldownMs = 240;
    this.attackAnimTimerMs = 0;
    this.attackPose = 'idle';
    this.jumpCooldownMs = 0;
    this.comboCounter = 0;

    const w = Math.max(20, Math.round(PHYSICS.PLAYER_BODY_WIDTH * this.bodyScale));
    const h = Math.max(32, Math.round(PHYSICS.PLAYER_BODY_HEIGHT * this.bodyScale));
    this.collider = scene.add.rectangle(x, y, w, h, 0xffffff, 0);
    scene.physics.add.existing(this.collider);
    this.body = this.collider.body;
    this.body.setCollideWorldBounds?.(true);
    this.body.setSize(w, h);

    // Visual (Sprite se houver spritesheet carregada, ou fallback Graphics)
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
      const s = this.bodyScale * (this.spritesheetConfig.baseScale ?? 0.62);
      this.visual.setScale?.(s);
      this.visual.setDepth?.(10);
      if (kind === 'piri_clone') {
        this.visual.setAlpha?.(0.88);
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
              color: '#e2e8f0',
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

  /** Embarca no veículo (Super "O Fit se Calou"): oculta e desativa física temporariamente. */
  setBoarded(boarded) {
    this.boarded = Boolean(boarded);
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

  /** Seleciona o próximo ataque respeitando estritamente o `combatMode` da invocação. */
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

    // 'basic_only' ou ataque básico da Mari
    const idx = this.comboCounter % basicPool.length;
    this.comboCounter += 1;
    return basicPool[idx];
  }

  onHit(hitInfo) {
    if (this.dead || this.boarded || !hitInfo) return false;
    const dmg = Math.max(1, Math.round(hitInfo.damage ?? 1));
    this.currentHp = Math.max(0, this.currentHp - dmg);
    this.flashTimerMs = 130;
    this.hurtTimerMs = 160;
    const dir = hitInfo.direction ?? 1;
    this.body?.setVelocityX?.(dir * Math.min(260, (hitInfo.knockback ?? 20) * 5));
    this._redrawHpBar();
    if (this.currentHp <= 0) {
      this.kill('hit');
    }
    return true;
  }

  kill(reason = 'hit') {
    if (this.dead) return;
    this.dead = true;
    this.currentHp = 0;
    this.onDeath?.(this, reason);
  }

  update(deltaMs, { targets = [], onDealDamage = null, rng = Math.random } = {}) {
    if (this.dead || this.destroyed || this.boarded) return;

    this.animTimeMs += deltaMs;
    if (this.flashTimerMs > 0) this.flashTimerMs = Math.max(0, this.flashTimerMs - deltaMs);
    if (this.hurtTimerMs > 0) this.hurtTimerMs = Math.max(0, this.hurtTimerMs - deltaMs);
    if (this.attackCooldownMs > 0) {
      this.attackCooldownMs = Math.max(0, this.attackCooldownMs - deltaMs);
    }
    if (this.attackAnimTimerMs > 0) {
      this.attackAnimTimerMs = Math.max(0, this.attackAnimTimerMs - deltaMs);
      if (this.attackAnimTimerMs === 0) this.attackPose = 'idle';
    }
    if (this.jumpCooldownMs > 0) {
      this.jumpCooldownMs = Math.max(0, this.jumpCooldownMs - deltaMs);
    }

    if (this.hurtTimerMs > 0) {
      this._redrawVisual();
      return;
    }

    const pos = this.getCombatOrigin();
    let nearest = null;
    let bestDist = Infinity;
    for (const target of targets) {
      if (!target || target.destroyed || target.isDead?.()) continue;
      const tp = target.getCombatOrigin?.();
      if (!tp) continue;
      const dist = Math.hypot(tp.x - pos.x, tp.y - pos.y);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = target;
      }
    }

    if (nearest) {
      const tp = nearest.getCombatOrigin();
      const dx = tp.x - pos.x;
      const dy = tp.y - pos.y;
      const attackRange = 54 * Math.max(0.9, this.bodyScale * 0.9);
      if (Math.abs(dx) > 6) {
        this.facing = dx >= 0 ? 1 : -1;
      }

      if (Math.abs(dx) <= attackRange && Math.abs(dy) <= 64) {
        this.body.setVelocityX(0);
        if (this.attackCooldownMs <= 0) {
          this._performAttack(nearest, onDealDamage, rng);
        }
      } else {
        this.body.setVelocityX(this.facing * this.moveSpeed);
        if (
          this.isGrounded() &&
          this.jumpCooldownMs <= 0 &&
          (dy < -54 || this.body.blocked?.left || this.body.blocked?.right)
        ) {
          this.body.setVelocityY?.(PHYSICS.PLAYER_JUMP_VELOCITY * 0.92);
          this.jumpCooldownMs = 680;
        }
      }
    } else if (this.owner && !this.owner.isDead?.()) {
      // Sem inimigos próximos: acompanha a formação ao lado do dono
      const ownerPos = this.owner.getCombatOrigin();
      const desiredX = ownerPos.x + this.formationOffsetX;
      const dx = desiredX - pos.x;
      if (Math.abs(dx) > 20) {
        this.facing = dx >= 0 ? 1 : -1;
        this.body.setVelocityX(this.facing * this.moveSpeed * 0.92);
        if (
          this.isGrounded() &&
          this.jumpCooldownMs <= 0 &&
          (ownerPos.y - pos.y < -60 || this.body.blocked?.left || this.body.blocked?.right)
        ) {
          this.body.setVelocityY?.(PHYSICS.PLAYER_JUMP_VELOCITY * 0.92);
          this.jumpCooldownMs = 680;
        }
      } else {
        this.body.setVelocityX(0);
        this.facing = this.owner.facing ?? this.facing;
      }
    } else {
      this.body.setVelocityX(0);
    }

    this._redrawVisual();
  }

  _performAttack(target, onDealDamage, rng) {
    const attack = this.selectNextAttack(rng);
    const cooldownBase = attack.isCombo ? 680 : 480;
    this.attackCooldownMs = Math.max(
      240,
      Math.round(cooldownBase / this.attackSpeedMultiplier)
    );
    this.attackAnimTimerMs = Math.max(180, (attack.activeMs ?? 130) + 90);
    this.attackPose = attack.pose ?? 'light';

    const targetStats = target.state?.getCombatStats
      ? target.state.getCombatStats()
      : target.state?.stats ?? {};
    const damage = DamageCalculator.calculateDamage({
      attack,
      attackerStats: this.state.getCombatStats(),
      targetStats,
    });

    const pos = this.getCombatOrigin();
    const tp = target.getCombatOrigin();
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

    const targetBox = target.getHurtbox?.();
    const reachBox = {
      x: pos.x - 42,
      y: pos.y - 42,
      width: 84,
      height: 84,
    };
    if (!targetBox || Hitbox.intersects(reachBox, targetBox)) {
      target.onHit?.(hitInfo);
      onDealDamage?.(target, hitInfo, this);
    }
  }

  _redrawVisual() {
    if (!this.visual || this.destroyed || this.boarded) return;

    if (this.useSpritesheet) {
      this.visual.setFlipX?.(this.facing < 0);
      if (this.flashTimerMs > 0) {
        this.visual.setTintFill?.(0xffffff);
      } else {
        this.visual.clearTint?.();
      }
      const animName = resolveFighterAnimName({
        isDead: this.isDead(),
        hurtActive: this.hurtTimerMs > 0 || this.flashTimerMs > 0,
        combatPose: this.attackPose,
        isDashing: false,
        isGrounded: this.isGrounded(),
        velocityX: this.body?.velocity?.x ?? 0,
      });
      const animKey = getSpritesheetAnimKey(this.spritesheetConfig.key, animName);
      if (
        (!this.scene?.anims?.exists || this.scene.anims.exists(animKey)) &&
        typeof this.visual?.anims?.play === 'function'
      ) {
        this.visual.anims.play(animKey, true);
        this._activeSpriteAnim = animKey;
      }
      if (this.spriteUnderlay) {
        this.spriteUnderlay.clear();
        const grounded = this.isGrounded();
        this.spriteUnderlay.fillStyle(0x020617, grounded ? 0.38 : 0.2);
        this.spriteUnderlay.fillEllipse?.(
          0,
          1,
          (grounded ? 28 : 18) * this.bodyScale,
          7 * this.bodyScale
        );
      }
      return;
    }

    CharacterAppearanceSystem.renderCharacter(this.visual, {
      color: this.flashTimerMs > 0 ? 0xffffff : this.color,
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
      this.visual?.setPosition(cx, footY);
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
