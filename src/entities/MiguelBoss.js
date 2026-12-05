import { SOUND_KEYS } from '../audio/SoundBank.js';
import { MIGUEL_CONFIG } from '../constants/boss.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { MIGUEL_AI_ACTION_AMICE } from '../systems/MiguelAI.js';
import { spawnFloatingText } from '../ui/EffectsManager.js';
import { AmiceEntity } from './AmiceEntity.js';
import { EnemyProjectile } from './EnemyProjectile.js';
import { MiguelState } from './MiguelState.js';
import { MiguelRenderer } from './renderers/MiguelRenderer.js';

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function pointToSegmentDistance(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) {
    return Math.hypot(px - x1, py - y1);
  }
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/**
 * Boss Final — Miguel (Boss Puzzle de arena travada e sem plataformas).
 *
 * - Porte equivalente ao Piri (`30x69`).
 * - Invulnerável fora do Evento da Amice (AMICE_LOVESTRUCK); contato físico causa
 *   1/3 da média de HP dos personagens jogáveis.
 * - Seção 1 (Normal): Dash Veloz (F1/F2/F3) + Bananinha (3/6/9 monstros).
 * - Transição: Fuma maconha e reseta 100% do HP.
 * - Seção 2 (Maconhado): Dash Veloz + Sobe-e-Volta no teto, Bananinha,
 *   Quebrar o Vidro (6/8/12 disparos sequenciais) e Um Gosto Meio Roxo (5/10/20 varreduras).
 */
export class MiguelBoss {
  constructor(
    scene,
    {
      arenaLeft = 0,
      arenaWidth = 960,
      groundTopY = 480,
      bossData,
      id = 'boss_final_miguel',
      effects = null,
      audio = null,
      onSpawnProjectile = null,
      onSpawnBananaEnemy = null,
      getActiveBananaCount = () => 0,
      onSectionChanged = null,
      onPhaseChanged = null,
      onStonedVisualChanged = null,
      onBanner = null,
      onDefeated = null,
    } = {}
  ) {
    this.scene = scene;
    this.state = new MiguelState(bossData, { id });
    this.id = this.state.id;
    this.isBoss = true;

    this.arenaLeft = arenaLeft;
    this.arenaWidth = arenaWidth;
    this.groundTopY = groundTopY;

    // Começa no canto inferior direito (conforme especificação do Dash Veloz)
    const margin = MIGUEL_CONFIG.ARENA_MARGIN_X;
    this.x = arenaLeft + arenaWidth - margin;
    this.y = groundTopY;
    this.facing = -1;

    this.effects = effects;
    this.audio = audio;
    this.onSpawnProjectile = onSpawnProjectile;
    this.onSpawnBananaEnemy = onSpawnBananaEnemy;
    this.getActiveBananaCount = getActiveBananaCount;
    this.onSectionChanged = onSectionChanged;
    this.onPhaseChanged = onPhaseChanged;
    this.onStonedVisualChanged = onStonedVisualChanged;
    this.onBanner = onBanner;
    this.onDefeated = onDefeated;

    this.activeAttack = null;
    this.amice = null;
    this.dashAfterimages = [];
    this.currentHitboxBounds = null;

    this.animTimeMs = 0;
    this.flashTimerMs = 0;
    this.contactCooldownMs = 0;
    this.sprayHitCooldownMs = 0;
    this.destroyed = false;

    this.visual = scene?.add?.graphics?.() ?? null;
    this.visual?.setDepth?.(45);

    this.attackVisual = scene?.add?.graphics?.() ?? null;
    this.attackVisual?.setDepth?.(44);

    this.statusText =
      scene?.add
        ?.text?.(this.x, this.y - 86, '', {
          fontFamily: TYPOGRAPHY.DISPLAY,
          fontSize: '15px',
          fontStyle: 'bold',
          color: '#f472b6',
          stroke: '#090d16',
          strokeThickness: 4,
        })
        ?.setOrigin?.(0.5)
        ?.setDepth?.(66)
        ?.setVisible?.(false) ?? null;

    this.renderer = new MiguelRenderer(this);
    this.renderer.render();
  }

  isDead() {
    return this.state.isDead();
  }

  isInvulnerable() {
    return this.state.isInvulnerable();
  }

  getLeftCornerX() {
    return this.arenaLeft + MIGUEL_CONFIG.ARENA_MARGIN_X;
  }

  getRightCornerX() {
    return this.arenaLeft + this.arenaWidth - MIGUEL_CONFIG.ARENA_MARGIN_X;
  }

  getCenterX() {
    return this.arenaLeft + this.arenaWidth / 2;
  }

  getCeilingY() {
    return Math.max(82, MIGUEL_CONFIG.CEILING_Y_OFFSET);
  }

  getHoverY() {
    return Math.max(120, this.groundTopY - MIGUEL_CONFIG.CENTER_HOVER_Y_OFFSET);
  }

  setArenaBounds(arenaLeft, arenaWidth, groundTopY = this.groundTopY) {
    this.arenaLeft = arenaLeft;
    this.arenaWidth = arenaWidth;
    this.groundTopY = groundTopY;
    this.x = clamp(this.x, this.getLeftCornerX(), this.getRightCornerX());
    if (!this.activeAttack) {
      this.y = groundTopY;
    }
  }

  getCombatOrigin() {
    return {
      x: this.x,
      y: this.y - this.state.bodyHeight / 2,
    };
  }

  /**
   * Enquanto invulnerável, retorna `null` para evitar hits de combate do jogador.
   * Quando apaixonado pela Amice (`AMICE_LOVESTRUCK`), expõe sua hurtbox no chão.
   */
  getHurtbox() {
    if (!this.state.isVulnerable()) {
      return null;
    }
    const w = this.state.bodyWidth + 14;
    const h = this.state.bodyHeight + 6;
    return {
      x: this.x - w / 2,
      y: this.y - h,
      width: w,
      height: h,
    };
  }

  getContactBounds() {
    const w = this.state.bodyWidth;
    const h = this.state.bodyHeight;
    return {
      x: this.x - w / 2,
      y: this.y - h,
      width: w,
      height: h,
    };
  }

  onHit(hitInfo) {
    if (!hitInfo || this.isDead() || !this.state.isVulnerable()) {
      return false;
    }

    const result = this.state.applyDamage(hitInfo.damage);
    if (result.ignored || result.applied <= 0) {
      return false;
    }

    this.flashTimerMs = MIGUEL_CONFIG.HURT_FLASH_MS;
    const origin = this.getCombatOrigin();
    this._spawnFloatingText(
      origin.x + (Math.random() - 0.5) * 32,
      origin.y - 38,
      `-${result.applied}`,
      hitInfo.attack?.isCombo ? '#facc15' : '#f8fafc',
      hitInfo.attack?.isCombo ? '22px' : '16px'
    );

    if (result.phaseChanged && !result.triggeredSectionTransition && !result.dead) {
      const nextPhase = this.state.getPhase();
      this.onPhaseChanged?.(this.state.section, nextPhase);
      this.onBanner?.(
        `MIGUEL ${this.state.isStoned() ? 'MACONHADO' : 'NORMAL'} — FASE ${nextPhase}!`,
        this.state.isStoned() ? '#4ade80' : '#38bdf8'
      );
      this.effects?.shockwave?.(origin.x, origin.y, {
        maxRadius: 240,
        waveWidth: 18,
        durationMs: 360,
      });
    }

    if (result.phaseGateHit) {
      this._spawnFloatingText(
        origin.x,
        origin.y - 62,
        `FASE ${this.state.getPhase()}!`,
        '#fde047',
        '18px'
      );
      this.amice?.hurryExit?.();
    }

    if (result.triggeredSectionTransition) {
      this.activeAttack = null;
      this.amice?.hurryExit?.();
      this.y = this.groundTopY;
      this.audio?.play?.(SOUND_KEYS.BOSS_SPAWN);
      this.effects?.shockwave?.(origin.x, origin.y, {
        maxRadius: 380,
        waveWidth: 26,
        durationMs: 520,
      });
      this.onBanner?.('MIGUEL ACENDEU UM... SEÇÃO 2!', '#4ade80');
    }

    if (result.dead && !this.state.defeatedHandled) {
      this.state.defeatedHandled = true;
      this.activeAttack = null;
      this._destroyAmice();
      this.onStonedVisualChanged?.(false);
      this.onDefeated?.(this, hitInfo);
    }

    this.renderer.render();
    return true;
  }

  stopCombat() {
    this.activeAttack = null;
  }

  update(deltaMs, aiAction, player = null, hostileTargets = []) {
    if (this.destroyed || this.isDead()) return;

    const dt = Math.max(0, deltaMs ?? 0);
    this.animTimeMs += dt;
    this.flashTimerMs = Math.max(0, this.flashTimerMs - dt);
    this.contactCooldownMs = Math.max(0, this.contactCooldownMs - dt);
    this.sprayHitCooldownMs = Math.max(0, this.sprayHitCooldownMs - dt);

    // Atualiza afterimages do Dash Veloz
    for (let i = this.dashAfterimages.length - 1; i >= 0; i -= 1) {
      this.dashAfterimages[i].lifeMs -= dt;
      if (this.dashAfterimages[i].lifeMs <= 0) {
        this.dashAfterimages.splice(i, 1);
      }
    }

    // Atualiza Amice se estiver na arena
    if (this.amice && !this.amice.destroyed) {
      this.amice.update(dt);
      if (this.amice && !this.amice.destroyed) {
        this.facing = this.amice.x >= this.x ? 1 : -1;
      }
    }

    // Passo da máquina de estados pura
    const events = this.state.step(dt);

    if (events.spawnAmice) {
      this._spawnAmice();
    }
    if (events.enteredLovestruck) {
      this.onBanner?.('MIGUEL SE APAIXONOU! ATAQUE AGORA!', '#f472b6');
    }
    if (events.phaseGateWindowEnded) {
      this.amice?.hurryExit?.();
      this._emitAmiceEndShock(player);
    }
    if (events.enteredSection2) {
      this._destroyAmice();
      this.y = this.groundTopY;
      this.onStonedVisualChanged?.(true);
      this.onSectionChanged?.(2);
      this.onBanner?.('MIGUEL MACONHADO — HP RESTAURADO!', '#4ade80');
      this.effects?.shockwave?.(this.x, this.y - 34, {
        maxRadius: 420,
        waveWidth: 28,
        durationMs: 480,
      });
    }

    // Inicia próxima ação decidida pela IA quando em IDLE_COOLDOWN
    if (aiAction && this.state.canChooseNextAction()) {
      if (aiAction === MIGUEL_AI_ACTION_AMICE) {
        this.y = this.groundTopY;
        this.state.startAmiceEvent();
        this.onBanner?.('Miguel parou... quem vem aí?', '#fbcfe8');
      } else {
        this._beginAttack(aiAction, player);
      }
    }

    // Atualiza ataque em execução
    if (
      this.state.behaviorState === MIGUEL_CONFIG.STATES.ATTACKING &&
      this.activeAttack
    ) {
      this._updateActiveAttack(dt, player, hostileTargets);
    } else if (player && !this.amice) {
      const pOrigin = player.getCombatOrigin?.();
      if (pOrigin) {
        this.facing = pOrigin.x >= this.x ? 1 : -1;
      }
    }

    // Dano de contato físico fora da janela de vulnerabilidade
    if (this.state.dealsContactDamage() && this.contactCooldownMs <= 0) {
      this._checkContactDamage(player, hostileTargets);
    }

    this.renderer.render();
  }

  _spawnAmice() {
    this._destroyAmice();
    const startFromLeft = this.x >= this.getCenterX();
    this.facing = startFromLeft ? -1 : 1;
    this.amice = new AmiceEntity(this.scene, {
      arenaLeft: this.arenaLeft,
      arenaWidth: this.arenaWidth,
      groundTopY: this.groundTopY,
      startFromLeft,
      onFinishedCrossing: () => {
        this.amice = null;
        if (
          this.state.behaviorState === MIGUEL_CONFIG.STATES.AMICE_LOVESTRUCK ||
          this.state.behaviorState === MIGUEL_CONFIG.STATES.AMICE_SURPRISED
        ) {
          this.state.finishAmiceEvent();
          this._emitAmiceEndShock(this.scene?.player ?? null);
        }
      },
    });
  }

  /**
   * Emite um SHOCK visual e de empurrão sem dano ao encerrar a janela da Amice,
   * afastando o jogador com segurança antes do contato físico voltar a causar dano.
   */
  _emitAmiceEndShock(player) {
    const origin = this.getCombatOrigin();
    this.contactCooldownMs = Math.max(this.contactCooldownMs, 550);
    this.effects?.shockwave?.(origin.x, origin.y, {
      maxRadius: 260,
      waveWidth: 20,
      durationMs: 320,
    });
    this.audio?.play?.(SOUND_KEYS.DASH ?? SOUND_KEYS.ATTACK_LIGHT);

    if (!player || player.destroyed || player.isDead?.()) return;
    const pOrigin = player.getCombatOrigin?.();
    if (!pOrigin) return;
    const dx = pOrigin.x - origin.x;
    const dist = Math.hypot(dx, pOrigin.y - origin.y);
    if (dist > 280) return;

    const pushDir = dx >= 0 ? 1 : -1;
    if (player.body?.setVelocity) {
      player.body.setVelocity(pushDir * 440, -180);
    } else if (player.body?.setVelocityX) {
      player.body.setVelocityX(pushDir * 440);
      player.body.setVelocityY?.(-180);
    }
  }

  _destroyAmice() {
    if (this.amice) {
      this.amice.destroy();
      this.amice = null;
    }
  }

  _checkContactDamage(player, hostileTargets) {
    const targets =
      hostileTargets?.length > 0 ? hostileTargets : player ? [player] : [];
    const bounds = this.getContactBounds();

    for (const target of targets) {
      if (!target || target.destroyed || target.isDead?.() || target.isInvulnerable?.()) {
        continue;
      }
      const tBounds = this._getTargetBounds(target);
      if (!tBounds) continue;
      if (this._boxesOverlap(bounds, tBounds)) {
        const tOrigin = target.getCombatOrigin?.() ?? { x: tBounds.x + tBounds.width / 2 };
        const dir = tOrigin.x >= this.x ? 1 : -1;
        this._applyHitToTarget(target, {
          damage: this.state.contactDamage,
          knockback: MIGUEL_CONFIG.CONTACT_KNOCKBACK,
          direction: dir,
          attack: { id: 'miguel_contact', name: 'Contato do Miguel', isCombo: false },
        });
        this.contactCooldownMs = MIGUEL_CONFIG.CONTACT_COOLDOWN_MS;
        break;
      }
    }
  }

  _beginAttack(attackKey, player) {
    const K = MIGUEL_CONFIG.ATTACK_KEYS;
    const params = this.state.getAttackParams(attackKey);
    if (!params) return;

    this.state.startAttack(attackKey);

    if (attackKey === K.DASH_VELOZ) {
      const startOnRight = Math.abs(this.x - this.getRightCornerX()) <= Math.abs(this.x - this.getLeftCornerX());
      const startCornerX = startOnRight ? this.getRightCornerX() : this.getLeftCornerX();
      this.activeAttack = {
        type: K.DASH_VELOZ,
        params,
        stage: 'reposition',
        targetX: startCornerX,
        targetY: this.groundTopY,
        cornerSide: startOnRight ? 'right' : 'left',
        setIndex: 0,
        dashStep: 0,
        timerMs: 0,
        isMovingFast: false,
        telegraphLine: null,
        activeTrailSegment: null,
        afterimageTimerMs: 0,
        stonedWaypoints: [],
        stonedWaypointIdx: 0,
      };
      return;
    }

    if (attackKey === K.BANANINHA) {
      const activeCount = this.getActiveBananaCount?.() ?? 0;
      const toThrow = Math.min(
        params.count,
        Math.max(0, params.maxSimultaneous - activeCount)
      );
      this.onBanner?.('CERTEZA QUE TÁ MORRENDO DE VONTADE DE BANANINHA!', '#facc15');
      this.activeAttack = {
        type: K.BANANINHA,
        params,
        stage: toThrow > 0 ? 'windup' : 'recovery',
        timerMs: toThrow > 0 ? params.windupMs : 120,
        remainingThrows: toThrow,
        throwCooldownMs: 0,
        flyingBananas: [],
      };
      return;
    }

    if (attackKey === K.QUEBRAR_VIDRO) {
      this.onBanner?.('MIGUEL: QUEBRAR O VIDRO!', '#38bdf8');
      this.activeAttack = {
        type: K.QUEBRAR_VIDRO,
        params,
        stage: 'move_center',
        targetX: this.getCenterX(),
        targetY: this.getHoverY(),
        timerMs: 0,
        shotsFired: 0,
        shotPhase: 'telegraph',
        nextShotTelegraph: null,
        baseSweepAngle: Math.PI * 0.15,
      };
      return;
    }

    if (attackKey === K.GOSTO_ROXO) {
      const startsLeft = this.state.consumeNextGostoRoxoStartsLeft();
      this.onBanner?.('UM GOSTO MEIO ROXO!', '#c084fc');
      this.activeAttack = {
        type: K.GOSTO_ROXO,
        params,
        startsLeft,
        currentGoingRight: startsLeft,
        passIndex: 0,
        passProgress: 0,
        stage: 'move_center',
        targetX: this.getCenterX(),
        targetY: Math.max(105, this.getHoverY() - 26),
        timerMs: 0,
        previewTip: null,
        beam: null,
      };
    }
  }

  _updateActiveAttack(dt, player, hostileTargets) {
    const atk = this.activeAttack;
    if (!atk) return;
    const K = MIGUEL_CONFIG.ATTACK_KEYS;

    if (atk.type === K.DASH_VELOZ) {
      this._updateDashVeloz(dt, atk, player);
    } else if (atk.type === K.BANANINHA) {
      this._updateBananinha(dt, atk, player);
    } else if (atk.type === K.QUEBRAR_VIDRO) {
      this._updateQuebrarVidro(dt, atk, player);
    } else if (atk.type === K.GOSTO_ROXO) {
      this._updateGostoRoxo(dt, atk, player, hostileTargets);
    }
  }

  _finishCurrentAttack() {
    this.activeAttack = null;
    this.y = this.groundTopY;
    this.state.completeAttack();
  }

  // =========================================================================
  // GOLPE 1 — DASH VELOZ (Seção 1 F1/F2/F3 + Seção 2 Sobe-e-Volta no teto)
  // =========================================================================
  _updateDashVeloz(dt, atk, player) {
    const p = atk.params;
    const cfg = MIGUEL_CONFIG.ATTACKS.dash_veloz;
    const leftX = this.getLeftCornerX();
    const rightX = this.getRightCornerX();

    atk.isMovingFast = false;
    atk.telegraphLine = null;
    atk.activeTrailSegment = null;

    if (atk.stage === 'reposition') {
      const arrived = this._moveToward(atk.targetX, atk.targetY, cfg.repositionSpeed, dt);
      if (arrived) {
        atk.stage = 'telegraph';
        atk.timerMs = p.telegraphMs;
        const destX = atk.cornerSide === 'right' ? leftX : rightX;
        atk.dashTargetX = destX;
        atk.dashTargetY = this.groundTopY;
        this.facing = destX >= this.x ? 1 : -1;
      }
      return;
    }

    if (atk.stage === 'telegraph') {
      atk.telegraphLine = {
        x1: this.x,
        y1: this.y - 34,
        x2: atk.dashTargetX,
        y2: atk.dashTargetY - 34,
      };
      atk.timerMs -= dt;
      if (atk.timerMs <= 0) {
        atk.stage = 'dashing';
        atk.dashStartX = this.x;
        atk.dashStartY = this.y;
        this.audio?.play?.(SOUND_KEYS.DASH ?? SOUND_KEYS.ATTACK_HEAVY);
      }
      return;
    }

    if (atk.stage === 'dashing') {
      atk.isMovingFast = true;
      this._emitDashAfterimage(dt, atk);
      atk.activeTrailSegment = {
        x1: atk.dashStartX,
        y1: atk.dashStartY,
        x2: this.x,
        y2: this.y,
      };
      const arrived = this._moveToward(atk.dashTargetX, atk.dashTargetY, p.speed, dt);
      if (!arrived) return;

      // Avança sub-etapas conforme Fase 1 / Fase 2 / Fase 3 (ou Seção 2)
      const effectivePhase = p.isStoned ? 3 : p.phase;
      if (effectivePhase === 1) {
        // Fase 1: 1 dash por set, troca de canto, espera 1s, total 4 dashes
        atk.cornerSide = atk.cornerSide === 'right' ? 'left' : 'right';
        atk.setIndex += 1;
        if (atk.setIndex >= p.setsCount) {
          this._finishCurrentAttack();
          return;
        }
        atk.stage = 'pause';
        atk.timerMs = p.pauseBetweenSetsMs;
        return;
      }

      if (effectivePhase === 2) {
        // Fase 2: vai ao canto e volta imediatamente sem esperar (2 dashes/set), depois espera 1s (4 sets = 8 dashes)
        if (atk.dashStep === 0) {
          atk.dashStep = 1;
          atk.dashStartX = this.x;
          atk.dashStartY = this.y;
          atk.dashTargetX = atk.cornerSide === 'right' ? rightX : leftX;
          atk.dashTargetY = this.groundTopY;
          this.facing = atk.dashTargetX >= this.x ? 1 : -1;
          this.audio?.play?.(SOUND_KEYS.DASH ?? SOUND_KEYS.ATTACK_HEAVY);
          return;
        }
        atk.dashStep = 0;
        atk.setIndex += 1;
        if (atk.setIndex >= p.setsCount) {
          this._finishCurrentAttack();
          return;
        }
        atk.stage = 'pause';
        atk.timerMs = p.pauseBetweenSetsMs;
        return;
      }

      // Fase 3 (e prelúdio da Seção 2): vai -> volta -> 3º dash direto na posição do jogador -> espera 1s
      if (atk.dashStep === 0) {
        atk.dashStep = 1;
        atk.dashStartX = this.x;
        atk.dashStartY = this.y;
        atk.dashTargetX = atk.cornerSide === 'right' ? rightX : leftX;
        atk.dashTargetY = this.groundTopY;
        this.facing = atk.dashTargetX >= this.x ? 1 : -1;
        this.audio?.play?.(SOUND_KEYS.DASH ?? SOUND_KEYS.ATTACK_HEAVY);
        return;
      }
      if (atk.dashStep === 1) {
        atk.dashStep = 2;
        const pOrigin = player?.getCombatOrigin?.() ?? {
          x: this.getCenterX(),
          y: this.groundTopY - 110,
        };
        atk.dashStartX = this.x;
        atk.dashStartY = this.y;
        atk.dashTargetX = clamp(pOrigin.x, leftX, rightX);
        atk.dashTargetY = clamp(pOrigin.y + 24, this.getCeilingY() + 30, this.groundTopY);
        this.facing = atk.dashTargetX >= this.x ? 1 : -1;
        this.audio?.play?.(SOUND_KEYS.ATTACK_HEAVY);
        return;
      }

      // Terminou o 3º dash teleguiado
      atk.dashStep = 0;
      atk.setIndex += 1;
      if (p.isStoned && atk.setIndex >= p.setsCount) {
        // Seção 2 (Miguel Maconhado): sobe ao canto superior direito (100%) e inicia zigue-zague teto <-> chão
        atk.stage = 'climb_ceiling';
        atk.targetX = rightX;
        atk.targetY = this.getCeilingY();
        return;
      }
      if (!p.isStoned && atk.setIndex >= p.setsCount) {
        this._finishCurrentAttack();
        return;
      }
      atk.stage = 'pause';
      atk.timerMs = p.pauseBetweenSetsMs;
      return;
    }

    if (atk.stage === 'pause') {
      // Desce suavemente pro chão se terminou o 3º dash no ar
      if (this.y < this.groundTopY) {
        this._moveToward(this.x, this.groundTopY, 640, dt);
      }
      atk.timerMs -= dt;
      if (atk.timerMs <= 0) {
        const effectivePhase = p.isStoned ? 3 : p.phase;
        if (effectivePhase === 3) {
          // Reinicia indo até o canto na direção do jogador
          const pX = player?.getCombatOrigin?.().x ?? this.getCenterX();
          atk.cornerSide = pX >= this.x ? 'right' : 'left';
          atk.targetX = atk.cornerSide === 'right' ? rightX : leftX;
          atk.targetY = this.groundTopY;
          atk.stage = 'reposition';
        } else {
          atk.stage = 'telegraph';
          atk.timerMs = Math.round(p.telegraphMs * 0.65);
          atk.dashTargetX = atk.cornerSide === 'right' ? leftX : rightX;
          atk.dashTargetY = this.groundTopY;
          this.facing = atk.dashTargetX >= this.x ? 1 : -1;
        }
      }
      return;
    }

    // Seção 2 (Maconhado): subida ao teto direito (100%) + zigue-zague teto <-> chão
    if (atk.stage === 'climb_ceiling') {
      const arrived = this._moveToward(atk.targetX, atk.targetY, cfg.repositionSpeed * 1.15, dt);
      if (arrived) {
        atk.stonedWaypoints = this._buildStonedZigZagWaypoints(p.stonedDiveCount);
        atk.stonedWaypointIdx = 0;
        atk.stage = 'ceiling_telegraph';
        atk.timerMs = cfg.stonedCeilingTelegraphMs;
      }
      return;
    }

    if (atk.stage === 'ceiling_telegraph') {
      const nextWp = atk.stonedWaypoints[0];
      if (nextWp) {
        atk.telegraphLine = {
          x1: this.x,
          y1: this.y - 34,
          x2: nextWp.x,
          y2: nextWp.y - 34,
        };
      }
      atk.timerMs -= dt;
      if (atk.timerMs <= 0) {
        atk.stage = 'ceiling_dives';
        atk.dashStartX = this.x;
        atk.dashStartY = this.y;
        this.audio?.play?.(SOUND_KEYS.ATTACK_HEAVY);
      }
      return;
    }

    if (atk.stage === 'ceiling_dives') {
      const wp = atk.stonedWaypoints[atk.stonedWaypointIdx];
      if (!wp) {
        atk.stage = 'land_end';
        return;
      }
      atk.isMovingFast = true;
      this._emitDashAfterimage(dt, atk);
      atk.activeTrailSegment = {
        x1: atk.dashStartX,
        y1: atk.dashStartY,
        x2: this.x,
        y2: this.y,
      };
      this.facing = wp.x >= this.x ? 1 : -1;
      const arrived = this._moveToward(wp.x, wp.y, p.stonedDiveSpeed, dt);
      if (arrived) {
        atk.stonedWaypointIdx += 1;
        atk.dashStartX = this.x;
        atk.dashStartY = this.y;
        if (atk.stonedWaypointIdx >= atk.stonedWaypoints.length) {
          atk.stage = 'land_end';
        } else {
          this.audio?.play?.(SOUND_KEYS.DASH ?? SOUND_KEYS.ATTACK_LIGHT);
        }
      }
      return;
    }

    if (atk.stage === 'land_end') {
      const targetCornerX =
        Math.abs(this.x - leftX) <= Math.abs(this.x - rightX) ? leftX : rightX;
      const arrived = this._moveToward(targetCornerX, this.groundTopY, cfg.repositionSpeed, dt);
      if (arrived) {
        this._finishCurrentAttack();
      }
    }
  }

  /**
   * Constrói o percurso em zigue-zague horizontal teto <-> chão da Seção 2:
   * começa no canto superior direito (100%) e alterna mergulhos no chão e subidas ao teto
   * (ex.: 4 mergulhos -> 75% chão, 50% teto, 25% chão, 0% teto; 6 e 8 ampliam e invertem).
   */
  _buildStonedZigZagWaypoints(diveCount = 4) {
    const leftX = this.getLeftCornerX();
    const rightX = this.getRightCornerX();
    const span = rightX - leftX;
    const ceilY = this.getCeilingY();
    const floorY = this.groundTopY;
    const steps = Math.max(4, diveCount * 2);
    const waypoints = [];

    for (let i = 1; i <= steps; i += 1) {
      // Onda triangular periódica atravessando 100% -> 75% -> 50% -> 25% -> 0% -> 25% -> ...
      const wave = (i / 4) % 2;
      const normalized = wave <= 1 ? 1 - wave : wave - 1;
      const isFloor = i % 2 === 1;
      waypoints.push({
        x: Math.round(leftX + span * clamp(normalized, 0, 1)),
        y: isFloor ? floorY : ceilY,
      });
    }
    return waypoints;
  }

  _emitDashAfterimage(dt, atk) {
    atk.afterimageTimerMs = (atk.afterimageTimerMs ?? 0) - dt;
    if (atk.afterimageTimerMs <= 0) {
      atk.afterimageTimerMs = 32;
      this.dashAfterimages.push({
        x: this.x,
        y: this.y,
        lifeMs: 190,
        maxLifeMs: 190,
      });
    }
  }

  // =========================================================================
  // GOLPE 2 — BANANINHA (3 / 6 / 9 monstros-banana)
  // =========================================================================
  _updateBananinha(dt, atk, player) {
    const p = atk.params;

    // Atualiza bananas voando no ar
    for (let i = atk.flyingBananas.length - 1; i >= 0; i -= 1) {
      const b = atk.flyingBananas[i];
      b.elapsedMs += dt;
      const t = clamp(b.elapsedMs / b.durationMs, 0, 1);
      b.x = b.startX + (b.targetX - b.startX) * t;
      b.y = b.startY + (b.targetY - b.startY) * t - Math.sin(t * Math.PI) * p.arcHeight;

      if (t >= 1) {
        atk.flyingBananas.splice(i, 1);
        this.effects?.sparks?.(b.targetX, this.groundTopY - 10, 0xfacc15, 10, {
          speed: [80, 220],
          scale: 0.9,
        });
        this.onSpawnBananaEnemy?.({
          x: b.targetX,
          y: this.groundTopY - 40,
        });
      }
    }

    if (atk.stage === 'windup') {
      atk.timerMs -= dt;
      if (atk.timerMs <= 0) {
        atk.stage = 'throwing';
      }
      return;
    }

    if (atk.stage === 'throwing') {
      atk.throwCooldownMs -= dt;
      if (atk.remainingThrows > 0 && atk.throwCooldownMs <= 0) {
        atk.remainingThrows -= 1;
        atk.throwCooldownMs = p.throwIntervalMs;
        const targetX = this._pickBananaLandingX(player);
        atk.flyingBananas.push({
          startX: this.x,
          startY: this.y - 44,
          targetX,
          targetY: this.groundTopY - 6,
          x: this.x,
          y: this.y - 44,
          elapsedMs: 0,
          durationMs: p.flightDurationMs,
        });
        this.audio?.play?.(SOUND_KEYS.ATTACK_LIGHT);
      }

      if (atk.remainingThrows <= 0 && atk.flyingBananas.length === 0) {
        atk.stage = 'recovery';
        atk.timerMs = p.recoveryMs;
      }
      return;
    }

    if (atk.stage === 'recovery') {
      atk.timerMs -= dt;
      if (atk.timerMs <= 0) {
        this._finishCurrentAttack();
      }
    }
  }

  _pickBananaLandingX(player) {
    const minX = this.getLeftCornerX() + 24;
    const maxX = this.getRightCornerX() - 24;
    const pX = player?.getCombatOrigin?.().x ?? this.getCenterX();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = minX + Math.random() * (maxX - minX);
      if (Math.abs(candidate - pX) >= 84) {
        return Math.round(candidate);
      }
    }
    return Math.round(minX + Math.random() * (maxX - minX));
  }

  // =========================================================================
  // GOLPE 3 — QUEBRAR O VIDRO (Exclusivo Seção 2: 6 / 8 / 12 disparos sequenciais)
  // =========================================================================
  _updateQuebrarVidro(dt, atk, player) {
    const p = atk.params;
    const cfg = MIGUEL_CONFIG.ATTACKS.quebrar_vidro;

    if (atk.stage === 'move_center') {
      const arrived = this._moveToward(atk.targetX, atk.targetY, cfg.moveToCenterSpeed, dt);
      if (arrived) {
        atk.stage = 'windup';
        atk.timerMs = p.windupMs;
      }
      return;
    }

    if (atk.stage === 'windup') {
      atk.timerMs -= dt;
      if (atk.timerMs <= 0) {
        atk.stage = 'firing';
        atk.shotPhase = 'telegraph';
        atk.timerMs = p.shotTelegraphMs;
        atk.nextShotTelegraph = this._computeNextGlassShot(atk, player);
      }
      return;
    }

    if (atk.stage === 'firing') {
      atk.timerMs -= dt;
      if (atk.shotPhase === 'telegraph') {
        if (atk.timerMs <= 0) {
          this._fireGlassShardBurst(atk.nextShotTelegraph, p);
          atk.nextShotTelegraph = null;
          atk.shotsFired += 1;
          if (atk.shotsFired >= p.count) {
            atk.stage = 'return_floor';
            return;
          }
          atk.shotPhase = 'cooldown';
          atk.timerMs = Math.max(40, p.shotIntervalMs - p.shotTelegraphMs);
        }
        return;
      }

      if (atk.shotPhase === 'cooldown' && atk.timerMs <= 0) {
        atk.shotPhase = 'telegraph';
        atk.timerMs = p.shotTelegraphMs;
        atk.nextShotTelegraph = this._computeNextGlassShot(atk, player);
      }
      return;
    }

    if (atk.stage === 'return_floor') {
      const arrived = this._moveToward(this.x, this.groundTopY, cfg.moveToCenterSpeed, dt);
      if (arrived) {
        this._finishCurrentAttack();
      }
    }
  }

  _computeNextGlassShot(atk, player) {
    const originX = this.x;
    const originY = this.y - 36;
    const total = Math.max(1, atk.params.count);
    const idx = atk.shotsFired;

    // Alterna entre mira direcionada ao jogador e varredura angular em leque
    let angle;
    if (idx % 3 === 0 && player?.getCombatOrigin) {
      const pOrigin = player.getCombatOrigin();
      angle = Math.atan2(pOrigin.y - originY, pOrigin.x - originX);
    } else {
      const ratio = (idx % total) / Math.max(1, total - 1);
      // Cobre do canto inferior-esquerdo ao inferior-direito em sequência alternada
      const flipped = idx % 2 === 0 ? ratio : 1 - ratio;
      angle = Math.PI * (0.12 + flipped * 0.76);
    }

    return { originX, originY, angle };
  }

  _fireGlassShardBurst(shot, params) {
    if (!shot) return;
    const spreadRad = 0.14;
    const angles = [shot.angle - spreadRad / 2, shot.angle + spreadRad / 2];
    this.audio?.play?.(SOUND_KEYS.ATTACK_LIGHT);
    this.effects?.sparks?.(shot.originX, shot.originY, 0xbae6fd, 6, {
      speed: [90, 210],
      scale: 0.75,
    });

    for (const angle of angles) {
      const vx = Math.cos(angle) * params.shardSpeed;
      const vy = Math.sin(angle) * params.shardSpeed;
      const proj = new EnemyProjectile(this.scene, {
        ownerId: this.id,
        x: shot.originX,
        y: shot.originY,
        vx,
        vy,
        speed: params.shardSpeed,
        radius: params.shardRadius,
        damage: params.shardDamage,
        knockback: params.shardKnockback,
        maxRange: params.shardMaxRange,
        lifetimeMs: params.shardLifetimeMs,
        color: 0xbae6fd,
        attack: {
          id: 'miguel_glass_shard',
          name: 'Caco de Vidro',
          isRanged: true,
          isCombo: false,
        },
      });
      this.onSpawnProjectile?.(proj);
    }
  }

  // =========================================================================
  // GOLPE 4 — UM GOSTO MEIO ROXO (Exclusivo Seção 2: 5 / 10 / 20 varreduras)
  // =========================================================================
  _updateGostoRoxo(dt, atk, player, hostileTargets) {
    const p = atk.params;
    const cfg = MIGUEL_CONFIG.ATTACKS.gosto_roxo;
    const leftX = this.arenaLeft + 18;
    const rightX = this.arenaLeft + this.arenaWidth - 18;

    if (atk.stage === 'move_center') {
      const arrived = this._moveToward(atk.targetX, atk.targetY, cfg.moveToCenterSpeed, dt);
      if (arrived) {
        atk.stage = 'windup';
        atk.timerMs = p.windupMs;
        atk.previewTip = {
          x: atk.startsLeft ? leftX : rightX,
          y: this.groundTopY - 8,
        };
        this.facing = atk.startsLeft ? -1 : 1;
      }
      return;
    }

    if (atk.stage === 'windup') {
      atk.timerMs -= dt;
      if (atk.timerMs <= 0) {
        atk.stage = 'spraying';
        atk.passIndex = 0;
        atk.passProgress = 0;
        atk.previewTip = null;
        this.audio?.play?.(SOUND_KEYS.ATTACK_HEAVY);
      }
      return;
    }

    if (atk.stage === 'spraying') {
      atk.passProgress += dt / p.passDurationMs;
      while (atk.passProgress >= 1) {
        atk.passProgress -= 1;
        atk.passIndex += 1;
        atk.currentGoingRight = !atk.currentGoingRight;
        if (atk.passIndex >= p.passes) {
          atk.beam = null;
          atk.stage = 'return_floor';
          return;
        }
      }

      const t = clamp(atk.passProgress, 0, 1);
      const startX = atk.currentGoingRight ? leftX : rightX;
      const endX = atk.currentGoingRight ? rightX : leftX;
      const tipX = startX + (endX - startX) * t;
      // Sobe levemente nos extremos (da horizontal para a vertical) mantendo pulo duplo seguro no canto
      const edgeProximity = Math.abs(t - 0.5) * 2;
      const edgeLift =
        edgeProximity > 0.85
          ? ((edgeProximity - 0.85) / 0.15) * (this.groundTopY * 0.14)
          : 0;
      const tipY = this.groundTopY - 6 - edgeLift;

      this.facing = tipX >= this.x ? 1 : -1;
      atk.beam = {
        x1: this.x + this.facing * 14,
        y1: this.y - 36,
        x2: tipX,
        y2: tipY,
      };

      if (this.sprayHitCooldownMs <= 0) {
        this._checkSprayBeamDamage(atk.beam, p, player, hostileTargets);
      }
      return;
    }

    if (atk.stage === 'return_floor') {
      atk.beam = null;
      const arrived = this._moveToward(this.x, this.groundTopY, cfg.moveToCenterSpeed, dt);
      if (arrived) {
        this._finishCurrentAttack();
      }
    }
  }

  _checkSprayBeamDamage(beam, params, player, hostileTargets) {
    const targets =
      hostileTargets?.length > 0 ? hostileTargets : player ? [player] : [];
    const hitRadius = params.beamWidth * 0.48 + 12;

    for (const target of targets) {
      if (!target || target.destroyed || target.isDead?.() || target.isInvulnerable?.()) {
        continue;
      }
      const origin = target.getCombatOrigin?.();
      if (!origin) continue;
      const dist = pointToSegmentDistance(
        origin.x,
        origin.y,
        beam.x1,
        beam.y1,
        beam.x2,
        beam.y2
      );
      if (dist <= hitRadius) {
        const dir = origin.x >= this.x ? 1 : -1;
        this._applyHitToTarget(target, {
          damage: params.damage,
          knockback: params.knockback,
          direction: dir,
          attack: { id: 'miguel_gosto_roxo', name: 'Um Gosto Meio Roxo', isCombo: false },
        });
        this.sprayHitCooldownMs = params.hitCooldownMs;
        break;
      }
    }
  }

  // =========================================================================
  // Helpers internos
  // =========================================================================
  _moveToward(targetX, targetY, speedPxPerSec, dtMs) {
    const dx = targetX - this.x;
    const dy = targetY - this.y;
    const dist = Math.hypot(dx, dy);
    const step = (speedPxPerSec * dtMs) / 1000;
    if (dist <= step || dist < 1) {
      this.x = targetX;
      this.y = targetY;
      return true;
    }
    this.x += (dx / dist) * step;
    this.y += (dy / dist) * step;
    return false;
  }

  _getTargetBounds(target) {
    if (typeof target.getHurtbox === 'function') {
      const hb = target.getHurtbox();
      if (hb) return hb;
    }
    if (target.body) {
      return {
        x: target.body.x,
        y: target.body.y,
        width: target.body.width,
        height: target.body.height,
      };
    }
    return null;
  }

  _boxesOverlap(a, b) {
    return (
      a.x < b.x + b.width &&
      a.x + a.width > b.x &&
      a.y < b.y + b.height &&
      a.y + a.height > b.y
    );
  }

  _applyHitToTarget(target, hitInfo) {
    if (typeof target.onHit === 'function') {
      target.onHit(hitInfo);
    } else if (typeof target.takeDamage === 'function') {
      target.takeDamage(hitInfo.damage, hitInfo);
    }
  }

  _spawnFloatingText(x, y, text, color = '#f8fafc', fontSize = '16px') {
    spawnFloatingText(this.scene, x, y, text, { color, fontSize });
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.activeAttack = null;
    this._destroyAmice();
    this.visual?.destroy?.();
    this.attackVisual?.destroy?.();
    this.statusText?.destroy?.();
    this.visual = null;
    this.attackVisual = null;
    this.statusText = null;
  }
}
