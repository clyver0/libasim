import { SOUND_KEYS } from '../../audio/SoundBank.js';
import { ATTACK_TYPES } from '../../data/attacks.js';
import { drawCombatSlashEffect } from '../../ui/ArenaBackdrop.js';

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
  if (buffered) {
    buffered.jump = false;
    buffered.dash = false;
    buffered.down = false;
    buffered.attackType = null;
  }
  return { intent, bufferedAttackType };
}

export function processCombatAndSpecialsInput(
  scene,
  { intent, bufferedAttackType, introActive, time }
) {
  const rawCombatIntent = introActive
    ? {
        attackType: null,
        specialSlot: null,
        superTrigger: false,
        toggleComboGuide: false,
        specialAbility: false,
      }
    : scene.inputController.readCombatIntent(time);
  const combatIntent =
    bufferedAttackType && !rawCombatIntent.attackType
      ? { ...rawCombatIntent, attackType: bufferedAttackType }
      : rawCombatIntent;

  if (
    combatIntent.specialSlot &&
    scene.specialRuntime?.tryActivateSlot(combatIntent.specialSlot)
  ) {
    scene.audio?.play(SOUND_KEYS.ABILITY_ACTIVATE);
  }

  if (combatIntent.specialAbility && scene.abilityRuntime?.tryActivate()) {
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
  scene.combatSystem.update(delta, scene.player, combatTargets);
  scene.comboEffectRuntime?.update(delta, {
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
  if (playerTimeScale < 1 && scene.player?.body?.velocity) {
    scene.player.body.setVelocityX?.(
      scene.player.body.velocity.x * playerTimeScale
    );
  }

  // Lentidão de fase da Melissa (MILO HOJE) + câmera lenta do Tonegi (Pisa Ligeiro)
  const effectiveEnemySpeedMult =
    (scene.player.state.gameplayModifiers?.enemyMoveSpeedMultiplier ?? 1) *
    (scene.specialRuntime?.getEnemySlowMultiplier?.() ?? 1) *
    worldTimeScale;
  for (const enemy of scene.enemies) {
    if (enemy && !enemy.destroyed && !enemy.isDead?.()) {
      enemy.setMoveSpeedMultiplier?.(effectiveEnemySpeedMult);
    }
  }

  scene.summonManager?.update(worldDelta, {
    targets: scene._getPlayerCombatTargets(),
  });
  scene.antManager?.update(worldDelta, {
    player: scene.player,
    allyTargets: scene._getAllyAntTargets(),
    ownerStrength: scene.player.state.effectiveStats.strength,
  });
  scene.specialMeterHud?.update(scene.specialMeter?.getSnapshot(), {
    superActive: isAbilityActive,
  });
  scene.abilityHud?.update(
    scene.abilityRuntime?.getSnapshot(),
    scene.player.state.ability,
    scene.player.getDashSnapshot()
  );
  scene._pruneDeadEnemies();
}

export function checkPlayerHurtAndDrawHitboxes(scene) {
  if (scene.player.state.currentHp !== scene.lastPlayerHp) {
    if (scene.player.state.currentHp < scene.lastPlayerHp) {
      scene.audio?.play(SOUND_KEYS.PLAYER_HURT);
    }
    scene.lastPlayerHp = scene.player.state.currentHp;
    scene.hud.update(
      scene.player.state.getSnapshot(),
      scene.spawnSystem.getSnapshot(),
      scene.drinkEffectManager?.getActiveEffects() ?? [],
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
