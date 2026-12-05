import { audioManager } from '../../audio/AudioManager.js';
import { MusicDirector } from '../../audio/MusicDirector.js';
import { SOUND_KEYS, registerDefaultSoundBank } from '../../audio/SoundBank.js';
import { CombatSystem } from '../../combat/CombatSystem.js';
import { ComboSystem } from '../../combat/ComboSystem.js';
import {
  CINEMATIC_CONFIG,
  PHASE_OPENING_CONFIG,
} from '../../constants/expansion.js';
import { PHYSICS } from '../../constants/physics.js';
import {
  HORIZONTAL_TRACK_CONFIG,
  PLATFORM_CONFIG,
} from '../../constants/platforms.js';
import { TYPOGRAPHY } from '../../constants/typography.js';
import { SIMPLE_COMBOS } from '../../data/attacks.js';
import {
  CHARACTERS,
  EXTRA_SPRITESHEET_LIST,
  getCharacterById,
} from '../../data/characters.js';
import { DRINKS } from '../../data/drinks.js';
import { ENEMY_TYPES } from '../../data/enemies.js';
import { getSpecialsForCharacter } from '../../data/specials.js';
import { Player } from '../../entities/Player.js';
import { AbilityRuntime } from '../../systems/AbilityRuntime.js';
import { AntManager } from '../../systems/AntManager.js';
import { BossAI } from '../../systems/BossAI.js';
import { BrenoAI } from '../../systems/BrenoAI.js';
import { MiguelAI } from '../../systems/MiguelAI.js';
import { CharacterAppearanceSystem } from '../../systems/CharacterAppearanceSystem.js';
import { CharacterSpecialRuntime } from '../../systems/CharacterSpecialRuntime.js';
import { ComboEffectRuntime } from '../../systems/ComboEffectRuntime.js';
import {
  DevToolsController,
  isDevEnvironment,
} from '../../systems/DevToolsController.js';
import { DifficultySystem } from '../../systems/DifficultySystem.js';
import { DrinkEffectManager } from '../../systems/DrinkEffectManager.js';
import { DrinkSystem } from '../../systems/DrinkSystem.js';
import { EnemyAI } from '../../systems/EnemyAI.js';
import { GoldenEventScheduler } from '../../systems/GoldenEventScheduler.js';
import { HorizontalTrackSystem } from '../../systems/HorizontalTrackSystem.js';
import { InputController } from '../../systems/InputController.js';
import { KeySequenceDetector } from '../../systems/KeySequenceDetector.js';
import { PhaseOpeningSystem } from '../../systems/PhaseOpeningSystem.js';
import { PhaseSystem } from '../../systems/PhaseSystem.js';
import { shouldCollideWithPlatform } from '../../systems/PlatformCollision.js';
import { PlatformGenerator } from '../../systems/PlatformGenerator.js';
import { RunManager } from '../../systems/RunManager.js';
import { ShopSystem } from '../../systems/ShopSystem.js';
import { SpawnSystem } from '../../systems/SpawnSystem.js';
import { SpecialMeterSystem } from '../../systems/SpecialMeterSystem.js';
import { registerSpritesheetAnimations } from '../../systems/SpriteAnimationSystem.js';
import { SummonManager } from '../../systems/SummonManager.js';
import { UpgradeSystem } from '../../systems/UpgradeSystem.js';
import { AbilityHud } from '../../ui/AbilityHud.js';
import {
  ParallaxBackdrop,
  renderArenaPlatforms,
} from '../../ui/ArenaBackdrop.js';
import { ComboGuide } from '../../ui/ComboGuide.js';
import { CssSpriteOverlay } from '../../ui/CssSpriteOverlay.js';
import { DrunkEffect } from '../../ui/DrunkEffect.js';
import { EffectsManager } from '../../ui/EffectsManager.js';
import { Hud } from '../../ui/Hud.js';
import { ShopUI } from '../../ui/ShopUI.js';
import { SpecialMeterHud } from '../../ui/SpecialMeterHud.js';
import { Tooltip } from '../../ui/Tooltip.js';
import { setupCrispScene } from '../../utils/display.js';
import { getEntityOrigin } from '../../utils/entityBounds.js';
import {
  resolveComboImpactProfile,
  resolveComboImpactStep,
  resolveHitstopDuration,
} from '../controllers/CameraDirector.js';

/**
 * Hook de inicialização completa e teardown seguro dos sistemas, grupos físicos,
 * listeners de eventos e atalhos de teclado da MainScene.
 */
export function setupMainSceneWorld(scene) {
  const { width, height } = setupCrispScene(scene);
  scene.logicalWidth = width;
  scene.logicalHeight = height;
  scene.runEnded = false;
  scene.pauseMenuOpen = false;
  scene.secretModeModalOpen = false;
  scene.drunkFxShopSuppressed = false;
  scene.enemies = [];
  scene.enemyProjectiles = [];
  scene.drinks = [];
  scene.goldenCharacter = null;
  scene.brenoBoss = null;
  scene.brenoGirlfriend = null;
  scene.brenoArenaLeft = null;
  scene.fallingPlatformDebris = [];
  scene.brenoAI = new BrenoAI();
  scene.brenoCheirarPoOverlay = null;
  scene.brenoCheirarPoActive = false;
  scene._brenoTremorTimerMs = 0;
  scene.boss = null;
  scene.bossArenaLeft = null;
  scene.miguelAI = new MiguelAI();
  scene.miguelStonedOverlay = null;
  scene.miguelStonedActive = false;
  scene.activeBurstsCount = 0;
  scene._lastVisualAttackId = 0;
  scene.drinkRankById = Object.fromEntries(
    DRINKS.map((drink) => [drink.id, drink.rarityRank ?? 1])
  );

  registerDefaultSoundBank(audioManager);
  scene.audio = audioManager;
  scene.musicDirector = new MusicDirector({ audio: audioManager });
  scene.musicDirector.silenceForPhaseIntro();
  scene.effects = new EffectsManager(scene);
  scene.drunkEffect = new DrunkEffect(scene);
  scene.parallaxBackdrop = new ParallaxBackdrop(scene, {
    width,
    height,
    seed: `${scene.baseRunSeed}-bg`,
    photoTextureKey: 'phase1_role_da_liberdade',
    photoTextureKeys: [
      'phase1_role_da_liberdade',
      'phase2_vagabaile',
      'phase3_vergueiro',
      'phase4_madame',
    ],
  });
  scene.acougueHeatOverlay = scene.add
    .rectangle(width / 2, height / 2, width, height, 0xef2929, 0)
    .setDepth(18)
    .setScrollFactor(0)
    .setVisible(false);
  scene.cameras.main.fadeIn?.(260, 9, 13, 22);

  scene.physics.world.gravity.y = PHYSICS.GRAVITY_Y;
  scene.physics.world.setBounds(0, 0, width * 6, height, true, false, true, false);
  scene.physics.world.resume?.();

  scene.cameras.main.removeBounds?.();
  scene.cameras.main.setScroll(0, 0);
  scene.hitstopTimerMs = 0;
  scene._hitstopBufferedIntent = {
    jump: false,
    dash: false,
    down: false,
    attackType: null,
    specialSlot: null,
    superTrigger: false,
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
  scene.pendingPhaseOpening = null;

  // Pista procedural horizontal contínua
  scene.platforms = scene.physics.add.staticGroup();
  scene.movingPlatforms = scene.physics.add.group({
    allowGravity: false,
    immovable: true,
  });
  scene.groundCollidersById = new Map();
  scene.platformCollidersById = new Map();
  scene.platformVisualGraphics = scene.add.graphics().setDepth(-5);
  scene.platformGenerator = new PlatformGenerator({ width, height });
  scene.trackSystem = new HorizontalTrackSystem({
    seed: scene.runSeed,
    screenWidth: width,
    screenHeight: height,
    onPlatformBroken: (plat) => {
      scene.audio?.play(SOUND_KEYS.PLATFORM_CRUMBLE);
      scene.effects?.platformCrumble(plat);
    },
  });
  scene.trackSystem.ensureChunksAround(240, 0);
  scene._syncTrackColliders();
  scene.currentLayout = scene.trackSystem.getActiveLayout();
  renderArenaPlatforms(scene.platformVisualGraphics, scene.currentLayout, 0);

  registerSpritesheetAnimations(scene, [
    ...CHARACTERS,
    ...ENEMY_TYPES,
    ...EXTRA_SPRITESHEET_LIST,
  ]);

  const characterData = getCharacterById(scene.selectedCharacterId);
  const spawnX = 220;
  const spawnY = height - 90;
  scene.player = new Player(scene, spawnX, spawnY, characterData, PHYSICS, {
    continuousRun: true,
  });
  scene.physics.add.collider(
    scene.player.collider,
    scene.platforms,
    null,
    (_playerCollider, platform) =>
      shouldCollideWithPlatform(scene.player, platform?.body)
  );
  scene.physics.add.collider(
    scene.player.collider,
    scene.movingPlatforms,
    null,
    (_playerCollider, platform) =>
      shouldCollideWithPlatform(scene.player, platform?.body)
  );

  // Dificuldade, Fases, Spawn, IA e Formigas
  scene.difficultySystem = new DifficultySystem();
  scene.phaseSystem = new PhaseSystem({
    onPhaseChanged: (transition) => scene._handlePhaseChanged(transition),
  });
  scene.spawnSystem = new SpawnSystem({
    screenWidth: width,
    seed: scene.runSeed,
    onAllDefeated: (snapshot) => {
      scene.events.emit('enemies:all-defeated', snapshot);
    },
  });
  scene.enemyAI = new EnemyAI({
    physics: PHYSICS,
    platformConfig: PLATFORM_CONFIG,
    screenWidth: width,
  });
  scene.enemyGroup = scene.physics.add.group();
  scene.physics.add.collider(
    scene.enemyGroup,
    scene.platforms,
    null,
    (enemyCollider, platform) =>
      shouldCollideWithPlatform(enemyCollider?.entityRef, platform?.body)
  );
  scene.physics.add.collider(
    scene.enemyGroup,
    scene.movingPlatforms,
    null,
    (enemyCollider, platform) =>
      shouldCollideWithPlatform(enemyCollider?.entityRef, platform?.body)
  );

  scene.antManager = new AntManager({
    scene,
    platforms: scene.platforms,
    movingPlatforms: scene.movingPlatforms,
    onAntSquished: (ant) => {
      scene.effects?.antSquish(ant.getCombatOrigin());
      scene.audio?.play(SOUND_KEYS.ANT_SQUISH);
    },
    onHostileKilled: (ant) => {
      const o = ant.getCombatOrigin();
      scene.effects?.sparks(o.x, o.y, 0x94a3b8, 8);
    },
    onAllyHit: (target) => {
      const o = getEntityOrigin(target, null);
      if (o) scene.effects?.sparks(o.x, o.y, 0xfbbf24, 7);
    },
  });

  // Bebidas
  scene.drinkSystem = new DrinkSystem({
    screenWidth: width,
    seed: `${scene.runSeed}-drinks`,
  });
  scene.drinkEffectManager = new DrinkEffectManager();
  scene.drinkGroup = scene.physics.add.group();
  scene.physics.add.collider(scene.drinkGroup, scene.platforms);
  scene.physics.add.collider(scene.drinkGroup, scene.movingPlatforms);
  scene.physics.add.overlap(
    scene.player.collider,
    scene.drinkGroup,
    (_playerCollider, drinkCollider) => {
      const drinkEntity = scene.drinks.find(
        (item) => item.collider === drinkCollider
      );
      if (drinkEntity) {
        scene._collectDrink(drinkEntity);
      }
    }
  );

  // Upgrades, Aparência, Tooltip e Lojas
  scene.appearanceSystem = new CharacterAppearanceSystem();
  scene.upgradeSystem = new UpgradeSystem({
    seed: `${scene.baseRunSeed}-upgrades`,
    onUpgradesChanged: (acquiredUpgrades) =>
      scene._handleUpgradesChanged(acquiredUpgrades),
  });
  scene.tooltip = new Tooltip(scene);
  scene.goldenScheduler = new GoldenEventScheduler({
    seed: `${scene.baseRunSeed}-coquinho`,
  });
  scene.shopUI = new ShopUI(scene, {
    tooltip: scene.tooltip,
    onSelectOption: (optionIndex) =>
      scene._handleShopOptionSelected(optionIndex),
  });
  scene.shopSystem = new ShopSystem({
    upgradeSystem: scene.upgradeSystem,
    difficultySystem: scene.difficultySystem,
    onShopOpened: (session) => scene._onShopOpened(session),
    onShopClosed: (summary) => scene._onShopClosed(summary),
  });

  // RunManager e Bosses
  scene.runManager = new RunManager({
    characterId: characterData.id,
    characterName: characterData.name,
    seed: scene.baseRunSeed,
    totalEnemyTarget: scene.spawnSystem.totalTarget,
  });
  scene.bossAI = new BossAI({
    physics: PHYSICS,
    platformConfig: PLATFORM_CONFIG,
    screenWidth: width,
  });
  scene.bossGroup = scene.physics.add.group();
  scene.physics.add.collider(scene.bossGroup, scene.platforms);
  scene.physics.add.collider(scene.bossGroup, scene.movingPlatforms);

  // Eventos de cena
  scene._onOfficialShopVisit = (metadata = {}) => {
    scene.notifyOfficialShopVisit(metadata);
  };
  scene.events.on('shop:official-visit', scene._onOfficialShopVisit);

  scene._onDrinkBounce = (info) => {
    scene.effects?.drinkBounce(info);
    scene.audio?.play(SOUND_KEYS.DRINK_BOUNCE);
  };
  scene.events.on('drink:bounce', scene._onDrinkBounce);

  scene._onPlayerDash = (info) => {
    scene.audio?.play(SOUND_KEYS.DASH);
    scene.effects?.dashBurst(info, info.direction, info.slide);
  };
  scene.events.on('player:dash', scene._onPlayerDash);

  scene._onPlayerDashAfterimage = (info) => {
    scene.effects?.dashAfterimage(info);
  };
  scene.events.on('player:dash-afterimage', scene._onPlayerDashAfterimage);

  scene._onPlayerDoubleJump = (info) => {
    scene.effects?.doubleJumpBurst(info);
  };
  scene.events.on('player:double-jump', scene._onPlayerDoubleJump);

  scene._onPlayerDust = (info) => {
    scene.effects?.dustPuff?.(info);
  };
  scene.events.on('player:dust', scene._onPlayerDust);

  // Medidor de hits, invocações, CSS e Habilidade Super
  scene.specialMeter = new SpecialMeterSystem();
  scene.cssOverlay = new CssSpriteOverlay(scene);
  scene.summonManager = new SummonManager({
    scene,
    platforms: scene.platforms,
    movingPlatforms: scene.movingPlatforms,
    onSummonHitEnemy: (target, hitInfo) => {
      scene.specialMeter?.addHit({
        fromSummon: true,
        isCombo: Boolean(hitInfo?.attack?.isCombo),
      });
      const orig = getEntityOrigin(target);
      scene.effects?.hit(orig, hitInfo, {
        color: scene.player?.state?.color ?? 0x10b981,
      });
    },
  });

  scene.abilityRuntime = new AbilityRuntime({
    scene,
    player: scene.player,
    effects: scene.effects,
    antManager: scene.antManager,
    summonManager: scene.summonManager,
    meter: scene.specialMeter,
    drunkEffect: scene.drunkEffect,
    spawnDrink: (req) => scene._spawnDrink(req),
    getTargets: () => scene._getPlayerCombatTargets(),
    onClearAllStacks: () => {
      scene.specialRuntime?.clearPhaseStacks?.();
      scene.drinkEffectManager?.clear?.(scene.player?.state);
      scene.player?.setPowerMode?.(false, 0);
      scene.player?.syncBodyScale?.();
    },
  });

  // Entrada, combate, combos, especiais e HUD
  scene.inputController = new InputController(scene);
  const handlePlayerCombatHit = (target, hitInfo) => {
    const isSpecialOrSuperHit = Boolean(
      hitInfo?.fromSpecial ||
        hitInfo?.fromSuper ||
        hitInfo?.attack?.isCharacterSpecial ||
        hitInfo?.attack?.slot != null
    );
    const isCombo = Boolean(hitInfo?.attack?.isCombo);
    if (!isSpecialOrSuperHit) {
      scene.specialMeter?.addHit({ isCombo });
    }
    if (hitInfo?.attack?.isPogo) {
      scene.player?.applyPogoBounce?.();
      scene.player?.resetAirDash?.();
    }
    const origin = getEntityOrigin(target);
    scene._spawnBurstEffect(
      origin.x,
      origin.y,
      isCombo ? 0xfacc15 : 0x38bdf8,
      isCombo ? 24 : 16
    );
    scene.effects?.hit(origin, hitInfo, {
      color: scene.player?.state?.color ?? 0x38bdf8,
    });
    const seqLen =
      scene.combatSystem?.comboSystem?.getCurrentSequence?.().length ?? 0;
    const impactStep = resolveComboImpactStep(hitInfo, seqLen);
    const impactProfile = resolveComboImpactProfile(
      impactStep,
      CINEMATIC_CONFIG.COMBO_IMPACT,
      hitInfo
    );
    scene._triggerCameraImpact(
      impactProfile,
      hitInfo?.direction ?? scene.player?.facing ?? 1
    );
    scene.audio?.play(impactProfile.soundKey);
    scene._triggerHitstop(resolveHitstopDuration(hitInfo));
    if (isCombo && target.isDead?.()) {
      scene._triggerHitstop(CINEMATIC_CONFIG.COMBO_KILL_HITSTOP_MS);
    }
  };

  scene.comboEffectRuntime = new ComboEffectRuntime({
    scene,
    player: scene.player,
    effects: scene.effects,
    antManager: scene.antManager,
    onHit: handlePlayerCombatHit,
  });
  scene.specialRuntime = new CharacterSpecialRuntime({
    scene,
    player: scene.player,
    meter: scene.specialMeter,
    effects: scene.effects,
    comboEffectRuntime: scene.comboEffectRuntime,
    summonManager: scene.summonManager,
    cssOverlay: scene.cssOverlay,
    upgradeSystem: scene.upgradeSystem,
    goldenScheduler: scene.goldenScheduler,
    drinkSystem: scene.drinkSystem,
    getTargets: () => scene._getPlayerCombatTargets(),
    onHitTarget: handlePlayerCombatHit,
    onGrantDrink: (drinkData) => {
      if (!drinkData) return;
      const res = scene.drinkEffectManager?.applyDrink?.(drinkData, scene.player.state);
      scene._spawnDrinkPickupDetails?.(
        drinkData,
        res?.healedAmount ?? 0,
        drinkData.colorHex ?? '#f43f5e'
      );
      scene.runManager?.registerDrinkCollected?.();
      scene._syncPlayerDrinkFeedback?.();
    },
    onUpgradesUpdated: (grantedUpgrade) => {
      scene.player.state.setUpgrades(
        scene.upgradeSystem.getActiveModifiers(),
        scene.upgradeSystem.getAcquiredIds()
      );
      const specialEffect = grantedUpgrade?.temporaryDrinkEffect;
      if (specialEffect && scene.drinkEffectManager) {
        scene.drinkEffectManager.applyDrink(
          {
            ...specialEffect,
            id: `${grantedUpgrade.id}_effect`,
            name: grantedUpgrade.name,
          },
          scene.player.state
        );
        scene._syncPlayerDrinkFeedback?.();
      }
      scene.player.syncBodyScale?.();
    },
  });
  scene.combatSystem = new CombatSystem({
    comboSystem: new ComboSystem(SIMPLE_COMBOS, undefined, {
      characterId: scene.selectedCharacterId,
    }),
    onHit: handlePlayerCombatHit,
    onAttackStart: (attack, owner) => {
      scene.comboEffectRuntime?.handleAttackStart(attack, {
        player: owner ?? scene.player,
        targets: scene._getPlayerCombatTargets(),
      });
    },
  });

  scene.hitboxGraphics = scene.add.graphics().setDepth(50);
  scene.hud = new Hud(
    scene,
    scene.player.state.getSnapshot(),
    scene.spawnSystem.getSnapshot(),
    { tooltip: scene.tooltip }
  );
  scene.abilityHud = new AbilityHud(scene, { width, height, hud: scene.hud });
  scene.abilityHud.setPhase(scene.phaseSystem.getPhase());
  scene.abilityHud.update(
    scene.abilityRuntime.getSnapshot(),
    scene.player.state.ability,
    scene.player.getDashSnapshot()
  );
  scene.specialMeterHud = new SpecialMeterHud(scene, {
    width,
    height,
    specials: getSpecialsForCharacter(scene.selectedCharacterId),
    superDef: scene.player.state.ability,
  });
  scene.comboGuide = new ComboGuide(scene, undefined, SIMPLE_COMBOS, {
    characterId: scene.selectedCharacterId,
    superDef: scene.player.state.ability,
  });
  scene.lastPlayerHp = scene.player.state.currentHp;
  scene._lastHudStatsKey = '';

  registerMainSceneKeyboard(scene);

  scene._createControlsHint(width);
  scene._createPauseMenu(width, height);

  scene.runEndText = scene.add
    .text(width / 2, height / 2, '', {
      fontFamily: TYPOGRAPHY.DISPLAY,
      fontSize: '28px',
      fontStyle: 'bold',
      color: '#f8fafc',
      backgroundColor: '#0f172a',
      padding: { x: 18, y: 12 },
      align: 'center',
    })
    .setOrigin(0.5)
    .setDepth(60)
    .setScrollFactor(0)
    .setVisible(false);

  scene._createPhaseArrowIndicator(width, height);

  scene.phaseOpeningSystem = new PhaseOpeningSystem({
    config: PHASE_OPENING_CONFIG,
    onIntroStart: (phase) => scene._onPhaseOpeningStart(phase),
    onIntroUpdate: (snap) => scene._onPhaseOpeningUpdate(snap),
    onIntroComplete: (phase) => scene._onPhaseOpeningComplete(phase),
  });
  scene.devToolsController = scene.isDevToolsAvailable
    ? new DevToolsController({
        phaseSystem: scene.phaseSystem,
        difficultySystem: scene.difficultySystem,
        shopSystem: scene.shopSystem,
        spawnSystem: scene.spawnSystem,
        trackSystem: scene.trackSystem,
        drinkSystem: scene.drinkSystem,
        drinkEffectManager: scene.drinkEffectManager,
        upgradeSystem: scene.upgradeSystem,
        goldenScheduler: scene.goldenScheduler,
        runManager: scene.runManager,
        antManager: scene.antManager,
        phaseOpeningSystem: scene.phaseOpeningSystem,
        getPlayerState: () => scene.player?.state ?? null,
        onPhaseApplied: (result) => scene._applyDevToolsPhaseChange(result),
      })
    : null;
  scene.phaseOpeningSystem.start(scene.phaseSystem.getPhase(1));
  scene._createDrinkTimerCamera(width, height);

  scene.events.once('shutdown', () => scene._cleanupScene());
}

export function registerMainSceneKeyboard(scene) {
  scene._onPauseKeyDown = () => {
    if (scene.secretModeModalOpen) return;
    if (!scene.pauseMenuOpen && scene.comboGuide?.visible) {
      scene._toggleComboGuide();
      return;
    }
    scene._togglePauseMenu();
  };
  scene.pauseKeyEvents = ['keydown-ESC', 'keydown-P'];
  for (const eventName of scene.pauseKeyEvents) {
    scene.input.keyboard.on(eventName, scene._onPauseKeyDown);
  }

  scene._onComboGuideKeyDown = (event) => {
    event?.preventDefault?.();
    if (
      scene.runEnded ||
      scene.pauseMenuOpen ||
      scene.secretModeModalOpen ||
      scene.shopSystem?.isOpen()
    ) {
      return;
    }
    if (scene.phaseOpeningSystem?.isActive?.()) return;
    scene._toggleComboGuide();
  };
  scene.input.keyboard.on('keydown-TAB', scene._onComboGuideKeyDown);

  scene.isDevToolsAvailable = isDevEnvironment();
  if (scene.isDevToolsAvailable) {
    scene.secretSequence = new KeySequenceDetector(['1', '2', '3', '4', '5']);
    scene._onSecretKeyDown = (event) => scene._handleSecretKeyDown(event);
    scene.input.keyboard.on('keydown', scene._onSecretKeyDown);
    scene._onSecretModalKeyDown = (event) => {
      if (!scene.secretModeModalOpen) return;
      scene._getSecretModeModal().handleKeyDown(event);
    };
    scene.input.keyboard.on('keydown', scene._onSecretModalKeyDown);
  }
}

export function cleanupMainScene(scene) {
  const safeRun = (fn) => {
    try {
      fn();
    } catch {
      // Protege o SceneManager contra objetos já descartados durante o shutdown do Phaser
    }
  };

  safeRun(() => {
    if (scene._onOfficialShopVisit) {
      scene.events.off('shop:official-visit', scene._onOfficialShopVisit);
    }
    if (scene._onDrinkBounce) {
      scene.events.off('drink:bounce', scene._onDrinkBounce);
    }
    if (scene._onPlayerDash) {
      scene.events.off('player:dash', scene._onPlayerDash);
      scene.events.off('player:dash-afterimage', scene._onPlayerDashAfterimage);
      if (scene._onPlayerDoubleJump) {
        scene.events.off('player:double-jump', scene._onPlayerDoubleJump);
        if (scene._onPlayerDust) {
          scene.events.off('player:dust', scene._onPlayerDust);
        }
      }
    }
    for (const eventName of scene.pauseKeyEvents ?? []) {
      scene.input?.keyboard?.off?.(eventName, scene._onPauseKeyDown);
    }
    if (scene._onComboGuideKeyDown) {
      scene.input?.keyboard?.off?.('keydown-TAB', scene._onComboGuideKeyDown);
    }
    if (scene._onSecretKeyDown) {
      scene.input?.keyboard?.off?.('keydown', scene._onSecretKeyDown);
    }
    if (scene._onSecretModalKeyDown) {
      scene.input?.keyboard?.off?.('keydown', scene._onSecretModalKeyDown);
    }
    if (scene.cameraDirector) {
      scene.cameraDirector.destroy();
    } else if (scene._syncDrinkTimerCamera) {
      scene.events.off('postupdate', scene._syncDrinkTimerCamera);
    }
  });
  safeRun(() => {
    if (scene.physics?.world) {
      scene.physics.world.timeScale = 1;
    }
  });
  safeRun(() => scene.phaseOpeningSystem?.cancel());
  safeRun(() => scene.phaseBannerOverlay?.destroy());
  safeRun(() => scene.controlsHintBanner?.destroy());
  safeRun(() => scene.pauseMenuModal?.destroy());
  safeRun(() => scene.parallaxBackdrop?.destroy());
  safeRun(() => scene.secretModeModalController?.destroy());
  safeRun(() => scene.secretModeModal?.destroy?.(true));
  safeRun(() => scene.abilityRuntime?.reset());
  safeRun(() => scene.specialRuntime?.reset());
  safeRun(() => scene.summonManager?.clear());
  safeRun(() => scene.cssOverlay?.destroy());
  safeRun(() => scene.specialMeterHud?.destroy());
  safeRun(() => scene.antManager?.clear());
  safeRun(() => scene.drunkEffect?.teardown());
  safeRun(() => scene.effects?.dispose());
  safeRun(() => scene.musicDirector?.reset());
  safeRun(() => scene.drinkSystem?.stop());
  safeRun(() => scene.drinkEffectManager?.clear(scene.player?.state));
  safeRun(() => scene._clearEnemyProjectiles());
  safeRun(() => scene.comboEffectRuntime?.destroy());
  safeRun(() => scene._getDrinkController().clearAllDrinks());
  safeRun(() => scene._clearGoldenCharacter());
  safeRun(() => scene._getBossController().destroy());
  safeRun(() => scene.shopUI?.destroy());
  safeRun(() => scene.shopSystem?.reset());
  safeRun(() => scene.tooltip?.destroy());
  safeRun(() => {
    for (const enemy of [...(scene.enemies ?? [])]) {
      scene.spawnSystem?.unregisterActiveEnemy(enemy.id);
      enemy?.destroy?.();
    }
    scene.enemies = [];
    scene.enemyProjectiles = [];
  });
  safeRun(() => scene.player?.destroy());
  safeRun(() => scene.hud?.destroy());
  safeRun(() => scene.abilityHud?.destroy());
  safeRun(() => scene.comboGuide?.destroy());
  safeRun(() => scene.platformVisualGraphics?.destroy());
}
