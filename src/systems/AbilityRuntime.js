import { CombatSystem } from '../combat/CombatSystem.js';
import { Hitbox } from '../combat/Hitbox.js';
import { CHARACTER_BODY_SCALE } from '../data/characters.js';
import { getDrinkById } from '../data/drinks.js';
import { MelissaSpecialVisuals } from './specials/MelissaSpecialVisuals.js';
import { SpecialAbilitySystem } from './SpecialAbilitySystem.js';

/**
 * Executa o comportamento (efeitos de jogo + visuais) das habilidades especiais por cima da
 * máquina de estados pura `SpecialAbilitySystem`. Todo estado temporário aplicado ao jogador
 * (invulnerabilidade, velocidade, forma, escala) é revertido em `_stop` e em `reset()`.
 */
export class AbilityRuntime {
  constructor({
    scene,
    player,
    effects = null,
    antManager = null,
    summonManager = null,
    meter = null,
    drunkEffect = null,
    spawnDrink = null,
    getTargets = () => [],
    onClearAllStacks = null,
    random = Math.random,
  }) {
    this.scene = scene;
    this.player = player;
    this.effects = effects;
    this.antManager = antManager;
    this.summonManager = summonManager;
    this.meter = meter;
    this.drunkEffect = drunkEffect;
    this.spawnDrink = spawnDrink;
    this.getTargets = getTargets;
    this.onClearAllStacks = onClearAllStacks;
    this.random = random;
    this.definition = player.state.ability;

    this.rainTimerMs = 0;
    this.rainSpawned = 0;
    this.helperTimerMs = 0;
    this.ramHitIds = new Set();
    this.ramRehitTimerMs = 0;
    this.ramInstance = 0;
    this.confetti = null;
    this.revolutionBg = null;
    this.revolutionVideo = null;
    this.velhaState = null;
    this.melissaVisuals = new MelissaSpecialVisuals(scene);

    this.system = this.definition
      ? new SpecialAbilitySystem(this.definition, {
          onActivate: (def) => this._start(def),
          onEnd: (def, reason) => this._stop(def, reason),
        })
      : null;
  }

  hasAbility() {
    return Boolean(this.system);
  }

  isActive() {
    return Boolean(this.system?.isActive());
  }

  getSnapshot() {
    return this.system?.getSnapshot() ?? null;
  }

  tryActivate() {
    if (
      !this.system ||
      this.player.isDead() ||
      this.system.isActive() ||
      this.scene?.cameraDirector?.isSpecialFreezeActive?.()
    ) {
      return false;
    }

    if (this.meter && this.definition?.chargeType === 'meter') {
      const cost = this.definition.meterCostSegments ?? 6;
      if (!this.meter.spend(cost)) return false;
      this.system.state = 'ready';
      this.system.cooldownRemainingMs = 0;
    } else if (!this.system.isReady()) {
      return false;
    }

    if (typeof this.scene?._triggerSpecialDramaticFocus === 'function') {
      const def = this.definition;
      const o = this._origin();
      const isVelhaBarreira = def?.id === 'velha_barreira';
      this.player.playSpecialPose?.('special', isVelhaBarreira ? 1000 : 2000);
      this.effects?.announce?.(`${(def?.name ?? 'SUPER').toUpperCase()}!`, {
        color: def?.colorHex ?? '#facc15',
        size: 52,
        holdMs: isVelhaBarreira ? 1000 : 1800,
      });
      this.effects?.ring?.(o.x, o.y, def?.color ?? 0xfacc15, {
        radius: 155,
        durationMs: 520,
        width: 7,
      });
      this.effects?.flash?.(220, 255, 255, 255);
      this.scene._triggerSpecialDramaticFocus({
        isSuper: true,
        direction: this.player.facing ?? 1,
        pauseMs: isVelhaBarreira ? 1000 : null,
        holdAfterPauseMs: isVelhaBarreira ? (def?.doseSequenceMs ?? 2200) : null,
        onComplete: () => {
          if (!this.player?.isDead?.() && !this.system?.isActive?.()) {
            this.system.state = 'ready';
            this.system.activate();
          }
        },
      });
      return true;
    }

    return this.system.activate();
  }

  /** Retorna o buff ativo do Super (6/6) no formato consumido pela HUD de buffs. */
  getActiveBuffs() {
    if (!this.isActive() || !this.definition) return [];
    const def = this.definition;
    const remainingMs = Math.max(0, this.system?.remainingMs ?? 0);
    if (remainingMs <= 0) return [];

    let effectSummary = 'Super ativo';
    switch (def.id) {
      case 'terca_do_cantinho':
        effectSummary = 'Chuva de Cantinho do Vale';
        break;
      case 'o_fit_se_calou':
        effectSummary = 'Invulnerável · Atropelamento';
        break;
      case 'revolucao':
        effectSummary = 'Invulnerável · +50% VEL. / ATQ.';
        break;
      case 'velha_barreira':
        effectSummary =
          this.velhaState?.phase === 'drinking'
            ? 'Invulnerável · Bebendo doses'
            : '3x Força · Passo pesado';
        break;
      case 'pisa_ligeiro':
        effectSummary = 'Invulnerável · Mini-Tonegis';
        break;
      default:
        break;
    }

    return [
      {
        id: `super_${def.id}`,
        name: def.name,
        sourceType: 'super',
        remainingMs,
        durationMs: Math.max(1, def.durationMs ?? 1),
        color: def.color ?? 0xfacc15,
        colorHex: def.colorHex ?? '#facc15',
        effectSummary,
        summary: effectSummary,
      },
    ];
  }

  /** Indica se o Super ativo bloqueia o acionamento de outros especiais (ex.: Revolução Armada). */
  blocksSpecialSlots() {
    return Boolean(this.system?.isActive?.() && this.definition?.blocksSpecialSlots);
  }

  /** Cada inimigo comum derrotado contribui com uma unidade de carga. */
  registerKill() {
    return this.system?.registerKill(1) ?? false;
  }

  update(deltaMs) {
    if (!this.system) return;
    if (this.meter && this.definition?.chargeType === 'meter') {
      this.system.syncMeter(this.meter.value, this.definition.meterCostSegments ?? 6);
    }
    if (this.player.isDead() && this.system.isActive()) {
      this.system.end('player_dead');
      return;
    }
    this.system.update(deltaMs);
    if (!this.system.isActive()) return;

    switch (this.definition.id) {
      case 'terca_do_cantinho':
        this._updateRain(deltaMs);
        break;
      case 'o_fit_se_calou':
        this._updateRam(deltaMs);
        break;
      case 'pisa_ligeiro':
        this._updateHelpers(deltaMs);
        break;
      case 'revolucao':
        this._updateRevolution(deltaMs);
        break;
      case 'velha_barreira':
        this._updateVelhaBarreira(deltaMs);
        break;
      default:
        break;
    }
  }

  /** Encerra habilidade ativa na troca de fase preservando progresso/barra de especial. */
  endActive(reason = 'phase_change') {
    if (!this.system) return;
    if (this.system.isActive()) {
      this.system.end(reason);
    }
    this._removeConfetti();
    this._removeRevolutionBackdrop();
    this.drunkEffect?.setOverrideIntensity?.(null);
    this.melissaVisuals?.clear?.();
  }

  /** Reinício/saída da run: encerra qualquer efeito ativo e zera a máquina de estados. */
  reset() {
    if (!this.system) return;
    if (this.system.isActive()) this.system.end('reset');
    this.system.reset();
    this._removeConfetti();
    this._removeRevolutionBackdrop();
    this.drunkEffect?.setOverrideIntensity?.(null);
    this.melissaVisuals?.clear?.();
  }

  // ---- Início ---------------------------------------------------------------------------

  _origin() {
    return this.player.getCombatOrigin();
  }

  _start(def) {
    const o = this._origin();
    const fx = this.effects;
    switch (def.id) {
      case 'terca_do_cantinho': {
        this.rainTimerMs = 0;
        this.rainSpawned = 0;
        fx?.announce('TERÇA DO CANTINHO!', { color: def.colorHex, size: 52, holdMs: 1200 });
        fx?.flash(220, 168, 85, 247);
        fx?.shake(300, 0.006);
        fx?.ring(o.x, o.y, def.color, { radius: 120, durationMs: 600, width: 6 });
        this._startConfetti(def);
        break;
      }
      case 'o_fit_se_calou': {
        this.ramHitIds.clear();
        this.ramRehitTimerMs = 0;
        const boardedCount = this.summonManager?.boardAllIntoVehicle?.() ?? 0;
        this.player.setAbilityState({
          invulnerable: true,
          moveSpeed: def.moveSpeed,
          autoRun: true,
          form: boardedCount > 0 ? 'car_loaded' : 'car',
          passengersCount: boardedCount,
        });
        fx?.announce(
          boardedCount > 0 ? `O FIT SE CALOU! (${boardedCount} EMBARCADOS)` : 'O FIT SE CALOU!',
          { color: def.colorHex, size: 46, holdMs: 900 }
        );
        fx?.flash(180, 120, 255, 160);
        fx?.shake(260, 0.008);
        if (
          def.overlayTexture &&
          this.scene?.add?.image &&
          (!this.scene.textures?.exists || this.scene.textures.exists(def.overlayTexture))
        ) {
          const w = this.scene.logicalWidth ?? 960;
          const h = this.scene.logicalHeight ?? 540;
          const overlay = this.scene.add
            .image(w / 2, h / 2, def.overlayTexture)
            .setOrigin(0.5)
            .setDepth(114)
            .setScrollFactor?.(0);
          overlay?.setDisplaySize?.(w, h);
          overlay?.setAlpha?.(0.32);
          if (overlay && this.scene?.tweens?.add) {
            this.scene.tweens.add({
              targets: overlay,
              alpha: 0,
              duration: 1200,
              ease: 'Quad.easeIn',
              onComplete: () => overlay.destroy?.(),
            });
          } else if (overlay && this.scene?.time?.delayedCall) {
            this.scene.time.delayedCall(1200, () => overlay.destroy?.());
          }
        }
        fx?.sparks(o.x, o.y, 0xf8fafc, 30, { speed: [160, 480], lifespan: 500, scale: 1.4 });
        fx?.ring(o.x, o.y, def.color, { radius: 90, durationMs: 420, width: 6 });
        fx?.startFollower('car_trail', this.player.collider ?? this.player.visual, {
          offsetY: 22,
          config: {
            frequency: 18,
            lifespan: 320,
            speed: { min: 10, max: 60 },
            angle: { min: 160, max: 200 },
            scale: { start: 1.3, end: 0 },
            alpha: { start: 0.8, end: 0 },
            tint: [0xf8fafc, 0x22c55e, 0xfacc15],
          },
        });
        break;
      }
      case 'revolucao': {
        this.scene?.specialRuntime?.cancelActiveTransform?.();
        this._revState = {
          phase: 'startup',
          startupRemainingMs: def.startupMs ?? 700,
        };
        this._revTimeMs = 0;
        const targetCharId = def.targetBodyScaleCharacterId ?? 'acougue';
        const targetBodyScale =
          CHARACTER_BODY_SCALE?.[targetCharId] ?? CHARACTER_BODY_SCALE?.acougue ?? 1.55;
        const currentBaseScale = this.player.state?.multipliers?.bodyScale ?? 0.72;
        const bodyScaleMultiplier =
          currentBaseScale > 0 ? targetBodyScale / currentBaseScale : 1;
        this.player.state.setAbilityModifiers([
          {
            gameplay: {
              moveSpeedMultiplier: def.moveSpeedMultiplier ?? 1.5,
              attackSpeedMultiplier: def.attackSpeedMultiplier ?? 1.5,
              bodyScale: bodyScaleMultiplier,
            },
          },
        ]);
        this.player.syncBodyScale?.();
        this.player.setAbilityState({
          invulnerable: true,
          form: 'revolution',
        });
        this.player.playSpecialPose?.('special', def.startupMs ?? 700);
        fx?.announce('TRABALHADORES DO MUNDO...', {
          color: '#fef08a',
          size: 36,
          holdMs: 650,
        });
        fx?.ring(o.x, o.y, 0xfacc15, { radius: 95, durationMs: 420, width: 6 });
        break;
      }
      case 'velha_barreira': {
        this.scene?.combatSystem?.cancel?.();
        this.player?._endDash?.();
        this.player?.body?.setVelocity?.(0, 0);
        this.player?.body?.setVelocityX?.(0);
        this.player?.body?.setVelocityY?.(0);
        this.velhaState = {
          phase: 'drinking',
          dosesTaken: 0,
          totalDoses: def.doseCount ?? 10,
          nextDoseDelayMs: 360,
          doseTimerMs: 0,
          distortionPower: 1,
        };
        this.player.setAbilityState({
          invulnerable: true,
          form: 'drinking_velho_barreiro',
        });
        fx?.announce('VELHA BARREIRA!', { color: def.colorHex, size: 50, holdMs: 950 });
        fx?.flash(180, 236, 72, 153);
        break;
      }
      case 'pisa_ligeiro': {
        this.helperTimerMs = 0;
        this.player.state.setAbilityModifiers([
          { gameplay: { bodyScale: def.bodyScaleMultiplier } },
        ]);
        this.player.syncBodyScale();
        this.player.setAbilityState({
          invulnerable: true,
          moveSpeed: def.moveSpeed,
          form: 'ant',
          scale: def.bodyScaleMultiplier,
        });
        fx?.announce('PISA LIGEIRO!', { color: def.colorHex, size: 50, holdMs: 900 });
        fx?.flash(180, 251, 191, 36);
        fx?.shake(200, 0.005);
        fx?.sparks(o.x, o.y, def.color, 30, { speed: [100, 360], lifespan: 450, scale: 1.1 });
        fx?.ring(o.x, o.y, def.color, { radius: 70, durationMs: 380, width: 5 });
        fx?.startFollower('ant_trail', this.player.visual, {
          offsetY: 8,
          config: {
            frequency: 40,
            lifespan: 260,
            speed: { min: 5, max: 30 },
            scale: { start: 0.7, end: 0 },
            alpha: { start: 0.9, end: 0 },
            tint: [0xfbbf24, 0x1f2937],
          },
        });
        break;
      }
      default:
        break;
    }
  }

  // ---- Encerramento ---------------------------------------------------------------------

  _stop(def, reason) {
    const o = this._origin();
    const fx = this.effects;
    const quiet = reason === 'reset' || reason === 'player_dead';
    switch (def.id) {
      case 'terca_do_cantinho':
        this._removeConfetti();
        if (!quiet) {
          fx?.announce('Acabou a Terça...', { color: '#c4b5fd', size: 30, holdMs: 500 });
          fx?.ring(o.x, o.y, def.color, { radius: 70, durationMs: 400, width: 3 });
        }
        break;
      case 'o_fit_se_calou': {
        this.player.clearAbilityState();
        fx?.stopFollower('car_trail');
        const explodedClones = this.summonManager?.explodeBoardedSummons?.() ?? 0;
        if (!quiet) {
          this._triggerFitExplosion(def, o, explodedClones);
          fx?.announce(
            explodedClones > 0
              ? `BOOM! FIT + ${explodedClones} CLONES EXPLODIRAM!`
              : 'BOOM! O FIT EXPLODIU!',
            { color: '#f97316', size: 34, holdMs: 700 }
          );
          fx?.flash(240, 249, 115, 22);
          fx?.shake(360, 0.014);
          fx?.sparks(o.x, o.y, 0xf97316, 48, { speed: [120, 460], lifespan: 680, scale: 1.8 });
          fx?.ring(o.x, o.y, 0xef4444, { radius: def.explosion?.radius ?? 260, durationMs: 460, width: 8 });
        }
        break;
      }
      case 'revolucao': {
        this._revState = null;
        this.player.state.setAbilityModifiers([]);
        this.player.syncBodyScale?.();
        this.player.clearAbilityState();
        this._removeRevolutionBackdrop();
        if (!quiet) {
          fx?.announce('Fim da Revolução Armada', { color: '#fca5a5', size: 30, holdMs: 450 });
          fx?.ring(o.x, o.y, def.color, { radius: 80, durationMs: 360, width: 4 });
        }
        break;
      }
      case 'velha_barreira': {
        this.velhaState = null;
        this.player.state.setAbilityModifiers([]);
        this.player.clearAbilityState();
        this.drunkEffect?.setIntensity?.(0);
        // Ao terminar os 30s da Velha Barreira, Melissa perde todos os efeitos acumulados (stackados)
        if (!quiet) {
          this.onClearAllStacks?.();
          fx?.announce('Velha Barreira encerrada (stacks limpos)', {
            color: '#f9a8d4',
            size: 28,
            holdMs: 650,
          });
          fx?.ring(o.x, o.y, def.color, { radius: 85, durationMs: 400, width: 4 });
        }
        break;
      }
      case 'pisa_ligeiro':
        this.player.state.setAbilityModifiers([]);
        this.player.syncBodyScale();
        this.player.clearAbilityState();
        fx?.stopFollower('ant_trail');
        this.antManager?.clearAllies();
        if (!quiet) {
          fx?.announce('Tonegi voltou!', { color: '#fde68a', size: 30, holdMs: 400 });
          fx?.sparks(o.x, o.y, def.color, 24, { speed: [80, 300], lifespan: 450, scale: 1 });
          fx?.ring(o.x, o.y, def.color, { radius: 60, durationMs: 380, width: 4 });
        }
        break;
      default:
        break;
    }
  }

  // ---- Terça do Cantinho -----------------------------------------------------------------

  _updateRain(deltaMs) {
    const rain = this.definition.rain;
    this.rainTimerMs -= deltaMs;
    if (this.rainTimerMs > 0 || this.rainSpawned >= rain.maxDrinks) return;
    this.rainTimerMs = rain.intervalMs;
    const drink = getDrinkById(rain.drinkId);
    if (!drink || !this.spawnDrink) return;
    const width = this.scene.logicalWidth ?? 960;
    const scrollX = this.scene.cameras?.main?.scrollX ?? 0;
    for (let i = 0; i < rain.perTick && this.rainSpawned < rain.maxDrinks; i += 1) {
      this.rainSpawned += 1;
      this.spawnDrink({
        id: `terca_${Date.now()}_${this.rainSpawned}`,
        x: scrollX + rain.marginX + this.random() * (width - rain.marginX * 2),
        y: rain.spawnY,
        drinkData: drink,
      });
    }
  }

  _startConfetti(def) {
    this._removeConfetti();
    if (!this.scene?.add?.particles) return;
    const width = this.scene.logicalWidth ?? 960;
    this.confetti = this.scene.add.particles(0, -10, 'fx_spark', {
      x: { min: 0, max: width },
      lifespan: 2400,
      speedY: { min: 160, max: 320 },
      speedX: { min: -50, max: 50 },
      scale: { start: 1.1, end: 0.5 },
      alpha: { start: 1, end: 0.2 },
      tint: [def.color, 0xfacc15, 0xf472b6, 0x38bdf8],
      frequency: 38,
      quantity: 2,
      blendMode: 'ADD',
    });
    this.confetti.setDepth(40);
    this.confetti.setScrollFactor?.(0);
  }

  _removeConfetti() {
    if (!this.confetti) return;
    const emitter = this.confetti;
    this.confetti = null;
    emitter.stop?.();
    if (this.scene?.time?.delayedCall) {
      this.scene.time.delayedCall(2500, () => emitter.destroy());
    } else {
      emitter.destroy();
    }
  }

  // ---- O fit se calou (atropelamento) -----------------------------------------------------

  _updateRam(deltaMs) {
    const ram = this.definition.ram;
    const isOverheating = (this.system?.remainingMs ?? 0) <= 1500;
    if (Boolean(this.player.abilityOverheat) !== isOverheating) {
      this.player.abilityOverheat = isOverheating;
      this.player._redrawVisual?.();
    }
    if (isOverheating) {
      const o = this._origin();
      this.effects?.sparks?.(o.x, o.y - 8, 0xf97316, 2, {
        speed: [50, 160],
        lifespan: 180,
        scale: 0.8,
      });
    }
    this.ramRehitTimerMs -= deltaMs;
    if (this.ramRehitTimerMs <= 0) {
      this.ramRehitTimerMs = ram.rehitMs;
      this.ramHitIds.clear();
      this.ramInstance += 1;
    }
    const player = this.player;
    const facing = player.facing ?? 1;
    const bounds = Hitbox.getWorldBounds(
      player.getCombatOrigin(),
      {
        width: ram.width,
        height: ram.height,
        offsetX: ram.width * 0.2,
        offsetY: ram.offsetY,
      },
      facing
    );
    const attack = {
      id: 'ram',
      type: 'SPECIAL',
      isCombo: false,
      isCharacterSpecial: true,
      name: ram.name,
      baseDamage: ram.baseDamage,
      knockback: ram.knockback,
      color: this.definition.color,
    };
    CombatSystem.resolveHits({
      attacker: player,
      attack,
      hitboxBounds: bounds,
      targets: this.getTargets(),
      hitTargetIds: this.ramHitIds,
      attackInstanceId: this.ramInstance,
      onHit: (target, hitInfo) => {
        const origin = target.getCombatOrigin?.() ?? this._origin();
        this.effects?.hit(origin, hitInfo, { color: this.definition.color });
      },
    });
  }

  // ---- Pisa ligeiro (formigas auxiliares) --------------------------------------------------

  _updateHelpers(deltaMs) {
    if (!this.antManager) return;
    const cfg = this.definition.helpers;
    this.helperTimerMs -= deltaMs;
    if (this.helperTimerMs > 0) return;
    this.helperTimerMs = cfg.spawnIntervalMs;
    if (this.antManager.allies.length >= cfg.maxActive) return;
    const o = this._origin();
    const playerMaxHp = this.player?.state?.effectiveStats?.maxHp ?? 85;
    const cloneHp = Math.max(1, Math.round(playerMaxHp * (cfg.hpRatio ?? 0.4)));
    const cloneBodyScale =
      this.player?.state?.multipliers?.bodyScale ?? CHARACTER_BODY_SCALE.SMALL;
    const ant = this.antManager.spawnAlly(o.x + (this.random() * 2 - 1) * 28, o.y, {
      lifetimeMs: cfg.lifetimeMs,
      baseDamage: cfg.baseDamage,
      hp: cloneHp,
      bodyScale: cloneBodyScale,
      visualTypes: this.player?.state?.visualTypes ?? ['ninja_headband', 'rocket_shoes'],
      color: this.player?.state?.color ?? 0xfbbf24,
      variant: cfg.variant ?? 'mini_tonegi',
    });
    if (ant) this.effects?.sparks(o.x, o.y, 0xfbbf24, 5, { speed: [40, 140], lifespan: 260, scale: 0.6 });
  }

  // ---- Explosão final do Fit se Calou (Piri) -----------------------------------------------

  _triggerFitExplosion(def, origin, explodedClones = 0) {
    const exp = def.explosion ?? { radius: 260, baseDamage: 85, knockback: 96 };
    const bonusMult = 1 + explodedClones * 0.25;
    const attack = {
      id: 'fit_explosion',
      type: 'SPECIAL',
      isCombo: true,
      isCharacterSpecial: true,
      name: 'Explosão do Fit',
      baseDamage: Math.round(exp.baseDamage * bonusMult),
      knockback: exp.knockback,
      knockbackY: -420,
      hitstunMs: 360,
      color: 0xf97316,
    };
    const targets = this.getTargets();
    const bounds = {
      x: origin.x - exp.radius,
      y: origin.y - exp.radius,
      width: exp.radius * 2,
      height: exp.radius * 2,
    };
    CombatSystem.resolveHits({
      attacker: this.player,
      attack,
      hitboxBounds: bounds,
      targets,
      hitTargetIds: new Set(),
      attackInstanceId: ++this.ramInstance,
      onHit: (target, hitInfo) => {
        const tp = target.getCombatOrigin?.() ?? origin;
        this.effects?.hit(tp, hitInfo, { color: 0xf97316 });
      },
    });
  }

  // ---- Revolução (Tonegi — vídeo/bandeira de fundo + 10s 1.5x move/atk + invulnerável) ----

  _startRevolutionBackdrop(def) {
    this._removeRevolutionBackdrop();
    const w = this.scene?.logicalWidth ?? 960;
    const h = this.scene?.logicalHeight ?? 540;

    // Se o vídeo da bandeira estiver carregado no cache do Phaser, reproduz no fundo (depth -2)
    if (
      def.videoKey &&
      typeof this.scene?.add?.video === 'function' &&
      this.scene?.cache?.video?.exists?.(def.videoKey)
    ) {
      const vid = this.scene.add.video(w / 2, h / 2, def.videoKey);
      vid.setDepth?.(-2)?.setScrollFactor?.(0)?.setAlpha?.(0.55);
      vid.setDisplaySize?.(w, h);
      vid.play?.(true);
      this.revolutionVideo = vid;
      return;
    }

    // Fallback procedural limpo: bandeira vermelha ondulante + estrela dourada atrás das entidades
    if (typeof this.scene?.add?.graphics === 'function') {
      const g = this.scene.add.graphics().setDepth(-2);
      g.setScrollFactor?.(0);
      this.revolutionBg = g;
      this._drawRevolutionFallback(0);
    }
  }

  _drawRevolutionFallback(timeMs) {
    const g = this.revolutionBg;
    if (!g?.clear) return;
    const w = this.scene?.logicalWidth ?? 960;
    const h = this.scene?.logicalHeight ?? 540;
    g.clear();

    // Base vermelha translúcida + faixas verticais simulando tecido de bandeira ondulante
    g.fillStyle(0x7f1d1d, 0.44);
    g.fillRect?.(0, 0, w, h);

    const strips = 16;
    const stripW = Math.ceil(w / strips);
    for (let i = 0; i < strips; i += 1) {
      const phase = timeMs * 0.0065 - i * 0.42;
      const shade = Math.sin(phase);
      const col = shade >= 0 ? 0xdc2626 : 0x991b1b;
      const alpha = 0.24 + Math.abs(shade) * 0.16;
      const waveY = Math.sin(phase) * 14;
      g.fillStyle(col, alpha);
      g.fillRect?.(i * stripW, waveY, stripW + 1, h);
    }

    // Canto superior esquerdo: estrela dourada + foice e martelo estilizados
    const ex = w * 0.14;
    const ey = h * 0.26 + Math.sin(timeMs * 0.006) * 8;
    g.fillStyle(0xfacc15, 0.72);
    g.fillCircle?.(ex, ey - 28, 8);
    g.lineStyle?.(4, 0xfacc15, 0.75);
    g.strokeCircle?.(ex, ey + 6, 18);
    g.fillRect?.(ex - 4, ey - 10, 8, 34);
    g.fillRect?.(ex - 16, ey - 12, 24, 9);
  }

  _updateRevolution(deltaMs) {
    const def = this.definition;
    this._revTimeMs = (this._revTimeMs ?? 0) + deltaMs;

    if (this._revState?.phase === 'startup') {
      this._revState.startupRemainingMs -= deltaMs;
      // Preserva os 10 segundos completos após o drop da música/entrada da bandeira
      if (this.system && def?.durationMs) {
        this.system.remainingMs = def.durationMs;
      }
      if (this._revState.startupRemainingMs <= 0) {
        this._revState.phase = 'active';
        const o = this._origin();
        this._startRevolutionBackdrop(def);
        this.effects?.announce?.('REVOLUÇÃO!', {
          color: def.colorHex,
          size: 56,
          holdMs: 1100,
        });
        this.effects?.flash?.(220, 220, 38, 38);
        this.effects?.shake?.(320, 0.01);
        this.effects?.shockwave?.(o.x, o.y, {
          maxRadius: 460,
          waveWidth: 32,
          durationMs: 420,
        });
        this.effects?.ring?.(o.x, o.y, def.color, {
          radius: 140,
          durationMs: 520,
          width: 7,
        });
        if (
          def.musicKey &&
          this.scene?.cache?.audio?.exists?.(def.musicKey) &&
          this.scene?.sound?.play
        ) {
          this.scene.sound.play(def.musicKey, { volume: 0.7 });
        }
      }
      return;
    }

    if (this.revolutionBg) {
      this._drawRevolutionFallback(this._revTimeMs);
    }
  }

  _removeRevolutionBackdrop() {
    if (this.revolutionVideo) {
      this.revolutionVideo.stop?.();
      this.revolutionVideo.destroy?.();
      this.revolutionVideo = null;
    }
    if (this.revolutionBg) {
      this.revolutionBg.destroy?.();
      this.revolutionBg = null;
    }
  }

  // ---- Velha Barreira (Melissa — 10 doses rápidas -> forma velha 30s, 100% cura, 3x força) -

  isActionPaused() {
    return Boolean(this.isActive() && this.velhaState?.phase === 'drinking');
  }

  _updateVelhaBarreira(deltaMs) {
    const st = this.velhaState;
    const def = this.definition;
    if (!st || st.phase !== 'drinking') return;

    st.doseTimerMs += deltaMs;
    if (st.doseTimerMs >= st.nextDoseDelayMs) {
      st.doseTimerMs = 0;
      st.dosesTaken += 1;
      // Cada dose fica mais rápida e dobra o efeito visual na tela até ficar insustentável
      st.nextDoseDelayMs = Math.max(75, Math.round(st.nextDoseDelayMs * 0.78));
      st.distortionPower = Math.min(1024, st.distortionPower * 2);
      const visualIntensity = Math.min(3.0, Math.log2(st.distortionPower) * 0.3);
      this.drunkEffect?.setIntensity?.(visualIntensity);
      this.effects?.flash?.(90, 236, 72, 153);
      this.effects?.shake?.(110, Math.min(0.025, 0.002 * st.dosesTaken));

      if (st.dosesTaken >= st.totalDoses) {
        st.phase = 'old_form';
        if (this.scene?._cameraImpact) {
          this.scene._cameraImpact.holdTimerMs = 0;
        }
        // Cura 100% do HP, fica mais lenta e 3x mais forte durante os 30 segundos!
        const maxHp = this.player.state.effectiveStats.maxHp;
        this.player.state.heal(maxHp);
        this.player.state.setAbilityModifiers([
          {
            multiplier: {
              strength: def.oldStrengthMultiplier ?? 3.0,
            },
            gameplay: {
              moveSpeedMultiplier: def.oldMoveSpeedMultiplier ?? 0.68,
            },
          },
        ]);
        this.player.setAbilityState({
          invulnerable: false,
          form: 'old_melissa',
        });
        this.drunkEffect?.setIntensity?.(0.35);
        this.effects?.announce?.('MELISSA VELHA! (100% HP · 3X FORÇA)', {
          color: '#f472b6',
          size: 38,
          holdMs: 1100,
        });
        this.effects?.ring?.(
          this._origin().x,
          this._origin().y,
          0xf472b6,
          { radius: 150, durationMs: 520, width: 7 }
        );
      }
    }
  }
}
