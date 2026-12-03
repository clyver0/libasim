import { SOUND_KEYS } from '../../audio/SoundBank.js';
import { ATTACK_TYPES } from '../../data/attacks.js';
import { drawCombatSlashEffect } from '../../ui/ArenaBackdrop.js';
import { collectActiveHudEffects } from '../controllers/DrinkEncounterController.js';

/**
 * Hooks do ciclo de frame (`update`) para leitura de intenção com buffer de hitstop,
 * execução de combate/especiais/Super/invocações e desenho de cortes de hitbox.
 */
export function readBufferedMovementIntent(scene, introActive) {
  const rawIntent = introActive
    ? { horizontal: 0, vertical: 0, jump: false, down: false, dash: false }
    : scene.inputController.readMovementIntent();
  const buffered = scene._hitstopBufferedIntent;
  const intent = introActive
    ? rawIntent
    : {
        ...rawIntent,
        jump: Boolean(rawIntent.jump || buffered?.jump),
        jumpJustPressed: Boolean(rawIntent.jumpJustPressed || buffered?.jump),
        dash: Boolean(rawIntent.dash || buffered?.dash),
        down: Boolean(rawIntent.down || buffered?.down),
      };
  const bufferedAttackType = introActive ? null : buffered?.attackType ?? null;
  const bufferedSpecialSlot = introActive ? null : buffered?.specialSlot ?? null;
  const bufferedSuperTrigger = introActive
    ? false
    : Boolean(buffered?.superTrigger);
  if (buffered) {
    buffered.jump = false;
    buffered.dash = false;
    buffered.down = false;
    buffered.attackType = null;
    buffered.specialSlot = null;
    buffered.superTrigger = false;
  }
  return {
    intent,
    bufferedAttackType,
    bufferedSpecialSlot,
    bufferedSuperTrigger,
  };
}

export function processCombatAndSpecialsInput(
  scene,
  {
    intent,
    bufferedAttackType,
    bufferedSpecialSlot = null,
    bufferedSuperTrigger = false,
    introActive,
    time,
  }
) {
  const rawCombatIntent = introActive
    ? {
        attackType: null,
        specialSlot: null,
        superTrigger: false,
        chordCancelledBasic: false,
        toggleComboGuide: false,
        specialAbility: false,
      }
    : scene.inputController.readCombatIntent(time);

  let combatIntent =
    bufferedAttackType &&
    !rawCombatIntent.attackType &&
    !rawCombatIntent.specialSlot &&
    !rawCombatIntent.superTrigger
      ? { ...rawCombatIntent, attackType: bufferedAttackType }
      : rawCombatIntent;

  if (bufferedSuperTrigger && !combatIntent.superTrigger) {
    combatIntent = {
      ...combatIntent,
      superTrigger: true,
      specialAbility: true,
      specialSlot: null,
      attackType: null,
      chordCancelledBasic: true,
    };
  } else if (bufferedSpecialSlot && !combatIntent.specialSlot && !combatIntent.superTrigger) {
    combatIntent = {
      ...combatIntent,
      specialSlot: bufferedSpecialSlot,
      attackType: null,
      chordCancelledBasic: true,
    };
  }

  // Evita vazamento de golpe básico ou dash recém-iniciado (1-3 frames antes do acorde)
  if (combatIntent.chordCancelledBasic) {
    if (
      (scene.combatSystem?.isAttacking?.() || scene.combatSystem?.isRecovering?.()) &&
      (scene.combatSystem?.hitTargetIds?.size ?? 0) === 0
    ) {
      const elapsed = scene.combatSystem?._attackElapsedMs ?? 0;
      if (elapsed <= 95) {
        scene.combatSystem.cancel();
      }
    }
    if ((scene.player?.dashTimerMs ?? 0) > 0) {
      scene.player.cancelDashForChord?.();
    }
    if (scene.player?.cheatMode) {
      scene.specialMeter?.fill?.(6);
    }
  }

  if (combatIntent.specialSlot) {
    if (scene.specialRuntime?.tryActivateSlot(combatIntent.specialSlot)) {
      scene.audio?.play(SOUND_KEYS.ABILITY_ACTIVATE);
    } else if (!scene.player?.isDead?.()) {
      scene.specialMeterHud?.notifyInsufficient?.(combatIntent.specialSlot);
    }
  }

  if (combatIntent.specialAbility) {
    if (scene.abilityRuntime?.tryActivate()) {
      scene.audio?.play(SOUND_KEYS.ABILITY_ACTIVATE);
      if (scene.selectedCharacterId === 'piri') {
        scene.musicDirector?.playTrack('piri_special', {
          fadeInMs: 120,
          fadeOutMs: 120,
          seekSeconds: 67,
        });
      }
      const orig = scene.player.getCombatOrigin();
      scene.effects?.shockwave(orig.x, orig.y, {
        maxRadius: 420,
        waveWidth: 30,
        durationMs: 420,
      });
    } else if (!scene.player?.isDead?.() && !scene.abilityRuntime?.isActive?.()) {
      scene.specialMeterHud?.notifyInsufficient?.('super');
    }
  }

  if (scene.brenoBoss?.state?.isGrabbingPlayer()) {
    if (combatIntent.attackType) {
      scene.brenoBoss.registerGrabInput(combatIntent.attackType, time);
    }
  } else if (
    combatIntent.attackType &&
    scene.player.abilityForm !== 'car' &&
    scene.player.abilityForm !== 'car_loaded' &&
    scene.player.abilityForm !== 'mobi_dash' &&
    !scene.player.isKnockedDown?.() &&
    !scene.player.isGrabbed?.()
  ) {
    const isAirborne = !scene.player.isGrounded();
    const effectiveAttackType =
      isAirborne && intent.down ? ATTACK_TYPES.POGO : combatIntent.attackType;

    if (isAirborne && effectiveAttackType !== ATTACK_TYPES.POGO) {
      scene.player.startAirAttackStall();
    }

    scene.combatSystem.requestAttack(effectiveAttackType, time, scene.player);
  }

  if (intent.dash && scene.player.dashTimerMs > 0) {
    scene.combatSystem?.dashCancel();
  }
}

export function stepCombatAbilitiesAndEffects(
  scene,
  {
    delta,
    worldDelta,
    playerTimeScale,
    worldTimeScale,
    nextScrollX,
    playerOrigin,
  }
) {
  const combatTargets = scene._getPlayerCombatTargets();
  const playerDelta = delta * (playerTimeScale ?? 1);
  scene.combatSystem.update(playerDelta, scene.player, combatTargets);
  scene.comboEffectRuntime?.update(worldDelta, {
    targets: combatTargets,
    worldBounds: {
      left: nextScrollX - 140,
      right: nextScrollX + scene.logicalWidth + 160,
      top: -120,
      bottom: scene.logicalHeight + 80,
    },
    layout: scene.currentLayout,
  });

  if (
    scene.combatSystem.isAttacking() &&
    scene.combatSystem.attackInstanceId !== scene._lastVisualAttackId
  ) {
    scene._lastVisualAttackId = scene.combatSystem.attackInstanceId;
    const activeAtk = scene.combatSystem.activeAttack;
    scene.effects?.anticipation(
      playerOrigin,
      activeAtk?.color ?? scene.player.state.color
    );
    if (activeAtk?.isPogo) {
      scene.effects?.pogoArc(playerOrigin, activeAtk);
    } else {
      scene.effects?.swoosh(playerOrigin, scene.player.facing, activeAtk);
    }
    if (activeAtk?.type === 'HEAVY' || activeAtk?.type === 'SPECIAL') {
      scene.audio?.play(SOUND_KEYS.ATTACK_HEAVY);
    }
  }

  // Especiais ativos (1-3), Super ativo (6/6) e Invocações/Clones (Piri)
  const wasAbilityActive = scene.abilityRuntime?.isActive() ?? false;
  scene.specialRuntime?.update(delta);
  scene.abilityRuntime?.update(delta);
  const isAbilityActive = scene.abilityRuntime?.isActive() ?? false;
  if (
    wasAbilityActive &&
    !isAbilityActive &&
    scene.selectedCharacterId === 'piri' &&
    !scene.shopSystem?.isOpen()
  ) {
    scene.musicDirector?.endShopMusic();
  }

  // Lentidão de fase da Melissa (MILO HOJE) + câmera lenta do Tonegi (Pisa Ligeiro)
  const timeScaleSpeedAdjust =
    playerTimeScale > 0.05 && playerTimeScale < 0.99
      ? worldTimeScale / playerTimeScale
      : worldTimeScale;
  const effectiveEnemySpeedMult =
    (scene.player.state.gameplayModifiers?.enemyMoveSpeedMultiplier ?? 1) *
    (scene.specialRuntime?.getEnemySlowMultiplier?.() ?? 1) *
    timeScaleSpeedAdjust;
  const currentSleepyStacks = scene.specialRuntime?.phaseStacks?.miloSlowStacks ?? 0;
  for (const enemy of scene.enemies) {
    if (enemy && !enemy.destroyed && !enemy.isDead?.()) {
      enemy.setMoveSpeedMultiplier?.(effectiveEnemySpeedMult);
      enemy.sleepyStacks = currentSleepyStacks;
    }
  }

  scene.summonManager?.update(worldDelta, {
    targets: scene._getPlayerCombatTargets(),
    layout: scene.currentLayout,
    cameraScrollX: nextScrollX,
  });
  scene.antManager?.update(worldDelta, {
    player: scene.player,
    allyTargets: scene._getAllyAntTargets(),
    ownerStrength: scene.player.state.effectiveStats.strength,
  });
  scene.specialMeterHud?.update(scene.specialMeter?.getSnapshot(), {
    superActive: isAbilityActive,
    deltaMs: delta,
  });
  scene.abilityHud?.update(
    scene.abilityRuntime?.getSnapshot(),
    scene.player.state.ability,
    scene.player.getDashSnapshot()
  );
  scene._pruneDeadEnemies();
}

export function checkPlayerHurtAndDrawHitboxes(scene) {
  const snap = scene.player.state.getSnapshot();
  const statsKey = `${snap.hp}|${snap.maxHp}|${snap.strength}|${snap.moveSpeed}|${snap.drinkResistance}`;
  if (scene.player.state.currentHp !== scene.lastPlayerHp || statsKey !== scene._lastHudStatsKey) {
    if (scene.player.state.currentHp < scene.lastPlayerHp) {
      scene.audio?.play(SOUND_KEYS.PLAYER_HURT);
    }
    scene.lastPlayerHp = scene.player.state.currentHp;
    scene._lastHudStatsKey = statsKey;
    scene.hud.update(
      snap,
      scene.spawnSystem.getSnapshot(),
      collectActiveHudEffects(scene),
      {
        bossSnapshot: scene._getActiveBossSnapshot(),
      }
    );
  }

  if (scene.player.isDead()) {
    scene._endRunOnPlayerDeath();
    return true;
  }

  scene.hitboxGraphics.clear();
  if (scene.combatSystem.currentHitboxBounds) {
    const activeAtk = scene.combatSystem.activeAttack;
    drawCombatSlashEffect(
      scene.hitboxGraphics,
      scene.combatSystem.currentHitboxBounds,
      activeAtk?.color ?? 0x38bdf8,
      scene.player.facing,
      Boolean(
        activeAtk?.isCombo ||
          activeAtk?.type === 'HEAVY' ||
          activeAtk?.type === 'SPECIAL'
      )
    );
  }

  for (const enemy of scene.enemies) {
    if (enemy.currentHitboxBounds) {
      drawCombatSlashEffect(
        scene.hitboxGraphics,
        enemy.currentHitboxBounds,
        0xf43f5e,
        enemy.facing,
        false
      );
    }
  }

  for (const summon of scene.summonManager?.getActiveSummons?.() ?? []) {
    if (summon.currentHitboxBounds) {
      drawCombatSlashEffect(
        scene.hitboxGraphics,
        summon.currentHitboxBounds,
        summon.color ?? 0x10b981,
        summon.facing,
        Boolean(summon.activeAttack?.isCombo)
      );
    }
  }

  const activeBoss = scene.boss ?? scene.miniBoss;
  if (activeBoss?.currentHitboxBounds) {
    const bossHitColor =
      activeBoss.state.phase >= 2
        ? activeBoss.state.colorPhase2
        : activeBoss.state.colorPhase1;
    drawCombatSlashEffect(
      scene.hitboxGraphics,
      activeBoss.currentHitboxBounds,
      bossHitColor,
      activeBoss.facing,
      true
    );
  }

  return false;
}
