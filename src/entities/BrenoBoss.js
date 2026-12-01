import { SOUND_KEYS } from '../audio/SoundBank.js';
import { ComboSystem } from '../combat/ComboSystem.js';
import { Hitbox } from '../combat/Hitbox.js';
import { BRENO_CONFIG } from '../constants/boss.js';
import { COMBAT } from '../constants/combat.js';
import { COMBOS } from '../data/attacks.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { spawnFloatingText } from '../ui/EffectsManager.js';
import { BrenoState } from './BrenoState.js';
import { EnemyProjectile } from './EnemyProjectile.js';
import { BrenoBossRenderer } from './renderers/BrenoBossRenderer.js';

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
    spawnFloatingText(
      this.scene,
      x,
      y,
      message,
      {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize,
        color,
        strokeThickness: 5,
      },
      { rise: 42, durationMs: 850, depth: 66 }
    );
  }

  _getRenderer() {
    if (!this.renderer) {
      this.renderer = new BrenoBossRenderer(this);
    }
    return this.renderer;
  }

  _drawTargetCircle(g, x, y, radius, opts) {
    this._getRenderer().drawTargetCircle(g, x, y, radius, opts);
  }

  _redrawVisual() {
    this._getRenderer().redrawVisual();
  }

  _redrawAttackVisual() {
    this._getRenderer().redrawAttackVisual();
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
