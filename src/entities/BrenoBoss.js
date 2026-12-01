import { SOUND_KEYS } from '../audio/SoundBank.js';
import { ComboSystem } from '../combat/ComboSystem.js';
import { Hitbox } from '../combat/Hitbox.js';
import { BRENO_CONFIG } from '../constants/boss.js';
import { COMBAT } from '../constants/combat.js';
import { COMBOS } from '../data/attacks.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { BrenoState } from './BrenoState.js';
import { EnemyProjectile } from './EnemyProjectile.js';

/**
 * Boss 1 — Breno (monstro colossal estilo Momodora ocupando a tela toda no fundo — apenas o busto,
 * com metade do corpo abaixo da borda inferior da tela).
 * - Invulnerável enquanto estiver no fundo (`depth: -8`, atrás do chão/plataformas em `-5`).
 * - Bater no Chão e Roubar 20 Reais usam círculo visível no chão com trava de +0.55s/+0.6s antes do golpe.
 * - Tanto Roubar 20 Reais quanto Bater no Chão acertando a Namorada disparam EXPOSED NO FACEBOOK -> 5s vulnerável.
 * - Ao ser agarrado, o jogador completa 3 COMBOS (1/3 cada, via ComboSystem oficial) para escapar.
 * - Fetinho dispara 5 projéteis rápidos e não-teleguiados em linha uniforme cobrindo 100% da tela com explosão.
 * - Cheirar Pó ativa 10s de filtro vermelho, tremor contínuo e spam sem cooldown de Bater no Chão e Fetinho.
 */
export class BrenoBoss {
  constructor(
    scene,
    {
      arenaLeft = 0,
      arenaWidth = 960,
      groundTopY = 480,
      bossData,
      girlfriend = null,
      id = 'boss_1_breno',
      initialDelayMs = null,
      effects = null,
      audio = null,
      onSpawnProjectile = null,
      onProjectileExplode = null,
      onPlayerGrabbed = null,
      onCheirarPoChanged = null,
      onExposed = null,
      onDefeated = null,
      onBanner = null,
    } = {}
  ) {
    this.scene = scene;
    this.state = new BrenoState(bossData, { id, initialDelayMs });
    this.id = this.state.id;

    this.arenaLeft = arenaLeft;
    this.arenaWidth = arenaWidth;
    this.groundTopY = groundTopY;
    this.bgX = arenaLeft + arenaWidth / 2;
    this.faceY = Math.max(150, groundTopY - 290);
    this.fallenX = this.bgX;

    this.girlfriend = girlfriend;
    this.effects = effects;
    this.audio = audio;
    this.onSpawnProjectile = onSpawnProjectile;
    this.onProjectileExplode = onProjectileExplode;
    this.onPlayerGrabbed = onPlayerGrabbed;
    this.onCheirarPoChanged = onCheirarPoChanged;
    this.onExposed = onExposed;
    this.onDefeated = onDefeated;
    this.onBanner = onBanner;

    this.facing = -1;
    this.animTimeMs = 0;
    this.flashTimerMs = 0;
    this.destroyed = false;
    this._eyeLookX = 0;

    // Alvos travados no chão para Bater no Chão e Roubar 20 Reais (círculo visível)
    this.slamTargetX = this.bgX;
    this.slamImpactFlashMs = 0;

    this.stealTargetX = this.bgX;
    this.stealHoldX = this.bgX;
    this.stealHoldY = groundTopY - 125;

    // Linha uniforme de 5 Fetinhos (100% da tela, sem perseguição)
    this.fetinhoSlots = [];
    this._fetinhoReverseSweep = false;
    this._fetinhoWaveIndex = 0;

    // Escape do agarrão reutilizando o ComboSystem oficial (1/3 por combo)
    this.grabComboSystem = new ComboSystem(COMBOS, COMBAT.COMBO_WINDOW_MS);
    this._heldPlayer = null;
    this._grabShakeMs = 0;

    // Camada do busto colossal no fundo (depth -8: atrás do chão em -5, à frente do backdrop em -14)
    this.visual = scene?.add?.graphics?.() ?? null;
    this.visual?.setDepth?.(-8);

    // Camada de telegraphs/círculos/mãos/barra de combos na arena
    this.attackVisual = scene?.add?.graphics?.() ?? null;
    this.attackVisual?.setDepth?.(44);

    // Prompt minimalista de COMBOS durante o agarrão
    this.grabTitleText = scene?.add
      ?.text?.(this.bgX, groundTopY - 210, '', {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#090d16',
        strokeThickness: 6,
      })
      ?.setOrigin?.(0.5)
      ?.setDepth?.(67)
      ?.setVisible?.(false) ?? null;

    // Rótulo curto no círculo de telegraph no chão
    this.targetLabelText = scene?.add
      ?.text?.(this.bgX, groundTopY - 26, '', {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#090d16',
        strokeThickness: 4,
      })
      ?.setOrigin?.(0.5)
      ?.setDepth?.(46)
      ?.setVisible?.(false) ?? null;

    this._redrawVisual();
  }

  get stats() {
    return this.state.stats;
  }

  isDead() {
    return this.state.isDead();
  }

  isVulnerable() {
    return this.state.isVulnerable();
  }

  isInvulnerable() {
    return this.state.isInvulnerable();
  }

  getCombatOrigin() {
    if (this.state.isVulnerable()) {
      return {
        x: this.fallenX,
        y: this.groundTopY - this.state.bodyHeight / 2,
      };
    }
    return { x: this.bgX, y: this.faceY };
  }

  /**
   * Enquanto estiver no fundo, retorna `null` (invulnerável).
   * Quando cai de cabeça na arena (5s), expõe hurtbox ampla na altura do chão.
   */
  getHurtbox() {
    if (!this.state.isVulnerable()) {
      return null;
    }
    const w = this.state.bodyWidth;
    const h = this.state.bodyHeight;
    return {
      x: this.fallenX - w / 2,
      y: this.groundTopY - h,
      width: w,
      height: h,
    };
  }

  setArenaBounds(arenaLeft, arenaWidth, groundTopY = this.groundTopY) {
    this.arenaLeft = arenaLeft;
    this.arenaWidth = arenaWidth;
    this.groundTopY = groundTopY;
    this.bgX = arenaLeft + arenaWidth / 2;
    this.faceY = Math.max(150, groundTopY - 290);
    if (!this.state.isVulnerable()) {
      this.fallenX = this.bgX;
    }
  }

  /**
   * Gera os 5 pontos X uniformes cobrindo 100% da largura da tela (sem perseguição ao jogador).
   */
  computeFetinhoSlots() {
    const cfg = BRENO_CONFIG.ATTACKS.fetinho;
    const count = cfg.count;
    const span = this.arenaWidth * (cfg.screenSpanRatio ?? 1.0);
    const startLeft = this.arenaLeft + (this.arenaWidth - span) / 2;
    const slotWidth = span / count;

    // Nas rajadas extras (3x / 5x), desloca levemente rajadas pares para evitar ponto morto fixo
    const shiftPx =
      this._fetinhoWaveIndex > 0 && this._fetinhoWaveIndex % 2 === 1
        ? (cfg.waveShiftPx ?? 48) * (this._fetinhoReverseSweep ? -1 : 1)
        : 0;

    const slots = [];
    for (let i = 0; i < count; i += 1) {
      const rawX = startLeft + slotWidth * (i + 0.5) + shiftPx;
      const clampedX = Math.max(
        this.arenaLeft + 24,
        Math.min(this.arenaLeft + this.arenaWidth - 24, rawX)
      );
      slots.push(Math.round(clampedX));
    }
    if (this._fetinhoReverseSweep) {
      slots.reverse();
    }
    return slots;
  }

  onHit(hitInfo) {
    if (!hitInfo || this.isDead() || !this.state.isVulnerable()) {
      return false;
    }

    const { applied, ignored, dead } = this.state.applyDamage(hitInfo.damage);
    if (ignored || applied <= 0) {
      return false;
    }

    this.flashTimerMs = BRENO_CONFIG.HURT_FLASH_MS;
    const origin = this.getCombatOrigin();
    this._spawnFloatingText(
      origin.x + (Math.random() - 0.5) * 64,
      origin.y - 54,
      `-${applied}`,
      hitInfo.attack?.isCombo ? '#facc15' : '#f8fafc',
      hitInfo.attack?.isCombo ? '22px' : '16px'
    );

    if (dead && !this.state.defeatedHandled) {
      this.state.defeatedHandled = true;
      this._releaseGrabbedPlayer();
      this.onCheirarPoChanged?.(false);
      this.onDefeated?.(this, hitInfo);
    }

    this._redrawVisual();
    return true;
  }

  startAttack(attackKey, player = null) {
    if (!this.state.startAttack(attackKey)) {
      return false;
    }

    const playerOrigin = player?.getCombatOrigin?.() ?? {
      x: this.bgX,
      y: this.groundTopY - 36,
    };

    if (attackKey === BRENO_CONFIG.ATTACK_KEYS.GROUND_SLAM) {
      this.slamTargetX = this._clampArenaX(playerOrigin.x);
    } else if (attackKey === BRENO_CONFIG.ATTACK_KEYS.STEAL_20_REAIS) {
      this.stealTargetX = this._clampArenaX(playerOrigin.x);
    } else if (attackKey === BRENO_CONFIG.ATTACK_KEYS.FETINHO) {
      this._fetinhoWaveIndex = 0;
      this._fetinhoReverseSweep = !this._fetinhoReverseSweep;
      this.fetinhoSlots = this.computeFetinhoSlots();
    } else if (attackKey === BRENO_CONFIG.ATTACK_KEYS.CHEIRAR_PO) {
      this.scene?.cameras?.main?.shake?.(420, 0.01);
      this.onBanner?.('BRENO VAI CHEIRAR PÓ!', '#f87171');
    }

    this._redrawVisual();
    this._redrawAttackVisual();
    return true;
  }

  /**
   * Recebe comandos Z/X/C enquanto o jogador está agarrado e usa o `ComboSystem` oficial.
   * Cada COMBO completo libera 1/3 do agarrão (3 combos para escapar).
   */
  registerGrabInput(attackType, timeMs = this.animTimeMs) {
    if (!this.state.isGrabbingPlayer() || !attackType) {
      return {
        isCombo: false,
        escaped: false,
        combosCompleted: this.state.grabState.combosCompleted,
        combosRequired: this.state.grabState.combosRequired,
        sequence: this.grabComboSystem.getCurrentSequence(),
      };
    }

    const characterId = this._heldPlayer?.state?.characterId ?? null;
    this.grabComboSystem.setCharacterId(characterId);
    const attack = this.grabComboSystem.registerCommand(attackType, timeMs, {
      characterId,
    });

    if (attack?.isCombo) {
      const progress = this.state.registerGrabCombo(attack.name);
      this._grabShakeMs = 220;
      this.audio?.play?.(SOUND_KEYS.COMBO_HIT);
      this.effects?.sparks?.(this.stealHoldX, this.stealHoldY, 0xfacc15, 16);
      this.effects?.ring?.(this.stealHoldX, this.stealHoldY, 0xfacc15, {
        radius: 68,
        width: 4,
      });

      if (progress.escaped) {
        this._releaseGrabbedPlayer({ grantEscapeInvuln: true });
        this._spawnFloatingText(
          this.stealHoldX,
          this.stealHoldY - 58,
          'ESCAPOU! (3/3)',
          '#4ade80',
          '22px'
        );
      } else {
        this._spawnFloatingText(
          this.stealHoldX,
          this.stealHoldY - 58,
          `COMBO! ${progress.combosCompleted}/${progress.combosRequired}`,
          '#facc15',
          '20px'
        );
      }

      return {
        isCombo: true,
        comboName: attack.name,
        ...progress,
        sequence: this.grabComboSystem.getCurrentSequence(),
      };
    }

    return {
      isCombo: false,
      escaped: false,
      combosCompleted: this.state.grabState.combosCompleted,
      combosRequired: this.state.grabState.combosRequired,
      sequence: this.grabComboSystem.getCurrentSequence(),
    };
  }

  _releaseGrabbedPlayer({ grantEscapeInvuln = false } = {}) {
    if (this._heldPlayer) {
      this._heldPlayer.setGrabbed?.(false, null, {
        invulnerabilityMs: grantEscapeInvuln ? 850 : 0,
      });
      this._heldPlayer = null;
    }
    this.grabComboSystem.reset();
    this.grabTitleText?.setVisible?.(false);
  }

  _clampArenaX(x) {
    const margin = BRENO_CONFIG.ARENA_MARGIN_X;
    const minX = this.arenaLeft + margin;
    const maxX = this.arenaLeft + this.arenaWidth - margin;
    return Math.max(minX, Math.min(maxX, x));
  }

  /**
   * Retorna 1 alvo normalmente, ou 2 alvos (duas mãos) quando Breno está em <= 25% de vida.
   */
  _getDualTargetXs(primaryX, offset = 240) {
    if (!this.state.isDesperationPhase()) {
      return [primaryX];
    }
    const center = this.arenaLeft + this.arenaWidth / 2;
    const secondaryRaw = primaryX <= center ? primaryX + offset : primaryX - offset;
    const secondaryX = this._clampArenaX(secondaryRaw);
    return [primaryX, secondaryX];
  }

  _handleGroundSlamImpact(player) {
    const cfg = BRENO_CONFIG.ATTACKS.ground_slam;
    const targetXs = this._getDualTargetXs(
      this.slamTargetX,
      cfg.dualHandOffset ?? 250
    );
    this.slamImpactFlashMs = 780;
    this.scene?.cameras?.main?.shake?.(950, 0.028);
    this.audio?.play?.(SOUND_KEYS.ATTACK_HEAVY);

    const handBoxes = [];
    for (const tx of targetXs) {
      this.effects?.shockwave?.(tx, this.groundTopY - 10, {
        maxRadius: 460,
        waveWidth: 32,
        durationMs: 460,
      });
      this.effects?.ring?.(tx, this.groundTopY - 8, 0xf97316, {
        radius: cfg.circleRadius * 1.6,
        width: 6,
      });
      this.effects?.sparks?.(tx, this.groundTopY - 10, 0xf97316, 30, {
        speed: [180, 440],
        scale: 1.3,
      });
      handBoxes.push({
        x: tx - cfg.handWidth / 2,
        y: this.groundTopY - cfg.handHeight,
        width: cfg.handWidth,
        height: cfg.handHeight,
      });
    }

    // Verifica dano direto e terremoto no jogador (pular ou dar dash desvia do terremoto)
    if (player && !player.isDead?.()) {
      const playerBox = player.getHurtbox?.();
      const directHit = handBoxes.some((hb) => Hitbox.intersects(hb, playerBox));
      const pOrigin = player.getCombatOrigin?.() ?? {
        x: this.slamTargetX,
        y: this.groundTopY,
      };
      const dir = pOrigin.x >= this.slamTargetX ? 1 : -1;
      const wasInvulnerable = Boolean(player.isInvulnerable?.());

      if (directHit && !wasInvulnerable) {
        player.onHit?.({
          damage: cfg.directDamage,
          knockback: cfg.knockback,
          direction: dir,
          attack: { id: cfg.id, name: cfg.name, isCombo: false },
        });
      }

      const grounded = Boolean(player.isGrounded?.());
      const dashing = Boolean(player.isDashing?.());
      if (grounded && !dashing && !wasInvulnerable) {
        if (!directHit) {
          player.onHit?.({
            damage: cfg.quakeDamage,
            knockback: 10,
            direction: dir,
            attack: {
              id: `${cfg.id}_quake`,
              name: 'Terremoto do Breno',
              isCombo: false,
            },
          });
        }
        player.applyKnockdown?.(cfg.knockdownDurationMs);
      }
    }

    // Se qualquer uma das mãos esmagar a Namorada do Breno, ela dispara EXPOSED NO FACEBOOK!
    if (
      this.girlfriend &&
      handBoxes.some((hb) => Hitbox.intersects(hb, this.girlfriend.getGrabBox?.()))
    ) {
      this._triggerGirlfriendExposed({ reason: 'ground_slam' });
    }
  }

  _handleStealImpact(player) {
    const cfg = BRENO_CONFIG.ATTACKS.steal_20_reais;
    const targetXs = this._getDualTargetXs(
      this.stealTargetX,
      cfg.dualHandOffset ?? 230
    );
    this.scene?.cameras?.main?.shake?.(220, 0.008);
    this.audio?.play?.(SOUND_KEYS.ATTACK_HEAVY);

    const grabBoxes = targetXs.map((tx) => {
      this.effects?.ring?.(tx, this.groundTopY - 12, 0x22c55e, {
        radius: cfg.circleRadius * 1.2,
        width: 4,
      });
      return {
        tx,
        box: {
          x: tx - cfg.handWidth / 2,
          y: this.groundTopY - cfg.handHeight,
          width: cfg.handWidth,
          height: cfg.handHeight,
        },
      };
    });

    const playerCanBeGrabbed =
      player &&
      !player.isDead?.() &&
      !player.isInvulnerable?.() &&
      !player.isDashing?.();
    const playerHitEntry = playerCanBeGrabbed
      ? grabBoxes.find((g) => Hitbox.intersects(g.box, player.getHurtbox?.()))
      : null;
    const hitGirlfriend =
      this.girlfriend &&
      grabBoxes.some((g) => Hitbox.intersects(g.box, this.girlfriend.getGrabBox?.()));

    // Se o jogador desviou durante a trava perto da Namorada, Breno agarra ela por engano!
    if (hitGirlfriend && !playerHitEntry) {
      this._triggerGirlfriendExposed({ reason: 'steal_20_reais' });
      return;
    }

    if (playerHitEntry) {
      this.state.startGrabPlayer();
      this.grabComboSystem.reset();
      this._heldPlayer = player;
      this.stealHoldX = playerHitEntry.tx;
      this.stealHoldY = this.groundTopY - 125;
      this.onPlayerGrabbed?.(player);
      player.setGrabbed?.(true, { x: this.stealHoldX, y: this.stealHoldY });
    }
  }

  _spawnFetinhoProjectile(slotIndex = 0) {
    const cfg = BRENO_CONFIG.ATTACKS.fetinho;
    if (!this.fetinhoSlots.length) {
      this.fetinhoSlots = this.computeFetinhoSlots();
    }
    const targetX =
      this.fetinhoSlots[slotIndex % this.fetinhoSlots.length] ?? this.bgX;
    // Trajetória reta fixa de cima até o ponto alvo na linha uniforme (não segue o jogador!)
    const startX = targetX;
    const startY = 18;
    const speed = this.state.isDesperationPhase()
      ? (cfg.desperationSpeed ?? cfg.speed)
      : this.state.isCheirarPoActive()
        ? (cfg.rageSpeed ?? cfg.speed)
        : cfg.speed;
    const vx = 0;
    const vy = speed;

    const projectile = new EnemyProjectile(this.scene, {
      ownerId: this.id,
      x: startX,
      y: startY,
      direction: 1,
      vx,
      vy,
      speed,
      radius: cfg.radius,
      damage: cfg.damage,
      knockback: cfg.knockback,
      maxRange: cfg.maxRange,
      lifetimeMs: cfg.lifetimeMs,
      color: 0xf472b6,
      explosive: true,
      explosionRadius: cfg.explosionRadius,
      onExplode: (info) => {
        this.effects?.sparks?.(info.x, info.y, 0xf472b6, 16, {
          speed: [140, 360],
          scale: 1.15,
        });
        this.effects?.ring?.(info.x, info.y, 0xfef08a, {
          radius: info.radius,
          width: 4,
          durationMs: 260,
        });
        this.scene?.cameras?.main?.shake?.(140, 0.005);
        this.audio?.play?.(SOUND_KEYS.ATTACK_HEAVY);
        this.onProjectileExplode?.(info);
      },
      attack: {
        id: cfg.id,
        name: cfg.name,
        isRanged: true,
        isCombo: false,
      },
    });

    this.onSpawnProjectile?.(projectile);
    return projectile;
  }

  _triggerGirlfriendExposed({ reason = 'steal_20_reais' } = {}) {
    this.state.triggerExposed({ reason });
    this.girlfriend?.startExposedDialogue?.(this.bgX, this.faceY, { reason });
    this.scene?.cameras?.main?.shake?.(260, 0.009);
    this.onExposed?.(this, { reason });
  }

  stopCombat() {
    this._releaseGrabbedPlayer();
    this.targetLabelText?.setVisible?.(false);
    this.onCheirarPoChanged?.(false);
  }

  update(deltaMs, aiAttackKey, player) {
    if (this.destroyed || this.isDead()) return [];
    this.animTimeMs += deltaMs;

    if (this.flashTimerMs > 0) {
      this.flashTimerMs = Math.max(0, this.flashTimerMs - deltaMs);
    }
    if (this.slamImpactFlashMs > 0) {
      this.slamImpactFlashMs = Math.max(0, this.slamImpactFlashMs - deltaMs);
    }
    if (this._grabShakeMs > 0) {
      this._grabShakeMs = Math.max(0, this._grabShakeMs - deltaMs);
    }

    if (player?.isDead?.()) {
      this.stopCombat();
      return [];
    }

    const pOrigin = player?.getCombatOrigin?.() ?? null;
    if (pOrigin) {
      const normalized = Math.max(
        -1,
        Math.min(1, (pOrigin.x - this.bgX) / (this.arenaWidth * 0.5))
      );
      this._eyeLookX = normalized;
    }

    // Inicia próximo ataque decidido pela IA quando livre no fundo
    if (aiAttackKey && this.state.canChooseNextAttack()) {
      this.startAttack(aiAttackKey, player);
    }

    const S = BRENO_CONFIG.STATES;
    const KEYS = BRENO_CONFIG.ATTACK_KEYS;

    // Durante TELEGRAPH (fase de mira), o círculo acompanha o jogador.
    // Ao entrar em TELEGRAPH_LOCK (+0.55s / +0.6s), o círculo TRAVA parado no lugar!
    if (this.state.behaviorState === S.TELEGRAPH && pOrigin) {
      if (this.state.activeAttackKey === KEYS.GROUND_SLAM) {
        this.slamTargetX = this._clampArenaX(pOrigin.x);
      } else if (this.state.activeAttackKey === KEYS.STEAL_20_REAIS) {
        this.stealTargetX = this._clampArenaX(pOrigin.x);
      }
    }

    const events = this.state.step(deltaMs);

    for (const ev of events) {
      if (ev.type === 'telegraph_locked') {
        this.effects?.anticipation?.(
          {
            x:
              ev.attackKey === KEYS.GROUND_SLAM
                ? this.slamTargetX
                : this.stealTargetX,
            y: this.groundTopY - 12,
          },
          ev.attackKey === KEYS.GROUND_SLAM ? 0xef4444 : 0x4ade80
        );
      } else if (ev.type === 'ground_slam_impact') {
        this._handleGroundSlamImpact(player);
      } else if (ev.type === 'steal_impact') {
        this._handleStealImpact(player);
      } else if (ev.type === 'spawn_fetinho') {
        this._spawnFetinhoProjectile(ev.index);
      } else if (ev.type === 'fetinho_next_wave') {
        this._fetinhoWaveIndex += 1;
        this._fetinhoReverseSweep = !this._fetinhoReverseSweep;
        this.fetinhoSlots = this.computeFetinhoSlots();
      } else if (ev.type === 'grab_damage_tick') {
        if (this._heldPlayer && !this._heldPlayer.isDead?.()) {
          this._heldPlayer.onHit?.({
            damage: ev.damage,
            knockback: 0,
            direction: 0,
            bypassInvulnerability: true,
            attack: {
              id: 'breno_steal_tick',
              name: 'Roubar 20 Reais',
              isCombo: false,
            },
          });
          this._spawnFloatingText(
            this.stealHoldX,
            this.stealHoldY - 46,
            ev.text,
            '#4ade80',
            '20px'
          );
        }
      } else if (ev.type === 'cheirar_po_started') {
        this.onCheirarPoChanged?.(true);
        this.scene?.cameras?.main?.shake?.(680, 0.018);
        this.audio?.play?.(SOUND_KEYS.BOSS_SPAWN);
        this.onBanner?.('BRENO CHEIROU PÓ! FÚRIA CONSTANTE!', '#ef4444');
      } else if (ev.type === 'exposed_sonic_blast') {
        this.girlfriend?.triggerSonicExplosionOnBreno?.(this.bgX, this.faceY);
        this.scene?.cameras?.main?.shake?.(1100, 0.024);
        this.effects?.shockwave?.(this.bgX, this.faceY, {
          maxRadius: 520,
          waveWidth: 36,
          durationMs: 520,
        });
        this.effects?.sparks?.(this.bgX, this.faceY, 0x60a5fa, 32, {
          speed: [200, 520],
          scale: 1.4,
        });
        this.audio?.play?.(SOUND_KEYS.ABILITY_ACTIVATE);
        this.onBanner?.('EXPOSED NO FACEBOOK! BATE NO BRENO!', '#60a5fa');
      } else if (ev.type === 'enter_vulnerable') {
        this.fallenX = this.bgX;
        this.visual?.setDepth?.(18);
        this.scene?.cameras?.main?.shake?.(380, 0.014);
        this.effects?.sparks?.(this.fallenX, this.groundTopY - 24, 0xfacc15, 24);
      } else if (ev.type === 'enter_rising') {
        this.visual?.setDepth?.(-8);
      } else if (ev.type === 'returned_to_bg') {
        this.visual?.setDepth?.(-8);
        this.girlfriend?.repositionRandomly?.(
          this.arenaLeft + BRENO_CONFIG.ARENA_MARGIN_X,
          this.arenaLeft + this.arenaWidth - BRENO_CONFIG.ARENA_MARGIN_X
        );
      }
    }

    // Mantém o jogador suspenso no punho gigante durante GRABBING_PLAYER + UI destacada de COMBOS
    if (this.state.isGrabbingPlayer() && this._heldPlayer) {
      const shakeOffset =
        this._grabShakeMs > 0 ? Math.sin(this.animTimeMs * 0.09) * 10 : 0;
      const holdX = this.stealHoldX + shakeOffset;
      const holdY = this.stealHoldY + Math.sin(this.animTimeMs * 0.008) * 5;
      this._heldPlayer.setGrabbed?.(true, { x: holdX, y: holdY });

      const { combosCompleted, combosRequired } = this.state.grabState;
      const stepColors = ['#facc15', '#fb923c', '#4ade80'];
      const highlightColor =
        stepColors[Math.min(combosCompleted, stepColors.length - 1)] ?? '#facc15';

      if (this.grabTitleText) {
        this.grabTitleText.setText?.(
          `Faça combos ${combosCompleted}/${combosRequired}`
        );
        this.grabTitleText.setColor?.(highlightColor);
        this.grabTitleText.setPosition?.(holdX, holdY - 76);
        this.grabTitleText.setVisible?.(true);
      }
    } else {
      this.grabTitleText?.setVisible?.(false);
    }

    this._redrawVisual();
    this._redrawAttackVisual();
    return events;
  }

  _spawnFloatingText(x, y, message, color = '#f8fafc', fontSize = '16px') {
    if (!this.scene?.add?.text) return;
    const txt = this.scene.add
      .text(x, y, message, {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize,
        fontStyle: 'bold',
        color,
        stroke: '#090d16',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(66);

    if (this.scene.tweens?.add) {
      this.scene.tweens.add({
        targets: txt,
        y: txt.y - 42,
        alpha: 0,
        duration: 850,
        onComplete: () => txt.destroy(),
      });
    } else {
      txt.destroy();
    }
  }

  _drawTargetCircle(g, x, y, radius, { color, locked, progress, label }) {
    const pulse = locked ? 1 + Math.sin(this.animTimeMs * 0.045) * 0.08 : 1;
    const r = radius * pulse;

    // Preenchimento do círculo no chão
    g.fillStyle(color, locked ? 0.34 : 0.14 + progress * 0.14);
    g.fillEllipse(x, y - 4, r * 2, Math.max(26, r * 0.44));

    // Borda externa principal
    g.lineStyle(locked ? 5 : 3, color, locked ? 1 : 0.78);
    g.strokeEllipse(x, y - 4, r * 2, Math.max(26, r * 0.44));

    // Anel interno que cresce (mira) ou converge (trava iminente)
    const innerScale = locked
      ? Math.max(0.18, 1 - progress * 0.82)
      : Math.max(0.25, progress);
    g.lineStyle(locked ? 3 : 2, locked ? 0xffffff : color, locked ? 0.95 : 0.55);
    g.strokeEllipse(
      x,
      y - 4,
      r * 2 * innerScale,
      Math.max(12, r * 0.44 * innerScale)
    );

    if (this.targetLabelText) {
      this.targetLabelText.setText?.(locked ? `${label} !!` : label);
      this.targetLabelText.setColor?.(locked ? '#fef08a' : '#f8fafc');
      this.targetLabelText.setPosition?.(x, y - 28);
      this.targetLabelText.setVisible?.(true);
    }
  }

  _redrawVisual() {
    if (!this.visual || this.destroyed) return;
    const g = this.visual;
    g.clear();

    const S = BRENO_CONFIG.STATES;
    const KEYS = BRENO_CONFIG.ATTACK_KEYS;
    const behavior = this.state.behaviorState;
    const rage = this.state.isCheirarPoActive();

    // Modo caído de cabeça no chão da arena (VULNERABLE — 5s)
    if (behavior === S.VULNERABLE) {
      const cx = this.fallenX;
      const cy = this.groundTopY;
      const flash = this.flashTimerMs > 0;
      const skin = flash ? 0xffffff : 0xfdba74;
      const shirt = flash ? 0xffffff : 0x7c2d12;

      g.fillStyle(0x020617, 0.5);
      g.fillEllipse(cx, cy - 4, 260, 32);

      // Ombros colossais caídos + cabeça espatifada no chão
      g.fillStyle(shirt, 1);
      g.fillEllipse(cx + 38, cy - 54, 190, 96);
      g.lineStyle(5, 0x0f172a, 1);
      g.strokeEllipse(cx + 38, cy - 54, 190, 96);

      g.fillStyle(skin, 1);
      g.fillCircle(cx - 48, cy - 52, 54);
      g.lineStyle(5, 0x0f172a, 1);
      g.strokeCircle(cx - 48, cy - 52, 54);

      // Cabelo + olhos em X atordoado
      g.fillStyle(0x1e293b, 1);
      g.fillEllipse(cx - 56, cy - 92, 86, 26);

      g.lineStyle(4, 0x0f172a, 1);
      g.lineBetween(cx - 70, cy - 64, cx - 56, cy - 50);
      g.lineBetween(cx - 56, cy - 64, cx - 70, cy - 50);
      g.lineBetween(cx - 42, cy - 64, cx - 28, cy - 50);
      g.lineBetween(cx - 28, cy - 64, cx - 42, cy - 50);

      for (let i = 0; i < 4; i += 1) {
        const ang = this.animTimeMs * 0.0055 + (i * Math.PI * 2) / 4;
        const sx = cx - 48 + Math.cos(ang) * 62;
        const sy = cy - 118 + Math.sin(ang) * 14;
        g.fillStyle(0xfacc15, 1);
        g.fillCircle(sx, sy, 6);
      }

      // Barra regressiva dos 5s vulneráveis
      const ratio = Math.max(
        0,
        this.state.vulnerableTimerMs / BRENO_CONFIG.VULNERABLE_DURATION_MS
      );
      g.fillStyle(0x0f172a, 0.92);
      g.fillRect(cx - 96, cy - 146, 192, 12);
      g.fillStyle(0x38bdf8, 1);
      g.fillRect(cx - 94, cy - 144, Math.round(188 * ratio), 8);
      return;
    }

    // =========================================================================
    // MODO MONSTRO GIGANTE NO FUNDO (APENAS O BUSTO — OCUPA TODA A TELA,
    // COM METADE INFERIOR DO CORPO ESTENDENDO-SE PARA FORA DA TELA!)
    // =========================================================================
    const swayX = Math.sin(this.animTimeMs * 0.0016) * (rage ? 16 : 7);
    const swayY = Math.cos(this.animTimeMs * 0.0022) * (rage ? 10 : 5);
    const risingOffsetY =
      behavior === S.RISING
        ? (this.state.stateTimerMs / Math.max(1, BRENO_CONFIG.RISING_DURATION_MS)) * 180
        : 0;
    const hitShakeX =
      behavior === S.EXPOSED_HIT ? Math.sin(this.animTimeMs * 0.12) * 26 : 0;
    const shockOffsetY =
      behavior === S.EXPOSED_HIT
        ? -34 + Math.cos(this.animTimeMs * 0.1) * 14
        : behavior === S.EXPOSED_DIALOGUE
          ? -12
          : 0;

    const cx = this.bgX + swayX + hitShakeX;
    const faceY = this.faceY + swayY + shockOffsetY + risingOffsetY;
    const chestY = this.groundTopY + 135 + swayY * 0.6 + risingOffsetY;

    const bodyColor = rage ? 0x7f1d1d : 0x3b1708;
    const bodyShade = rage ? 0x450a0a : 0x230d05;
    const skinColor = rage ? 0xfca5a5 : 0xfdba74;
    const skinShade = rage ? 0xf87171 : 0xea9a52;
    const eyePupilColor = rage ? 0xef4444 : 0x0f172a;

    // Silhueta atmosférica escura atrás do busto para escala colossal
    g.fillStyle(rage ? 0x991b1b : 0x020617, rage ? 0.34 : 0.36);
    g.fillEllipse(cx, faceY + 110, this.arenaWidth * 1.15, 580);

    // Busto colossal: ombros e peito gigantes ultrapassando as bordas laterais e a borda inferior da tela
    g.fillStyle(bodyColor, 0.96);
    g.fillEllipse(cx, chestY, this.arenaWidth * 1.12, 540);
    g.lineStyle(8, 0x090d16, 0.92);
    g.strokeEllipse(cx, chestY, this.arenaWidth * 1.12, 540);

    // Sombra interna nos ombros e gola da camisa
    g.fillStyle(bodyShade, 0.72);
    g.fillEllipse(cx, chestY + 60, this.arenaWidth * 0.82, 340);
    g.lineStyle(6, 0x0f172a, 0.75);
    g.lineBetween(cx - 135, faceY + 138, cx, faceY + 235);
    g.lineBetween(cx + 135, faceY + 138, cx, faceY + 235);

    // Pescoço grosso conectando o busto à cabeça colossal
    g.fillStyle(skinShade, 0.96);
    g.fillRect(cx - 95, faceY + 86, 190, 128);
    g.lineStyle(6, 0x090d16, 0.9);
    g.strokeRect(cx - 95, faceY + 86, 190, 128);

    // Orelhas gigantes
    g.fillStyle(skinShade, 0.96);
    g.fillCircle(cx - 144, faceY + 8, 34);
    g.fillCircle(cx + 144, faceY + 8, 34);
    g.lineStyle(6, 0x090d16, 0.9);
    g.strokeCircle(cx - 144, faceY + 8, 34);
    g.strokeCircle(cx + 144, faceY + 8, 34);

    // Cabeça colossal ocupando o terço superior/central da tela
    g.fillStyle(skinColor, 0.98);
    g.fillCircle(cx, faceY, 142);
    g.lineStyle(7, 0x090d16, 0.95);
    g.strokeCircle(cx, faceY, 142);

    // Cabelo gigante roçando o topo da tela
    g.fillStyle(0x0f172a, 1);
    g.fillEllipse(cx, faceY - 118, 252, 74);
    g.fillEllipse(cx - 98, faceY - 82, 82, 66);
    g.fillEllipse(cx + 98, faceY - 82, 82, 66);

    // Sobrancelhas grossas expressivas (levantadas em pânico/culpa quando bate na Namorada!)
    const panicked = behavior === S.EXPOSED_DIALOGUE;
    const angryTilt = panicked
      ? -18
      : rage ||
          behavior === S.TELEGRAPH ||
          behavior === S.TELEGRAPH_LOCK ||
          behavior === S.ATTACKING
        ? 22
        : 8;
    g.lineStyle(12, 0x0f172a, 1);
    g.lineBetween(cx - 92, faceY - 48 - angryTilt * 0.4, cx - 22, faceY - 40 + angryTilt * 0.5);
    g.lineBetween(cx + 92, faceY - 48 - angryTilt * 0.4, cx + 22, faceY - 40 + angryTilt * 0.5);

    // Olhos enormes (arregalados com pupilas minúsculas e gota de suor em pânico)
    const pupilShift = panicked ? 0 : this._eyeLookX * 9;
    const eyeH = panicked ? 48 : 34;
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(cx - 54, faceY - 12, 54, eyeH);
    g.fillEllipse(cx + 54, faceY - 12, 54, eyeH);
    g.lineStyle(4, 0x0f172a, 1);
    g.strokeEllipse(cx - 54, faceY - 12, 54, eyeH);
    g.strokeEllipse(cx + 54, faceY - 12, 54, eyeH);

    const pupilR = panicked ? 6 : rage ? 14 : 11;
    g.fillStyle(eyePupilColor, 1);
    g.fillCircle(cx - 54 + pupilShift, faceY - 10, pupilR);
    g.fillCircle(cx + 54 + pupilShift, faceY - 10, pupilR);
    g.fillStyle(0xffffff, 0.9);
    g.fillCircle(cx - 58 + pupilShift, faceY - 15, panicked ? 2.5 : 4);
    g.fillCircle(cx + 50 + pupilShift, faceY - 15, panicked ? 2.5 : 4);

    if (panicked) {
      // Gota de suor gigante na testa (expressão "fiz besteira!")
      g.fillStyle(0x38bdf8, 0.95);
      g.fillTriangle(cx + 92, faceY - 82, cx + 78, faceY - 52, cx + 106, faceY - 52);
      g.fillCircle(cx + 92, faceY - 50, 14);
      g.lineStyle(3, 0x0284c7, 1);
      g.strokeCircle(cx + 92, faceY - 50, 14);
    }

    // Nariz grande
    g.lineStyle(5, 0x9a3412, 0.75);
    g.lineBetween(cx - 10, faceY + 8, cx - 18, faceY + 34);
    g.lineBetween(cx + 10, faceY + 8, cx + 18, faceY + 34);
    g.fillStyle(0x431407, 0.8);
    g.fillCircle(cx - 10, faceY + 34, 5);
    g.fillCircle(cx + 10, faceY + 34, 5);

    // Boca expressiva
    if (panicked) {
      // Boca aberta nervosa/culpada ("oops!")
      g.fillStyle(0x450a0a, 1);
      g.fillEllipse(cx, faceY + 78, 66, 44);
      g.lineStyle(5, 0x090d16, 1);
      g.strokeEllipse(cx, faceY + 78, 66, 44);
    } else if (
      behavior === S.EXPOSED_HIT ||
      (this.state.activeAttackKey === KEYS.FETINHO &&
        (behavior === S.TELEGRAPH || behavior === S.ATTACKING))
    ) {
      g.fillStyle(0x450a0a, 1);
      g.fillEllipse(cx, faceY + 76, 98, 60);
      g.lineStyle(5, 0x090d16, 1);
      g.strokeEllipse(cx, faceY + 76, 98, 60);
      g.fillStyle(0xf8fafc, 1);
      g.fillRect(cx - 34, faceY + 48, 68, 12);
    } else if (rage) {
      g.fillStyle(0x7f1d1d, 1);
      g.fillEllipse(cx, faceY + 74, 88, 34);
      g.lineStyle(5, 0x090d16, 1);
      g.strokeEllipse(cx, faceY + 74, 88, 34);
    } else {
      g.lineStyle(6, 0x090d16, 1);
      g.lineBetween(cx - 52, faceY + 72, cx + 52, faceY + 68);
    }

    // Punhos gigantes nas laterais do busto (parcialmente fora das bordas da tela)
    const slamActive =
      this.state.activeAttackKey === KEYS.GROUND_SLAM &&
      (behavior === S.TELEGRAPH ||
        behavior === S.TELEGRAPH_LOCK ||
        behavior === S.ATTACKING);
    const stealActive =
      this.state.activeAttackKey === KEYS.STEAL_20_REAIS &&
      (behavior === S.TELEGRAPH ||
        behavior === S.TELEGRAPH_LOCK ||
        behavior === S.ATTACKING ||
        behavior === S.GRABBING_PLAYER);

    const dualHandsActive =
      this.state.isDesperationPhase() && (slamActive || stealActive);
    if (!slamActive && !dualHandsActive) {
      g.fillStyle(skinColor, 0.94);
      g.fillCircle(cx - 415, faceY + 190, 92);
      g.lineStyle(7, 0x090d16, 0.9);
      g.strokeCircle(cx - 415, faceY + 190, 92);
    }
    if (!stealActive && !dualHandsActive) {
      g.fillStyle(skinColor, 0.94);
      g.fillCircle(cx + 415, faceY + 190, 92);
      g.lineStyle(7, 0x090d16, 0.9);
      g.strokeCircle(cx + 415, faceY + 190, 92);
    }

    // Animação gigante de "Cheirar Pó": mão erguendo o saquinho branco perto das narinas
    if (behavior === S.TELEGRAPH && this.state.activeAttackKey === KEYS.CHEIRAR_PO) {
      const sniffBob = Math.sin(this.animTimeMs * 0.025) * 8;
      g.fillStyle(0xf8fafc, 0.98);
      g.fillRect(cx - 34, faceY + 26 + sniffBob, 68, 66);
      g.lineStyle(4, 0x64748b, 1);
      g.strokeRect(cx - 34, faceY + 26 + sniffBob, 68, 66);
      g.fillStyle(0xe2e8f0, 1);
      g.fillEllipse(cx, faceY + 56 + sniffBob, 44, 24);
      // Linhas de inspiração subindo até o nariz
      g.lineStyle(4, 0xf8fafc, 0.85);
      g.lineBetween(cx - 12, faceY + 34, cx - 18, faceY + 54);
      g.lineBetween(cx + 12, faceY + 34, cx + 18, faceY + 54);
    }
  }

  _redrawAttackVisual() {
    if (!this.attackVisual || this.destroyed) return;
    const g = this.attackVisual;
    g.clear();
    this.targetLabelText?.setVisible?.(false);

    const S = BRENO_CONFIG.STATES;
    const KEYS = BRENO_CONFIG.ATTACK_KEYS;
    const behavior = this.state.behaviorState;

    // 1) BATER NO CHÃO: só indica visivelmente onde a mão vai cair quando estiver perto de cair (TELEGRAPH_LOCK)
    if (this.state.activeAttackKey === KEYS.GROUND_SLAM) {
      const cfg = BRENO_CONFIG.ATTACKS.ground_slam;
      const targetXs = this._getDualTargetXs(
        this.slamTargetX,
        cfg.dualHandOffset ?? 250
      );
      if (behavior === S.TELEGRAPH_LOCK) {
        const progress = Math.max(
          0,
          Math.min(
            1,
            1 - this.state.stateTimerMs / Math.max(1, this.state.stateDurationMs)
          )
        );
        const handY = 54 + progress * 48;
        for (const tx of targetXs) {
          this._drawTargetCircle(g, tx, this.groundTopY, cfg.circleRadius, {
            color: 0xef4444,
            locked: true,
            progress,
            label: 'BATER NO CHÃO',
          });
          g.fillStyle(0xfdba74, 0.96);
          g.fillRoundedRect?.(
            tx - cfg.handWidth / 2,
            handY - 40,
            cfg.handWidth,
            86,
            20
          );
          g.lineStyle(4, 0x090d16, 1);
          g.strokeRoundedRect?.(
            tx - cfg.handWidth / 2,
            handY - 40,
            cfg.handWidth,
            86,
            20
          );
        }
      } else if (behavior === S.ATTACKING) {
        const tremorX =
          this.slamImpactFlashMs > 0
            ? Math.sin(this.animTimeMs * 0.14) * 5
            : 0;
        for (const tx of targetXs) {
          const hx = tx + tremorX;
          g.fillStyle(0x020617, 0.55);
          g.fillEllipse(hx, this.groundTopY - 3, cfg.handWidth * 1.25, 22);

          g.fillStyle(0xfdba74, 1);
          g.fillRoundedRect?.(
            hx - cfg.handWidth / 2,
            this.groundTopY - cfg.handHeight,
            cfg.handWidth,
            cfg.handHeight,
            20
          );
          g.lineStyle(5, 0x090d16, 1);
          g.strokeRoundedRect?.(
            hx - cfg.handWidth / 2,
            this.groundTopY - cfg.handHeight,
            cfg.handWidth,
            cfg.handHeight,
            20
          );
        }
      }
    }

    // Onda visual intensa de terremoto no chão
    if (this.slamImpactFlashMs > 0) {
      const t = 1 - this.slamImpactFlashMs / 780;
      const radius = 90 + t * (this.arenaWidth * 0.95);
      g.lineStyle(11 * (1 - t), 0xf97316, 0.95 * (1 - t));
      g.lineBetween(
        Math.max(this.arenaLeft, this.slamTargetX - radius),
        this.groundTopY - 3,
        Math.min(this.arenaLeft + this.arenaWidth, this.slamTargetX + radius),
        this.groundTopY - 3
      );
      g.lineStyle(5 * (1 - t), 0xfef08a, 0.85 * (1 - t));
      g.lineBetween(
        Math.max(this.arenaLeft, this.slamTargetX - radius * 0.75),
        this.groundTopY - 7,
        Math.min(
          this.arenaLeft + this.arenaWidth,
          this.slamTargetX + radius * 0.75
        ),
        this.groundTopY - 7
      );
    }

    // 2) ROUBAR 20 REAIS: só indica o círculo no chão quando estiver perto de cair (TELEGRAPH_LOCK)
    if (this.state.activeAttackKey === KEYS.STEAL_20_REAIS) {
      const cfg = BRENO_CONFIG.ATTACKS.steal_20_reais;
      const targetXs = this._getDualTargetXs(
        this.stealTargetX,
        cfg.dualHandOffset ?? 230
      );
      if (behavior === S.TELEGRAPH_LOCK) {
        const progress = Math.max(
          0,
          Math.min(
            1,
            1 - this.state.stateTimerMs / Math.max(1, this.state.stateDurationMs)
          )
        );
        const handY = 62 + progress * 46;
        for (const tx of targetXs) {
          this._drawTargetCircle(g, tx, this.groundTopY, cfg.circleRadius, {
            color: 0x22c55e,
            locked: true,
            progress,
            label: 'ROUBAR R$ 20',
          });
          g.fillStyle(0x4ade80, 0.92);
          g.fillRoundedRect?.(
            tx - cfg.handWidth / 2,
            handY - 36,
            cfg.handWidth,
            78,
            18
          );
          g.lineStyle(4, 0x090d16, 1);
          g.strokeRoundedRect?.(
            tx - cfg.handWidth / 2,
            handY - 36,
            cfg.handWidth,
            78,
            18
          );
        }
      } else if (behavior === S.ATTACKING) {
        for (const tx of targetXs) {
          g.fillStyle(0x22c55e, 1);
          g.fillRoundedRect?.(
            tx - cfg.handWidth / 2,
            this.groundTopY - cfg.handHeight,
            cfg.handWidth,
            cfg.handHeight,
            18
          );
          g.lineStyle(5, 0x090d16, 1);
          g.strokeRoundedRect?.(
            tx - cfg.handWidth / 2,
            this.groundTopY - cfg.handHeight,
            cfg.handWidth,
            cfg.handHeight,
            18
          );
        }
      }
    }

    // 3) JOGADOR AGARRADO: punho gigante segurando o player (Fetinhos não exibem marcadores prévios no chão)
    if (this.state.isGrabbingPlayer()) {
      const cfg = BRENO_CONFIG.ATTACKS.steal_20_reais;
      const shakeOffset =
        this._grabShakeMs > 0 ? Math.sin(this.animTimeMs * 0.09) * 10 : 0;
      const hx = this.stealHoldX + shakeOffset;
      const hy = this.stealHoldY + Math.sin(this.animTimeMs * 0.008) * 5;

      // Punho gigante segurando o jogador
      g.fillStyle(0x22c55e, 0.92);
      g.fillRoundedRect?.(
        hx - cfg.handWidth / 2,
        hy - cfg.handHeight / 2,
        cfg.handWidth,
        cfg.handHeight,
        20
      );
      g.lineStyle(5, 0x090d16, 1);
      g.strokeRoundedRect?.(
        hx - cfg.handWidth / 2,
        hy - cfg.handHeight / 2,
        cfg.handWidth,
        cfg.handHeight,
        20
      );
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this._releaseGrabbedPlayer();
    this.onCheirarPoChanged?.(false);
    this.visual?.destroy?.();
    this.attackVisual?.destroy?.();
    this.grabTitleText?.destroy?.();
    this.targetLabelText?.destroy?.();
  }
}
