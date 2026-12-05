import { BRENO_CONFIG } from '../constants/boss.js';

/**
 * Estado puro e máquina de estados do Boss 1 — Breno, independente de Phaser/renderização.
 * - Invulnerável no fundo; vulnerável por 5s após a cena cinematográfica do Exposed:
 *   1) EXPOSED_DIALOGUE (respiro dramático em que a Namorada reclama do roubo/esmagão)
 *   2) EXPOSED_HIT (explosão sonora "EXPOSED NO FACEBOOK!" direto no Breno que treme tudo)
 *   3) VULNERABLE (5s caído de cabeça na arena sem trava de dano)
 * - "Cheirar Pó" não é mais um golpe normal aleatório: é ativado apenas quando Breno atinge
 *   <= 50% de vida e permanece ativo de forma constante até o fim da batalha.
 */
export class BrenoState {
  constructor(
    bossData,
    { id = 'boss_1_breno', config = BRENO_CONFIG, initialDelayMs = null } = {}
  ) {
    if (!bossData) {
      throw new Error('BrenoState requires bossData.');
    }

    this.config = config;
    const stats = bossData.scaledStats ?? bossData.baseStats;

    this.id = id;
    this.typeId = bossData.id ?? 'boss_1_breno';
    this.name = bossData.name ?? 'Breno';
    this.countsAsCommonEnemy = false;
    this.isBackgroundBoss = true;
    this.maxDamagePerKnockdown = null;

    this.bodyWidth = bossData.bodyWidth ?? config.VULNERABLE_BODY_WIDTH;
    this.bodyHeight = bossData.bodyHeight ?? config.VULNERABLE_BODY_HEIGHT;

    this.maxHp = Math.max(1, Math.round(stats.maxHp));
    this.currentHp = this.maxHp;
    this.strength = stats.strength ?? 14;
    this.damageReduction = stats.damageReduction ?? 0;

    this.behaviorState = config.STATES.IDLE_BG;
    this.activeAttackKey = null;
    this.stateTimerMs = 0;
    this.stateDurationMs = 0;
    this.idleCooldownMs =
      typeof initialDelayMs === 'number'
        ? Math.max(0, initialDelayMs)
        : config.INTRO_DELAY_MS;

    // Cheirar Pó: ativado ao atingir <= 50% de HP e permanece constante pelo resto da luta
    this.cheirarPoActive = false;
    this.cheirarPoTriggered = false;
    this.exposedReason = 'steal_20_reais';

    this.vulnerableTimerMs = 0;
    this.fetinhoRemaining = 0;
    this.fetinhoFiredCount = 0;
    this.fetinhoCooldownMs = 0;
    this.fetinhoWavesRemaining = 0;

    const stealCfg = config.ATTACKS.steal_20_reais;
    this.grabState = {
      active: false,
      combosCompleted: 0,
      combosRequired: stealCfg.combosRequired ?? 3,
      lastComboName: null,
      tickElapsedMs: 0,
      tickIntervalMs: stealCfg.grabTickIntervalMs,
    };

    this.knockdownCount = 0;
    this.damageDealtThisFall = 0;
    this.defeatedHandled = false;
  }

  get stats() {
    return {
      strength: this.strength,
      damageReduction: this.damageReduction,
    };
  }

  isDead() {
    return (
      this.currentHp <= 0 || this.behaviorState === this.config.STATES.DEAD
    );
  }

  isVulnerable() {
    return (
      !this.isDead() &&
      this.behaviorState === this.config.STATES.VULNERABLE
    );
  }

  isInvulnerable() {
    return !this.isVulnerable();
  }

  isCheirarPoActive() {
    return !this.isDead() && this.cheirarPoActive;
  }

  /** Retorna true quando Breno atinge <= 25% de vida (3 rajadas de fetos + ataques com 2 mãos). */
  isDesperationPhase() {
    if (this.isDead()) return false;
    const threshold = this.config.DESPERATION_HP_THRESHOLD_RATIO ?? 0.25;
    return this.currentHp / this.maxHp <= threshold;
  }

  /**
   * Retorna true quando Breno atingiu <= 50% do HP máximo e ainda não ativou o Cheirar Pó.
   */
  shouldTriggerCheirarPo() {
    if (this.isDead() || this.cheirarPoActive || this.cheirarPoTriggered) {
      return false;
    }
    const threshold = this.config.CHEIRAR_PO_HP_THRESHOLD_RATIO ?? 0.5;
    return this.currentHp / this.maxHp <= threshold;
  }

  isGrabbingPlayer() {
    return (
      !this.isDead() &&
      this.behaviorState === this.config.STATES.GRABBING_PLAYER &&
      this.grabState.active
    );
  }

  isTargetLocked() {
    return this.behaviorState === this.config.STATES.TELEGRAPH_LOCK;
  }

  canChooseNextAttack() {
    return (
      !this.isDead() &&
      this.behaviorState === this.config.STATES.IDLE_BG &&
      this.idleCooldownMs <= 0
    );
  }

  _hasLockStage(attackKey) {
    const KEYS = this.config.ATTACK_KEYS;
    return (
      attackKey === KEYS.GROUND_SLAM || attackKey === KEYS.STEAL_20_REAIS
    );
  }

  _getAimDurationMs(attackKey) {
    const cfg = this.config.ATTACKS[attackKey];
    if (!cfg) return 0;
    if (this._hasLockStage(attackKey)) {
      if (this.isDesperationPhase() && typeof cfg.desperationAimMs === 'number') {
        return cfg.desperationAimMs;
      }
      if (this.isCheirarPoActive() && typeof cfg.rageAimMs === 'number') {
        return cfg.rageAimMs;
      }
      return cfg.aimMs;
    }
    if (
      this.isDesperationPhase() &&
      typeof cfg.desperationTelegraphMs === 'number'
    ) {
      return cfg.desperationTelegraphMs;
    }
    if (this.isCheirarPoActive() && typeof cfg.rageTelegraphMs === 'number') {
      return cfg.rageTelegraphMs;
    }
    return cfg.telegraphMs;
  }

  _getLockDurationMs(attackKey) {
    const cfg = this.config.ATTACKS[attackKey];
    if (!cfg || !this._hasLockStage(attackKey)) return 0;
    if (this.isDesperationPhase() && typeof cfg.desperationLockMs === 'number') {
      return cfg.desperationLockMs;
    }
    if (this.isCheirarPoActive() && typeof cfg.rageLockMs === 'number') {
      return cfg.rageLockMs;
    }
    return cfg.lockMs;
  }

  _getRecoveryMs(attackKey) {
    const cfg = this.config.ATTACKS[attackKey];
    if (!cfg) return this.config.IDLE_COOLDOWN_MS;
    if (this.isDesperationPhase()) {
      return (
        cfg.desperationRecoveryMs ??
        this.config.DESPERATION_IDLE_COOLDOWN_MS ??
        550
      );
    }
    if (this.isCheirarPoActive()) {
      return cfg.rageRecoveryMs ?? this.config.RAGE_IDLE_COOLDOWN_MS ?? 1050;
    }
    return cfg.recoveryMs ?? this.config.IDLE_COOLDOWN_MS;
  }

  _getFetinhoIntervalMs() {
    const cfg = this.config.ATTACKS.fetinho;
    if (this.isDesperationPhase()) {
      return cfg.desperationIntervalMs ?? cfg.intervalMs;
    }
    if (this.isCheirarPoActive()) {
      return cfg.rageIntervalMs ?? cfg.intervalMs;
    }
    return cfg.intervalMs;
  }

  _getFetinhoWaveDelayMs() {
    const cfg = this.config.ATTACKS.fetinho;
    if (this.isDesperationPhase()) {
      return cfg.desperationWaveDelayMs ?? cfg.waveDelayMs ?? 240;
    }
    return cfg.rageWaveDelayMs ?? cfg.waveDelayMs ?? 340;
  }

  startAttack(attackKey) {
    if (this.isDead() || this.behaviorState !== this.config.STATES.IDLE_BG) {
      return false;
    }

    const attackCfg = this.config.ATTACKS[attackKey];
    if (!attackCfg) {
      return false;
    }

    if (attackKey === this.config.ATTACK_KEYS.CHEIRAR_PO) {
      this.cheirarPoTriggered = true;
    }

    this.activeAttackKey = attackKey;
    this.behaviorState = this.config.STATES.TELEGRAPH;
    const duration = this._getAimDurationMs(attackKey);
    this.stateTimerMs = duration;
    this.stateDurationMs = duration;
    this.fetinhoRemaining = 0;
    this.fetinhoFiredCount = 0;
    this.fetinhoCooldownMs = 0;
    return true;
  }

  startGrabPlayer() {
    if (this.isDead()) return false;
    const stealCfg = this.config.ATTACKS.steal_20_reais;
    this.behaviorState = this.config.STATES.GRABBING_PLAYER;
    this.activeAttackKey = this.config.ATTACK_KEYS.STEAL_20_REAIS;
    this.grabState.active = true;
    this.grabState.combosCompleted = 0;
    this.grabState.combosRequired = stealCfg.combosRequired ?? 3;
    this.grabState.lastComboName = null;
    this.grabState.tickElapsedMs = 0;
    this.grabState.tickIntervalMs = stealCfg.grabTickIntervalMs;
    return true;
  }

  /**
   * Registra um COMBO completo executado pelo jogador enquanto agarrado.
   * Cada combo avança 1/3 da soltura (3 combos no total para escapar).
   */
  registerGrabCombo(comboName = '') {
    if (!this.isGrabbingPlayer()) {
      return {
        escaped: false,
        combosCompleted: this.grabState.combosCompleted,
        combosRequired: this.grabState.combosRequired,
        progressRatio:
          this.grabState.combosCompleted /
          Math.max(1, this.grabState.combosRequired),
        comboName: null,
      };
    }

    this.grabState.combosCompleted += 1;
    this.grabState.lastComboName = comboName || 'COMBO';
    const required = Math.max(1, this.grabState.combosRequired);
    const completed = this.grabState.combosCompleted;
    const escaped = completed >= required;

    if (escaped) {
      this.grabState.active = false;
      this.grabState.tickElapsedMs = 0;
      this.activeAttackKey = null;
      this.behaviorState = this.config.STATES.IDLE_BG;
      this.idleCooldownMs = this._getRecoveryMs(
        this.config.ATTACK_KEYS.STEAL_20_REAIS
      );
    }

    return {
      escaped,
      combosCompleted: Math.min(completed, required),
      combosRequired: required,
      progressRatio: Math.min(1, completed / required),
      comboName: this.grabState.lastComboName,
    };
  }

  /**
   * Acionado quando a mão de "Roubar 20 Reais" OU "Bater no Chão" acerta a Namorada do Breno.
   * 1) Entra em EXPOSED_DIALOGUE (respiro dramático onde ela fala/reclama)
   * 2) Só depois entra em EXPOSED_HIT (denúncia e explosão sonora direto no Breno)
   * 3) Derruba Breno em VULNERABLE por 5 segundos.
   */
  triggerExposed({ reason = 'steal_20_reais' } = {}) {
    if (this.isDead()) return false;
    this.exposedReason = reason;
    this.grabState.active = false;
    this.grabState.tickElapsedMs = 0;
    this.activeAttackKey = null;
    this.fetinhoRemaining = 0;
    this.behaviorState = this.config.STATES.EXPOSED_DIALOGUE;
    const dialogueMs =
      this.config.EXPOSED_DIALOGUE_DURATION_MS ??
      this.config.EXPOSED?.DIALOGUE_DURATION_MS ??
      1600;
    this.stateTimerMs = dialogueMs;
    this.stateDurationMs = dialogueMs;
    return true;
  }

  /**
   * Aplica dano apenas quando Breno está vulnerável (caído na arena por 5s).
   * Não possui trava de dano por queda.
   */
  applyDamage(amount) {
    if (
      this.isDead() ||
      !this.isVulnerable() ||
      typeof amount !== 'number' ||
      amount <= 0
    ) {
      return { applied: 0, ignored: true, dead: this.isDead() };
    }

    const applied = Math.min(this.currentHp, Math.max(1, Math.round(amount)));
    this.currentHp = Math.max(0, this.currentHp - applied);
    this.damageDealtThisFall += applied;

    if (this.currentHp === 0) {
      this.behaviorState = this.config.STATES.DEAD;
      this.grabState.active = false;
      this.cheirarPoActive = false;
      this.vulnerableTimerMs = 0;
    }

    return {
      applied,
      ignored: false,
      dead: this.isDead(),
      reachedCheirarPoThreshold: this.shouldTriggerCheirarPo(),
    };
  }

  _enterAttackingStage(events) {
    const S = this.config.STATES;
    const KEYS = this.config.ATTACK_KEYS;

    this.behaviorState = S.ATTACKING;
    if (this.activeAttackKey === KEYS.GROUND_SLAM) {
      const cfg = this.config.ATTACKS.ground_slam;
      const activeMs = this.isDesperationPhase()
        ? (cfg.desperationActiveMs ?? cfg.activeMs)
        : this.isCheirarPoActive()
          ? (cfg.rageActiveMs ?? cfg.activeMs)
          : cfg.activeMs;
      this.stateTimerMs = activeMs;
      this.stateDurationMs = activeMs;
      events.push({ type: 'ground_slam_impact' });
    } else if (this.activeAttackKey === KEYS.FETINHO) {
      const cfg = this.config.ATTACKS.fetinho;
      const totalWaves = this.isDesperationPhase()
        ? (cfg.desperationWaves ?? 5)
        : this.isCheirarPoActive()
          ? (cfg.rageWaves ?? 3)
          : 1;
      this.fetinhoFiredCount = 1;
      this.fetinhoRemaining = Math.max(0, cfg.count - 1);
      this.fetinhoWavesRemaining = Math.max(0, totalWaves - 1);
      this.fetinhoCooldownMs = this._getFetinhoIntervalMs();
      events.push({
        type: 'spawn_fetinho',
        index: 0,
        total: cfg.count,
      });
    } else if (this.activeAttackKey === KEYS.STEAL_20_REAIS) {
      const cfg = this.config.ATTACKS.steal_20_reais;
      this.stateTimerMs = cfg.activeMs;
      this.stateDurationMs = cfg.activeMs;
      events.push({ type: 'steal_impact' });
    }
  }

  /**
   * Avança a máquina de estados em `deltaMs` e retorna os eventos disparados neste passo.
   */
  step(deltaMs = 16.67) {
    const events = [];
    if (this.isDead() || !(deltaMs > 0)) {
      return events;
    }

    const S = this.config.STATES;
    const KEYS = this.config.ATTACK_KEYS;

    if (this.behaviorState === S.IDLE_BG) {
      if (this.idleCooldownMs > 0) {
        this.idleCooldownMs = Math.max(0, this.idleCooldownMs - deltaMs);
      }
      return events;
    }

    if (this.behaviorState === S.TELEGRAPH) {
      this.stateTimerMs -= deltaMs;
      if (this.stateTimerMs <= 0) {
        if (this.activeAttackKey === KEYS.CHEIRAR_PO) {
          this.cheirarPoActive = true;
          this.cheirarPoTriggered = true;
          this.activeAttackKey = null;
          this.behaviorState = S.IDLE_BG;
          this.idleCooldownMs = this.config.RAGE_IDLE_COOLDOWN_MS ?? 1100;
          events.push({
            type: 'cheirar_po_started',
            permanent: true,
          });
          return events;
        }

        if (this._hasLockStage(this.activeAttackKey)) {
          const lockMs = this._getLockDurationMs(this.activeAttackKey);
          this.behaviorState = S.TELEGRAPH_LOCK;
          this.stateTimerMs = lockMs;
          this.stateDurationMs = lockMs;
          events.push({
            type: 'telegraph_locked',
            attackKey: this.activeAttackKey,
            lockMs,
          });
          return events;
        }

        this._enterAttackingStage(events);
      }
      return events;
    }

    if (this.behaviorState === S.TELEGRAPH_LOCK) {
      this.stateTimerMs -= deltaMs;
      if (this.stateTimerMs <= 0) {
        this._enterAttackingStage(events);
      }
      return events;
    }

    if (this.behaviorState === S.ATTACKING) {
      if (this.activeAttackKey === KEYS.GROUND_SLAM) {
        this.stateTimerMs -= deltaMs;
        if (this.stateTimerMs <= 0) {
          this.activeAttackKey = null;
          this.behaviorState = S.IDLE_BG;
          this.idleCooldownMs = this._getRecoveryMs(KEYS.GROUND_SLAM);
          events.push({ type: 'attack_finished', attackKey: KEYS.GROUND_SLAM });
        }
      } else if (this.activeAttackKey === KEYS.FETINHO) {
        const cfg = this.config.ATTACKS.fetinho;
        const intervalMs = this._getFetinhoIntervalMs();
        if (this.fetinhoRemaining > 0) {
          this.fetinhoCooldownMs -= deltaMs;
          while (this.fetinhoCooldownMs <= 0 && this.fetinhoRemaining > 0) {
            const idx = this.fetinhoFiredCount;
            this.fetinhoFiredCount += 1;
            this.fetinhoRemaining -= 1;
            this.fetinhoCooldownMs += intervalMs;
            events.push({
              type: 'spawn_fetinho',
              index: idx,
              total: cfg.count,
            });
          }
        }
        if (this.fetinhoRemaining <= 0) {
          if (this.fetinhoWavesRemaining > 0) {
            this.fetinhoWavesRemaining -= 1;
            this.fetinhoFiredCount = 0;
            this.fetinhoRemaining = cfg.count;
            this.fetinhoCooldownMs = this._getFetinhoWaveDelayMs();
            events.push({ type: 'fetinho_next_wave' });
          } else {
            this.activeAttackKey = null;
            this.behaviorState = S.IDLE_BG;
            this.idleCooldownMs = this._getRecoveryMs(KEYS.FETINHO);
            events.push({ type: 'attack_finished', attackKey: KEYS.FETINHO });
          }
        }
      } else if (this.activeAttackKey === KEYS.STEAL_20_REAIS) {
        this.stateTimerMs -= deltaMs;
        if (this.stateTimerMs <= 0) {
          this.activeAttackKey = null;
          this.behaviorState = S.IDLE_BG;
          this.idleCooldownMs = this._getRecoveryMs(KEYS.STEAL_20_REAIS);
          events.push({ type: 'steal_miss' });
        }
      }
      return events;
    }

    if (this.behaviorState === S.GRABBING_PLAYER) {
      const cfg = this.config.ATTACKS.steal_20_reais;
      this.grabState.tickElapsedMs += deltaMs;
      while (this.grabState.tickElapsedMs >= this.grabState.tickIntervalMs) {
        this.grabState.tickElapsedMs -= this.grabState.tickIntervalMs;
        events.push({
          type: 'grab_damage_tick',
          damage: cfg.grabTickDamage,
          text: this.config.EXPOSED.STEAL_TEXT,
        });
      }
      return events;
    }

    // Etapa 1 do Exposed: pausa dramática em que a Namorada reclama antes de denunciar
    if (this.behaviorState === S.EXPOSED_DIALOGUE) {
      this.stateTimerMs -= deltaMs;
      if (this.stateTimerMs <= 0) {
        this.behaviorState = S.EXPOSED_HIT;
        const hitMs = this.config.EXPOSED_HIT_DURATION_MS;
        this.stateTimerMs = hitMs;
        this.stateDurationMs = hitMs;
        events.push({
          type: 'exposed_sonic_blast',
          reason: this.exposedReason,
          durationMs: hitMs,
        });
      }
      return events;
    }

    // Etapa 2 do Exposed: explosão sonora "EXPOSED NO FACEBOOK!" direto no Breno
    if (this.behaviorState === S.EXPOSED_HIT) {
      this.stateTimerMs -= deltaMs;
      if (this.stateTimerMs <= 0) {
        this.behaviorState = S.VULNERABLE;
        this.vulnerableTimerMs = this.config.VULNERABLE_DURATION_MS;
        this.knockdownCount += 1;
        this.damageDealtThisFall = 0;
        events.push({
          type: 'enter_vulnerable',
          durationMs: this.config.VULNERABLE_DURATION_MS,
        });
      }
      return events;
    }

    if (this.behaviorState === S.VULNERABLE) {
      this.vulnerableTimerMs = Math.max(0, this.vulnerableTimerMs - deltaMs);
      if (this.vulnerableTimerMs <= 0) {
        this.behaviorState = S.RISING;
        this.stateTimerMs = this.config.RISING_DURATION_MS;
        this.stateDurationMs = this.config.RISING_DURATION_MS;
        events.push({ type: 'enter_rising' });
      }
      return events;
    }

    if (this.behaviorState === S.RISING) {
      this.stateTimerMs -= deltaMs;
      if (this.stateTimerMs <= 0) {
        this.behaviorState = S.IDLE_BG;
        this.activeAttackKey = null;
        // Se acabou de cair abaixo de 50% de vida durante esta queda, já prepara o Cheirar Pó após um breve respiro
        this.idleCooldownMs = this.shouldTriggerCheirarPo()
          ? 900
          : this.isCheirarPoActive()
            ? this.config.RAGE_IDLE_COOLDOWN_MS ?? 1100
            : this.config.POST_RISE_COOLDOWN_MS ?? this.config.IDLE_COOLDOWN_MS;
        events.push({ type: 'returned_to_bg', cycleCompleted: true });
      }
      return events;
    }

    return events;
  }

  getSnapshot() {
    let statusTag = ' [NO FUNDO — INVULNERÁVEL]';
    if (this.isVulnerable()) {
      const secs = (this.vulnerableTimerMs / 1000).toFixed(1);
      statusTag = ` [EXPOSED! VULNERÁVEL ${secs}s]`;
    } else if (this.isGrabbingPlayer()) {
      statusTag = ` [AGARRADO! COMBOS ${this.grabState.combosCompleted}/${this.grabState.combosRequired}]`;
    } else if (this.isDesperationPhase()) {
      statusTag = ' [FORA DE SI!]';
    } else if (this.isCheirarPoActive()) {
      statusTag = ' [CHEIRADO!]';
    }

    return {
      id: this.id,
      name: this.name,
      hp: this.currentHp,
      maxHp: this.maxHp,
      phase: this.isCheirarPoActive() ? 2 : 1,
      statusTag,
      behaviorState: this.behaviorState,
      activeAttackKey: this.activeAttackKey,
      isVulnerable: this.isVulnerable(),
      isTargetLocked: this.isTargetLocked(),
      cheirarPoActive: this.isCheirarPoActive(),
      isDesperationPhase: this.isDesperationPhase(),
      vulnerableRemainingMs: this.vulnerableTimerMs,
      grabCombosCompleted: this.grabState.combosCompleted,
      grabCombosRequired: this.grabState.combosRequired,
    };
  }
}
