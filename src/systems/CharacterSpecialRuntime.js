import { DamageCalculator } from '../combat/DamageCalculator.js';
import { EXTRA_SPRITESHEETS } from '../data/characters.js';
import { getSpecialForSlot } from '../data/specials.js';
import { MelissaSpecialVisuals } from './specials/MelissaSpecialVisuals.js';

/**
 * Runtime centralizado dos Especiais 1, 2 e 3 de todos os personagens
 * (Açougue, Piri, Tonegi e Melissa), consumindo o SpecialMeterSystem (1/6, 2/6, 3/6).
 */
export class CharacterSpecialRuntime {
  constructor({
    scene = null,
    player = null,
    meter = null,
    effects = null,
    comboEffectRuntime = null,
    summonManager = null,
    cssOverlay = null,
    upgradeSystem = null,
    goldenScheduler = null,
    drinkSystem = null,
    getTargets = () => [],
    onHitTarget = null,
    onGrantDrink = null,
    onUpgradesUpdated = null,
  } = {}) {
    this.scene = scene;
    this.player = player;
    this.meter = meter;
    this.effects = effects;
    this.comboEffectRuntime = comboEffectRuntime;
    this.summonManager = summonManager;
    this.cssOverlay = cssOverlay;
    this.upgradeSystem = upgradeSystem;
    this.goldenScheduler = goldenScheduler;
    this.drinkSystem = drinkSystem;
    this.getTargets = getTargets;
    this.onHitTarget = onHitTarget;
    this.onGrantDrink = onGrantDrink;
    this.onUpgradesUpdated = onUpgradesUpdated;

    // Estados ativos temporários (Tonegi: Queijo, Pisa Ligeiro, MOBIZILLA)
    this.activeTransform = null; // { type, remainingMs, worldTimeScale, playerTimeScale }
    this.activeMobiDash = null; // { remainingMs, dir, speed, aoeRadius, baseDamage, knockback, hitIds, trailTimerMs }
    this.slowmoOverlay = null;

    // Acúmulos de fase da Melissa (duram até o fim da fase ou fim da Velha Barreira)
    this.phaseStacks = {
      miloSlowStacks: 0,
      paulissaStacks: 0,
      wokeStacks: 0,
    };

    this.melissaVisuals = new MelissaSpecialVisuals(scene);
    this._tempVisuals = [];
  }

  getTimeScales() {
    if (this.activeTransform?.type === 'tonegi_ant_slowmo') {
      return {
        worldTimeScale: this.activeTransform.worldTimeScale ?? 0.16,
        playerTimeScale: this.activeTransform.playerTimeScale ?? 1 / 3,
      };
    }
    return { worldTimeScale: 1, playerTimeScale: 1 };
  }

  getEnemySlowMultiplier() {
    if (this.phaseStacks.miloSlowStacks <= 0) return 1;
    return Math.max(0.25, Math.pow(0.9, this.phaseStacks.miloSlowStacks));
  }

  getDrinkFrequencyMultiplier() {
    return 1 + this.phaseStacks.wokeStacks * 0.05;
  }

  getDrinkRarityBonus() {
    return this.phaseStacks.wokeStacks * 0.05;
  }

  clearPhaseStacks() {
    this.phaseStacks.miloSlowStacks = 0;
    this.phaseStacks.paulissaStacks = 0;
    this.phaseStacks.wokeStacks = 0;
    this.goldenScheduler?.resetPhaseModifiers?.();
  }

  tryActivateSlot(slot) {
    if (!this.player || this.player.isDead?.()) return false;
    const characterId = this.player.state?.characterId;
    const spec = getSpecialForSlot(characterId, slot);
    if (!spec) return false;

    const cost = spec.costSegments ?? slot;
    if (this.meter && !this.meter.spend(cost)) {
      return false;
    }

    return this._executeSpecial(spec);
  }

  _executeSpecial(spec) {
    const targets = this.getTargets?.() ?? [];
    const origin = this.player.getCombatOrigin();

    switch (spec.effectType) {
      // ---- Açougue ----------------------------------------------------------------------
      case 'marmitao_heal':
        this.comboEffectRuntime?.triggerMarmitao?.(spec, this.player);
        return true;
      case 'cobra_beam':
        this.comboEffectRuntime?.triggerCobraBeam?.(spec, this.player);
        return true;
      case 'pyrotechnics':
        this.comboEffectRuntime?.triggerPyrotechnics?.(spec, this.player, targets);
        return true;

      // ---- Piri -------------------------------------------------------------------------
      case 'piri_clones': {
        this.effects?.announce?.('PIRI E O PARQUE!', {
          color: spec.colorHex,
          size: 40,
          holdMs: 750,
        });
        this.effects?.ring?.(origin.x, origin.y, spec.color, { radius: 85, durationMs: 360 });
        const count = spec.count ?? 2;
        for (let i = 0; i < count; i += 1) {
          this.summonManager?.spawnSummon?.(this.player, {
            kind: 'piri_clone',
            name: 'Clone do Piri',
            statRatio: spec.statRatio ?? 0.5,
            combatMode: 'basic_only',
            color: spec.color,
            spritesheet: this.player.spritesheetConfig,
          });
        }
        return true;
      }

      case 'summon_mari': {
        this.effects?.announce?.('UNIÃO PIMARY!', {
          color: spec.colorHex,
          size: 42,
          holdMs: 800,
        });
        this.effects?.ring?.(origin.x, origin.y, spec.color, { radius: 95, durationMs: 400 });
        this.summonManager?.spawnSummon?.(this.player, {
          kind: 'mari',
          name: 'Mari',
          statRatio: spec.statRatio ?? 1.0,
          combatMode: 'mixed_combos',
          color: spec.color,
          spritesheet: EXTRA_SPRITESHEETS.mari.spritesheet,
          visualTypes: ['hero_cape'],
        });
        return true;
      }

      case 'summon_perna': {
        this.effects?.announce?.('CHAMAR PERNA!', {
          color: spec.colorHex,
          size: 44,
          holdMs: 850,
        });
        this.effects?.ring?.(origin.x, origin.y, spec.color, { radius: 110, durationMs: 420 });
        this.summonManager?.spawnSummon?.(this.player, {
          kind: 'perna',
          name: 'Perna',
          statRatio: spec.statRatio ?? 1.25,
          combatMode: 'combos_only',
          color: spec.color,
          spritesheet: EXTRA_SPRITESHEETS.perna.spritesheet,
          visualTypes: ['boxing_gloves', 'ninja_headband'],
        });
        return true;
      }

      // ---- Tonegi -----------------------------------------------------------------------
      case 'tonegi_cheese': {
        this._endActiveTransform();
        this.activeTransform = {
          type: 'tonegi_cheese',
          remainingMs: spec.durationMs ?? 5000,
          worldTimeScale: 1,
          playerTimeScale: 1,
        };
        this.player.setAbilityState({ form: 'cheese_css' });
        this.cssOverlay?.show?.({
          imageSrc: spec.imageSrc ?? 'characters/tonegi_cheese.png',
          fallbackKind: 'cheese',
          widthPx: 76,
          player: this.player,
        });
        this.effects?.announce?.('O QUE VOCÊ FARIA NESTA SITUAÇÃO?', {
          color: spec.colorHex,
          size: 32,
          holdMs: 900,
        });
        this.effects?.sparks?.(origin.x, origin.y, spec.color, 20);
        return true;
      }

      case 'tonegi_ant_slowmo': {
        this._endActiveTransform();
        this.activeTransform = {
          type: 'tonegi_ant_slowmo',
          remainingMs: spec.durationMs ?? 6000,
          worldTimeScale: spec.worldTimeScale ?? 0.1,
          playerTimeScale: spec.playerTimeScale ?? 1 / 3,
        };
        this.player.setAbilityState({ form: 'ant_css' });
        this.cssOverlay?.show?.({
          imageSrc: spec.imageSrc ?? 'characters/tonegi_ant.png',
          fallbackKind: 'ant',
          widthPx: 76,
          player: this.player,
        });
        if (!this.slowmoOverlay && this.scene?.add?.rectangle) {
          const w = this.scene.logicalWidth ?? 960;
          const h = this.scene.logicalHeight ?? 540;
          this.slowmoOverlay = this.scene.add
            .rectangle(w / 2, h / 2, w, h, 0x0ea5e9, 0.14)
            .setDepth(17)
            .setScrollFactor(0);
        } else {
          this.slowmoOverlay?.setVisible?.(true);
        }
        this.effects?.announce?.('PISA LIGEIRO!', {
          color: spec.colorHex,
          size: 46,
          holdMs: 900,
        });
        this.effects?.flash?.(160, 245, 158, 11);
        return true;
      }

      case 'tonegi_mobizilla': {
        this._endActiveTransform();
        this.scene?.combatSystem?.cancel?.();
        this.player?._endDash?.();
        const dir = this.player.facing < 0 ? -1 : 1;
        this.activeMobiDash = {
          remainingMs: spec.durationMs ?? 750,
          dir,
          speed: spec.dashSpeed ?? 1120,
          aoeRadius: spec.aoeRadius ?? 115,
          baseDamage: spec.baseDamage ?? 48,
          knockback: spec.knockback ?? 78,
          hitIds: new Set(),
          trailTimerMs: 0,
        };
        this.player.setAbilityState({
          invulnerable: true,
          form: 'mobi_dash',
        });
        this.player.body?.setAllowGravity?.(false);
        this.player.body?.setVelocityY?.(0);
        this.player.body?.setVelocityX?.(dir * this.activeMobiDash.speed);
        this.effects?.shockwave?.(origin.x, origin.y, {
          maxRadius: 340,
          waveWidth: 26,
          durationMs: 320,
        });
        this.effects?.streaks?.(origin.x, origin.y, 0x38bdf8, 14, dir);
        this.effects?.announce?.('MOBIZILLA!', {
          color: '#e2e8f0',
          size: 50,
          holdMs: 800,
        });
        this.effects?.shake?.(260, 0.008);
        this.effects?.flash?.(140, 226, 232, 240);
        return true;
      }

      // ---- Melissa ----------------------------------------------------------------------
      case 'melissa_milo_hoje': {
        this.effects?.announce?.('MILO HOJE!', {
          color: spec.colorHex,
          size: 40,
          holdMs: 850,
        });
        const applyMiloSleepSlow = () => {
          this.phaseStacks.miloSlowStacks += 1;
          const slowPct = Math.round((1 - this.getEnemySlowMultiplier()) * 100);
          const curTargets = this.getTargets?.() ?? [];
          for (const target of curTargets) {
            if (!target || target.destroyed || target.isDead?.()) continue;
            target.sleepyStacks = this.phaseStacks.miloSlowStacks;
            const tp = target.getCombatOrigin?.();
            if (tp) {
              this.effects?.sparks?.(tp.x, tp.y - 24, 0xc084fc, 8, {
                speed: [15, 50],
                lifespan: 450,
              });
            }
          }
          const po = this.player?.getCombatOrigin?.();
          if (po) {
            this.effects?.ring?.(po.x, po.y, 0xc084fc, {
              radius: 260,
              durationMs: 420,
              width: 5,
            });
            this.effects?.floatingText?.(
              po.x,
              po.y - 52,
              `Sono nos inimigos! (-${slowPct}% VEL.)`,
              { color: '#d8b4fe', fontSize: '14px', fontStyle: 'bold' },
              { rise: 32, durationMs: 1100 }
            );
          }
        };

        this.melissaVisuals.playMiloFerryAndDance({
          player: this.player,
          effects: this.effects,
          onComplete: applyMiloSleepSlow,
        });
        return true;
      }

      case 'melissa_paulissa': {
        this.phaseStacks.paulissaStacks += 1;
        this.player.playSpecialPose?.('special', 550);
        const granted =
          this.upgradeSystem?.grantRandomRareUpgrade?.(this.player?.state) ?? null;
        if (granted) {
          this.onUpgradesUpdated?.(granted);
        }
        this.goldenScheduler?.addPhaseDealerBonus?.(spec.dealerChanceBonus ?? 0.05, {
          removeCap: true,
        });
        this.melissaVisuals.playPauloGift({
          player: this.player,
          giftName: granted?.name ?? '+5% Revendedor',
          effects: this.effects,
        });
        this.effects?.announce?.(
          granted ? `PAULISSA! +${granted.name}` : 'PAULISSA! +5% REVENDEDOR',
          { color: spec.colorHex, size: 34, holdMs: 1050 }
        );
        this.effects?.ring?.(origin.x, origin.y, spec.color, { radius: 110, durationMs: 420 });
        return true;
      }

      case 'melissa_privilegio_woke': {
        this.phaseStacks.wokeStacks += 1;
        this.player.playSpecialPose?.('special', 550);
        const rareDrink = this.drinkSystem?.pickTopThreeRareDrink?.() ?? null;
        if (rareDrink) {
          this.onGrantDrink?.(rareDrink);
        }
        this.melissaVisuals.playWokeTribute({
          player: this.player,
          targets,
          drinkData: rareDrink,
          effects: this.effects,
        });
        const pct = this.phaseStacks.wokeStacks * 5;
        this.effects?.announce?.(
          rareDrink
            ? `PRIVILÉGIO WOKE! +${rareDrink.name} (+${pct}%)`
            : `PRIVILÉGIO WOKE! (+${pct}% BEBIDAS)`,
          { color: spec.colorHex, size: 32, holdMs: 1050 }
        );
        this.effects?.sparks?.(origin.x, origin.y, spec.color, 26);
        return true;
      }

      default:
        return false;
    }
  }

  _spawnMiloFerryVisual() {
    if (!this.scene?.add?.graphics) return;
    const cam = this.scene.cameras?.main;
    const scrollX = cam?.scrollX ?? 0;
    const w = this.scene.logicalWidth ?? 960;
    const h = this.scene.logicalHeight ?? 540;
    const ferry = this.scene.add.graphics().setDepth(16);
    ferry.setPosition(scrollX - 160, h - 120);
    // Balsa estilizada deslizando na tela
    ferry.fillStyle(0x78350f, 0.95);
    ferry.fillRoundedRect?.(-85, -16, 170, 32, 8);
    ferry.fillStyle(0xf8fafc, 0.95);
    ferry.fillRoundedRect?.(-55, -42, 110, 28, 6);
    ferry.fillStyle(0x38bdf8, 0.85);
    ferry.fillRect?.(-42, -35, 24, 14);
    ferry.fillRect?.(-8, -35, 24, 14);
    ferry.fillRect?.(24, -35, 20, 14);
    this._tempVisuals.push(ferry);

    if (this.scene?.tweens?.add) {
      this.scene.tweens.add({
        targets: ferry,
        x: scrollX + w + 200,
        duration: 1500,
        ease: 'Sine.InOut',
        onComplete: () => {
          ferry.destroy?.();
          this._tempVisuals = this._tempVisuals.filter((v) => v !== ferry);
        },
      });
    }
  }

  _endActiveTransform() {
    if (!this.activeTransform) return;
    this.activeTransform = null;
    this.cssOverlay?.hide?.();
    if (this.slowmoOverlay) {
      this.slowmoOverlay.destroy?.();
      this.slowmoOverlay = null;
    }
    if (this.scene?.physics?.world && typeof this.scene.physics.world.timeScale === 'number') {
      this.scene.physics.world.timeScale = 1;
    }
    if (
      this.player?.abilityForm === 'cheese_css' ||
      this.player?.abilityForm === 'ant_css'
    ) {
      this.player.clearAbilityState();
    }
  }

  _endMobiDash() {
    if (!this.activeMobiDash) return;
    this.activeMobiDash = null;
    this.player?.body?.setAllowGravity?.(true);
    this.player?.body?.setVelocityX?.(0);
    if (this.player?.abilityForm === 'mobi_dash') {
      this.player.clearAbilityState();
    }
  }

  update(deltaMs) {
    if (this.player?.isDead?.()) {
      this._endActiveTransform();
      this._endMobiDash();
      return;
    }

    if (this.activeTransform) {
      this.activeTransform.remainingMs -= deltaMs;
      this.cssOverlay?.sync?.(this.player);
      if (this.activeTransform.remainingMs <= 0) {
        this._endActiveTransform();
      }
    }

    if (this.activeMobiDash) {
      const m = this.activeMobiDash;
      m.remainingMs -= deltaMs;
      m.trailTimerMs += deltaMs;
      this.player.facing = m.dir;
      this.player.body?.setVelocityX?.(m.dir * m.speed);
      this.player.body?.setVelocityY?.(0);

      const origin = this.player.getCombatOrigin();

      // Rastro luminoso de escala ampliada (MOBIZILLA)
      if (m.trailTimerMs >= 26) {
        m.trailTimerMs = 0;
        this.effects?.dashAfterimage?.({
          x: origin.x - m.dir * 18,
          y: origin.y + 4,
          color: 0x38bdf8,
          width: 96,
          height: 48,
          durationMs: 220,
        });
        this.effects?.dashAfterimage?.({
          x: origin.x - m.dir * 34,
          y: origin.y + 4,
          color: 0xe2e8f0,
          width: 72,
          height: 36,
          durationMs: 180,
        });
        this.effects?.streaks?.(origin.x - m.dir * 26, origin.y + 4, 0xe2e8f0, 5, -m.dir);
        this.effects?.sparks?.(origin.x - m.dir * 38, origin.y + 10, 0x38bdf8, 6, {
          speed: [40, 140],
          lifespan: 220,
          scale: 1.15,
        });
      }

      if ((m.dir > 0 && this.player.body?.blocked?.right) || (m.dir < 0 && this.player.body?.blocked?.left)) {
        m.remainingMs = 0;
      }

      // Dano AoE em linha reta
      const targets = this.getTargets?.() ?? [];
      const attackerStats = this.player.state?.getCombatStats?.() ?? this.player.stats;
      const mobiAttack = {
        id: 'mobizilla_aoe',
        name: 'MOBIZILLA',
        isCombo: true,
        isCharacterSpecial: true,
        baseDamage: m.baseDamage,
        comboMultiplier: 1.35,
        knockback: m.knockback,
        knockbackY: -360,
        hitstunMs: 300,
      };
      for (const target of targets) {
        if (!target || target.destroyed || target.isDead?.()) continue;
        if (m.hitIds.has(target.id)) continue;
        const tp = target.getCombatOrigin?.();
        if (!tp) continue;
        if (Math.hypot(tp.x - origin.x, tp.y - origin.y) <= m.aoeRadius) {
          m.hitIds.add(target.id);
          const damage = DamageCalculator.calculateDamage({
            attack: mobiAttack,
            attackerStats,
            targetStats: target.state?.stats ?? {},
          });
          const hitInfo = {
            attack: mobiAttack,
            damage,
            knockback: m.knockback,
            direction: m.dir,
            directionVector: { x: m.dir, y: 0 },
            fromSpecial: true,
          };
          target.onHit?.(hitInfo);
          this.onHitTarget?.(target, hitInfo);
        }
      }

      if (m.remainingMs <= 0) {
        this._endMobiDash();
      }
    }
  }

  reset() {
    this._endActiveTransform();
    this._endMobiDash();
    this.clearPhaseStacks();
    this.melissaVisuals?.clear?.();
    for (const v of this._tempVisuals) {
      v?.destroy?.();
    }
    this._tempVisuals = [];
  }
}
