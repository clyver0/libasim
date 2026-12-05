import { DamageCalculator } from '../combat/DamageCalculator.js';
import { EXTRA_SPRITESHEETS, getCharacterById } from '../data/characters.js';
import { getSpecialForSlot } from '../data/specials.js';
import { PlayerProjectile } from '../entities/PlayerProjectile.js';
import { ButcherSpecialVisuals } from './specials/ButcherSpecialVisuals.js';
import { MelissaSpecialVisuals } from './specials/MelissaSpecialVisuals.js';

const PIRI_CLONE_VARIANTS = Object.freeze([
  Object.freeze({ name: 'Piri', color: 0x10b981, tintColor: 0xa7f3d0 }),
  Object.freeze({ name: 'Paque', color: 0x6ee7b7, tintColor: 0xd1fae5 }),
]);

const CIPAQUERS_ROSTER = Object.freeze([
  Object.freeze({
    kind: 'mary',
    name: 'Mary',
    color: 0xf472b6,
    colorHex: '#f472b6',
    getSpritesheet: () => EXTRA_SPRITESHEETS.mari?.spritesheet ?? null,
    visualTypes: ['hero_cape'],
  }),
  Object.freeze({
    kind: 'roger',
    name: 'Roger',
    color: 0x3b82f6,
    colorHex: '#3b82f6',
    getSpritesheet: () => EXTRA_SPRITESHEETS.roger?.spritesheet ?? null,
    visualTypes: ['boxing_gloves'],
  }),
  Object.freeze({
    kind: 'kiki',
    name: 'Kiki',
    color: 0xf59e0b,
    colorHex: '#f59e0b',
    getSpritesheet: () => null,
    visualTypes: ['ninja_headband'],
  }),
  Object.freeze({
    kind: 'tonegi',
    name: 'Tonegi',
    color: 0xef4444,
    colorHex: '#ef4444',
    getSpritesheet: () => getCharacterById('tonegi')?.spritesheet ?? null,
    visualTypes: ['boxing_gloves'],
  }),
]);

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
    isSpecialBlocked = null,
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
    this.isSpecialBlocked = isSpecialBlocked;

    // Estados ativos temporários (Tonegi: Queijo, Pisa Ligeiro, MOBIZILLA | Açougue: Gigante da USP, Marmita)
    this.activeTransform = null; // { type, remainingMs, worldTimeScale, playerTimeScale }
    this.activeMobiDash = null; // { remainingMs, dir, speed, aoeRadius, baseDamage, knockback, hitIds, trailTimerMs }
    this.activeGiant = null; // { remainingMs, durationMs, scaleMultiplier, moveSpeedMultiplier, attackSpeedMultiplier }
    this.activeActionPause = null; // { type, remainingMs, durationMs, onComplete }
    this.slowmoOverlay = null;
    this._prevCanvasFilter = null;

    // Acúmulos de fase da Melissa (duram até o fim da fase ou fim da Velha Barreira)
    this.phaseStacks = {
      miloSlowStacks: 0,
      paulissaStacks: 0,
      wokeStacks: 0,
    };

    this.melissaVisuals = new MelissaSpecialVisuals(scene);
    this.butcherVisuals = new ButcherSpecialVisuals(scene);
    this._tempVisuals = [];
    this.cipaquerIndex = 0;
  }

  isActionPaused() {
    return Boolean(this.activeActionPause && this.activeActionPause.remainingMs > 0);
  }

  getTimeScales() {
    if (this.isActionPaused()) {
      return { worldTimeScale: 0, playerTimeScale: 0 };
    }
    if (this.activeTransform?.type === 'tonegi_cheese_slowmo') {
      return {
        worldTimeScale: this.activeTransform.worldTimeScale ?? 0.2,
        playerTimeScale: this.activeTransform.playerTimeScale ?? 2 / 3,
      };
    }
    return { worldTimeScale: 1, playerTimeScale: 1 };
  }

  /** Retorna buffs temporários e de fase de especiais ativos no formato consumido pela HUD. */
  getActiveBuffs() {
    const buffs = [];
    if (
      this.activeTransform?.type === 'tonegi_pisa_ligeiro' &&
      this.activeTransform.remainingMs > 0
    ) {
      buffs.push({
        id: 'pisa_ligeiro_formiga',
        name: this.activeTransform.name ?? 'Pisa Ligeiro',
        sourceType: 'special',
        remainingMs: this.activeTransform.remainingMs,
        durationMs: this.activeTransform.durationMs ?? 5000,
        color: this.activeTransform.color ?? 0xf59e0b,
        colorHex: this.activeTransform.colorHex ?? '#f59e0b',
        effectSummary: '+100% VEL. / ATQ.',
        summary: '+100% VEL. / ATQ.',
      });
    }
    if (
      this.activeTransform?.type === 'tonegi_cheese_slowmo' &&
      this.activeTransform.remainingMs > 0
    ) {
      buffs.push({
        id: 'queijo_com_pelos',
        name: this.activeTransform.name ?? 'O que você faria nesta situação?',
        sourceType: 'special',
        remainingMs: this.activeTransform.remainingMs,
        durationMs: this.activeTransform.durationMs ?? 5000,
        color: this.activeTransform.color ?? 0xfacc15,
        colorHex: this.activeTransform.colorHex ?? '#facc15',
        effectSummary: 'Câmera lenta no mundo',
        summary: 'Câmera lenta no mundo',
      });
    }
    if (this.isButcherGiantActive()) {
      const summary = '4× TAMANHO | 1/3 VEL. | 1/2 ATQ.';
      buffs.push({
        id: 'gigante_da_usp',
        name: this.activeGiant.name ?? 'Gigante da USP',
        sourceType: 'special',
        remainingMs: this.activeGiant.remainingMs,
        durationMs: this.activeGiant.durationMs ?? 12000,
        color: this.activeGiant.color ?? 0xef4444,
        colorHex: this.activeGiant.colorHex ?? '#ef4444',
        effectSummary: summary,
        summary,
      });
    }
    if (this.phaseStacks.miloSlowStacks > 0) {
      const slowPct = Math.round((1 - this.getEnemySlowMultiplier()) * 100);
      const summary = `Inimigos -${slowPct}% VEL. (x${this.phaseStacks.miloSlowStacks})`;
      buffs.push({
        id: 'milo_hoje',
        name: 'MILO HOJE',
        sourceType: 'special',
        isPhaseBuff: true,
        remainingMs: 1,
        durationMs: 1,
        color: 0xec4899,
        colorHex: '#ec4899',
        effectSummary: summary,
        summary,
      });
    }
    if (this.phaseStacks.paulissaStacks > 0) {
      const pct = this.phaseStacks.paulissaStacks * 5;
      const summary = `+${pct}% Revendedor (x${this.phaseStacks.paulissaStacks})`;
      buffs.push({
        id: 'paulissa',
        name: 'PAULISSA',
        sourceType: 'special',
        isPhaseBuff: true,
        remainingMs: 1,
        durationMs: 1,
        color: 0xa855f7,
        colorHex: '#a855f7',
        effectSummary: summary,
        summary,
      });
    }
    if (this.phaseStacks.wokeStacks > 0) {
      const pct = this.phaseStacks.wokeStacks * 5;
      const summary = `+${pct}% Bebidas/Raridade (x${this.phaseStacks.wokeStacks})`;
      buffs.push({
        id: 'privilegio_woke',
        name: 'PRIVILÉGIO WOKE',
        sourceType: 'special',
        isPhaseBuff: true,
        remainingMs: 1,
        durationMs: 1,
        color: 0xf43f5e,
        colorHex: '#f43f5e',
        effectSummary: summary,
        summary,
      });
    }
    return buffs;
  }

  isButcherGiantActive() {
    return Boolean(this.activeGiant && this.activeGiant.remainingMs > 0);
  }

  getButcherGiantScale() {
    return this.isButcherGiantActive()
      ? (this.activeGiant.scaleMultiplier ?? 4)
      : 1;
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

  _isSpecialBlocked() {
    if (typeof this.isSpecialBlocked === 'function' && this.isSpecialBlocked()) {
      return true;
    }
    if (this.scene?.cameraDirector?.isSpecialFreezeActive?.()) {
      return true;
    }
    return Boolean(this.scene?.abilityRuntime?.blocksSpecialSlots?.());
  }

  tryActivateSlot(slot) {
    if (!this.player || this.player.isDead?.() || this.isActionPaused()) return false;
    if (this._isSpecialBlocked()) return false;
    const characterId = this.player.state?.characterId;
    const spec = getSpecialForSlot(characterId, slot);
    if (!spec) return false;

    const cost = spec.costSegments ?? slot;
    if (this.meter && !this.meter.spend(cost)) {
      return false;
    }

    if (spec.effectType === 'melissa_milo_hoje') {
      this.scene?._triggerSpecialZoomOnly?.({
        isSuper: false,
        direction: this.player.facing ?? 1,
        holdMs: spec.danceDurationMs ?? 2200,
      });
      return this._executeSpecial(spec);
    }

    if (
      spec.effectType === 'melissa_paulissa' &&
      typeof this.scene?._triggerSpecialDramaticFocus === 'function'
    ) {
      const origin = this.player.getCombatOrigin?.() ?? {
        x: this.player.x ?? 0,
        y: this.player.y ?? 0,
      };
      this.player.playSpecialPose?.('special', 2200);
      this.effects?.announce?.(`${(spec.name ?? 'PAULISSA').toUpperCase()}!`, {
        color: spec.colorHex ?? '#a855f7',
        size: 42,
        holdMs: 1100,
      });
      this.effects?.ring?.(origin.x, origin.y, spec.color ?? 0xa855f7, {
        radius: 115,
        durationMs: 420,
        width: 5,
      });
      this.effects?.flash?.(160, 255, 255, 255);
      this.scene._triggerSpecialDramaticFocus({
        isSuper: false,
        direction: this.player.facing ?? 1,
        pauseMs: 2200,
        midwayDelayMs: 1000,
        onMidway: () => {
          if (!this.player?.isDead?.()) {
            this._executeSpecial(spec);
          }
        },
      });
      return true;
    }

    if (typeof this.scene?._triggerSpecialDramaticFocus === 'function') {
      const origin = this.player.getCombatOrigin?.() ?? {
        x: this.player.x ?? 0,
        y: this.player.y ?? 0,
      };
      this.player.playSpecialPose?.('special', 1200);
      this.effects?.announce?.(`${(spec.name ?? 'ESPECIAL').toUpperCase()}!`, {
        color: spec.colorHex ?? '#38bdf8',
        size: 42,
        holdMs: 1150,
      });
      this.effects?.ring?.(origin.x, origin.y, spec.color ?? 0x38bdf8, {
        radius: 115,
        durationMs: 420,
        width: 5,
      });
      this.effects?.flash?.(160, 255, 255, 255);
      this.scene._triggerSpecialDramaticFocus({
        isSuper: false,
        direction: this.player.facing ?? 1,
        onComplete: () => {
          if (!this.player?.isDead?.()) {
            this._executeSpecial(spec);
          }
        },
      });
      return true;
    }

    return this._executeSpecial(spec);
  }

  _executeSpecial(spec) {
    const targets = this.getTargets?.() ?? [];
    const origin = this.player.getCombatOrigin();

    switch (spec.effectType) {
      // ---- Açougue ----------------------------------------------------------------------
      case 'acougue_magicada': {
        const giantScale = this.isButcherGiantActive()
          ? (spec.giantScaleMultiplier ?? this.getButcherGiantScale())
          : 1;
        const count = Math.max(1, spec.cardCount ?? 7);
        const speed = spec.speed ?? 860;
        const maxRange = spec.maxRange ?? 520;
        const lifetimeMs = spec.lifetimeMs ?? 650;
        const baseRadius = spec.baseRadius ?? 14;
        const manaPalette = [0xfef08a, 0x38bdf8, 0xa855f7, 0xef4444, 0x22c55e];
        const cardAttack = {
          id: spec.id ?? 'magicada',
          type: 'SPECIAL',
          name: spec.name ?? 'Magicada',
          isCombo: false,
          isRanged: true,
          isCharacterSpecial: true,
          baseDamage: spec.baseDamage ?? 24,
          knockback: spec.knockback ?? 26,
          knockbackY: -90,
          hitstunMs: 190,
          color: spec.color ?? 0xf59e0b,
        };

        const hitHandler = this.onHitTarget
          ? (target, hitInfo) => this.onHitTarget(target, hitInfo)
          : (target, hitInfo) => this.comboEffectRuntime?.onHit?.(target, hitInfo);

        for (let i = 0; i < count; i += 1) {
          const angle =
            count === 1
              ? -Math.PI / 2
              : -Math.PI + (Math.PI * i) / (count - 1);
          const vx = Math.cos(angle) * speed;
          const vy = Math.sin(angle) * speed;
          const accent = manaPalette[i % manaPalette.length];
          const proj = new PlayerProjectile(this.scene, {
            attacker: this.player,
            attack: cardAttack,
            x: origin.x,
            y: origin.y - 6,
            vx,
            vy,
            speed,
            radius: baseRadius * giantScale,
            maxRange,
            lifetimeMs,
            color: spec.color ?? 0xf59e0b,
            ignoreGround: true,
            piercing: true,
            visualStyle: 'magic_card',
            cardWidth: spec.cardWidth ?? 18,
            cardHeight: spec.cardHeight ?? 26,
            cardScale: giantScale,
            cardAccentColor: accent,
            onHit: hitHandler,
          });
          this.comboEffectRuntime?.addProjectile?.(proj);
        }

        this.player.playSpecialPose?.('special', 380);
        this.effects?.announce?.(
          giantScale > 1 ? 'MAGICADA GIGANTE!' : 'MAGICADA!',
          {
            color: spec.colorHex ?? '#f59e0b',
            size: giantScale > 1 ? 44 : 38,
            holdMs: 750,
          }
        );
        this.effects?.ring?.(origin.x, origin.y, spec.color ?? 0xf59e0b, {
          radius: 95 * Math.min(2, giantScale),
          durationMs: 360,
          width: 4,
        });
        this.effects?.sparks?.(origin.x, origin.y, spec.color ?? 0xf59e0b, 18, {
          speed: [70, 220],
          lifespan: 380,
          scale: giantScale > 1 ? 1.4 : 1,
        });
        return true;
      }
      case 'acougue_marmita': {
        if (this.isActionPaused()) return false;
        this.scene?.combatSystem?.cancel?.();
        this.player?._endDash?.();
        this.player?.body?.setVelocity?.(0, 0);
        this.player?.body?.setVelocityX?.(0);
        this.player?.body?.setVelocityY?.(0);

        const isGiant = this.isButcherGiantActive();
        const giantScale = this.getButcherGiantScale();
        const baseHealRatio = spec.healRatio ?? 0.5;
        const giantHealMultiplier = spec.giantHealMultiplier ?? 1.5;
        const effectiveHealRatio = isGiant
          ? baseHealRatio * giantHealMultiplier
          : baseHealRatio;
        const eatDurationMs = Math.max(100, spec.eatDurationMs ?? 1200);

        this.butcherVisuals?.playMarmitaEatAnimation?.({
          player: this.player,
          durationMs: eatDurationMs,
          giantScale,
          effects: this.effects,
        });

        this.activeActionPause = {
          type: 'acougue_marmita',
          remainingMs: eatDurationMs,
          durationMs: eatDurationMs,
          onComplete: () => {
            this.comboEffectRuntime?.triggerMarmitao?.(
              { ...spec, healRatio: effectiveHealRatio },
              this.player
            );
          },
        };
        return true;
      }
      case 'marmitao_heal':
        this.comboEffectRuntime?.triggerMarmitao?.(spec, this.player);
        return true;
      case 'cobra_beam':
        this.comboEffectRuntime?.triggerCobraBeam?.(spec, this.player);
        return true;
      case 'pyrotechnics':
        this.comboEffectRuntime?.triggerPyrotechnics?.(spec, this.player, targets);
        return true;
      case 'acougue_giant_usp': {
        const durationMs = spec.durationMs ?? 12000;
        const scaleMultiplier = spec.scaleMultiplier ?? 4;
        const moveSpeedMultiplier = spec.moveSpeedMultiplier ?? 1 / 3;
        const attackSpeedMultiplier = spec.attackSpeedMultiplier ?? 0.5;
        const wasActive = this.isButcherGiantActive();

        this.activeGiant = {
          name: spec.name ?? 'Gigante da USP',
          color: spec.color ?? 0xef4444,
          colorHex: spec.colorHex ?? '#ef4444',
          remainingMs: durationMs,
          durationMs,
          scaleMultiplier,
          moveSpeedMultiplier,
          attackSpeedMultiplier,
        };

        if (!wasActive) {
          this.player.state?.setSpecialModifiers?.([
            {
              gameplay: {
                bodyScale: scaleMultiplier,
                moveSpeedMultiplier,
                attackSpeedMultiplier,
              },
            },
          ]);
          this.player.syncBodyScale?.();
        }

        const giantOrigin = this.player.getCombatOrigin?.() ?? origin;
        this.effects?.announce?.(
          wasActive ? 'GIGANTE DA USP RENOVADO!' : 'GIGANTE DA USP!',
          {
            color: spec.colorHex ?? '#ef4444',
            size: 46,
            holdMs: 900,
          }
        );
        this.effects?.ring?.(giantOrigin.x, giantOrigin.y, spec.color ?? 0xef4444, {
          radius: 150,
          durationMs: 420,
          width: 6,
        });
        this.effects?.sparks?.(giantOrigin.x, giantOrigin.y, spec.color ?? 0xef4444, 24, {
          speed: [80, 260],
          lifespan: 480,
          scale: 1.4,
        });
        this.effects?.shake?.(240, 0.009);
        return true;
      }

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
          const variant = PIRI_CLONE_VARIANTS[i % PIRI_CLONE_VARIANTS.length];
          this.summonManager?.spawnSummon?.(this.player, {
            kind: 'piri_clone',
            name: variant.name,
            statRatio: spec.statRatio ?? 0.5,
            combatMode: 'basic_only',
            color: variant.color,
            tintColor: variant.tintColor,
            spritesheet: this.player.spritesheetConfig,
          });
        }
        return true;
      }

      case 'summon_cipaquers':
      case 'summon_mari': {
        const entry = CIPAQUERS_ROSTER[this.cipaquerIndex % CIPAQUERS_ROSTER.length];
        this.cipaquerIndex += 1;
        this.effects?.announce?.(`CHAMAR CIPAQUERS: ${entry.name.toUpperCase()}!`, {
          color: entry.colorHex ?? spec.colorHex,
          size: 42,
          holdMs: 800,
        });
        this.effects?.ring?.(origin.x, origin.y, entry.color ?? spec.color, {
          radius: 95,
          durationMs: 400,
        });
        this.summonManager?.spawnSummon?.(this.player, {
          kind: entry.kind,
          name: entry.name,
          statRatio: spec.statRatio ?? 1.0,
          combatMode: spec.combatMode ?? 'mixed_combos',
          color: entry.color ?? spec.color,
          spritesheet: entry.getSpritesheet?.() ?? null,
          visualTypes: entry.visualTypes,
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
      case 'tonegi_pisa_ligeiro': {
        this._endActiveTransform();
        const durationMs = spec.durationMs ?? 5000;
        const moveSpeedMultiplier = spec.moveSpeedMultiplier ?? 2;
        const attackSpeedMultiplier = spec.attackSpeedMultiplier ?? 2;
        this.activeTransform = {
          type: 'tonegi_pisa_ligeiro',
          remainingMs: durationMs,
          durationMs,
          worldTimeScale: 1,
          playerTimeScale: 1,
          name: spec.name ?? 'Pisa Ligeiro',
          color: spec.color ?? 0xf59e0b,
          colorHex: spec.colorHex ?? '#f59e0b',
          moveSpeedMultiplier,
          attackSpeedMultiplier,
        };
        this.player.state?.setSpecialModifiers?.([
          {
            gameplay: {
              moveSpeedMultiplier,
              attackSpeedMultiplier,
            },
          },
        ]);
        this.player.setAbilityState({ form: 'ant_css' });
        this.cssOverlay?.show?.({
          imageSrc: spec.imageSrc ?? 'characters/tonegi_ant.png',
          fallbackKind: 'ant',
          widthPx: 76,
          player: this.player,
        });
        this.effects?.announce?.('PISA LIGEIRO!', {
          color: spec.colorHex,
          size: 46,
          holdMs: 900,
        });
        this.effects?.sparks?.(origin.x, origin.y, spec.color, 20);
        this.effects?.flash?.(160, 245, 158, 11);
        return true;
      }

      case 'tonegi_cheese_slowmo': {
        this._endActiveTransform();
        const durationMs = spec.durationMs ?? 5000;
        this.activeTransform = {
          type: 'tonegi_cheese_slowmo',
          name: spec.name ?? 'O que você faria nesta situação?',
          color: spec.color ?? 0xfacc15,
          colorHex: spec.colorHex ?? '#facc15',
          remainingMs: durationMs,
          durationMs,
          worldTimeScale: spec.worldTimeScale ?? 0.2,
          playerTimeScale: spec.playerTimeScale ?? 2 / 3,
          trailTimerMs: 0,
        };
        this.player.setAbilityState({ form: 'cheese_css' });
        this.cssOverlay?.show?.({
          imageSrc: spec.imageSrc ?? 'characters/tonegi_cheese.png',
          fallbackKind: 'cheese',
          widthPx: 76,
          player: this.player,
        });
        if (!this.slowmoOverlay && this.scene?.add?.rectangle) {
          const w = this.scene.logicalWidth ?? 960;
          const h = this.scene.logicalHeight ?? 540;
          this.slowmoOverlay = this.scene.add
            .rectangle(w / 2, h / 2, w, h, 0x000000, 0.08)
            .setDepth(17)
            .setScrollFactor(0);
        } else {
          this.slowmoOverlay?.setVisible?.(true);
        }
        const canvas = this.scene?.game?.canvas;
        if (canvas?.style) {
          if (this._prevCanvasFilter === null) {
            this._prevCanvasFilter = canvas.style.filter ?? '';
          }
          canvas.style.filter = 'grayscale(100%) contrast(1.06)';
        }
        this.effects?.announce?.('O QUE VOCÊ FARIA NESTA SITUAÇÃO?', {
          color: spec.colorHex,
          size: 32,
          holdMs: 900,
        });
        this.effects?.sparks?.(origin.x, origin.y, spec.color, 20);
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
        if (this.isActionPaused()) return false;
        this.scene?.combatSystem?.cancel?.();
        this.player?._endDash?.();
        this.player?.body?.setVelocity?.(0, 0);
        this.player?.body?.setVelocityX?.(0);
        this.player?.body?.setVelocityY?.(0);

        const danceDurationMs = Math.max(100, spec.danceDurationMs ?? 2200);
        this.effects?.announce?.('MILO HOJE!', {
          color: spec.colorHex,
          size: 40,
          holdMs: Math.min(danceDurationMs, 1400),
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

        this.melissaVisuals.playMiloBaladaAndDance({
          player: this.player,
          durationMs: danceDurationMs,
          effects: this.effects,
        });

        this.activeActionPause = {
          type: 'melissa_milo_hoje',
          remainingMs: danceDurationMs,
          durationMs: danceDurationMs,
          onComplete: applyMiloSleepSlow,
        };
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
        this.effects?.announce?.('PAULISSA!', {
          color: spec.colorHex,
          sub: granted ? `+${granted.name}` : '+5% REVENDEDOR',
          size: 40,
          subSize: 16,
          subMaxWidth: 420,
          holdMs: 1200,
        });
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

  cancelActiveTransform() {
    this._endActiveTransform();
  }

  _endActiveTransform() {
    if (!this.activeTransform) return;
    const prevType = this.activeTransform.type;
    this.activeTransform = null;
    if (prevType === 'tonegi_pisa_ligeiro') {
      this.player?.state?.setSpecialModifiers?.([]);
    }
    this.cssOverlay?.hide?.();
    if (this.slowmoOverlay) {
      this.slowmoOverlay.destroy?.();
      this.slowmoOverlay = null;
    }
    if (this._prevCanvasFilter !== null) {
      const canvas = this.scene?.game?.canvas;
      if (canvas?.style) {
        canvas.style.filter = this._prevCanvasFilter;
      }
      this._prevCanvasFilter = null;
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

  _endButcherGiant() {
    if (!this.activeGiant) return;
    this.activeGiant = null;
    this.player?.state?.setSpecialModifiers?.([]);
    this.player?.syncBodyScale?.();
  }

  _cancelActionPause() {
    if (!this.activeActionPause) return;
    const pauseType = this.activeActionPause.type;
    this.activeActionPause = null;
    if (pauseType === 'acougue_marmita') {
      this.butcherVisuals?.stop?.();
    } else if (pauseType === 'melissa_milo_hoje') {
      this.melissaVisuals?.stopMiloBalada?.();
    }
  }

  update(deltaMs) {
    if (this.player?.isDead?.()) {
      this._cancelActionPause();
      this._endActiveTransform();
      this._endMobiDash();
      this._endButcherGiant();
      return;
    }

    if (this.activeActionPause) {
      this.activeActionPause.remainingMs -= deltaMs;
      if (this.activeActionPause.type === 'acougue_marmita') {
        this.butcherVisuals?.update?.(deltaMs);
      } else if (this.activeActionPause.type === 'melissa_milo_hoje') {
        this.melissaVisuals?.updateMiloBalada?.(deltaMs);
      }
      if (this.activeActionPause.remainingMs <= 0) {
        const pauseType = this.activeActionPause.type;
        const onComplete = this.activeActionPause.onComplete;
        this.activeActionPause = null;
        if (pauseType === 'acougue_marmita') {
          this.butcherVisuals?.stop?.();
        } else if (pauseType === 'melissa_milo_hoje') {
          this.melissaVisuals?.stopMiloBalada?.();
        }
        onComplete?.();
      }
      return;
    }

    if (this.activeGiant) {
      this.activeGiant.remainingMs -= deltaMs;
      if (this.activeGiant.remainingMs <= 0) {
        this._endButcherGiant();
      }
    }

    if (this.activeTransform) {
      this.activeTransform.remainingMs -= deltaMs;
      this.cssOverlay?.sync?.(this.player);

      // Rastro puramente visual de velocidade no queijo (igual ao rastro do dash)
      if (this.activeTransform.type === 'tonegi_cheese_slowmo') {
        this.activeTransform.trailTimerMs =
          (this.activeTransform.trailTimerMs ?? 0) + deltaMs;
        if (this.activeTransform.trailTimerMs >= 42) {
          this.activeTransform.trailTimerMs = 0;
          const vx = this.player?.body?.velocity?.x ?? 0;
          const vy = this.player?.body?.velocity?.y ?? 0;
          if (Math.abs(vx) > 10 || Math.abs(vy) > 10) {
            const origin = this.player?.getCombatOrigin?.() ?? {
              x: this.player?.x ?? 0,
              y: this.player?.y ?? 0,
            };
            const dir = vx < -10 ? -1 : vx > 10 ? 1 : (this.player?.facing < 0 ? -1 : 1);
            this.effects?.dashAfterimage?.({
              x: origin.x - dir * 12,
              y: origin.y + 4,
              color: 0xfacc15,
              width: 48,
              height: 36,
              durationMs: 220,
            });
            this.effects?.streaks?.(origin.x - dir * 16, origin.y + 4, 0xfef08a, 3, -dir);
          }
        }
      }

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
    this._cancelActionPause();
    this._endActiveTransform();
    this._endMobiDash();
    this._endButcherGiant();
    this.clearPhaseStacks();
    this.melissaVisuals?.clear?.();
    this.butcherVisuals?.clear?.();
    for (const v of this._tempVisuals) {
      v?.destroy?.();
    }
    this._tempVisuals = [];
  }
}
