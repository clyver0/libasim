import { SOUND_KEYS } from '../../audio/SoundBank.js';
import { BOSS_CONFIG, BRENO_CONFIG } from '../../constants/boss.js';
import { CINEMATIC_CONFIG } from '../../constants/expansion.js';
import { PLATFORM_CONFIG } from '../../constants/platforms.js';
import {
  BRENO_BOSS_DATA,
  DEFAULT_BOSS_DATA,
  DEFAULT_MINI_BOSS_DATA,
  scaleBossData,
} from '../../data/boss.js';
import { getDrinkById } from '../../data/drinks.js';
import { Boss } from '../../entities/Boss.js';
import { BrenoBoss } from '../../entities/BrenoBoss.js';
import { BrenoGirlfriend } from '../../entities/BrenoGirlfriend.js';
import { renderArenaPlatforms } from '../../ui/ArenaBackdrop.js';

/**
 * Controlador dos encontros de Chefes na MainScene:
 * - Boss 1 — Breno (+ NPC Namorada, colapso/destroços de plataformas e visual Cheirar Pó)
 * - Mini-Chefão
 * - Boss Final e transição para VictoryScene
 */
export class BossEncounterController {
  constructor(scene) {
    this.scene = scene;
  }

  getActiveBossSnapshot() {
    const scene = this.scene;
    if (scene.boss && !scene.boss.isDead()) {
      return scene.boss.state.getSnapshot();
    }
    if (scene.miniBoss && !scene.miniBoss.isDead()) {
      return scene.miniBoss.state.getSnapshot();
    }
    if (scene.brenoBoss && !scene.brenoBoss.isDead()) {
      return scene.brenoBoss.state.getSnapshot();
    }
    return null;
  }

  setBrenoCheirarPoVisual(active) {
    const scene = this.scene;
    scene.brenoCheirarPoActive = Boolean(active);
    if (!scene.brenoCheirarPoOverlay && scene.add?.rectangle) {
      const cfg = BRENO_CONFIG.ATTACKS.cheirar_po;
      scene.brenoCheirarPoOverlay = scene.add
        .rectangle(
          scene.logicalWidth / 2,
          scene.logicalHeight / 2,
          scene.logicalWidth + 80,
          scene.logicalHeight + 80,
          cfg.overlayColor,
          cfg.overlayAlpha
        )
        .setScrollFactor(0)
        .setDepth(58)
        .setVisible(false);
    }
    scene.brenoCheirarPoOverlay?.setVisible?.(scene.brenoCheirarPoActive);
  }

  clearFallingPlatformDebris() {
    const scene = this.scene;
    if (!scene.fallingPlatformDebris?.length) return;
    for (const d of scene.fallingPlatformDebris) {
      d.node?.destroy?.();
    }
    scene.fallingPlatformDebris = [];
  }

  triggerBrenoPlatformCollapse(platforms = []) {
    const scene = this.scene;
    scene.cameras?.main?.shake?.(1100, 0.022);
    scene.audio?.play?.(SOUND_KEYS.ATTACK_HEAVY);

    if (!scene.add?.rectangle || !platforms.length) return;
    const camLeft = scene.brenoArenaLeft ?? scene.cameras?.main?.scrollX ?? 0;
    const minVisX = camLeft - 140;
    const maxVisX = camLeft + scene.logicalWidth + 140;

    for (const plat of platforms) {
      if (
        plat.x + plat.width / 2 < minVisX ||
        plat.x - plat.width / 2 > maxVisX
      ) {
        continue;
      }
      const rect = scene.add
        .rectangle(plat.x, plat.y, plat.width, plat.height, 0x475569, 0.95)
        .setStrokeStyle?.(2, 0x94a3b8, 0.9)
        ?.setDepth?.(12);
      if (!rect) continue;
      scene.fallingPlatformDebris.push({
        node: rect,
        x: plat.x,
        y: plat.y,
        vx: (Math.random() - 0.5) * 90,
        vy: 60 + Math.random() * 110,
        rot: 0,
        rotSpeed: (Math.random() - 0.5) * 3.2,
      });
    }
  }

  updateFallingPlatformDebris(deltaMs, groundTopY) {
    const scene = this.scene;
    if (!scene.fallingPlatformDebris?.length) return;
    const dt = Math.max(0, deltaMs) / 1000;
    const gravity = 1280;

    for (let i = scene.fallingPlatformDebris.length - 1; i >= 0; i -= 1) {
      const d = scene.fallingPlatformDebris[i];
      d.vy += gravity * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.rotSpeed * dt;

      d.node.x = d.x;
      d.node.y = d.y;
      d.node.rotation = d.rot;

      if (d.y >= groundTopY - 4) {
        scene.effects?.sparks?.(d.x, groundTopY - 8, 0x94a3b8, 12, {
          speed: [120, 320],
          scale: 1.0,
        });
        scene.effects?.ring?.(d.x, groundTopY - 6, 0x64748b, {
          radius: 42,
          width: 3,
          durationMs: 220,
        });
        d.node.destroy?.();
        scene.fallingPlatformDebris.splice(i, 1);
      }
    }
  }

  spawnBoss1Breno() {
    const scene = this.scene;
    if (scene.brenoBoss || scene.runManager?.boss1Spawned) {
      return scene.brenoBoss;
    }

    const camLeft = Math.max(0, Math.round(scene.cameras?.main?.scrollX ?? 0));
    scene.brenoArenaLeft = camLeft;
    scene.trackSystem?.ensureSafeGroundRange(
      camLeft - 120,
      scene.logicalWidth + 240
    );

    const removedPlatforms =
      scene.trackSystem?.setPlatformsSuppressed?.(true) ?? [];
    scene._syncTrackColliders();
    scene.currentLayout = scene.trackSystem.getActiveLayout();
    renderArenaPlatforms(
      scene.platformVisualGraphics,
      scene.currentLayout,
      (scene.phaseSystem?.getPhase()?.id ?? 1) - 1
    );
    this.triggerBrenoPlatformCollapse(removedPlatforms);

    const ground = scene.currentLayout?.ground;
    const groundTopY = ground
      ? ground.y - ground.height / 2
      : scene.logicalHeight - PLATFORM_CONFIG.GROUND_HEIGHT;

    scene.spawnSystem?.stop();
    scene._triggerHitstop(CINEMATIC_CONFIG.BOSS_ENTRANCE_PAUSE_MS);
    scene.brenoAI?.reset();

    const margin = BRENO_CONFIG.ARENA_MARGIN_X;
    scene.brenoGirlfriend = new BrenoGirlfriend(scene, {
      x: camLeft + scene.logicalWidth / 2,
      groundTopY,
    });
    scene.brenoGirlfriend.repositionRandomly(
      camLeft + margin,
      camLeft + scene.logicalWidth - margin
    );

    scene.brenoBoss = new BrenoBoss(scene, {
      arenaLeft: camLeft,
      arenaWidth: scene.logicalWidth,
      groundTopY,
      bossData: BRENO_BOSS_DATA,
      girlfriend: scene.brenoGirlfriend,
      id: 'boss_1_breno',
      effects: scene.effects,
      audio: scene.audio,
      onSpawnProjectile: (proj) => {
        if (proj) {
          scene.enemyProjectiles.push(proj);
        }
      },
      onPlayerGrabbed: () => {
        scene.combatSystem?.cancel();
      },
      onCheirarPoChanged: (active) => {
        this.setBrenoCheirarPoVisual(active);
      },
      onBanner: (msg, color) => {
        scene._showBannerText(msg, color);
      },
      onDefeated: () => this.handleBoss1BrenoDefeated(),
    });

    scene.runManager?.markBoss1Spawned();
    scene.audio?.play(SOUND_KEYS.BOSS_SPAWN);
    scene.musicDirector?.playBossMusic('boss_1_breno', 1);
    scene.hud?.updateBossStatus(scene.brenoBoss.state.getSnapshot());
    scene._showBannerText('BOSS 1: BRENO!', '#f87171');
    return scene.brenoBoss;
  }

  handleBoss1BrenoDefeated() {
    const scene = this.scene;
    if (!scene.brenoBoss) return;
    const origin = scene.brenoBoss.getCombatOrigin();
    scene._spawnBurstEffect(origin.x, origin.y, 0xef4444, 52);

    this.setBrenoCheirarPoVisual(false);
    scene.cameras?.main?.setRotation?.(0);
    scene.brenoBoss.destroy();
    scene.brenoBoss = null;
    scene.brenoArenaLeft = null;
    scene.trackSystem?.setPlatformsSuppressed?.(false);
    if (scene.brenoGirlfriend) {
      scene.brenoGirlfriend.destroy();
      scene.brenoGirlfriend = null;
    }

    scene.runManager?.markBoss1Defeated();
    scene.musicDirector?.endBossMusic('boss_1_breno');
    scene.hud?.updateBossStatus(null);

    const rewardDrink =
      getDrinkById('mansao_maromba') ?? getDrinkById('gin_de_10');
    if (rewardDrink) {
      scene._spawnDrink({
        id: `boss1_breno_reward_${Date.now()}`,
        x: origin.x,
        y: Math.max(40, origin.y - 24),
        drinkData: rewardDrink,
      });
    }

    scene._showBannerText('BRENO DERROTADO! AVANCE PARA A FASE 3!', '#4ade80');

    // Só agora, após derrotar o Breno, inicia a Fase 3 (ou dispara a abertura pendente dela)
    if (!scene.runEnded) {
      if (scene.phaseSystem && scene.phaseSystem.currentPhaseId < 3) {
        scene.phaseSystem.update(
          Math.max(
            scene.spawnSystem?.defeatedCount ?? 0,
            BRENO_CONFIG.SPAWN_MILESTONE
          )
        );
      }
      const nextPhase =
        scene.pendingPhaseOpening ?? scene.phaseSystem?.getPhase?.(3) ?? null;
      scene.pendingPhaseOpening = null;
      if (nextPhase && nextPhase.id >= 3 && !scene.shopSystem?.isOpen()) {
        scene.parallaxBackdrop?.setStageIndex?.(nextPhase.id - 1);
        scene.musicDirector?.setStagePhase?.(nextPhase.id);
        scene.trackSystem?.setPhase?.(nextPhase.id);
        scene.abilityHud?.setPhase?.(
          nextPhase,
          scene.spawnSystem?.defeatedCount ?? 0,
          scene.spawnSystem?.totalTarget ?? 100
        );
        scene.effects?.playPhaseCurtain?.({
          color: Number.parseInt(nextPhase.color.replace('#', ''), 16),
        });
        scene.phaseOpeningSystem?.start?.(nextPhase);
      }
      if (!scene.spawnSystem?.isCompleted()) {
        scene.spawnSystem?.resume();
      }
    }
  }

  spawnMiniBoss() {
    const scene = this.scene;
    if (scene.miniBoss || scene.runManager?.miniBossSpawned) {
      return scene.miniBoss;
    }

    const scaledMiniBoss = scaleBossData(DEFAULT_MINI_BOSS_DATA, {
      officialShopVisits: scene.difficultySystem.officialShopVisits,
    });
    const camLeft = scene.cameras?.main?.scrollX ?? 0;
    const playerX = scene.player?.getCombatOrigin?.().x ?? camLeft + 240;
    scene.trackSystem?.ensureSafeGroundRange(playerX - 180, 1200);
    scene._syncTrackColliders();
    const spawnX = Math.round(camLeft + scene.logicalWidth * 0.72);
    const spawnY = BOSS_CONFIG.SPAWN_Y;

    scene.spawnSystem?.stop();
    scene._triggerHitstop(CINEMATIC_CONFIG.BOSS_ENTRANCE_PAUSE_MS);

    scene.miniBoss = new Boss(scene, spawnX, spawnY, scaledMiniBoss, {
      id: 'mini_boss_50',
      onPhaseChanged: (phase) => {
        scene._showBannerText(
          `${scaledMiniBoss.name} — FASE ${phase}!`,
          '#fb923c'
        );
      },
      onDefeated: () => this.handleMiniBossDefeated(),
    });

    scene.bossGroup?.add(scene.miniBoss.collider);
    scene.runManager?.markMiniBossSpawned();
    scene.audio?.play(SOUND_KEYS.BOSS_SPAWN);
    scene.musicDirector?.playBossMusic('mini_boss_50', 1);
    scene.hud?.updateBossStatus(scene.miniBoss.state.getSnapshot());
    scene._showBannerText(
      `MINI-CHEFÃO: ${scaledMiniBoss.name.toUpperCase()}!`,
      '#fb923c'
    );
    return scene.miniBoss;
  }

  handleMiniBossDefeated() {
    const scene = this.scene;
    if (!scene.miniBoss) return;
    const origin = scene.miniBoss.getCombatOrigin();
    scene._spawnBurstEffect(origin.x, origin.y, 0xf97316, 42);

    scene.bossGroup?.remove?.(scene.miniBoss.collider, false, false);
    scene.miniBoss.destroy();
    scene.miniBoss = null;

    scene.runManager?.markMiniBossDefeated();
    scene.musicDirector?.endBossMusic('mini_boss_50');
    scene.hud?.updateBossStatus(null);

    const rewardDrink =
      getDrinkById('mansao_maromba') ?? getDrinkById('gin_de_10');
    if (rewardDrink) {
      scene._spawnDrink({
        id: `miniboss_reward_${Date.now()}`,
        x: origin.x,
        y: Math.max(40, origin.y - 20),
        drinkData: rewardDrink,
      });
    }

    scene._showBannerText('MINI-CHEFÃO DERROTADO! RECOMPENSA RARA!', '#4ade80');

    if (!scene.runEnded && !scene.spawnSystem?.isCompleted()) {
      scene.spawnSystem?.resume();
    }
  }

  spawnBoss() {
    const scene = this.scene;
    if (scene.boss || scene.runManager?.bossSpawned) {
      return scene.boss;
    }

    const scaledBossData = scaleBossData(DEFAULT_BOSS_DATA, {
      officialShopVisits: scene.difficultySystem.officialShopVisits,
    });
    const camLeft = scene.cameras?.main?.scrollX ?? 0;
    const playerX = scene.player?.getCombatOrigin?.().x ?? camLeft + 240;
    scene.trackSystem?.ensureSafeGroundRange(playerX - 200, 1600);
    scene._syncTrackColliders();
    const spawnX = Math.round(
      camLeft + scene.logicalWidth * BOSS_CONFIG.SPAWN_X_RATIO
    );
    const spawnY = BOSS_CONFIG.SPAWN_Y;

    scene.antManager?.stopRain({ clearAnts: true });
    scene._triggerHitstop(CINEMATIC_CONFIG.BOSS_ENTRANCE_PAUSE_MS);
    scene.effects?.setLetterbox(true);
    scene.time?.delayedCall?.(1400, () => {
      if (!scene.phaseOpeningSystem?.isActive()) {
        scene.effects?.setLetterbox(false);
      }
    });

    scene.boss = new Boss(scene, spawnX, spawnY, scaledBossData, {
      id: 'boss_final',
      onPhaseChanged: (phase) => {
        scene.runManager?.setBossPhase(phase);
        scene.musicDirector?.setBossPhase('boss_final', phase);
        const bossOrigin = scene.boss?.getCombatOrigin?.();
        if (bossOrigin) {
          scene.effects?.shockwave(bossOrigin.x, bossOrigin.y, {
            maxRadius: 460,
            waveWidth: 32,
            durationMs: 480,
          });
        }
        scene._showBannerText(
          `${scaledBossData.name} — FASE ${phase}!`,
          '#c084fc'
        );
      },
      onDefeated: () => this.handleBossDefeated(),
    });

    scene.bossGroup?.add(scene.boss.collider);
    scene.runManager?.markBossSpawned(1);
    scene.audio?.play(SOUND_KEYS.BOSS_SPAWN);
    scene.musicDirector?.playBossMusic('boss_final', 1);
    scene.hud?.updateBossStatus(scene.boss.state.getSnapshot());
    scene._showBannerText(
      `BOSS FINAL: ${scaledBossData.name.toUpperCase()}!`,
      '#f87171'
    );
    return scene.boss;
  }

  handleBossDefeated() {
    const scene = this.scene;
    if (scene.runEnded) return;
    scene.runEnded = true;
    scene._syncRunManagerProgress();
    scene.runManager?.markVictory();

    scene.spawnSystem?.stop();
    scene.drinkSystem?.stop();
    scene.drinkEffectManager?.clear(scene.player?.state);
    scene.abilityRuntime?.reset();
    scene.antManager?.clear();
    scene.drunkEffect?.teardown();
    scene.musicDirector?.reset();
    scene._clearAllDrinks();
    scene._clearGoldenCharacter();
    scene.combatSystem?.cancel();
    scene.player?.setDrinkAuraColor(null);
    scene.player?.setPowerMode(false);
    scene.player?.body?.setVelocity?.(0, 0);

    const summary = scene.runManager?.getSummary() ?? {};
    scene.scene.start('VictoryScene', { summary });
  }

  clearAllForPhaseChange(defeatedCount) {
    const scene = this.scene;
    if (scene.brenoBoss) {
      scene.brenoBoss.destroy();
      scene.brenoBoss = null;
      scene.musicDirector?.endBossMusic('boss_1_breno');
    }
    if (scene.brenoGirlfriend) {
      scene.brenoGirlfriend.destroy();
      scene.brenoGirlfriend = null;
    }
    scene.brenoArenaLeft = null;
    scene.trackSystem?.setPlatformsSuppressed?.(false);
    this.clearFallingPlatformDebris();
    this.setBrenoCheirarPoVisual(false);
    if (scene.miniBoss) {
      scene.bossGroup?.remove?.(scene.miniBoss.collider, false, false);
      scene.miniBoss.destroy();
      scene.miniBoss = null;
      scene.musicDirector?.endBossMusic('mini_boss_50');
    }
    if (scene.boss) {
      scene.bossGroup?.remove?.(scene.boss.collider, false, false);
      scene.boss.destroy();
      scene.boss = null;
      scene.musicDirector?.endBossMusic('boss_final');
    }
    if (scene.runManager) {
      scene.runManager.boss1Spawned = defeatedCount > BRENO_CONFIG.SPAWN_MILESTONE;
      scene.runManager.boss1Defeated =
        defeatedCount > BRENO_CONFIG.SPAWN_MILESTONE;
      scene.runManager.miniBossSpawned =
        defeatedCount > BOSS_CONFIG.MINI_BOSS_MILESTONE;
      scene.runManager.miniBossDefeated =
        defeatedCount > BOSS_CONFIG.MINI_BOSS_MILESTONE;
      scene.runManager.bossSpawned = false;
      scene.runManager.bossPhase = 0;
    }
    scene.hud?.updateBossStatus(null);
  }

  checkMilestoneSpawns({ hasLivingCommonEnemies }) {
    const scene = this.scene;
    if (scene.phaseOpeningSystem?.isActive()) return;

    // Boss 1 — Breno ao atingir 50 inimigos derrotados (fim da Fase 2, após limpar os inimigos vivos)
    if (
      scene.spawnSystem.defeatedCount >= BRENO_CONFIG.SPAWN_MILESTONE &&
      !hasLivingCommonEnemies &&
      !scene.brenoBoss &&
      !scene.runManager?.boss1Spawned &&
      !scene.spawnSystem.isCompleted()
    ) {
      this.spawnBoss1Breno();
    }

    // Mini-Chefão apenas se o marco diferir do Boss 1 (Breno ocupa o fim da Fase 2)
    if (
      BOSS_CONFIG.MINI_BOSS_MILESTONE !== BRENO_CONFIG.SPAWN_MILESTONE &&
      scene.spawnSystem.defeatedCount >= BOSS_CONFIG.MINI_BOSS_MILESTONE &&
      !scene.brenoBoss &&
      !scene.miniBoss &&
      !scene.runManager?.miniBossSpawned &&
      !scene.spawnSystem.isCompleted()
    ) {
      this.spawnMiniBoss();
    }

    // Boss Final após os 100 inimigos comuns serem derrotados e sem Mini-Chefão pendente
    if (
      scene.spawnSystem.isCompleted() &&
      !hasLivingCommonEnemies &&
      !scene.miniBoss &&
      !scene.boss &&
      !scene.runManager?.bossSpawned
    ) {
      this.spawnBoss();
    }
  }

  update({ delta, time, nextScrollX, groundTopY }) {
    const scene = this.scene;

    // Mantém Mini-Chefão e Boss Final sempre na área ativa (nunca perdidos para trás ou em buracos)
    for (const activeBossEntity of [scene.miniBoss, scene.boss]) {
      if (
        activeBossEntity &&
        !activeBossEntity.isDead() &&
        activeBossEntity.body
      ) {
        const bOrigin = activeBossEntity.getCombatOrigin();
        if (bOrigin.y > groundTopY + 42 || bOrigin.x < nextScrollX - 420) {
          activeBossEntity.body.x = Math.max(
            nextScrollX + 120,
            scene.trackSystem.findSafeGroundXAfter(bOrigin.x)
          );
          activeBossEntity.body.y =
            groundTopY - activeBossEntity.body.height - 8;
          activeBossEntity.body.setVelocityY?.(-540);
          activeBossEntity.syncVisualToBody?.();
        }
      }
    }

    // Atualização do Boss 1 — Breno e da NPC Namorada do Breno
    this.updateFallingPlatformDebris(delta, groundTopY);
    if (scene.brenoGirlfriend && !scene.brenoGirlfriend.destroyed) {
      scene.brenoGirlfriend.update(delta);
    }
    if (
      scene.brenoBoss &&
      !scene.brenoBoss.isDead() &&
      !scene.player.isDead()
    ) {
      scene.brenoBoss.setArenaBounds(
        scene.brenoArenaLeft ?? nextScrollX,
        scene.logicalWidth,
        groundTopY
      );
      const brenoAttackKey = scene.brenoAI?.chooseNextAttack(
        scene.brenoBoss.state
      );
      scene.brenoBoss.update(delta, brenoAttackKey, scene.player);
      scene.hud.updateBossStatus(scene.brenoBoss.state.getSnapshot());

      if (
        scene.brenoCheirarPoActive ||
        scene.brenoBoss.state.isDesperationPhase()
      ) {
        const isDesp = scene.brenoBoss.state.isDesperationPhase();
        scene._brenoTremorTimerMs -= delta;
        if (scene._brenoTremorTimerMs <= 0) {
          scene._brenoTremorTimerMs = isDesp ? 110 : 150;
          scene.cameras?.main?.shake?.(
            isDesp ? 190 : 160,
            isDesp
              ? (BRENO_CONFIG.ATTACKS.cheirar_po.desperationTremorIntensity ??
                  0.013)
              : BRENO_CONFIG.ATTACKS.cheirar_po.tremorIntensity
          );
        }
        if (isDesp && scene.brenoCheirarPoOverlay?.setAlpha) {
          const baseAlpha =
            BRENO_CONFIG.ATTACKS.cheirar_po.overlayAlpha ?? 0.26;
          scene.brenoCheirarPoOverlay.setAlpha(
            baseAlpha + Math.sin(time * 0.01) * 0.08
          );
        }
      }
    }

    const activeSummons = scene.summonManager?.getActiveSummons?.() ?? [];
    const hostileTargets = [scene.player, ...activeSummons].filter(
      (t) => t && !t.destroyed && !t.isDead?.() && !t.isInvulnerable?.()
    );

    // Atualização de IA e ataques do Mini-Chefão (quando presente)
    if (scene.miniBoss && !scene.miniBoss.isDead() && !scene.player.isDead()) {
      const miniIntent = scene.bossAI.decide(
        scene.miniBoss,
        scene.player,
        scene.currentLayout,
        delta
      );
      scene.miniBoss.update(delta, miniIntent, scene.player, hostileTargets);
      scene.hud.updateBossStatus(scene.miniBoss.state.getSnapshot());
    }

    // Atualização de IA e ataques do Boss Final
    if (scene.boss && !scene.boss.isDead() && !scene.player.isDead()) {
      const bossIntent = scene.bossAI.decide(
        scene.boss,
        scene.player,
        scene.currentLayout,
        delta
      );
      scene.boss.update(delta, bossIntent, scene.player, hostileTargets);
      scene.hud.updateBossStatus(scene.boss.state.getSnapshot());
    }
  }

  destroy() {
    const scene = this.scene;
    if (scene.brenoBoss) {
      scene.brenoBoss.destroy();
      scene.brenoBoss = null;
    }
    scene.brenoArenaLeft = null;
    this.clearFallingPlatformDebris();
    if (scene.brenoGirlfriend) {
      scene.brenoGirlfriend.destroy();
      scene.brenoGirlfriend = null;
    }
    if (scene.brenoCheirarPoOverlay) {
      scene.brenoCheirarPoOverlay.destroy();
      scene.brenoCheirarPoOverlay = null;
    }
    if (scene.miniBoss) {
      scene.miniBoss.destroy();
      scene.miniBoss = null;
    }
    if (scene.boss) {
      scene.boss.destroy();
      scene.boss = null;
    }
  }
}
