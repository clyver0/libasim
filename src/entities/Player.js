import { PHYSICS } from '../constants/physics.js';
import { CharacterAppearanceSystem } from '../systems/CharacterAppearanceSystem.js';
import { canUseSpritesheet } from '../systems/SpriteAnimationSystem.js';
import { PlayerDamageHazardComponent } from './components/PlayerDamageHazardComponent.js';
import {
  PlayerLocomotionComponent,
  stepSquashStretch,
} from './components/PlayerLocomotionComponent.js';
import { PlayerState } from './PlayerState.js';
import { PlayerRenderer, drawStickFigure } from './renderers/PlayerRenderer.js';

export { drawStickFigure, stepSquashStretch };

/**
 * Entidade do jogador (fachada compondo Estado, Física Arcade e 3 componentes coesos):
 * - `PlayerLocomotionComponent`: movimentação, pulo, gravidade assimétrica, drop-through e dash
 * - `PlayerDamageHazardComponent`: dano recebido, knockdown, agarrão, queda em buraco e escala física
 * - `PlayerRenderer`: spritesheet, stick figure, formas especiais e efeitos de modo de força
 */
export class Player {
  constructor(
    scene,
    x,
    y,
    characterData,
    physicsConfig = PHYSICS,
    options = {}
  ) {
    this.scene = scene;
    this.physicsConfig = physicsConfig;
    this.state = new PlayerState(characterData);
    this.id = 'player';
    this.facing = 1;
    this.combatPose = 'idle';
    this.attackProgress = 0.5;
    this.locomotionPose = 'idle';
    this.walkAnimTimerMs = 0;
    this.animTimeMs = 0;
    this.activeAuraColor = null;
    this.appearanceState = null;
    this.currentBodyScale = 1;
    this.invulnerabilityTimerMs = 0;
    this.hurtKnockbackTimerMs = 0;
    this.hurtKnockbackVx = 0;
    this.hurtKnockbackVy = 0;
    this.knockdownTimerMs = 0;
    this.grabbed = false;
    this.grabHoldPosition = null;
    this.flashTimerMs = 0;

    // Corrida horizontal contínua, abertura de fase, dash/slide e proteção de buraco
    this.continuousRun = Boolean(options.continuousRun);
    this.introAutoWalk = false;
    this.dashTimerMs = 0;
    this.dashCooldownMs = 0;
    this.dashDirection = 1;
    this.dashSpeed = 0;
    this.isSlideDash = false;
    this.pitRecoveryTimerMs = 0;
    this.pitContactLocked = false;

    // Fluidez de movimentação e pulo
    this.coyoteTimerMs = 0;
    this.jumpBufferTimerMs = 0;
    this.dropThroughTimerMs = 0;
    this.airAttackStallTimerMs = 0;
    this.jumpCutEligible = false;
    this._prevJumpHeld = false;
    this.currentGravityMultiplier = 1;
    this.currentGravityOffset = 0;
    this.airJumpsRemaining = Math.max(
      0,
      ((physicsConfig.JUMP ?? PHYSICS.JUMP).MAX_JUMPS ?? 2) - 1
    );
    this.airDashesRemaining =
      (physicsConfig.DASH ?? PHYSICS.DASH).MAX_AIR_DASHES ?? 1;
    this.isAirDash = false;
    this.dashJumpMomentumVx = 0;
    this.afterimageTimerMs = 0;
    this.squashScaleX = 1;
    this.squashScaleY = 1;
    this._wasGrounded = false;
    this._lastMoveDir = 0;

    // Estado temporário de habilidade especial
    this.abilityInvulnerable = false;
    this.abilityMoveSpeed = null;
    this.abilityAutoRun = false;
    this.abilityForm = null;
    this.abilityVisualScale = 1;
    this.abilityPassengersCount = 0;
    this.abilityOverheat = false;
    this.specialPose = null;
    this.specialPoseTimerMs = 0;
    this.powerMode = false;
    this.powerStacks = 0;
    this.drinkPowerStacks = 0;
    this.powerFx = null;
    this.cheatMode = false;
    this.upgradeAppearance = null;
    this.appearanceState = this._composeAppearance(null);

    // Corpo físico Arcade Physics invisível
    this.collider = scene.add.rectangle(
      x,
      y,
      physicsConfig.PLAYER_BODY_WIDTH,
      physicsConfig.PLAYER_BODY_HEIGHT,
      0xffffff,
      0
    );
    scene.physics.add.existing(this.collider);

    this.body = this.collider.body;
    this.body.setCollideWorldBounds(true);
    this.body.setSize(
      physicsConfig.PLAYER_BODY_WIDTH,
      physicsConfig.PLAYER_BODY_HEIGHT
    );

    // Representação visual pura sincronizada pós-física
    this.spritesheetConfig = characterData?.spritesheet ?? null;
    this.useSpritesheet = canUseSpritesheet(scene, this.spritesheetConfig);
    this._activeSpriteAnim = null;
    this.spriteUnderlay = null;
    this.abilityGraphics = null;
    this.vehicleSprite = null;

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
      this.visual.setDepth?.(10);
      this.face = null;
    } else {
      this.visual = scene.add.graphics({ x, y });
      this.face =
        characterData.portraitKey && typeof scene?.add?.image === 'function'
          ? scene.add.image(x, y, characterData.portraitKey).setDepth(11)
          : null;
    }
    this._redrawVisual();
    this.syncBodyScale();
    this._applyVisualScale();

    this._onPostUpdate = () => this.syncVisualToBody();
    if (scene?.events?.on) {
      scene.events.on('postupdate', this._onPostUpdate);
    }
  }

  _getRenderer() {
    if (!this.renderer) this.renderer = new PlayerRenderer(this);
    return this.renderer;
  }

  _getLocomotion() {
    if (!this.locomotion) this.locomotion = new PlayerLocomotionComponent(this);
    return this.locomotion;
  }

  _getDamageHazard() {
    if (!this.damageHazard) {
      this.damageHazard = new PlayerDamageHazardComponent(this);
    }
    return this.damageHazard;
  }

  _composeAppearance(upgradeState) {
    const baseTypes = this.state?.visualTypes ?? [];
    const up =
      upgradeState ?? CharacterAppearanceSystem.resolveAppearanceState([]);
    const types = new Set([...baseTypes, ...(up.activeTypes ?? [])]);
    if (this.powerMode || this.cheatMode) types.add('gorilla_arms');
    const flags = CharacterAppearanceSystem.resolveAppearanceState(
      [...types].map((type) => ({ visual: { type } }))
    );
    return {
      ...up,
      ...flags,
      scale: up.scale ?? 1,
      armStrokeWidth: Math.max(
        up.armStrokeWidth ?? 3.4,
        flags.armStrokeWidth ?? 3.4,
        this.powerMode || this.cheatMode ? 7.5 : 0
      ),
      torsoStrokeWidth: up.torsoStrokeWidth ?? 3.8,
    };
  }

  _applyVisualScale() {
    this._getRenderer().applyVisualScale();
  }

  setAbilityState({
    invulnerable = false,
    moveSpeed = null,
    autoRun = false,
    form = null,
    scale = 1,
    passengersCount = 0,
    overheat = false,
  } = {}) {
    this.abilityInvulnerable = Boolean(invulnerable);
    this.abilityMoveSpeed = moveSpeed;
    this.abilityAutoRun = Boolean(autoRun);
    this.abilityForm = form;
    this.abilityVisualScale = scale;
    this.abilityPassengersCount = passengersCount;
    this.abilityOverheat = Boolean(overheat);
    this._applyVisualScale();
    this._redrawVisual();
  }

  playSpecialPose(pose = 'special', durationMs = 600) {
    this.specialPose = pose;
    this.specialPoseTimerMs = Math.max(0, Number(durationMs) || 0);
    this.setCombatPose(pose, 0.5);
  }

  clearAbilityState() {
    this.setAbilityState({});
  }

  setPowerMode(active, stackCount = active ? 1 : 0) {
    this.drinkPowerStacks = active
      ? Math.max(1, Math.min(10, Math.floor(stackCount)))
      : 0;
    this._syncPowerMode();
  }

  setCheatMode(active) {
    this.cheatMode = Boolean(active);
    this.state.setCheatMode(this.cheatMode);
    this._syncPowerMode();
  }

  _syncPowerMode() {
    const next = this.cheatMode || this.drinkPowerStacks > 0;
    const nextStacks = this.cheatMode ? 10 : this.drinkPowerStacks;
    if (this.powerMode === next && this.powerStacks === nextStacks) return;
    this.powerMode = next;
    this.powerStacks = nextStacks;
    this.appearanceState = this._composeAppearance(this.upgradeAppearance);
    if (!next && this.powerFx) {
      this.powerFx.destroy();
      this.powerFx = null;
    }
    if (next && !this.powerFx && this.scene?.add?.graphics) {
      this.powerFx = this.scene.add.graphics().setDepth(9);
    }
    this._applyVisualScale();
    this._redrawVisual();
  }

  _drawPowerFx() {
    this._getRenderer().drawPowerFx();
  }

  get stats() {
    return this.state.effectiveStats;
  }

  isDead() {
    return this.state.isDead();
  }

  isInvulnerable() {
    return (
      this.invulnerabilityTimerMs > 0 ||
      this.abilityInvulnerable ||
      this.cheatMode ||
      this.dashTimerMs > 0 ||
      this.pitRecoveryTimerMs > 0
    );
  }

  setContinuousRun(enabled) {
    this.continuousRun = Boolean(enabled);
  }

  setIntroWalk(enabled) {
    this.introAutoWalk = Boolean(enabled);
    if (this.introAutoWalk) {
      this.dashTimerMs = 0;
      this.facing = 1;
    }
  }

  isDashing() {
    return this.dashTimerMs > 0;
  }

  isKnockedDown() {
    return this.knockdownTimerMs > 0;
  }

  isGrabbed() {
    return Boolean(this.grabbed);
  }

  applyKnockdown(durationMs = 1200) {
    return this._getDamageHazard().applyKnockdown(durationMs);
  }

  setGrabbed(grabbed, holdPosition = null, opts = {}) {
    this._getDamageHazard().setGrabbed(grabbed, holdPosition, opts);
  }

  applyAttackLunge(attack) {
    this._getDamageHazard().applyAttackLunge(attack);
  }

  startAirAttackStall() {
    this._getDamageHazard().startAirAttackStall();
  }

  applyPogoBounce() {
    this._getDamageHazard().applyPogoBounce();
  }

  setSquashStretch(scaleX = 1, scaleY = 1) {
    this.squashScaleX = scaleX;
    this.squashScaleY = scaleY;
    this._applyVisualScale();
  }

  _emitDust(type, direction = this.facing || 1) {
    this._getLocomotion().emitDust(type, direction);
  }

  resetAirDash() {
    this._getLocomotion().resetAirDash();
  }

  _endDash() {
    this._getLocomotion().endDash();
  }

  canDash() {
    return this._getLocomotion().canDash();
  }

  cancelDashForChord() {
    return this._getLocomotion().cancelDashForChord();
  }

  startDash(directionHint = 0) {
    return this._getLocomotion().startDash(directionHint);
  }

  _emitDashAfterimage() {
    this._getLocomotion().emitDashAfterimage();
  }

  getDashSnapshot() {
    return this._getLocomotion().getDashSnapshot();
  }

  handlePitFall(opts = {}) {
    return this._getDamageHazard().handlePitFall(opts);
  }

  playDeathAnimation(onComplete = null) {
    return this._getDamageHazard().playDeathAnimation(onComplete);
  }

  _getVisualFootOffset() {
    return this._getRenderer().getVisualFootOffset();
  }

  _redrawSpriteUnderlay() {
    this._getRenderer().redrawSpriteUnderlay();
  }

  _updateSpriteVisual() {
    this._getRenderer().updateSpriteVisual();
  }

  _redrawVisual() {
    this._getRenderer().redrawVisual();
  }

  setAppearanceState(appearanceState = null) {
    this.upgradeAppearance = appearanceState;
    this.appearanceState = this._composeAppearance(appearanceState);
    this._applyVisualScale();
    this._redrawVisual();
  }

  setDrinkAuraColor(color = null) {
    if (this.activeAuraColor === color) return;
    this.activeAuraColor = color;
    this._redrawVisual();
  }

  onHit(hitInfo) {
    return this._getDamageHazard().onHit(hitInfo);
  }

  syncBodyScale() {
    this._getDamageHazard().syncBodyScale();
  }

  setCombatPose(pose = 'idle', attackProgress = 0.5) {
    const poseChanged = this.combatPose !== pose;
    this.combatPose = pose;
    this.attackProgress = attackProgress;
    if (poseChanged || pose !== 'idle') {
      this._redrawVisual();
    }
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

  isGrounded() {
    return Boolean(this.body?.blocked?.down || this.body?.touching?.down);
  }

  isDroppingThrough() {
    return this.dropThroughTimerMs > 0;
  }

  startDropThrough() {
    return this._getLocomotion().startDropThrough();
  }

  moveHorizontal(direction, deltaMs = null) {
    this._getLocomotion().moveHorizontal(direction, deltaMs);
  }

  jump() {
    return this._getLocomotion().jump();
  }

  _updateAsymmetricGravity(downHeld = false) {
    this._getLocomotion().updateAsymmetricGravity(downHeld);
  }

  applyInput(intent, deltaMs = null) {
    this._getLocomotion().applyInput(intent, deltaMs);
  }

  syncVisualToBody() {
    this._getLocomotion().syncVisualToBody();
  }

  update(intent, deltaMs = 16.67) {
    this._getLocomotion().stepUpdate(intent, deltaMs);
  }

  destroy() {
    this.powerFx?.destroy();
    this.powerFx = null;
    this.spriteUnderlay?.destroy();
    this.spriteUnderlay = null;
    this.abilityGraphics?.destroy();
    this.abilityGraphics = null;
    this.vehicleSprite?.destroy();
    this.vehicleSprite = null;
    if (this.scene?.events?.off && this._onPostUpdate) {
      this.scene.events.off('postupdate', this._onPostUpdate);
    }
    this.visual?.destroy();
    this.face?.destroy?.();
    this.collider?.destroy();
  }
}
