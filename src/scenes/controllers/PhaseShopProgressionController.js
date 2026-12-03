import { SOUND_KEYS } from '../../audio/SoundBank.js';
import {
  CINEMATIC_CONFIG,
  PHASE_OPENING_CONFIG,
} from '../../constants/expansion.js';
import { HORIZONTAL_TRACK_CONFIG } from '../../constants/platforms.js';
import { SHOP_CONFIG } from '../../constants/shops.js';
import { GoldenCharacter } from '../../entities/GoldenCharacter.js';

/**
 * Controlador de progressão de fases, aberturas cinematográficas, Coquinho Extra,
 * ciclo de Lojas, atualizações de upgrades e transições de encerramento/reinício de run.
 */
export class PhaseShopProgressionController {
  constructor(scene) {
    this.scene = scene;
  }

  onPhaseOpeningStart(phase) {
    const scene = this.scene;
    if (!phase) return;
    scene.musicDirector?.silenceForPhaseIntro({
      fadeOutMs: phase.id === 1 ? 0 : PHASE_OPENING_CONFIG.MUSIC_FADE_OUT_MS,
    });

    for (const enemy of [...scene.enemies]) {
      scene.removeEnemyWithoutDefeat(enemy);
    }
    scene.spawnSystem?.stop();
    scene.drinkSystem?.stop();
    scene.antManager?.stopRain({ clearAnts: true });

    scene.trackSystem?.setPhase(phase.id);

    const playerX = scene.player?.getCombatOrigin?.().x ?? 220;
    scene.trackSystem?.ensureSafeGroundRange(
      Math.max(0, playerX - 180),
      HORIZONTAL_TRACK_CONFIG.PHASE_SAFE_GROUND_WIDTH + 300
    );
    scene._syncTrackColliders();
    scene.currentLayout = scene.trackSystem.getActiveLayout();

    if (scene.player?.body) {
      const groundTop = scene.trackSystem.groundTopY;
      if (scene.player.body.y + scene.player.body.height > groundTop) {
        scene.player.body.y = groundTop - scene.player.body.height;
        scene.player.body.setVelocityY?.(0);
      }
    }

    scene.player?.setIntroWalk(true);
    scene.parallaxBackdrop?.setStageIndex(phase.id - 1);
    scene.musicDirector?.setStagePhase(phase.id);
    scene.effects?.setLetterbox(true);
    scene.effects?.announce(phase.name, {
      color: phase.color,
      sub: phase.subtitle,
      size: 50,
      holdMs: 1850,
      y: 128,
    });
    scene.phaseArrowContainer?.setVisible(true);
  }

  onPhaseOpeningUpdate(snap) {
    const scene = this.scene;
    if (!scene.phaseArrowContainer) return;
    scene.phaseArrowContainer.setVisible(Boolean(snap.arrowVisible));
    const pulse = 1 + Math.sin(snap.elapsedMs * 0.012) * 0.07;
    scene.phaseArrowContainer.setScale?.(pulse);
  }

  onPhaseOpeningComplete() {
    const scene = this.scene;
    scene.player?.setIntroWalk(false);
    scene.phaseArrowContainer?.setVisible(false);
    scene.effects?.setLetterbox(false);

    if (scene.runEnded || scene.player?.isDead?.()) return;

    scene.musicDirector?.startDefault({
      fadeInMs: PHASE_OPENING_CONFIG.MUSIC_FADE_IN_MS,
    });
    scene.drinkSystem?.resume();
    if (
      !scene.spawnSystem?.isCompleted() &&
      !scene.brenoBoss &&
      !scene.miniBoss &&
      !scene.boss
    ) {
      scene.spawnSystem?.resume();
    }
  }

  handlePhaseChanged(transition) {
    const scene = this.scene;
    if (!transition?.phase) return;
    scene.specialRuntime?.reset?.();
    scene.abilityRuntime?.endActive?.('phase_change');
    scene.cssOverlay?.hide?.();
    if (scene.physics?.world) {
      scene.physics.world.timeScale = 1;
    }
    if (scene.player?.state) {
      scene.drinkEffectManager?.clear?.(scene.player.state);
      scene._syncPlayerDrinkFeedback?.();
    }
    scene.audio?.play(SOUND_KEYS.PHASE_UP);
    scene._triggerHitstop(CINEMATIC_CONFIG.MILESTONE_HITSTOP_MS);
    scene.effects?.phaseTransition(transition.phase);

    scene.trackSystem?.setPhase(transition.phase.id);
    scene.pendingPhaseOpening = transition.phase;

    for (const enemy of scene.enemies) {
      if (
        scene.phaseSystem?.upgradeExistingEnemy(
          enemy,
          transition.from,
          transition.to
        )
      ) {
        const o = enemy.getCombatOrigin?.();
        if (o) {
          scene.effects?.ring(
            o.x,
            o.y,
            Number.parseInt(transition.phase.color.replace('#', ''), 16),
            { radius: 34, durationMs: 320, width: 2 }
          );
        }
      }
    }

    if (!transition.phase.antRain || scene.spawnSystem?.isCompleted()) {
      scene.antManager?.stopRain({ clearAnts: true });
    }
  }

  applyDevToolsPhaseChange(result) {
    const scene = this.scene;
    if (!result || scene.runEnded) return;
    const { phase, toPhaseId, defeatedCount } = result;

    scene.pendingPhaseOpening = null;
    if (scene.phaseOpeningSystem?.isActive()) {
      scene.phaseOpeningSystem.cancel();
      scene.player?.setIntroWalk(false);
      scene.phaseArrowContainer?.setVisible(false);
      scene.effects?.setLetterbox(false);
    }

    for (const enemy of [...scene.enemies]) {
      scene.removeEnemyWithoutDefeat(enemy);
    }
    scene._clearAllDrinks();
    this.clearGoldenCharacter();
    scene.specialRuntime?.reset?.();
    scene.summonManager?.clear?.();
    scene.cssOverlay?.hide?.();
    if (scene.physics?.world) {
      scene.physics.world.timeScale = 1;
    }
    scene._getBossController().clearAllForPhaseChange(defeatedCount);

    scene.parallaxBackdrop?.setStageIndex(toPhaseId - 1);
    scene.musicDirector?.setStagePhase(toPhaseId);
    const nextSeed = `${scene.baseRunSeed}-devtools-phase-${toPhaseId}`;
    scene.generatePlatforms(nextSeed);
    scene._repositionPlayerSafelyAfterRegen();

    scene.antManager?.stopRain({ clearAnts: true });
    scene.musicDirector?.startDefault({ fadeInMs: 250 });
    scene.drinkSystem?.resume();
    scene.spawnSystem?.resume();

    if (scene.abilityHud && phase) {
      scene.abilityHud.setPhase(
        phase,
        defeatedCount,
        scene.spawnSystem.totalTarget
      );
    }
    scene._syncPlayerDrinkFeedback();
    this.syncRunManagerProgress();

    if (scene.secretModeModalOpen) {
      scene.hud?.setDrinkTimersVisible(false);
      scene.drunkEffect?.setSuppressed(true);
      scene._refreshSecretModeModalUI?.();
    } else {
      scene.audio?.play(SOUND_KEYS.PHASE_UP);
      if (phase) {
        scene.effects?.announce(phase.name, {
          color: phase.color,
          sub: phase.subtitle,
          size: 44,
          holdMs: 1200,
          y: 128,
        });
      }
    }
  }

  spawnGoldenCharacter(triggerInfo) {
    const scene = this.scene;
    if (scene.goldenCharacter && !scene.goldenCharacter.isDead()) {
      return scene.goldenCharacter;
    }

    const groundTop = scene.trackSystem?.groundTopY ?? scene.logicalHeight - 40;
    const spawnY =
      groundTop - SHOP_CONFIG.COQUINHO.DEFAULT_HEIGHT_ABOVE_GROUND;
    const camLeft = scene.cameras?.main?.scrollX ?? 0;

    scene.goldenCharacter = new GoldenCharacter(scene, {
      id: triggerInfo.id,
      direction: triggerInfo.direction,
      screenWidth: scene.logicalWidth,
      viewportLeft: camLeft,
      y: spawnY,
      onHitReward: () => {
        const origin = scene.goldenCharacter?.getCombatOrigin?.() ?? {
          x: camLeft + scene.logicalWidth / 2,
          y: spawnY,
        };
        scene._spawnBurstEffect(origin.x, origin.y, 0xfacc15, 32);
        scene.audio?.play(SOUND_KEYS.COQUINHO_HIT);
        this.clearGoldenCharacter();
        scene.shopSystem?.enqueueSpecialShop({ source: 'coquinho_extra' });
      },
    });

    return scene.goldenCharacter;
  }

  clearGoldenCharacter() {
    const scene = this.scene;
    if (!scene.goldenCharacter) return;
    scene.goldenCharacter.destroy();
    scene.goldenCharacter = null;
  }

  onShopOpened(session) {
    const scene = this.scene;
    scene.musicDirector?.playTrack('shop_chiquinho', {
      fadeInMs: 250,
      fadeOutMs: 250,
    });
    scene.hitstopTimerMs = 0;
    scene._hitstopBufferedIntent = {
      jump: false,
      dash: false,
      down: false,
      attackType: null,
    };
    scene.cameraLookaheadX = HORIZONTAL_TRACK_CONFIG.CAMERA_LOOKAHEAD_X;
    scene._cameraImpact = {
      currentZoom: CINEMATIC_CONFIG.COMBO_IMPACT?.DEFAULT_ZOOM ?? 1.0,
      targetZoom: CINEMATIC_CONFIG.COMBO_IMPACT?.DEFAULT_ZOOM ?? 1.0,
      currentRotation: 0,
      targetRotation: 0,
      holdTimerMs: 0,
      lastStep: 0,
    };
    scene.combatSystem?.cancel();
    scene.player?.setCombatPose('idle');
    scene.hitboxGraphics?.clear();
    scene.tooltip?.hide();
    scene.player?.body?.setVelocity?.(0, 0);
    scene.physics.world?.pause?.();
    scene.hud?.setDrinkTimersVisible(false);
    if (session?.isOfficial && !scene.drunkFxShopSuppressed) {
      scene.drunkFxShopSuppressed = true;
      scene.drunkEffect?.setSuppressed(true);
    }
    scene.audio?.play(SOUND_KEYS.SHOP_OPEN);
    scene.shopUI?.open(session);
  }

  onShopClosed(summary) {
    const scene = this.scene;
    scene.musicDirector?.endShopMusic();
    if (summary?.shouldRegeneratePlatforms) {
      const nextPlatformSeed = `${scene.baseRunSeed}-official-shop-${scene.shopSystem.officialVisitsCompleted}`;
      scene.generatePlatforms(nextPlatformSeed);
      scene._repositionPlayerSafelyAfterRegen();
    }

    if (!summary?.hasNextQueued) {
      scene.shopUI?.close();
      scene.combatSystem?.cancel();
      scene.player?.setCombatPose('idle');
      scene.hud?.setDrinkTimersVisible(true);
      if (scene.drunkFxShopSuppressed) {
        scene.drunkFxShopSuppressed = false;
        scene.drunkEffect?.setSuppressed(false);
      }
      if (!scene.runEnded && !scene.player?.isDead()) {
        scene.physics.world?.resume?.();
      }

      if (
        scene.pendingPhaseOpening &&
        !scene.runEnded &&
        !scene.player?.isDead()
      ) {
        const nextPhase = scene.pendingPhaseOpening;
        scene.pendingPhaseOpening = null;
        scene.effects?.playPhaseCurtain({
          color: Number.parseInt(nextPhase.color.replace('#', ''), 16),
        });
        scene.phaseOpeningSystem?.start(nextPhase);
      }
    }
  }

  handleShopOptionSelected(optionIndex) {
    const scene = this.scene;
    if (!scene.shopSystem?.isOpen()) return;
    scene.audio?.play(SOUND_KEYS.UPGRADE_PICK);
    const origin = scene.player?.getCombatOrigin?.();
    if (origin) {
      scene._spawnBurstEffect(origin.x, origin.y, 0x4ade80, 28);
    }
    const result = scene.shopSystem.selectOption(
      optionIndex,
      scene.player.state
    );
    const specialEffect = result?.appliedUpgrade?.temporaryDrinkEffect;
    if (specialEffect) {
      scene.drinkEffectManager.applyDrink(
        {
          ...specialEffect,
          id: `${result.appliedUpgrade.id}_effect`,
          name: result.appliedUpgrade.name,
        },
        scene.player.state
      );
      scene.audio?.play(SOUND_KEYS.ABILITY_ACTIVATE);
      scene._syncPlayerDrinkFeedback();
    }
    if (result?.appliedUpgrade?.id === 'cachaca_de_cobra') {
      scene.comboEffectRuntime?.triggerCobraBeam(null, scene.player);
    }
  }

  handleUpgradesChanged(acquiredUpgrades = []) {
    const scene = this.scene;
    const appearanceState =
      scene.appearanceSystem?.setUpgrades(acquiredUpgrades) ?? null;
    scene.player?.syncBodyScale();
    scene.player?.setAppearanceState(appearanceState);
    const gameplayModifiers = scene.player?.state.gameplayModifiers;
    scene.goldenScheduler?.setProbabilityBonus(
      gameplayModifiers?.specialShopChanceBonus ?? 0
    );
    for (const enemy of scene.enemies ?? []) {
      enemy.setMoveSpeedMultiplier(
        gameplayModifiers?.enemyMoveSpeedMultiplier ?? 1
      );
    }
    if (scene.player && scene.hud && scene.spawnSystem) {
      scene.lastPlayerHp = scene.player.state.currentHp;
      scene.hud.update(
        scene.player.state.getSnapshot(),
        scene.spawnSystem.getSnapshot(),
        scene.drinkEffectManager?.getActiveEffects() ?? [],
        {
          acquiredUpgrades,
          bossSnapshot: scene.boss ? scene.boss.state.getSnapshot() : null,
        }
      );
    }
  }

  syncRunManagerProgress() {
    const scene = this.scene;
    scene.runManager?.syncProgress({
      defeatedEnemies: scene.spawnSystem?.defeatedCount ?? 0,
      officialShopsVisited: scene.shopSystem?.officialVisitsCompleted ?? 0,
      specialShopsVisited: scene.shopSystem?.specialVisitsCompleted ?? 0,
      acquiredUpgrades: scene.upgradeSystem?.getAcquiredUpgrades() ?? [],
    });
  }

  endRunOnPlayerDeath() {
    const scene = this.scene;
    if (scene.runEnded) return;
    scene.runEnded = true;
    this.syncRunManagerProgress();
    scene.runManager?.markDefeat();

    scene.spawnSystem.stop();
    scene.drinkSystem?.stop();
    scene.drinkEffectManager?.clear(scene.player.state);
    scene.abilityRuntime?.reset();
    scene.specialRuntime?.reset?.();
    scene.summonManager?.clear?.();
    scene.cssOverlay?.hide?.();
    if (scene.physics?.world) {
      scene.physics.world.timeScale = 1;
    }
    scene.antManager?.clear();
    scene.drunkEffect?.teardown();
    scene.musicDirector?.reset();
    scene._clearAllDrinks();
    this.clearGoldenCharacter();
    scene.shopUI?.close();
    scene.shopSystem?.reset();
    scene.combatSystem.cancel();
    scene.player.setDrinkAuraColor(null);
    scene.player.setPowerMode(false);
    scene.player.setCheatMode(false);
    scene.player.setCombatPose('idle');
    scene.hitboxGraphics.clear();
    scene.player.body?.setVelocity?.(0, 0);
    scene.hud?.setDrinkTimersVisible(false);
    scene.physics.world?.pause?.();
    if (scene.time) scene.time.paused = false;

    for (const enemy of scene.enemies) {
      enemy.stopCombat();
      enemy.body?.setVelocity?.(0, 0);
    }
    scene.brenoBoss?.stopCombat();
    scene._setBrenoCheirarPoVisual(false);
    scene.miniBoss?.stopCombat();
    scene.boss?.stopCombat();

    const summary = scene.runManager?.getSummary() ?? {};
    scene.cameras.main.flash?.(280, 248, 113, 113);
    scene.player.playDeathAnimation(() => {
      scene.scene.start('GameOverScene', { summary });
    });
  }

  restartRun() {
    const scene = this.scene;
    if (scene.runEnded) return;
    scene.runEnded = true;
    scene.pauseMenuOpen = false;
    scene.pauseOverlay?.setVisible(false);
    if (scene.time) {
      scene.time.paused = false;
    }
    scene.physics?.world?.resume?.();
    scene.scene.restart({
      characterId: scene.selectedCharacterId,
      seed: Date.now(),
    });
  }

  returnToTitleScene() {
    const scene = this.scene;
    if (scene.runEnded) return;
    scene.runEnded = true;
    scene.pauseMenuOpen = false;
    scene.pauseOverlay?.setVisible(false);
    if (scene.time) {
      scene.time.paused = false;
    }
    scene.spawnSystem?.stop();
    scene.drinkSystem?.stop();
    scene.abilityRuntime?.reset();
    scene.specialRuntime?.reset?.();
    scene.summonManager?.clear?.();
    scene.cssOverlay?.hide?.();
    if (scene.physics?.world) {
      scene.physics.world.timeScale = 1;
    }
    scene.antManager?.clear();
    scene.drunkEffect?.teardown();
    scene.musicDirector?.reset();
    scene.combatSystem?.cancel();
    scene.shopUI?.close();
    scene.tooltip?.hide();
    scene.physics?.world?.resume?.();
    scene.scene.start('TitleScene');
  }
}
