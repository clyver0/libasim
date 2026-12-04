import { COMBAT } from '../constants/combat.js';
import { COMBO_TIERS } from '../data/attacks.js';
import { getEntityHurtbox, getEntityOrigin } from '../utils/entityBounds.js';
import { ComboSystem } from './ComboSystem.js';
import { DamageCalculator } from './DamageCalculator.js';
import { Hitbox } from './Hitbox.js';

/**
 * Orquestra o ciclo de vida dos ataques:
 * - Estados (idle -> attacking -> recovering -> idle)
 * - Buffer de 1 comando durante a recuperação
 * - Detecção de acertos via Hitbox/Hurtbox
 * - Prevenção de múltiplos acertos no mesmo alvo por golpe
 * - Cálculo centralizado de dano via DamageCalculator
 */
export class CombatSystem {
  constructor({
    comboSystem = new ComboSystem(),
    onHit = null,
    onAttackStart = null,
  } = {}) {
    this.comboSystem = comboSystem;
    this.onHit = onHit;
    this.onAttackStart = onAttackStart;

    this.state = COMBAT.STATES.IDLE;
    this.activeAttack = null;
    this.activeTimerMs = 0;
    this._totalActiveMs = 0;
    this._attackElapsedMs = 0;
    this._effectiveRecoveryMs = 0;
    this.recoveryTimerMs = 0;
    this.attackInstanceId = 0;
    this.hitTargetIds = new Set();
    this.bufferedCommand = null;
    this.currentHitboxBounds = null;
    this._lastAttacker = null;
    this._currentTimeMs = 0;
  }

  isIdle() {
    return this.state === COMBAT.STATES.IDLE;
  }

  isAttacking() {
    return this.state === COMBAT.STATES.ATTACKING;
  }

  isRecovering() {
    return this.state === COMBAT.STATES.RECOVERING;
  }

  requestAttack(attackType, inputTime, attacker = null) {
    if (!attackType) return false;
    if (attacker) {
      this._lastAttacker = attacker;
    }
    if (typeof inputTime === 'number' && Number.isFinite(inputTime)) {
      this._currentTimeMs = Math.max(this._currentTimeMs, inputTime);
    }

    if (this.state === COMBAT.STATES.IDLE) {
      return this._startAttack(attackType, inputTime, attacker);
    }

    if (
      this.state === COMBAT.STATES.ATTACKING ||
      this.state === COMBAT.STATES.RECOVERING
    ) {
      this.bufferedCommand = { attackType, inputTime };
      return true;
    }

    return false;
  }

  _isBufferedCommandValid() {
    if (!this.bufferedCommand) return false;
    const windowMs = COMBAT.INPUT_BUFFER_WINDOW_MS ?? 180;
    return this._currentTimeMs - this.bufferedCommand.inputTime <= windowMs;
  }

  _canHitCancel() {
    if (this.hitTargetIds.size === 0 || !this._isBufferedCommandValid()) {
      return false;
    }
    if (this.state === COMBAT.STATES.RECOVERING) {
      return true;
    }
    if (this.state === COMBAT.STATES.ATTACKING && this._totalActiveMs > 0) {
      const elapsedRatio =
        (this._totalActiveMs - this.activeTimerMs) / this._totalActiveMs;
      return elapsedRatio >= (COMBAT.HIT_CANCEL_MIN_ELAPSED_RATIO ?? 0.5);
    }
    return false;
  }

  dashCancel() {
    this.cancel();
  }

  _startAttack(attackType, inputTime, attacker = null) {
    const owner = attacker ?? this._lastAttacker;
    const characterId = owner?.state?.characterId ?? null;
    const attack = this.comboSystem.registerCommand(attackType, inputTime, {
      characterId,
    });
    if (!attack) return false;

    const mods = owner?.state?.gameplayModifiers;
    const speedMult = mods?.attackSpeedMultiplier ?? 1;
    const recoveryMult = mods?.recoveryMultiplier ?? 1;

    const effectiveActiveMs =
      speedMult === 1
        ? attack.activeMs
        : Math.max(40, Math.round(attack.activeMs / speedMult));

    const effectiveRecoveryMs =
      speedMult === 1 && recoveryMult === 1
        ? attack.recoveryMs
        : Math.max(
            50,
            Math.round((attack.recoveryMs * recoveryMult) / speedMult)
          );

    this.state = COMBAT.STATES.ATTACKING;
    this.activeAttack = attack;
    this.activeTimerMs = effectiveActiveMs;
    this._totalActiveMs = effectiveActiveMs;
    this._attackElapsedMs = 0;
    this._effectiveRecoveryMs = effectiveRecoveryMs;
    this.recoveryTimerMs = 0;
    this.attackInstanceId += 1;
    this.hitTargetIds.clear();
    this.bufferedCommand = null;
    owner?.applyAttackLunge?.(attack);
    this.onAttackStart?.(attack, owner, this.attackInstanceId);
    return true;
  }

  /**
   * Progresso normalizado [0..1] do ataque atual para interpolação contínua de animação.
   */
  getAttackMotionProgress() {
    if (this.state === COMBAT.STATES.ATTACKING && this._totalActiveMs > 0) {
      const elapsed = Math.max(0, this._totalActiveMs - this.activeTimerMs);
      return Math.min(0.68, (elapsed / this._totalActiveMs) * 0.68);
    }
    if (this.state === COMBAT.STATES.RECOVERING && this._effectiveRecoveryMs > 0) {
      const elapsed = Math.max(0, this._effectiveRecoveryMs - this.recoveryTimerMs);
      return Math.min(1, 0.68 + (elapsed / this._effectiveRecoveryMs) * 0.32);
    }
    return 0;
  }

  cancel() {
    this.state = COMBAT.STATES.IDLE;
    this.activeAttack = null;
    this.activeTimerMs = 0;
    this._attackElapsedMs = 0;
    this._effectiveRecoveryMs = 0;
    this.recoveryTimerMs = 0;
    this.bufferedCommand = null;
    this.currentHitboxBounds = null;
    this.hitTargetIds.clear();
    this.comboSystem?.reset?.();
  }

  update(deltaMs, attacker, targets = []) {
    this._currentTimeMs += Math.max(0, deltaMs ?? 0);
    if (this.state !== COMBAT.STATES.IDLE) {
      this._attackElapsedMs += Math.max(0, deltaMs ?? 0);
    }
    if (attacker) {
      this._lastAttacker = attacker;
    }
    if (attacker?.isDead?.()) {
      this.cancel();
      return;
    }

    if (this.state === COMBAT.STATES.IDLE) {
      this.currentHitboxBounds = null;
      return;
    }

    // Proteção contra estado órfão caso um evento externo tenha limpado `activeAttack`
    if (!this.activeAttack) {
      this.cancel();
      return;
    }

    if (this.state === COMBAT.STATES.ATTACKING) {
      const skipMeleeHitbox =
        Boolean(this.activeAttack.isRanged) || Boolean(this.activeAttack.isUtility);

      if (!skipMeleeHitbox) {
        const origin = getEntityOrigin(attacker);

        const rangeMult =
          attacker?.state?.gameplayModifiers?.attackRangeMultiplier ?? 1;
        const baseBodyScale = attacker?.state?.multipliers?.bodyScale ?? 1;
        const currentBodyScale =
          attacker?.state?.gameplayModifiers?.bodyScale ?? baseBodyScale;
        const giantScaleRatio =
          baseBodyScale > 0
            ? Math.max(1, currentBodyScale / baseBodyScale)
            : 1;
        const effectiveRangeMult = rangeMult * giantScaleRatio;

        let hitboxConfig = this.activeAttack.hitbox;
        if (effectiveRangeMult !== 1 || giantScaleRatio > 1) {
          const baseHitbox = this.activeAttack.hitbox;
          const scaledWidth = Math.round(baseHitbox.width * effectiveRangeMult);
          const scaledOffsetX = Math.round(
            (baseHitbox.offsetX ?? 0) * effectiveRangeMult
          );
          let scaledHeight = Math.round(baseHitbox.height * giantScaleRatio);
          let scaledOffsetY = Math.round(
            (baseHitbox.offsetY ?? 0) * giantScaleRatio
          );

          if (giantScaleRatio > 1) {
            const halfBodyH =
              attacker?.body?.halfHeight ??
              (typeof attacker?.body?.height === 'number'
                ? attacker.body.height / 2
                : 0);
            const scaledTop = scaledOffsetY - scaledHeight / 2;
            const scaledBottom = scaledOffsetY + scaledHeight / 2;
            if (halfBodyH > scaledBottom) {
              scaledHeight = Math.round(halfBodyH - scaledTop);
              scaledOffsetY = Math.round((scaledTop + halfBodyH) / 2);
            }
          }

          hitboxConfig = {
            ...baseHitbox,
            width: scaledWidth,
            height: scaledHeight,
            offsetX: scaledOffsetX,
            offsetY: scaledOffsetY,
          };
        }

        this.currentHitboxBounds = Hitbox.getWorldBounds(
          origin,
          hitboxConfig,
          attacker.facing ?? 1
        );

        this._checkHits(attacker, targets);
      } else {
        this.currentHitboxBounds = null;
      }

      // Se um callback dentro de `_checkHits` (ex.: abertura de loja ao derrotar 25º inimigo
      // ou acertar Coquinho Extra) chamou `cancel()`, interrompe imediatamente sem entrar em RECOVERING!
      if (this.state !== COMBAT.STATES.ATTACKING || !this.activeAttack) {
        return;
      }

      this.activeTimerMs -= deltaMs;
      if (this._canHitCancel()) {
        const { attackType, inputTime } = this.bufferedCommand;
        this.bufferedCommand = null;
        this.currentHitboxBounds = null;
        this._startAttack(attackType, inputTime, attacker);
        return;
      }
      if (this.activeTimerMs <= 0) {
        this.state = COMBAT.STATES.RECOVERING;
        this.recoveryTimerMs =
          this._effectiveRecoveryMs || this.activeAttack.recoveryMs;
        this.currentHitboxBounds = null;
      }
      return;
    }

    if (this.state === COMBAT.STATES.RECOVERING) {
      this.currentHitboxBounds = null;
      this.recoveryTimerMs -= deltaMs;

      if (this._canHitCancel() || this.recoveryTimerMs <= 0) {
        if (this._isBufferedCommandValid()) {
          const { attackType, inputTime } = this.bufferedCommand;
          this.bufferedCommand = null;
          this._startAttack(attackType, inputTime, attacker);
        } else {
          this.bufferedCommand = null;
          if (this.recoveryTimerMs <= 0) {
            this.state = COMBAT.STATES.IDLE;
            this.activeAttack = null;
          }
        }
      }
    }
  }

  /**
   * Define o limite de alvos por instância de ataque:
   * ataques básicos e combos simples corpo a corpo atingem apenas 1 inimigo por vez.
   */
  static getMaxTargetsForAttack(attack) {
    if (!attack) return Infinity;
    if (typeof attack.maxTargets === 'number') {
      return attack.maxTargets;
    }
    if (!attack.isCombo || attack.tier === COMBO_TIERS.SIMPLE) {
      return 1;
    }
    return Infinity;
  }

  /**
   * Resolve acertos entre uma hitbox ativa e uma lista de alvos,
   * centralizando interseção, deduplicação e DamageCalculator para jogador e inimigos.
   */
  static resolveHits({
    attacker,
    attack,
    hitboxBounds,
    targets = [],
    hitTargetIds = new Set(),
    attackInstanceId = 0,
    maxTargets = Infinity,
    onHit = null,
  }) {
    if (!attack || !hitboxBounds || !targets?.length) return [];

    const hasTargetCap = Number.isFinite(maxTargets) && maxTargets >= 0;
    const remainingSlots = hasTargetCap
      ? Math.max(0, maxTargets - hitTargetIds.size)
      : Infinity;
    if (remainingSlots === 0) return [];

    const candidates = [];
    for (const target of targets) {
      if (
        !target ||
        target.isDead?.() ||
        target.isInvulnerable?.() ||
        hitTargetIds.has(target.id)
      ) {
        continue;
      }

      const hurtbox = getEntityHurtbox(target);
      if (!Hitbox.intersects(hitboxBounds, hurtbox)) continue;

      candidates.push({ target, hurtbox });
    }

    if (candidates.length === 0) return [];

    let selected = candidates;
    if (hasTargetCap && candidates.length > remainingSlots) {
      const attackerOrigin = getEntityOrigin(attacker);
      const distSqToAttacker = ({ target, hurtbox }) => {
        const origin = getEntityOrigin(target, {
          x: hurtbox.x + hurtbox.width / 2,
          y: hurtbox.y + hurtbox.height / 2,
        });
        return (
          (origin.x - attackerOrigin.x) ** 2 +
          (origin.y - attackerOrigin.y) ** 2
        );
      };
      selected = candidates
        .map((candidate) => ({ candidate, distSq: distSqToAttacker(candidate) }))
        .sort((a, b) => a.distSq - b.distSq)
        .slice(0, remainingSlots)
        .map(({ candidate }) => candidate);
    } else if (hasTargetCap) {
      selected = candidates.slice(0, remainingSlots);
    }

    const attackerStats = attacker?.state?.getCombatStats
      ? attacker.state.getCombatStats()
      : attacker?.state?.effectiveStats ?? attacker?.stats ?? {};
    const resolved = [];

    for (const { target } of selected) {
      hitTargetIds.add(target.id);

      const targetStats = target?.state?.getCombatStats
        ? target.state.getCombatStats()
        : target.state?.effectiveStats ?? target.stats ?? {};
      const damage = DamageCalculator.calculateDamage({
        attack,
        attackerStats,
        targetStats,
      });

      const hitInfo = {
        attackInstanceId,
        attack,
        damage,
        knockback: attack.knockback ?? 0,
        direction: attacker?.facing ?? 1,
        directionVector: { x: attacker?.facing ?? 1, y: 0 },
        hitbox: hitboxBounds,
      };

      if (typeof target.onHit === 'function') {
        target.onHit(hitInfo);
      }

      if (typeof onHit === 'function') {
        onHit(target, hitInfo);
      }

      resolved.push({ target, hitInfo });
    }

    return resolved;
  }

  _checkHits(attacker, targets) {
    CombatSystem.resolveHits({
      attacker,
      attack: this.activeAttack,
      hitboxBounds: this.currentHitboxBounds,
      targets,
      hitTargetIds: this.hitTargetIds,
      attackInstanceId: this.attackInstanceId,
      maxTargets: CombatSystem.getMaxTargetsForAttack(this.activeAttack),
      onHit: this.onHit,
    });
  }
}
