import { MIGUEL_CONFIG } from '../constants/boss.js';
import { calculateMiguelContactDamage } from '../data/boss.js';

/**
 * Máquina de estados pura do Boss Final — Miguel (independente de Phaser/renderização).
 *
 * Estrutura de seções e fases:
 * - Seção 1 (Miguel Normal): Fase 1 (>50%) -> Fase 2 (<=50%) -> Fase 3 (<=25%)
 * - Transição (0 HP na Seção 1): Fuma maconha e reseta 100% do HP
 * - Seção 2 (Miguel Maconhado): Fase 1 (>50%) -> Fase 2 (<=50%) -> Fase 3 (<=25%)
 * - Janela única de dano: Evento da Amice (AMICE_LOVESTRUCK), com Phase Gate em 50% e 25%.
 */
export class MiguelState {
  constructor(
    bossData,
    {
      id = 'boss_final_miguel',
      config = MIGUEL_CONFIG,
      rng = Math.random,
    } = {}
  ) {
    if (!bossData) {
      throw new Error('MiguelState requires bossData.');
    }

    this.config = config;
    this.rng = rng;
    this.id = id;
    this.typeId = bossData.id ?? 'boss_final_miguel';
    this.name = bossData.name ?? 'Miguel';
    this.countsAsCommonEnemy = false;

    this.bodyWidth = bossData.bodyWidth ?? config.BODY_WIDTH;
    this.bodyHeight = bossData.bodyHeight ?? config.BODY_HEIGHT;
    this.contactDamage =
      bossData.contactDamage ?? calculateMiguelContactDamage();

    const stats = bossData.scaledStats ?? bossData.baseStats ?? {};
    this.maxHp = Math.max(100, Math.round(stats.maxHp ?? 1200));
    this.currentHp = this.maxHp;
    this.strength = stats.strength ?? 18;
    this.damageReduction = stats.damageReduction ?? 0;

    this.section = config.SECTIONS.NORMAL;
    this.behaviorState = config.STATES.INTRO;
    this.stateTimerMs = config.INTRO_DURATION_MS;
    this.activeAttackKey = null;

    this.attacksSinceAmice = 0;
    this.pendingAmiceCheck = false;
    this.amiceTriggerCount = 0;

    // Alterna início de Um Gosto Meio Roxo entre esquerda (true) e direita (false)
    this.gostoRoxoStartsLeft = true;

    // Phase Gate da janela atual da Amice
    this.windowFloorHp = 0;
    this.phaseGateReached = false;
    this.phaseGateExitTimerMs = 0;

    this.defeatedHandled = false;
  }

  getPhase2ThresholdHp() {
    return Math.floor(this.maxHp * this.config.PHASE_2_HP_THRESHOLD_RATIO);
  }

  getPhase3ThresholdHp() {
    return Math.floor(this.maxHp * this.config.PHASE_3_HP_THRESHOLD_RATIO);
  }

  /**
   * Retorna 1 (>50% HP), 2 (<=50% e >25%) ou 3 (<=25% HP) dentro da seção atual.
   */
  getPhase() {
    if (this.currentHp <= this.getPhase3ThresholdHp()) {
      return 3;
    }
    if (this.currentHp <= this.getPhase2ThresholdHp()) {
      return 2;
    }
    return 1;
  }

  getPhaseIndex() {
    return this.getPhase() - 1;
  }

  isStoned() {
    return this.section === this.config.SECTIONS.STONED;
  }

  isDead() {
    return this.behaviorState === this.config.STATES.DEAD;
  }

  /**
   * Miguel só recebe dano enquanto está apaixonado (corações nos olhos) durante o Evento da Amice
   * e antes de atingir o Phase Gate da janela atual.
   */
  isVulnerable() {
    return (
      this.behaviorState === this.config.STATES.AMICE_LOVESTRUCK &&
      !this.phaseGateReached &&
      !this.isDead()
    );
  }

  isInvulnerable() {
    return !this.isVulnerable();
  }

  /**
   * Contato físico causa dano fora da janela de vulnerabilidade (com respiro na intro e na
   * animação de fumar maconha para evitar dano instantâneo logo após a janela da Amice).
   */
  dealsContactDamage() {
    const S = this.config.STATES;
    if (this.isDead()) return false;
    if (
      this.behaviorState === S.AMICE_LOVESTRUCK ||
      this.behaviorState === S.TRANSITION_SMOKE ||
      this.behaviorState === S.INTRO
    ) {
      return false;
    }
    return true;
  }

  canChooseNextAction() {
    return (
      this.behaviorState === this.config.STATES.IDLE_COOLDOWN &&
      this.stateTimerMs <= 0
    );
  }

  getIdleCooldownMs() {
    return this.isStoned()
      ? this.config.IDLE_COOLDOWN_STONED_MS
      : this.config.IDLE_COOLDOWN_NORMAL_MS;
  }

  /**
   * Retorna os parâmetros já escalonados para a seção/fase atual de um ataque.
   */
  getAttackParams(attackKey) {
    const idx = this.getPhaseIndex();
    const K = this.config.ATTACK_KEYS;
    const A = this.config.ATTACKS;

    if (attackKey === K.DASH_VELOZ) {
      const cfg = A.dash_veloz;
      const speedMult = this.isStoned()
        ? cfg.speedMultipliersByPhase[2]
        : (cfg.speedMultipliersByPhase[idx] ?? 1);
      return {
        phase: this.getPhase(),
        isStoned: this.isStoned(),
        speed: Math.round(cfg.baseSpeed * speedMult),
        speedMultiplier: speedMult,
        setsCount: this.isStoned() ? cfg.stonedGroundSetsCount : cfg.setsCount,
        pauseBetweenSetsMs: cfg.pauseBetweenSetsMs,
        telegraphMs: cfg.telegraphMs,
        stonedDiveCount: this.isStoned()
          ? (cfg.stonedDiveCountsByPhase[idx] ?? 4)
          : 0,
        stonedDiveSpeed: this.isStoned()
          ? Math.round(
              cfg.baseSpeed * (cfg.stonedDiveSpeedMultipliers[idx] ?? 1.15)
            )
          : 0,
      };
    }

    if (attackKey === K.BANANINHA) {
      const cfg = A.bananinha;
      return {
        phase: this.getPhase(),
        count: cfg.countsByPhase[idx] ?? 3,
        maxSimultaneous: cfg.maxSimultaneous,
        windupMs: cfg.windupMs,
        throwIntervalMs: cfg.throwIntervalMs,
        flightDurationMs: cfg.flightDurationMs,
        arcHeight: cfg.arcHeight,
        recoveryMs: cfg.recoveryMs,
      };
    }

    if (attackKey === K.QUEBRAR_VIDRO) {
      const cfg = A.quebrar_vidro;
      return {
        phase: this.getPhase(),
        count: cfg.countsByPhase[idx] ?? 6,
        windupMs: cfg.windupMs,
        shotTelegraphMs: cfg.shotTelegraphMs,
        shotIntervalMs: cfg.shotIntervalMsByPhase[idx] ?? 240,
        shardSpeed: cfg.shardSpeedByPhase[idx] ?? 540,
        shardRadius: cfg.shardRadius,
        shardDamage: cfg.shardDamage,
        shardKnockback: cfg.shardKnockback,
        shardMaxRange: cfg.shardMaxRange,
        shardLifetimeMs: cfg.shardLifetimeMs,
        recoveryMs: cfg.recoveryMs,
      };
    }

    if (attackKey === K.GOSTO_ROXO) {
      const cfg = A.gosto_roxo;
      const speedMult = cfg.speedMultipliersByPhase[idx] ?? 1;
      return {
        phase: this.getPhase(),
        passes: cfg.passesByPhase[idx] ?? 5,
        speedMultiplier: speedMult,
        passDurationMs: Math.max(420, Math.round(cfg.basePassDurationMs / speedMult)),
        windupMs: cfg.windupMs,
        beamWidth: cfg.beamWidth,
        damage: cfg.damage,
        hitCooldownMs: cfg.hitCooldownMs,
        knockback: cfg.knockback,
        recoveryMs: cfg.recoveryMs,
      };
    }

    return null;
  }

  consumeNextGostoRoxoStartsLeft() {
    const startsLeft = this.gostoRoxoStartsLeft;
    this.gostoRoxoStartsLeft = !this.gostoRoxoStartsLeft;
    return startsLeft;
  }

  startAttack(attackKey) {
    if (this.isDead()) return false;
    this.behaviorState = this.config.STATES.ATTACKING;
    this.activeAttackKey = attackKey;
    this.stateTimerMs = 0;
    this.pendingAmiceCheck = false;
    return true;
  }

  completeAttack() {
    if (this.isDead()) return;
    this.activeAttackKey = null;
    this.attacksSinceAmice += 1;
    this.pendingAmiceCheck = this.attacksSinceAmice >= this.config.AMICE.MIN_ATTACKS;
    this.behaviorState = this.config.STATES.IDLE_COOLDOWN;
    this.stateTimerMs = this.getIdleCooldownMs();
  }

  /**
   * Avalia o gatilho do Evento da Amice: definitivo após o 4º ataque.
   */
  evaluateAmiceTrigger(rng = this.rng) {
    if (!this.pendingAmiceCheck) return false;
    this.pendingAmiceCheck = false;

    const cfg = this.config.AMICE;
    if (this.attacksSinceAmice >= cfg.MAX_ATTACKS) {
      return true;
    }
    const roll = typeof rng === 'function' ? rng() : Math.random();
    if (this.attacksSinceAmice >= cfg.MIN_ATTACKS) {
      return roll < (cfg.CHANCE_AT_4 ?? 1.0);
    }
    return false;
  }

  startAmiceEvent() {
    if (this.isDead()) return false;
    this.activeAttackKey = null;
    this.attacksSinceAmice = 0;
    this.pendingAmiceCheck = false;
    this.amiceTriggerCount += 1;
    this.phaseGateReached = false;
    this.phaseGateExitTimerMs = 0;
    this.behaviorState = this.config.STATES.AMICE_WAIT;
    this.stateTimerMs = this.config.AMICE.WAIT_BEFORE_ENTER_MS;
    return true;
  }

  enterAmiceSurprised() {
    if (this.isDead()) return;
    this.behaviorState = this.config.STATES.AMICE_SURPRISED;
    this.stateTimerMs = this.config.AMICE.SURPRISED_DURATION_MS;
  }

  enterAmiceLovestruck() {
    if (this.isDead()) return;
    const p2Hp = this.getPhase2ThresholdHp();
    const p3Hp = this.getPhase3ThresholdHp();
    if (this.currentHp > p2Hp) {
      this.windowFloorHp = p2Hp;
    } else if (this.currentHp > p3Hp) {
      this.windowFloorHp = p3Hp;
    } else {
      this.windowFloorHp = 0;
    }
    this.phaseGateReached = false;
    this.phaseGateExitTimerMs = 0;
    this.behaviorState = this.config.STATES.AMICE_LOVESTRUCK;
    this.stateTimerMs = 0;
  }

  finishAmiceEvent() {
    const S = this.config.STATES;
    if (
      this.isDead() ||
      this.behaviorState === S.TRANSITION_SMOKE
    ) {
      return;
    }
    this.phaseGateReached = false;
    this.phaseGateExitTimerMs = 0;
    this.behaviorState = S.IDLE_COOLDOWN;
    this.stateTimerMs = this.getIdleCooldownMs();
  }

  /**
   * Aplica dano exclusivamente durante AMICE_LOVESTRUCK, respeitando o Phase Gate
   * (50% e 25%) e disparando a transição da Seção 1 -> Seção 2 ao zerar o HP.
   */
  applyDamage(rawDamage) {
    if (!this.isVulnerable()) {
      return {
        applied: 0,
        ignored: true,
        dead: this.isDead(),
        phaseGateHit: false,
        phaseChanged: false,
        triggeredSectionTransition: false,
      };
    }

    const sanitized = Math.max(1, Math.round(rawDamage ?? 0));
    const prevPhase = this.getPhase();
    const minAllowedHp = this.windowFloorHp;
    const nextHp = Math.max(minAllowedHp, this.currentHp - sanitized);
    const applied = this.currentHp - nextHp;
    this.currentHp = nextHp;

    const nextPhase = this.getPhase();
    const phaseChanged = nextPhase !== prevPhase;

    if (this.currentHp <= 0) {
      if (this.section === this.config.SECTIONS.NORMAL) {
        this.behaviorState = this.config.STATES.TRANSITION_SMOKE;
        this.stateTimerMs = this.config.SMOKE_TRANSITION_MS;
        this.phaseGateReached = false;
        this.phaseGateExitTimerMs = 0;
        return {
          applied,
          ignored: false,
          dead: false,
          phaseGateHit: false,
          phaseChanged: false,
          triggeredSectionTransition: true,
        };
      }

      this.behaviorState = this.config.STATES.DEAD;
      this.stateTimerMs = 0;
      return {
        applied,
        ignored: false,
        dead: true,
        phaseGateHit: false,
        phaseChanged: false,
        triggeredSectionTransition: false,
      };
    }

    let phaseGateHit = false;
    if (minAllowedHp > 0 && this.currentHp <= minAllowedHp) {
      this.phaseGateReached = true;
      this.phaseGateExitTimerMs = this.config.AMICE.PHASE_GATE_EXIT_DELAY_MS;
      phaseGateHit = true;
    }

    return {
      applied,
      ignored: false,
      dead: false,
      phaseGateHit,
      phaseChanged,
      triggeredSectionTransition: false,
    };
  }

  /**
   * Avança temporizadores puros da máquina de estados e retorna eventos de transição.
   */
  step(deltaMs) {
    const dt = Math.max(0, deltaMs ?? 0);
    const S = this.config.STATES;
    const events = {
      enteredIdle: false,
      spawnAmice: false,
      enteredLovestruck: false,
      phaseGateWindowEnded: false,
      enteredSection2: false,
    };

    if (this.isDead()) {
      return events;
    }

    if (this.behaviorState === S.INTRO) {
      this.stateTimerMs = Math.max(0, this.stateTimerMs - dt);
      if (this.stateTimerMs <= 0) {
        this.behaviorState = S.IDLE_COOLDOWN;
        this.stateTimerMs = 240;
        events.enteredIdle = true;
      }
      return events;
    }

    if (this.behaviorState === S.IDLE_COOLDOWN) {
      this.stateTimerMs = Math.max(0, this.stateTimerMs - dt);
      return events;
    }

    if (this.behaviorState === S.AMICE_WAIT) {
      this.stateTimerMs = Math.max(0, this.stateTimerMs - dt);
      if (this.stateTimerMs <= 0) {
        this.enterAmiceSurprised();
        events.spawnAmice = true;
      }
      return events;
    }

    if (this.behaviorState === S.AMICE_SURPRISED) {
      this.stateTimerMs = Math.max(0, this.stateTimerMs - dt);
      if (this.stateTimerMs <= 0) {
        this.enterAmiceLovestruck();
        events.enteredLovestruck = true;
      }
      return events;
    }

    if (this.behaviorState === S.AMICE_LOVESTRUCK && this.phaseGateReached) {
      this.phaseGateExitTimerMs = Math.max(0, this.phaseGateExitTimerMs - dt);
      if (this.phaseGateExitTimerMs <= 0) {
        this.finishAmiceEvent();
        events.phaseGateWindowEnded = true;
      }
      return events;
    }

    if (this.behaviorState === S.TRANSITION_SMOKE) {
      this.stateTimerMs = Math.max(0, this.stateTimerMs - dt);
      if (this.stateTimerMs <= 0) {
        this.section = this.config.SECTIONS.STONED;
        this.currentHp = this.maxHp;
        this.attacksSinceAmice = 0;
        this.pendingAmiceCheck = false;
        this.windowFloorHp = 0;
        this.phaseGateReached = false;
        this.behaviorState = S.IDLE_COOLDOWN;
        this.stateTimerMs = this.getIdleCooldownMs();
        events.enteredSection2 = true;
      }
      return events;
    }

    return events;
  }

  getStatusTag() {
    const S = this.config.STATES;
    const sectionLabel = this.isStoned() ? 'MACONHADO' : 'NORMAL';
    const phaseNum = this.getPhase();

    if (this.behaviorState === S.TRANSITION_SMOKE) {
      return ' [FUMANDO... SEÇÃO 2]';
    }
    if (this.isVulnerable()) {
      return ` [${sectionLabel} F${phaseNum} — VULNERÁVEL!]`;
    }
    if (this.behaviorState === S.AMICE_SURPRISED) {
      return ` [${sectionLabel} F${phaseNum} — AMICE?!]`;
    }
    return ` [${sectionLabel} — FASE ${phaseNum}]`;
  }

  getSnapshot() {
    return {
      id: this.id,
      typeId: this.typeId,
      name: this.name,
      hp: Math.max(0, Math.round(this.currentHp)),
      maxHp: this.maxHp,
      section: this.section,
      phase: this.getPhase(),
      isStoned: this.isStoned(),
      vulnerable: this.isVulnerable(),
      behaviorState: this.behaviorState,
      statusTag: this.getStatusTag(),
      colorPhase1: 0x3b82f6,
      colorPhase2: 0x22c55e,
    };
  }
}
