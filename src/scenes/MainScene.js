import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager.js';
import { SOUND_KEYS } from '../audio/SoundBank.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { DEFAULT_CHARACTER_ID } from '../data/characters.js';
import { ENEMY_TYPES } from '../data/enemies.js';
import { ensureEnemyPaletteTextures } from '../systems/EnemyPaletteSystem.js';
import {
  ControlsHintBanner,
  getControlsHintLabel,
  getControlsHintLines,
} from '../ui/ControlsHintBanner.js';
import { spawnFloatingText } from '../ui/EffectsManager.js';
import { PauseMenuModal } from '../ui/modals/PauseMenuModal.js';
import { SecretModeModal } from '../ui/modals/SecretModeModal.js';
import { PhaseBannerOverlay } from '../ui/PhaseBannerOverlay.js';
import { BossEncounterController } from './controllers/BossEncounterController.js';
import {
  CameraDirector,
  computeDynamicLookahead,
  resolveComboImpactProfile,
  resolveComboImpactStep,
  resolveHitstopDuration,
  stepCameraImpactState,
  stepSceneHitstop,
} from './controllers/CameraDirector.js';
import { DrinkEncounterController } from './controllers/DrinkEncounterController.js';
import {
  EnemyEncounterController,
  pruneDeadEnemies,
} from './controllers/EnemyEncounterController.js';
import { PhaseShopProgressionController } from './controllers/PhaseShopProgressionController.js';
import { TrackColliderController } from './controllers/TrackColliderController.js';
import { preloadMainSceneAssets } from './hooks/useMainSceneAssets.js';
import {
  checkPlayerHurtAndDrawHitboxes,
  processCombatAndSpecialsInput,
  readBufferedMovementIntent,
  stepCombatAbilitiesAndEffects,
} from './hooks/useMainSceneCombatStep.js';
import {
  cleanupMainScene,
  setupMainSceneWorld,
} from './hooks/useMainSceneLifecycle.js';

export {
  computeDynamicLookahead,
  resolveComboImpactProfile,
  resolveComboImpactStep,
  resolveHitstopDuration,
  stepCameraImpactState,
};

/**
 * Orquestrador enxuto da cena principal de gameplay, delegando ciclo de vida,
 * pista/colisores, câmera, bebidas, inimigos, fases/lojas, combate e chefes
 * para hooks (`scenes/hooks/`) e controladores (`scenes/controllers/`).
 */
export class MainScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MainScene' });
  }

  preload() {
    preloadMainSceneAssets(this);
  }

  init(data = {}) {
    this.selectedCharacterId = data.characterId ?? DEFAULT_CHARACTER_ID;
    this.runSeed = data.seed ?? Date.now();
    this.baseRunSeed = this.runSeed;
  }

  create() {
    ensureEnemyPaletteTextures(this, ENEMY_TYPES);
    setupMainSceneWorld(this);
  }

  _getCameraDirector() {
    if (!this.cameraDirector) this.cameraDirector = new CameraDirector(this);
    return this.cameraDirector;
  }

  _getTrackController() {
    if (!this.trackController) {
      this.trackController = new TrackColliderController(this);
    }
    return this.trackController;
  }

  _getDrinkController() {
    if (!this.drinkController) {
      this.drinkController = new DrinkEncounterController(this);
    }
    return this.drinkController;
  }

  _getBossController() {
    if (!this.bossController) {
      this.bossController = new BossEncounterController(this);
    }
    return this.bossController;
  }

  _getEnemyController() {
    if (!this.enemyController) {
      this.enemyController = new EnemyEncounterController(this);
    }
    return this.enemyController;
  }

  _getProgressionController() {
    if (!this.progressionController) {
      this.progressionController = new PhaseShopProgressionController(this);
    }
    return this.progressionController;
  }

  _getSecretModeModal() {
    if (!this.secretModeModalController) {
      this.secretModeModalController = new SecretModeModal(this);
    }
    return this.secretModeModalController;
  }

  // --- UI, Modais e Atalhos ---

  _getControlsHintLabel() {
    return getControlsHintLabel(audioManager.muted);
  }

  _getControlsHintLines() {
    return getControlsHintLines(audioManager.muted);
  }

  _createControlsHint(width) {
    this.controlsHintWidth = width;
    this.controlsHintBanner = new ControlsHintBanner(this, {
      width,
      isMuted: () => audioManager.muted,
    });
    this.controlsHintContainer = this.controlsHintBanner.container;
    this.controlsHintText = this.controlsHintBanner.fallbackText;
  }

  _refreshControlsHint() {
    this.controlsHintBanner?.refresh();
  }

  _createDrinkTimerCamera(width, height) {
    this._getCameraDirector().setupUiCamera(width, height);
  }

  _handleSecretKeyDown(event) {
    if (!this.isDevToolsAvailable) return;
    const key = String(event?.key ?? event?.originalEvent?.key ?? '');
    if (!/^[1-5]$/.test(key)) {
      this.secretSequence?.reset();
      return;
    }
    if (
      this.runEnded ||
      this.pauseMenuOpen ||
      this.secretModeModalOpen ||
      this.shopSystem?.isOpen()
    ) {
      this.secretSequence?.reset();
      return;
    }
    const timestamp = Number.isFinite(event?.timeStamp)
      ? event.timeStamp
      : this.game?.loop?.now;
    if (this.secretSequence?.push(key, timestamp)) {
      this._openDevToolsModal();
    }
  }

  _openDevToolsModal() {
    if (!this.isDevToolsAvailable || !this.player || this.runEnded) return;
    this.audio?.play(SOUND_KEYS.ABILITY_ACTIVATE);
    this._showSecretModeModal(Boolean(this.player.cheatMode));
  }

  _refreshSecretModeModalUI() {
    this.secretModeModalController?.refresh();
  }

  _moveDevToolsModalFocus(delta) {
    this.secretModeModalController?.moveFocus(delta);
  }

  _activateDevToolsModalFocus() {
    this.secretModeModalController?.activateFocus();
  }

  _showSecretModeModal(enabled = Boolean(this.player?.cheatMode)) {
    this._getSecretModeModal().open(enabled);
  }

  _closeSecretModeModal() {
    this.secretModeModalController?.close();
  }

  _createPauseMenu(width, height) {
    this.pauseMenuModal = new PauseMenuModal(this, {
      width,
      height,
      onResume: () => this._togglePauseMenu(),
      onShowCombos: () => {
        this._togglePauseMenu();
        if (this.comboGuide && !this.comboGuide.visible) {
          this._toggleComboGuide();
        }
      },
      onRestart: () => this._restartRun(),
      onReturnToTitle: () => this._returnToTitleScene(),
    });
    this.pauseOverlay = this.pauseMenuModal.getContainer();
  }

  _syncAnimationsPaused(paused) {
    const shouldPause = Boolean(paused);
    if (this._animsPaused === shouldPause) return;
    this._animsPaused = shouldPause;
    if (shouldPause) {
      this.anims?.pauseAll?.();
    } else {
      this.anims?.resumeAll?.();
    }
  }

  _togglePauseMenu() {
    if (
      this.runEnded ||
      this.secretModeModalOpen ||
      this.shopSystem?.isOpen()
    ) {
      return;
    }

    this.pauseMenuOpen = !this.pauseMenuOpen;
    this.pauseOverlay?.setVisible(this.pauseMenuOpen);
    this.hud?.setDrinkTimersVisible(!this.pauseMenuOpen);
    if (this.time) {
      this.time.paused = this.pauseMenuOpen;
    }
    if (this.pauseMenuOpen) {
      this.physics?.world?.pause?.();
    } else {
      this.physics?.world?.resume?.();
    }
    this._syncAnimationsPaused(
      this.pauseMenuOpen ||
        this.secretModeModalOpen ||
        this.shopSystem?.isOpen?.() ||
        Boolean(this.comboGuide?.visible)
    );
  }

  _toggleComboGuide() {
    if (!this.comboGuide) return;
    const isOpen = this.comboGuide.toggle();
    this.hud?.setDrinkTimersVisible(!isOpen);
    if (this.time) {
      this.time.paused = isOpen;
    }
    if (isOpen) {
      this.physics?.world?.pause?.();
    } else if (
      !this.runEnded &&
      !this.pauseMenuOpen &&
      !this.secretModeModalOpen &&
      !this.shopSystem?.isOpen()
    ) {
      this.physics?.world?.resume?.();
    }
  }

  _createPhaseArrowIndicator(width, height) {
    this.phaseBannerOverlay = new PhaseBannerOverlay(this, { width, height });
    this.phaseArrowContainer = this.phaseBannerOverlay.getArrowContainer();
  }

  _showBannerText(message, color = '#facc15') {
    if (this.phaseBannerOverlay) {
      this.phaseBannerOverlay.showBannerText(message, color);
      return;
    }
    spawnFloatingText(
      this,
      (this.logicalWidth ?? 960) / 2,
      118,
      message,
      {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '25px',
        color,
        strokeThickness: 6,
        letterSpacing: 1,
      },
      { rise: 24, durationMs: 1500, depth: 80, scrollFactor: 0 }
    );
  }

  _spawnBurstEffect(x, y, color = 0x38bdf8, radius = 18) {
    if (this.activeBurstsCount >= 12 || !this.add?.circle || !this.tweens?.add) {
      return;
    }
    this.activeBurstsCount += 1;
    const ring = this.add
      .circle(x, y, 6, color, 0.25)
      .setStrokeStyle(2, color, 0.95)
      .setDepth(52);

    this.tweens.add({
      targets: ring,
      scale: radius / 6,
      alpha: 0,
      duration: 280,
      onComplete: () => {
        this.activeBurstsCount = Math.max(0, this.activeBurstsCount - 1);
        ring.destroy();
      },
    });
  }

  // --- Delegações de Domínio (Pista, Câmera, Fases, Lojas, Inimigos, Bebidas, Chefes) ---

  notifyOfficialShopVisit(metadata = {}) {
    return this.difficultySystem.registerOfficialShopVisit(metadata);
  }

  handleShopVisit(visitInfo = {}) {
    return this.difficultySystem.handleShopVisit(visitInfo);
  }

  clearPlatforms() {
    this._getTrackController().clearPlatforms();
  }

  generatePlatforms(seed = Date.now()) {
    return this._getTrackController().generatePlatforms(seed);
  }

  _syncTrackColliders() {
    this._getTrackController().syncTrackColliders();
  }

  _addStaticPlatform(x, y, width, height, color, oneWay = true) {
    return this._getTrackController().addStaticPlatform(
      x,
      y,
      width,
      height,
      color,
      oneWay
    );
  }

  _repositionPlayerSafelyAfterRegen() {
    this._getTrackController().repositionPlayerSafelyAfterRegen();
  }

  _triggerHitstop(durationMs = 60) {
    this._getCameraDirector().triggerHitstop(durationMs);
  }

  _triggerCameraImpact(profile, direction = 1) {
    this._getCameraDirector().triggerCameraImpact(profile, direction);
  }

  _onPhaseOpeningStart(phase) {
    this._getProgressionController().onPhaseOpeningStart(phase);
  }

  _onPhaseOpeningUpdate(snap) {
    this._getProgressionController().onPhaseOpeningUpdate(snap);
  }

  _onPhaseOpeningComplete(phase) {
    this._getProgressionController().onPhaseOpeningComplete(phase);
  }

  _handlePhaseChanged(transition) {
    this._getProgressionController().handlePhaseChanged(transition);
  }

  _applyDevToolsPhaseChange(result) {
    this._getProgressionController().applyDevToolsPhaseChange(result);
  }

  _spawnGoldenCharacter(triggerInfo) {
    return this._getProgressionController().spawnGoldenCharacter(triggerInfo);
  }

  _clearGoldenCharacter() {
    this._getProgressionController().clearGoldenCharacter();
  }

  _onShopOpened(session) {
    this._getProgressionController().onShopOpened(session);
  }

  _onShopClosed(summary) {
    this._getProgressionController().onShopClosed(summary);
  }

  _handleShopOptionSelected(optionIndex) {
    this._getProgressionController().handleShopOptionSelected(optionIndex);
  }

  _handleUpgradesChanged(acquiredUpgrades = []) {
    this._getProgressionController().handleUpgradesChanged(acquiredUpgrades);
  }

  _syncRunManagerProgress() {
    this._getProgressionController().syncRunManagerProgress();
  }

  _endRunOnPlayerDeath() {
    this._getProgressionController().endRunOnPlayerDeath();
  }

  _restartRun() {
    this._getProgressionController().restartRun();
  }

  _returnToTitleScene() {
    this._getProgressionController().returnToTitleScene();
  }

  _getPlayerCombatTargets() {
    return this._getEnemyController().getPlayerCombatTargets();
  }

  _getAllyAntTargets() {
    return this._getEnemyController().getAllyAntTargets();
  }

  _spawnEnemy(spawnRequest) {
    return this._getEnemyController().spawnEnemy(spawnRequest);
  }

  _handleEnemyDefeated(enemy) {
    this._getEnemyController().handleEnemyDefeated(enemy);
  }

  removeEnemyWithoutDefeat(enemy) {
    this._getEnemyController().removeEnemyWithoutDefeat(enemy);
  }

  _spawnEnemyProjectile(spec) {
    return this._getEnemyController().spawnEnemyProjectile(spec);
  }

  _clearEnemyProjectiles() {
    this._getEnemyController().clearEnemyProjectiles();
  }

  _pruneDeadEnemies() {
    pruneDeadEnemies(this);
  }

  _spawnDrink(spawnRequest) {
    return this._getDrinkController().spawnDrink(spawnRequest);
  }

  _collectDrink(drink) {
    return this._getDrinkController().collectDrink(drink);
  }

  _spawnDrinkPickupDetails(drinkData, healedAmount = 0, colorHex = '#38bdf8') {
    this._getDrinkController().spawnDrinkPickupDetails(
      drinkData,
      healedAmount,
      colorHex
    );
  }

  _removeDrink(drink) {
    this._getDrinkController().removeDrink(drink);
  }

  _clearAllDrinks() {
    this._getDrinkController().clearAllDrinks();
  }

  _syncPlayerDrinkFeedback() {
    this._getDrinkController().syncPlayerDrinkFeedback();
  }

  _triggerSpecialDramaticFocus(options = {}) {
    return this._getCameraDirector().triggerSpecialDramaticFocus(options);
  }

  _triggerSpecialZoomOnly(options = {}) {
    return this._getCameraDirector().triggerSpecialZoomOnly(options);
  }

  _getActiveBossSnapshot() {
    return this._getBossController().getActiveBossSnapshot();
  }

  _setBrenoCheirarPoVisual(active) {
    this._getBossController().setBrenoCheirarPoVisual(active);
  }

  _clearFallingPlatformDebris() {
    this._getBossController().clearFallingPlatformDebris();
  }

  _triggerBrenoPlatformCollapse(platforms = []) {
    this._getBossController().triggerBrenoPlatformCollapse(platforms);
  }

  _updateFallingPlatformDebris(deltaMs, groundTopY) {
    this._getBossController().updateFallingPlatformDebris(deltaMs, groundTopY);
  }

  _spawnBoss1Breno() {
    return this._getBossController().spawnBoss1Breno();
  }

  _handleBoss1BrenoDefeated() {
    this._getBossController().handleBoss1BrenoDefeated();
  }

  _spawnMiniBoss() {
    return this._getBossController().spawnMiniBoss();
  }

  _handleMiniBossDefeated() {
    this._getBossController().handleMiniBossDefeated();
  }

  _spawnBoss() {
    return this._getBossController().spawnBoss();
  }

  _handleBossDefeated() {
    this._getBossController().handleBossDefeated();
  }

  _cleanupScene() {
    this._syncAnimationsPaused(false);
    cleanupMainScene(this);
  }

  update(time, delta = 16.67) {
    const isGamePaused =
      this.pauseMenuOpen ||
      this.secretModeModalOpen ||
      this.shopSystem?.isOpen?.() ||
      Boolean(this.comboGuide?.visible);
    this._syncAnimationsPaused(isGamePaused);

    const hideGlassHud = this.runEnded || isGamePaused;
    this.hud?.setGlassOverlayVisible?.(!hideGlassHud);
    this.specialMeterHud?.setVisible?.(!hideGlassHud);
    this.cssOverlay?.setSuppressed?.(hideGlassHud);

    if (
      this.runEnded ||
      this.pauseMenuOpen ||
      this.secretModeModalOpen ||
      this.comboGuide?.visible
    ) {
      return;
    }

    if (this._getCameraDirector().stepSpecialFreeze(delta)) {
      this.player?._updateSpriteVisual?.();
      this.effects?.update?.(delta);
      return;
    }

    if (stepSceneHitstop(this, delta)) {
      return;
    }

    if (this.inputController.isActionJustPressed('MUTE_AUDIO')) {
      audioManager.toggleMute();
      this._refreshControlsHint();
    }

    if (this.player.isDead()) {
      this._endRunOnPlayerDeath();
      return;
    }

    if (this.shopSystem?.isOpen()) {
      this.shopUI?.handleInput(this.inputController);
      return;
    }

    const specialPaused = Boolean(this.specialRuntime?.isActionPaused?.());
    const abilityPaused = Boolean(this.abilityRuntime?.isActionPaused?.());
    if (specialPaused || abilityPaused) {
      if (!this._actionPausePhysicsLocked) {
        this._actionPausePhysicsLocked = true;
        this.physics?.world?.pause?.();
      }
      if (specialPaused) this.specialRuntime.update(delta);
      if (abilityPaused) this.abilityRuntime.update(delta);
      this.player?._updateSpriteVisual?.();
      this._getCameraDirector().stepCameraImpactDuringPause(delta);
      this.effects?.update?.(delta);
      this.hud?.update?.(this.player.state);
      const stillPaused =
        Boolean(this.specialRuntime?.isActionPaused?.()) ||
        Boolean(this.abilityRuntime?.isActionPaused?.());
      if (!stillPaused) {
        this._actionPausePhysicsLocked = false;
        this.physics?.world?.resume?.();
      }
      return;
    } else if (this._actionPausePhysicsLocked) {
      this._actionPausePhysicsLocked = false;
      this.physics?.world?.resume?.();
    }

    this.runManager?.updateTime(delta);
    this.devToolsController?.update(delta);
    this._syncRunManagerProgress();

    const introActive = this.phaseOpeningSystem?.isActive() ?? false;
    if (introActive) {
      this.phaseOpeningSystem.update(delta);
    }

    const {
      intent,
      bufferedAttackType,
      bufferedSpecialSlot,
      bufferedSuperTrigger,
    } = readBufferedMovementIntent(this, introActive);
    const { worldTimeScale, playerTimeScale } =
      this.specialRuntime?.getTimeScales?.() ?? {
        worldTimeScale: 1,
        playerTimeScale: 1,
      };
    const playerDelta = delta * playerTimeScale;
    const worldDelta = delta * worldTimeScale;

    if (this.physics?.world && typeof this.physics.world.timeScale === 'number') {
      this.physics.world.timeScale =
        playerTimeScale < 0.99 ? 1 / Math.max(0.08, playerTimeScale) : 1;
    }

    this.player.update(intent, playerDelta);

    const camScrollXBefore = this.cameras.main?.scrollX ?? 0;
    const { groundTopY, pitFatal } =
      this._getTrackController().updateTrackAndCheckPitFall({
        delta,
        camScrollXBefore,
      });
    if (pitFatal) return;

    const playerOrigin = this.player.getCombatOrigin();
    const { nextScrollX, minPlayableX, dynamicWorldWidth } =
      this._getCameraDirector().updateFollowAndBounds({
        delta,
        playerOrigin,
        camScrollXBefore,
      });

    processCombatAndSpecialsInput(this, {
      intent,
      bufferedAttackType,
      bufferedSpecialSlot,
      bufferedSuperTrigger,
      introActive,
      time,
    });

    this._getEnemyController().checkAndSpawnEnemies({
      worldDelta,
      playerOrigin,
      nextScrollX,
    });

    const { drunkActiveIntensity } = this._getDrinkController().update({
      delta,
      worldDelta,
      time,
      nextScrollX,
      playerOrigin,
    });
    this._getCameraDirector().applyCameraRotation({
      time,
      drunkActiveIntensity,
    });

    stepCombatAbilitiesAndEffects(this, {
      delta,
      worldDelta,
      playerTimeScale,
      worldTimeScale,
      nextScrollX,
      playerOrigin,
    });

    if (this.runEnded) return;

    if (this.goldenCharacter && this.goldenCharacter.update(delta)) {
      this._clearGoldenCharacter();
    }

    if (this.shopSystem?.isOpen()) return;

    const hasLivingCommonEnemies = this.enemies.some(
      (e) => e && !e.isDead() && !e.destroyed
    );
    this._getBossController().checkMilestoneSpawns({ hasLivingCommonEnemies });

    this._getEnemyController().updateActiveEnemiesAndProjectiles({
      delta: worldDelta,
      nextScrollX,
      minPlayableX,
      dynamicWorldWidth,
    });

    this._getBossController().update({
      delta: worldDelta,
      time,
      nextScrollX,
      groundTopY,
    });

    checkPlayerHurtAndDrawHitboxes(this);
  }
}
