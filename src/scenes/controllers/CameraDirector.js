import { SOUND_KEYS } from '../../audio/SoundBank.js';
import { BRENO_CONFIG } from '../../constants/boss.js';
import { CINEMATIC_CONFIG } from '../../constants/expansion.js';
import { HORIZONTAL_TRACK_CONFIG } from '../../constants/platforms.js';
import { syncUiCameraObjects } from '../../ui/UiCameraLayer.js';

export function resolveHitstopDuration(hitInfo, config = CINEMATIC_CONFIG) {
  const table =
    config?.HITSTOP_BY_CATEGORY ?? CINEMATIC_CONFIG.HITSTOP_BY_CATEGORY;
  if (!table) return 0;
  if (hitInfo?.attack?.isCombo) {
    return table.COMBO ?? 75;
  }
  const type = hitInfo?.attack?.type;
  if (type && table[type] != null) {
    return table[type];
  }
  return table.LIGHT ?? 20;
}

export function computeDynamicLookahead(
  currentLookahead,
  facing = 1,
  velocityX = 0,
  deltaMs = 16.67,
  config = HORIZONTAL_TRACK_CONFIG
) {
  const base = config?.CAMERA_LOOKAHEAD_X ?? 140;
  const velFactor = config?.CAMERA_LOOKAHEAD_VEL_FACTOR ?? 0.22;
  const maxX = config?.CAMERA_LOOKAHEAD_MAX_X ?? 200;
  const smoothing = config?.CAMERA_LOOKAHEAD_SMOOTHING ?? 0.1;

  const dir = facing < 0 ? -1 : 1;
  const rawTarget = dir * base + (velocityX ?? 0) * velFactor;
  const target = Math.max(-maxX, Math.min(maxX, rawTarget));
  const lerp =
    1 - Math.pow(1 - smoothing, Math.min(3, Math.max(0, deltaMs) / 16.67));
  return currentLookahead + (target - currentLookahead) * lerp;
}

export function resolveComboImpactStep(hitInfo, sequenceLength = 0) {
  if (hitInfo?.attack?.isCombo) return 3;
  if (sequenceLength >= 2) return 2;
  return 1;
}

export function resolveComboImpactProfile(
  step,
  config = CINEMATIC_CONFIG.COMBO_IMPACT,
  hitInfo = null
) {
  const cfg = config ?? CINEMATIC_CONFIG.COMBO_IMPACT;
  const clampedStep = Math.max(1, Math.min(3, Math.floor(step || 1)));
  const attackType = hitInfo?.attack?.type;
  let soundKey = SOUND_KEYS.ATTACK_LIGHT;
  if (clampedStep >= 3) {
    soundKey = SOUND_KEYS.COMBO_HIT;
  } else if (
    clampedStep === 2 ||
    attackType === 'HEAVY' ||
    attackType === 'SPECIAL'
  ) {
    soundKey = SOUND_KEYS.ATTACK_HEAVY;
  }

  return {
    step: clampedStep,
    zoom: cfg.ZOOM_BY_STEP?.[clampedStep] ?? 1.1,
    rotationRad: cfg.ROTATION_RAD_BY_STEP?.[clampedStep] ?? 0.012,
    shakeDurationMs: cfg.SHAKE_DURATION_BY_STEP?.[clampedStep] ?? 75,
    shakeIntensity: cfg.SHAKE_INTENSITY_BY_STEP?.[clampedStep] ?? 0.0025,
    holdMs: cfg.HOLD_MS_BY_STEP?.[clampedStep] ?? 240,
    soundKey,
  };
}

export function stepCameraImpactState(
  state,
  deltaMs = 16.67,
  config = CINEMATIC_CONFIG.COMBO_IMPACT
) {
  const cfg = config ?? CINEMATIC_CONFIG.COMBO_IMPACT;
  const defaultZoom = cfg.DEFAULT_ZOOM ?? 1.0;
  const next = {
    currentZoom: state?.currentZoom ?? defaultZoom,
    targetZoom: state?.targetZoom ?? defaultZoom,
    currentRotation: state?.currentRotation ?? 0,
    targetRotation: state?.targetRotation ?? 0,
    holdTimerMs: Math.max(0, (state?.holdTimerMs ?? 0) - Math.max(0, deltaMs)),
    lastStep: state?.lastStep ?? 0,
  };

  if (next.holdTimerMs <= 0) {
    next.targetZoom = defaultZoom;
    next.targetRotation = 0;
    next.lastStep = 0;
  }

  const frames = Math.min(3, Math.max(0, deltaMs) / 16.67);
  const zoomRate =
    next.targetZoom > next.currentZoom
      ? cfg.ZOOM_IN_LERP ?? 0.28
      : cfg.ZOOM_OUT_LERP ?? 0.1;
  const zoomLerp = 1 - Math.pow(1 - zoomRate, frames);
  const rotLerp = 1 - Math.pow(1 - (cfg.ROTATION_LERP ?? 0.14), frames);

  next.currentZoom += (next.targetZoom - next.currentZoom) * zoomLerp;
  next.currentRotation += (next.targetRotation - next.currentRotation) * rotLerp;

  if (
    next.holdTimerMs <= 0 &&
    Math.abs(next.currentZoom - defaultZoom) < 0.001
  ) {
    next.currentZoom = defaultZoom;
  }
  if (next.holdTimerMs <= 0 && Math.abs(next.currentRotation) < 0.0005) {
    next.currentRotation = 0;
  }

  return next;
}

export function resolveSpecialFocusProfile(
  isSuper = false,
  config = CINEMATIC_CONFIG.SPECIAL_ACTIVATION
) {
  const cfg = config ?? CINEMATIC_CONFIG.SPECIAL_ACTIVATION ?? {};
  const fallback = isSuper
    ? {
        pauseMs: 2000,
        zoom: 1.75,
        rotationRad: 0.026,
        holdAfterPauseMs: 420,
        zoomInLerp: 0.14,
        zoomOutLerp: 0.08,
        focusBlendX: 0.95,
        focusBlendY: 0.82,
      }
    : {
        pauseMs: 1200,
        zoom: 1.45,
        rotationRad: 0.016,
        holdAfterPauseMs: 260,
        zoomInLerp: 0.16,
        zoomOutLerp: 0.1,
        focusBlendX: 0.85,
        focusBlendY: 0.72,
      };
  const chosen = isSuper ? cfg.SUPER : cfg.NORMAL;
  return { ...fallback, ...(chosen ?? {}), isSuper: Boolean(isSuper) };
}

export function stepSpecialFocusState(state, deltaMs = 16.67) {
  if (!state) {
    return { state: null, completed: false };
  }
  const dt = Math.max(0, Number(deltaMs) || 0);
  const frames = Math.min(3, dt / 16.67);
  const zoomRate = state.zoomInLerp ?? 0.16;
  const zoomLerp = 1 - Math.pow(1 - zoomRate, frames);
  const rotLerp = 1 - Math.pow(1 - 0.16, frames);

  const nextZoom =
    state.currentZoom + (state.targetZoom - state.currentZoom) * zoomLerp;
  const nextRot =
    state.currentRotation +
    (state.targetRotation - state.currentRotation) * rotLerp;
  const remainingMs = Math.max(0, (state.remainingMs ?? 0) - dt);

  return {
    state: {
      ...state,
      currentZoom: nextZoom,
      currentRotation: nextRot,
      remainingMs,
    },
    completed: remainingMs <= 0,
  };
}

/**
 * Executa 1 passo de hitstop (enfileirando inputs sem perder comandos) e retorna
 * `true` se o frame atual ainda estiver pausado em hitstop.
 */
export function stepSceneHitstop(scene, delta) {
  if (!(scene.hitstopTimerMs > 0)) return false;

  if (scene.inputController && !scene.shopSystem?.isOpen()) {
    const nowMs = scene.time?.now ?? null;
    const moveDuringHitstop = scene.inputController.readMovementIntent();
    const combatDuringHitstop = scene.inputController.readCombatIntent(nowMs);
    if (moveDuringHitstop?.jumpJustPressed || moveDuringHitstop?.jump) {
      scene._hitstopBufferedIntent.jump = true;
    }
    if (moveDuringHitstop?.dash) {
      scene._hitstopBufferedIntent.dash = true;
    }
    if (moveDuringHitstop?.down) {
      scene._hitstopBufferedIntent.down = true;
    }
    if (combatDuringHitstop?.superTrigger) {
      scene._hitstopBufferedIntent.superTrigger = true;
      scene._hitstopBufferedIntent.specialSlot = null;
      scene._hitstopBufferedIntent.attackType = null;
      scene._hitstopBufferedIntent.dash = false;
    } else if (combatDuringHitstop?.specialSlot) {
      scene._hitstopBufferedIntent.specialSlot = combatDuringHitstop.specialSlot;
      scene._hitstopBufferedIntent.attackType = null;
      scene._hitstopBufferedIntent.dash = false;
    } else if (combatDuringHitstop?.attackType) {
      scene._hitstopBufferedIntent.attackType = combatDuringHitstop.attackType;
    }
  }
  scene.hitstopTimerMs = Math.max(0, scene.hitstopTimerMs - delta);
  if (scene.hitstopTimerMs <= 0 && !scene.shopSystem?.isOpen()) {
    scene.physics?.world?.resume?.();
  }
  return true;
}

/**
 * Controlador de câmera da MainScene:
 * - Câmera dedicada de UI livre de pós-processamento de bebida
 * - Hitstop e impacto de combo (zoom/rotação)
 * - Seguimento horizontal com lookahead dinâmico e limites do mundo físico
 */
export class CameraDirector {
  constructor(scene) {
    this.scene = scene;
    this._syncUiCameraHandler = null;
  }

  setupUiCamera(width, height) {
    const scene = this.scene;
    if (typeof scene.cameras?.add !== 'function') return;

    // Câmera dedicada de UI/modais acima da câmera principal, livre de pós-processamento de bebida
    scene.uiCamera = scene.cameras.add(0, 0, width, height);
    scene.uiCamera.setScroll(0, 0);
    scene.drinkTimerCamera = scene.uiCamera;

    const cameraState = {
      uiObjects: new WeakSet(),
      worldObjects: new WeakSet(),
    };
    this._syncUiCameraHandler = () => {
      const excluded = new Set();
      if (scene.acougueHeatOverlay) excluded.add(scene.acougueHeatOverlay);
      if (scene.abilityRuntime?.confetti) excluded.add(scene.abilityRuntime.confetti);
      if (scene.abilityRuntime?.revolutionBg) excluded.add(scene.abilityRuntime.revolutionBg);
      if (scene.abilityRuntime?.revolutionVideo) {
        excluded.add(scene.abilityRuntime.revolutionVideo);
      }
      if (scene.specialRuntime?.slowmoOverlay) {
        excluded.add(scene.specialRuntime.slowmoOverlay);
      }

      syncUiCameraObjects(
        scene.cameras.main,
        scene.uiCamera,
        scene.children?.list ?? [],
        cameraState,
        { excluded }
      );
    };
    scene._syncDrinkTimerCamera = this._syncUiCameraHandler;
    scene.events.on('postupdate', this._syncUiCameraHandler);
    this._syncUiCameraHandler();
  }

  triggerHitstop(durationMs = 60) {
    const scene = this.scene;
    if (!(durationMs > 0) || scene.runEnded || scene.pauseMenuOpen) return;
    scene.hitstopTimerMs = Math.max(scene.hitstopTimerMs, durationMs);
    scene.physics?.world?.pause?.();
  }

  isSpecialFreezeActive() {
    return Boolean(
      this.scene?._specialFreeze && this.scene._specialFreeze.remainingMs > 0
    );
  }

  triggerSpecialDramaticFocus({
    isSuper = false,
    direction = 1,
    pauseMs = null,
    holdAfterPauseMs = null,
    midwayDelayMs = null,
    onMidway = null,
    onComplete = null,
    config = CINEMATIC_CONFIG.SPECIAL_ACTIVATION,
  } = {}) {
    const scene = this.scene;
    if (!scene || scene.runEnded || scene.pauseMenuOpen) {
      onMidway?.();
      onComplete?.();
      return false;
    }

    const profile = resolveSpecialFocusProfile(isSuper, config);
    const totalPauseMs =
      typeof pauseMs === 'number' && pauseMs > 0 ? pauseMs : profile.pauseMs;
    const dir = direction < 0 ? -1 : 1;
    const cam = scene.cameras?.main;
    const currentZoom =
      scene._specialFreeze?.currentZoom ??
      scene._cameraImpact?.currentZoom ??
      cam?.zoom ??
      CINEMATIC_CONFIG.COMBO_IMPACT?.DEFAULT_ZOOM ??
      1.0;
    const currentRotation =
      scene._specialFreeze?.currentRotation ??
      scene._cameraImpact?.currentRotation ??
      0;

    scene._specialFreeze = {
      isSuper: profile.isSuper,
      remainingMs: totalPauseMs,
      totalMs: totalPauseMs,
      elapsedMs: 0,
      midwayDelayMs:
        typeof midwayDelayMs === 'number' && midwayDelayMs >= 0
          ? midwayDelayMs
          : null,
      midwayFired: false,
      onMidway,
      currentZoom,
      targetZoom: profile.zoom,
      currentRotation,
      targetRotation: dir * profile.rotationRad,
      holdAfterPauseMs:
        typeof holdAfterPauseMs === 'number' && holdAfterPauseMs >= 0
          ? holdAfterPauseMs
          : profile.holdAfterPauseMs,
      zoomInLerp: profile.zoomInLerp,
      zoomOutLerp: profile.zoomOutLerp,
      focusBlendX: profile.focusBlendX,
      focusBlendY: profile.focusBlendY,
      baseScrollX: cam?.scrollX ?? 0,
      onComplete,
    };

    scene.physics?.world?.pause?.();
    return true;
  }

  stepSpecialFreeze(delta = 16.67) {
    const scene = this.scene;
    if (!scene?._specialFreeze) return false;

    const { state: next, completed } = stepSpecialFocusState(
      scene._specialFreeze,
      delta
    );
    next.elapsedMs = (scene._specialFreeze.elapsedMs ?? 0) + Math.max(0, Number(delta) || 0);
    scene._specialFreeze = next;

    if (
      !next.midwayFired &&
      typeof next.midwayDelayMs === 'number' &&
      next.elapsedMs >= next.midwayDelayMs
    ) {
      next.midwayFired = true;
      next.onMidway?.();
    }

    const cam = scene.cameras?.main;
    if (cam) {
      const playerOrigin = scene.player?.getCombatOrigin?.() ?? {
        x: scene.player?.x ?? (scene.logicalWidth ?? 960) / 2,
        y: scene.player?.y ?? (scene.logicalHeight ?? 540) / 2,
      };
      const logicalW = scene.logicalWidth ?? 960;
      const logicalH = scene.logicalHeight ?? 540;
      const zoomDenom = Math.max(0.01, next.targetZoom - 1);
      const zoomBlend = Math.max(
        0,
        Math.min(1, (next.currentZoom - 1) / zoomDenom)
      );
      const targetScrollX = Math.max(0, playerOrigin.x - logicalW / 2);
      const baseScrollX = next.baseScrollX ?? cam.scrollX ?? 0;
      const focusScrollX =
        baseScrollX +
        (targetScrollX - baseScrollX) * (zoomBlend * (next.focusBlendX ?? 0.85));
      const focusScrollY =
        (playerOrigin.y - logicalH / 2) * (zoomBlend * (next.focusBlendY ?? 0.72));

      cam.setZoom?.(next.currentZoom);
      cam.setScroll?.(focusScrollX, focusScrollY);
      cam.setRotation?.(next.currentRotation);
    }

    if (completed) {
      const doneState = scene._specialFreeze;
      scene._specialFreeze = null;

      // Transfere o estado atual da câmera para _cameraImpact para retorno suave à câmera padrão (1.0x)
      scene._cameraImpact = {
        currentZoom: doneState.currentZoom,
        targetZoom: doneState.currentZoom,
        currentRotation: doneState.currentRotation,
        targetRotation: doneState.currentRotation,
        holdTimerMs: doneState.holdAfterPauseMs ?? 260,
        lastStep: doneState.isSuper ? 4 : 3,
      };

      if (
        !scene.shopSystem?.isOpen?.() &&
        !scene.pauseMenuOpen &&
        !scene.runEnded &&
        !(scene.hitstopTimerMs > 0)
      ) {
        scene.physics?.world?.resume?.();
      }

      doneState.onComplete?.();
    }

    return true;
  }

  clearSpecialFreeze() {
    if (this.scene?._specialFreeze) {
      this.scene._specialFreeze = null;
    }
  }

  /**
   * Aplica apenas o zoom cinematográfico focado no jogador sem pausa adicional de física
   * (usado por especiais que já possuem sua própria pausa de ação, como MILO HOJE).
   */
  triggerSpecialZoomOnly({
    isSuper = false,
    direction = 1,
    holdMs = null,
    config = CINEMATIC_CONFIG.SPECIAL_ACTIVATION,
  } = {}) {
    const scene = this.scene;
    if (!scene || scene.runEnded || scene.pauseMenuOpen) return false;
    const profile = resolveSpecialFocusProfile(isSuper, config);
    const dir = direction < 0 ? -1 : 1;
    const defaultZoom = CINEMATIC_CONFIG.COMBO_IMPACT?.DEFAULT_ZOOM ?? 1.0;

    if (!scene._cameraImpact) {
      scene._cameraImpact = {
        currentZoom: scene.cameras?.main?.zoom ?? defaultZoom,
        targetZoom: defaultZoom,
        currentRotation: 0,
        targetRotation: 0,
        holdTimerMs: 0,
        lastStep: 0,
      };
    }

    scene._cameraImpact.targetZoom = Math.max(
      scene._cameraImpact.holdTimerMs > 0 ? scene._cameraImpact.targetZoom : defaultZoom,
      profile.zoom
    );
    scene._cameraImpact.targetRotation = dir * profile.rotationRad;
    scene._cameraImpact.holdTimerMs = Math.max(
      scene._cameraImpact.holdTimerMs,
      holdMs ?? profile.pauseMs
    );
    scene._cameraImpact.lastStep = Math.max(
      scene._cameraImpact.lastStep,
      isSuper ? 4 : 3
    );
    scene._cameraImpact.baseScrollX = scene.cameras?.main?.scrollX ?? 0;
    return true;
  }

  /**
   * Mantém o zoom e foco de `_cameraImpact` ativos durante pausas de ação
   * (como a dança do MILO HOJE ou a sequência bebendo da Velha Barreira).
   */
  stepCameraImpactDuringPause(delta = 16.67) {
    const scene = this.scene;
    if (!scene?._cameraImpact) return false;

    scene._cameraImpact = stepCameraImpactState(scene._cameraImpact, delta);
    const cam = scene.cameras?.main;
    if (!cam) return true;

    const impactZoom = scene._cameraImpact.currentZoom ?? 1;
    const maxImpactZoom = Math.max(
      CINEMATIC_CONFIG.COMBO_IMPACT?.ZOOM_BY_STEP?.[3] ?? 1.24,
      scene._cameraImpact.targetZoom ?? 1,
      impactZoom
    );
    const zoomBlend =
      maxImpactZoom > 1
        ? Math.max(0, Math.min(1, (impactZoom - 1) / (maxImpactZoom - 1)))
        : 0;
    const playerOrigin = scene.player?.getCombatOrigin?.() ?? {
      x: scene.player?.x ?? (scene.logicalWidth ?? 960) / 2,
      y: scene.player?.y ?? (scene.logicalHeight ?? 540) / 2,
    };
    const logicalW = scene.logicalWidth ?? 960;
    const logicalH = scene.logicalHeight ?? 540;
    const baseScrollX =
      scene._cameraImpact.baseScrollX ?? cam.scrollX ?? 0;
    const targetScrollX = Math.max(0, playerOrigin.x - logicalW / 2);
    const focusScrollX =
      baseScrollX + (targetScrollX - baseScrollX) * (zoomBlend * 0.85);
    const focusScrollY =
      (playerOrigin.y - logicalH / 2) * (zoomBlend * 0.72);

    cam.setZoom?.(impactZoom);
    cam.setScroll?.(focusScrollX, focusScrollY);
    cam.setRotation?.(scene._cameraImpact.currentRotation ?? 0);
    return true;
  }

  triggerCameraImpact(profile, direction = 1) {
    const scene = this.scene;
    if (!profile) return;
    if (!scene._cameraImpact) {
      scene._cameraImpact = {
        currentZoom: CINEMATIC_CONFIG.COMBO_IMPACT?.DEFAULT_ZOOM ?? 1.0,
        targetZoom: CINEMATIC_CONFIG.COMBO_IMPACT?.DEFAULT_ZOOM ?? 1.0,
        currentRotation: 0,
        targetRotation: 0,
        holdTimerMs: 0,
        lastStep: 0,
      };
    }
    const dir = direction < 0 ? -1 : 1;
    const tiltSign = profile.step % 2 === 0 ? -dir : dir;
    scene._cameraImpact.targetZoom = Math.max(
      scene._cameraImpact.holdTimerMs > 0 ? scene._cameraImpact.targetZoom : 1.0,
      profile.zoom
    );
    scene._cameraImpact.targetRotation = tiltSign * profile.rotationRad;
    scene._cameraImpact.holdTimerMs = Math.max(
      scene._cameraImpact.holdTimerMs,
      profile.holdMs
    );
    scene._cameraImpact.lastStep = Math.max(
      scene._cameraImpact.lastStep,
      profile.step
    );
    scene.effects?.impactDistortion?.(profile);
  }

  updateFollowAndBounds({ delta, playerOrigin, camScrollXBefore }) {
    const scene = this.scene;
    scene.cameraLookaheadX = computeDynamicLookahead(
      scene.cameraLookaheadX ?? HORIZONTAL_TRACK_CONFIG.CAMERA_LOOKAHEAD_X,
      scene.player.facing ?? 1,
      scene.player.body?.velocity?.x ?? 0,
      delta
    );
    const brenoLocked = Boolean(
      scene.brenoBoss &&
        !scene.brenoBoss.isDead() &&
        typeof scene.brenoArenaLeft === 'number'
    );
    const miguelLocked = Boolean(
      scene.boss &&
        !scene.boss.isDead() &&
        typeof scene.bossArenaLeft === 'number'
    );
    const brenoArenaLocked = brenoLocked || miguelLocked;
    const lockedArenaLeft = miguelLocked
      ? scene.bossArenaLeft
      : scene.brenoArenaLeft;
    const desiredScrollX = brenoArenaLocked
      ? lockedArenaLeft
      : Math.max(
          0,
          playerOrigin.x - (scene.logicalWidth / 2 - scene.cameraLookaheadX)
        );
    const lerpFactor =
      1 -
      Math.pow(
        1 - HORIZONTAL_TRACK_CONFIG.CAMERA_LERP_X,
        Math.min(3, delta / 16.67)
      );
    const nextScrollX = brenoArenaLocked
      ? lockedArenaLeft
      : camScrollXBefore + (desiredScrollX - camScrollXBefore) * lerpFactor;

    scene._cameraImpact = stepCameraImpactState(scene._cameraImpact, delta);
    const impactZoom = scene._cameraImpact.currentZoom ?? 1;
    const maxImpactZoom = Math.max(
      CINEMATIC_CONFIG.COMBO_IMPACT?.ZOOM_BY_STEP?.[3] ?? 1.24,
      scene._cameraImpact.targetZoom ?? 1,
      impactZoom
    );
    const zoomBlend =
      maxImpactZoom > 1
        ? Math.max(0, Math.min(1, (impactZoom - 1) / (maxImpactZoom - 1)))
        : 0;
    const focusScrollX =
      nextScrollX +
      (Math.max(0, playerOrigin.x - scene.logicalWidth / 2) - nextScrollX) *
        (zoomBlend * 0.55);
    const focusScrollY =
      (playerOrigin.y - scene.logicalHeight / 2) * (zoomBlend * 0.45);
    scene.cameras.main.setZoom?.(impactZoom);
    scene.cameras.main.setScroll(focusScrollX, focusScrollY);
    scene.parallaxBackdrop?.update(nextScrollX, delta);

    const minPlayableX = brenoArenaLocked
      ? lockedArenaLeft
      : Math.max(
          0,
          Math.floor(
            nextScrollX - HORIZONTAL_TRACK_CONFIG.LEFT_BACKTRACK_MARGIN_PX
          )
        );
    const dynamicWorldWidth = brenoArenaLocked
      ? scene.logicalWidth
      : Math.max(
          scene.logicalWidth * 4,
          Math.ceil(playerOrigin.x - minPlayableX + scene.logicalWidth * 3)
        );
    scene.physics.world.setBounds(
      minPlayableX,
      0,
      dynamicWorldWidth,
      scene.logicalHeight,
      true,
      brenoArenaLocked,
      true,
      false
    );

    return { nextScrollX, minPlayableX, dynamicWorldWidth, brenoArenaLocked };
  }

  applyCameraRotation({ time, drunkActiveIntensity = 0 }) {
    const scene = this.scene;
    if (!scene.cameras?.main?.setRotation) return;
    const impactRot = scene._cameraImpact?.currentRotation ?? 0;
    const brenoDesperation = Boolean(
      scene.brenoBoss &&
        !scene.brenoBoss.isDead() &&
        scene.brenoBoss.state?.isDesperationPhase?.()
    );
    const brenoSwayRot = brenoDesperation
      ? Math.sin(
          time *
            (BRENO_CONFIG.ATTACKS.cheirar_po.desperationRotationSpeed ?? 0.0042)
        ) * (BRENO_CONFIG.ATTACKS.cheirar_po.desperationRotationRad ?? 0.048)
      : 0;
    const baseRot =
      drunkActiveIntensity > 0 ? (scene.cameras.main.rotation ?? 0) : 0;
    scene.cameras.main.setRotation(baseRot + impactRot + brenoSwayRot);
  }

  destroy() {
    this.clearSpecialFreeze();
    if (this._syncUiCameraHandler) {
      this.scene?.events?.off?.('postupdate', this._syncUiCameraHandler);
      this._syncUiCameraHandler = null;
    }
  }
}
