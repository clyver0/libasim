import { BRENO_CONFIG } from '../../constants/boss.js';
import { HORIZONTAL_TRACK_CONFIG } from '../../constants/platforms.js';
import { pickEnemyTypeForProgress } from '../../data/enemies.js';
import { Enemy } from '../../entities/Enemy.js';
import { EnemyProjectile } from '../../entities/EnemyProjectile.js';

/**
 * Remove inimigos já finalizados ou destruídos (exportada como função pura sobre `scene`
 * para compatibilidade direta com mocks de teste que chamam `MainScene.prototype._pruneDeadEnemies`).
 */
export function pruneDeadEnemies(scene) {
  for (let i = scene.enemies.length - 1; i >= 0; i -= 1) {
    const enemy = scene.enemies[i];
    const readyToRemove =
      !enemy ||
      enemy.destroyed ||
      (typeof enemy.isReadyForCleanup === 'function'
        ? enemy.isReadyForCleanup()
        : enemy.isDead());
    if (readyToRemove) {
      scene.enemies.splice(i, 1);
      if (enemy) {
        if (!enemy.isDead()) {
          scene.spawnSystem?.unregisterActiveEnemy(enemy.id);
        }
        scene.enemyGroup?.remove(enemy.collider, false, false);
        enemy.destroy();
      }
    }
  }
}

/**
 * Controlador de inimigos comuns, projéteis inimigos e alvos de combate da MainScene.
 */
export class EnemyEncounterController {
  constructor(scene) {
    this.scene = scene;
  }

  getPlayerCombatTargets() {
    const scene = this.scene;
    const targets = [...scene.enemies];
    if (scene.goldenCharacter && !scene.goldenCharacter.isDead()) {
      targets.push(scene.goldenCharacter);
    }
    if (scene.brenoBoss && !scene.brenoBoss.isDead()) {
      targets.push(scene.brenoBoss);
    }
    if (scene.miniBoss && !scene.miniBoss.isDead()) {
      targets.push(scene.miniBoss);
    }
    if (scene.boss && !scene.boss.isDead()) {
      targets.push(scene.boss);
    }
    return targets;
  }

  getAllyAntTargets() {
    const scene = this.scene;
    const targets = [...scene.enemies];
    if (scene.brenoBoss && !scene.brenoBoss.isDead()) {
      targets.push(scene.brenoBoss);
    }
    if (scene.miniBoss && !scene.miniBoss.isDead()) {
      targets.push(scene.miniBoss);
    }
    if (scene.boss && !scene.boss.isDead()) {
      targets.push(scene.boss);
    }
    return targets;
  }

  getHostileTargetsForEnemies() {
    const scene = this.scene;
    const activeSummons = scene.summonManager?.getActiveSummons?.() ?? [];
    return [scene.player, ...activeSummons].filter(
      (t) => t && !t.destroyed && !t.isDead?.() && !t.isInvulnerable?.()
    );
  }

  spawnEnemy(spawnRequest) {
    const scene = this.scene;
    const baseData =
      spawnRequest?.enemyType ??
      pickEnemyTypeForProgress(
        scene.spawnSystem?.defeatedCount ?? 0,
        scene.spawnSystem?.rng ?? null,
        scene.enemies
      );
    const shopScaled = scene.difficultySystem.scaleEnemyData(baseData);
    const scaledData = scene.phaseSystem
      ? scene.phaseSystem.scaleEnemyData(shopScaled)
      : shopScaled;
    const gameplayMods = scene.player?.state.gameplayModifiers;
    const enemyDamageMultiplier = gameplayMods?.enemyDamageMultiplier ?? 1;
    const adjustedData =
      enemyDamageMultiplier !== 1 && typeof scaledData?.damage === 'number'
        ? {
            ...scaledData,
            damage: Math.max(
              1,
              Math.round(scaledData.damage * enemyDamageMultiplier)
            ),
          }
        : scaledData;

    const enemy = new Enemy(scene, spawnRequest.x, spawnRequest.y, adjustedData, {
      id: spawnRequest.id,
      onDefeated: (defeatedEnemy) => this.handleEnemyDefeated(defeatedEnemy),
      onFireProjectile: (spec) => this.spawnEnemyProjectile(spec),
    });
    enemy.setMoveSpeedMultiplier(gameplayMods?.enemyMoveSpeedMultiplier ?? 1);
    enemy.avoidsPlayer =
      !enemy.isBoss && Math.random() < (gameplayMods?.enemyAvoidChance ?? 0);

    scene.enemyGroup.add(enemy.collider);
    scene.enemies.push(enemy);
    return enemy;
  }

  handleEnemyDefeated(enemy) {
    const scene = this.scene;
    if (!enemy) return;

    if (enemy.state?.countsAsCommonEnemy === false) {
      scene.spawnSystem.unregisterActiveEnemy(enemy.id);
      return;
    }

    scene.spawnSystem.markEnemyDefeated(enemy.id);
    const defeatedCount = scene.spawnSystem.defeatedCount;

    scene.abilityRuntime?.registerKill();
    scene.phaseSystem?.update(defeatedCount);
    if (scene.phaseSystem && scene.abilityHud) {
      scene.abilityHud.setPhase(
        scene.phaseSystem.getPhase(),
        defeatedCount,
        scene.spawnSystem.totalTarget
      );
    }
    if (scene.spawnSystem.isCompleted()) {
      scene.antManager?.stopRain({ clearAnts: true });
    }

    scene.hud.update(
      scene.player.state.getSnapshot(),
      scene.spawnSystem.getSnapshot(),
      scene.drinkEffectManager?.getActiveEffects() ?? []
    );

    const goldenTrigger = scene.goldenScheduler?.checkTrigger(defeatedCount, {
      hasActiveGolden: Boolean(
        scene.goldenCharacter && !scene.goldenCharacter.isDead()
      ),
    });
    if (goldenTrigger) {
      scene._spawnGoldenCharacter(goldenTrigger);
    }

    scene.shopSystem?.checkOfficialMilestones(defeatedCount);

    const waitingForBreno =
      defeatedCount >= BRENO_CONFIG.SPAWN_MILESTONE &&
      !scene.runManager?.boss1Defeated;
    if (waitingForBreno) {
      scene.spawnSystem?.stop();
    }

    if (
      scene.pendingPhaseOpening &&
      !scene.shopSystem?.isOpen() &&
      !(waitingForBreno && scene.pendingPhaseOpening.id >= 3)
    ) {
      const nextPhase = scene.pendingPhaseOpening;
      scene.pendingPhaseOpening = null;
      scene.effects?.playPhaseCurtain({
        color: Number.parseInt(nextPhase.color.replace('#', ''), 16),
      });
      scene.phaseOpeningSystem?.start(nextPhase);
    }
  }

  removeEnemyWithoutDefeat(enemy) {
    const scene = this.scene;
    if (!enemy) return;

    const index = scene.enemies.indexOf(enemy);
    if (index !== -1) {
      scene.enemies.splice(index, 1);
    }
    scene.spawnSystem?.unregisterActiveEnemy(enemy.id);
    scene.enemyGroup?.remove(enemy.collider, false, false);
    enemy.destroy();
    scene.hud?.update(
      scene.player.state.getSnapshot(),
      scene.spawnSystem.getSnapshot()
    );
  }

  spawnEnemyProjectile(spec) {
    const scene = this.scene;
    if (!spec || scene.runEnded) return null;
    const projectile = new EnemyProjectile(scene, spec);
    scene.enemyProjectiles.push(projectile);
    return projectile;
  }

  clearEnemyProjectiles() {
    const scene = this.scene;
    for (const proj of scene.enemyProjectiles ?? []) {
      proj?.destroy?.();
    }
    scene.enemyProjectiles = [];
    scene.comboEffectRuntime?.clear?.();
  }

  checkAndSpawnEnemies({ worldDelta, playerOrigin, nextScrollX }) {
    const scene = this.scene;
    const spawnRequest = scene.spawnSystem.update(worldDelta, {
      playerX: playerOrigin.x,
      activeEnemies: scene.enemies,
      playerDead: scene.player.isDead(),
      viewportLeft: nextScrollX,
      viewportWidth: scene.logicalWidth,
      holes: scene.currentLayout.holes,
      phaseId: scene.phaseSystem?.currentPhaseId ?? 1,
    });
    if (spawnRequest) {
      this.spawnEnemy(spawnRequest);
    }
  }

  updateActiveEnemiesAndProjectiles({
    delta,
    nextScrollX,
    minPlayableX,
    dynamicWorldWidth,
  }) {
    const scene = this.scene;
    const activeCombatAnim =
      scene.combatSystem.isAttacking() || scene.combatSystem.isRecovering();
    if (activeCombatAnim) {
      scene.player.setCombatPose(
        scene.combatSystem.activeAttack?.pose ?? 'idle',
        scene.combatSystem.getAttackMotionProgress()
      );
    } else if ((scene.player.specialPoseTimerMs ?? 0) > 0 && scene.player.specialPose) {
      scene.player.setCombatPose(
        scene.player.specialPose,
        0.5 + Math.sin((scene.player.animTimeMs ?? 0) * 0.02) * 0.35
      );
    } else {
      scene.player.setCombatPose('idle', 0);
    }

    const activeSummons = scene.summonManager?.getActiveSummons?.() ?? [];
    const hostileTargets = this.getHostileTargetsForEnemies();

    for (let i = scene.enemies.length - 1; i >= 0; i -= 1) {
      const enemy = scene.enemies[i];
      if (!enemy || enemy.destroyed) continue;

      if (enemy.isDead()) {
        enemy.updateKO(delta);
        const koOrigin = enemy.getCombatOrigin();
        if (
          enemy.isReadyForCleanup() ||
          koOrigin.y > scene.logicalHeight + 120 ||
          koOrigin.x <
            nextScrollX - HORIZONTAL_TRACK_CONFIG.DESPAWN_BEHIND_CAMERA_PX
        ) {
          scene.enemies.splice(i, 1);
          scene.enemyGroup?.remove(enemy.collider, false, false);
          enemy.destroy();
        }
        continue;
      }

      const eOrigin = enemy.getCombatOrigin();
      if (
        eOrigin.y > scene.logicalHeight + 90 ||
        eOrigin.x <
          nextScrollX - HORIZONTAL_TRACK_CONFIG.DESPAWN_BEHIND_CAMERA_PX
      ) {
        this.removeEnemyWithoutDefeat(enemy);
        continue;
      }

      const aiIntent = scene.enemyAI.decide(
        enemy,
        scene.player,
        scene.currentLayout,
        scene.enemies,
        delta,
        activeSummons
      );
      enemy.update(delta, aiIntent, scene.player, hostileTargets);
      if (scene.player.isDead()) {
        break;
      }
    }

    if (scene.enemyProjectiles.length > 0) {
      const projectileBounds = {
        left: minPlayableX,
        right: minPlayableX + dynamicWorldWidth,
        top: 0,
        bottom: scene.logicalHeight,
      };
      for (let i = scene.enemyProjectiles.length - 1; i >= 0; i -= 1) {
        const proj = scene.enemyProjectiles[i];
        const alive = proj?.update(delta, {
          player: scene.player,
          allies: activeSummons,
          worldBounds: projectileBounds,
          layout: scene.currentLayout,
        });
        if (!alive || proj?.destroyed) {
          scene.enemyProjectiles.splice(i, 1);
        }
      }
    }
  }
}
