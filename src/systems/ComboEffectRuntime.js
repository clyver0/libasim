import { DamageCalculator } from '../combat/DamageCalculator.js';
import { Hitbox } from '../combat/Hitbox.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { getComboById } from '../data/attacks.js';
import { PlayerProjectile } from '../entities/PlayerProjectile.js';

/**
 * Runtime desacoplado dos efeitos especiais dos combos (Etapa 7) e disparos ranged (C):
 *  - Tiro (C) e Explosão Anti Passarinho (Z -> X -> C) via PlayerProjectile
 *  - GORFO SECRETO DA COBRA (jato líquido laser de 3s pela boca; também disparado pela Cachaça de Cobra)
 *  - PIROTECNIA (madeira em chamas AoE ao redor do jogador)
 *  - MARMITÃO NO COFFEE CORNER COM KETCHUP (Açougue: cura 50% do HP)
 *  - MANIFESTAÇÃO COMUNISTA (Tonegi: placa com ditados + invoca comunistas vermelhos)
 *  - Six or Seven (foto transparente na tela + raios de "6" e "7" atingindo todos os inimigos)
 */
export class ComboEffectRuntime {
  constructor({
    scene = null,
    player = null,
    effects = null,
    antManager = null,
    onHit = null,
    random = Math.random,
  } = {}) {
    this.scene = scene;
    this.player = player;
    this.effects = effects;
    this.antManager = antManager;
    this.onHit = onHit;
    this.random = random;

    this.projectiles = [];
    this.cobraBeam = null;
    this._beamGraphics = null;
    this._tempVisuals = [];
  }

  /**
   * Ponto de entrada chamado sempre que um ataque inicia no CombatSystem.
   */
  handleAttackStart(attack, { player = this.player, targets = [] } = {}) {
    if (!attack) return null;
    const owner = player ?? this.player;
    if (!owner) return null;

    // 1. Disparo ranged (Tiro C ou Explosão Anti Passarinho)
    if (attack.projectile) {
      return this.spawnProjectile(attack, owner);
    }

    // 2. Efeitos especiais dos combos difíceis / extremos
    switch (attack.effectType) {
      case 'cobra_beam':
        return this.triggerCobraBeam(attack, owner);
      case 'pyrotechnics':
        return this.triggerPyrotechnics(attack, owner, targets);
      case 'marmitao_heal':
        return this.triggerMarmitao(attack, owner);
      case 'communist_rally':
        return this.triggerCommunistRally(attack, owner);
      case 'six_or_seven':
        return this.triggerSixOrSeven(attack, owner, targets);
      default:
        return null;
    }
  }

  _getOrigin(owner = this.player) {
    return owner?.getCombatOrigin
      ? owner.getCombatOrigin()
      : { x: owner?.x ?? 0, y: owner?.y ?? 0 };
  }

  _dealAttackDamage(attack, owner, target, direction = null) {
    const attackerStats = owner?.state?.getCombatStats
      ? owner.state.getCombatStats()
      : owner?.state?.effectiveStats ?? owner?.stats ?? {};
    const targetStats = target?.state?.getCombatStats
      ? target.state.getCombatStats()
      : target?.state?.effectiveStats ?? target?.stats ?? {};

    const damage = DamageCalculator.calculateDamage({
      attack,
      attackerStats,
      targetStats,
    });

    const origin = this._getOrigin(owner);
    const tOrigin = target.getCombatOrigin
      ? target.getCombatOrigin()
      : { x: target.x ?? 0, y: target.y ?? 0 };
    const dir = direction ?? (tOrigin.x >= origin.x ? 1 : -1);

    const hitInfo = {
      attack,
      damage,
      knockback: attack.knockback ?? 24,
      direction: dir,
      directionVector: { x: dir, y: 0 },
    };

    target.onHit?.(hitInfo);
    this.onHit?.(target, hitInfo);
    return hitInfo;
  }

  // ---- Tiro (C) & Explosão Anti Passarinho ------------------------------------------------

  spawnProjectile(attack, owner = this.player) {
    const origin = this._getOrigin(owner);
    const facing = owner?.facing ?? 1;
    const cfg = attack.projectile ?? {};
    const projectile = new PlayerProjectile(this.scene, {
      attacker: owner,
      attack,
      x: origin.x + facing * 22,
      y: origin.y - 4,
      direction: facing,
      speed: cfg.speed,
      radius: cfg.radius,
      maxRange: cfg.maxRange,
      lifetimeMs: cfg.lifetimeMs,
      color: cfg.color ?? attack.color,
      explosive: Boolean(cfg.explosive),
      explosionRadius: cfg.explosionRadius ?? 130,
      onHit: (target, hitInfo) => this.onHit?.(target, hitInfo),
      onExplode: (info) => {
        this.effects?.ring?.(info.x, info.y, info.color, {
          radius: info.radius,
          durationMs: 360,
          width: 6,
        });
        this.effects?.sparks?.(info.x, info.y, info.color, 26, {
          speed: [140, 420],
          lifespan: 380,
          scale: 1.3,
        });
        this.effects?.shake?.(180, 0.008);
      },
    });
    this.projectiles.push(projectile);

    if (cfg.explosive) {
      this.effects?.announce?.('EXPLOSÃO ANTI PASSARINHO!', {
        color: '#fb923c',
        size: 32,
        holdMs: 650,
      });
    }
    return projectile;
  }

  // ---- GORFO SECRETO DA COBRA (laser líquido pela boca por 3s) ----------------------------

  triggerCobraBeam(attack = null, owner = this.player) {
    const comboDef = attack ?? getComboById('gorfo_secreto_da_cobra');
    if (!comboDef) return null;
    const cfg = comboDef.beam ?? {
      durationMs: 3000,
      range: 760,
      thickness: 30,
      tickIntervalMs: 180,
      tickDamage: 14,
      color: 0x84cc16,
    };

    this.cobraBeam = {
      owner: owner ?? this.player,
      attack: {
        ...comboDef,
        baseDamage: cfg.tickDamage ?? comboDef.baseDamage,
      },
      remainingMs: cfg.durationMs ?? 3000,
      durationMs: cfg.durationMs ?? 3000,
      range: cfg.range ?? 760,
      thickness: cfg.thickness ?? 30,
      tickIntervalMs: cfg.tickIntervalMs ?? 180,
      tickTimerMs: 0,
      color: cfg.color ?? 0x84cc16,
    };

    if (!this._beamGraphics && this.scene?.add?.graphics) {
      this._beamGraphics = this.scene.add.graphics().setDepth(49);
    }

    this.effects?.announce?.('GORFO SECRETO DA COBRA!', {
      color: '#a3e635',
      sub: 'JATO LÍQUIDO POR 3s!',
      size: 36,
      holdMs: 900,
    });
    this.effects?.flash?.(160, 132, 204, 22);
    this.effects?.shake?.(260, 0.006);
    return this.cobraBeam;
  }

  isCobraBeamActive() {
    return Boolean(this.cobraBeam && this.cobraBeam.remainingMs > 0);
  }

  _updateCobraBeam(deltaMs, targets = []) {
    if (!this.cobraBeam) return;
    const beam = this.cobraBeam;
    const owner = beam.owner ?? this.player;
    if (!owner || owner.isDead?.()) {
      this._stopCobraBeam();
      return;
    }

    beam.remainingMs -= deltaMs;
    if (beam.remainingMs <= 0) {
      this._stopCobraBeam();
      return;
    }

    const origin = this._getOrigin(owner);
    const facing = owner.facing ?? 1;
    const mouthX = origin.x + facing * 14;
    const mouthY = origin.y - 14;

    const beamRect = {
      x: facing >= 0 ? mouthX : mouthX - beam.range,
      y: mouthY - beam.thickness / 2,
      width: beam.range,
      height: beam.thickness,
    };

    // Desenho do laser líquido reto pela boca
    if (this._beamGraphics) {
      this._beamGraphics.clear();
      const pulse = 1 + Math.sin(beam.remainingMs * 0.04) * 0.16;
      const h = beam.thickness * pulse;
      this._beamGraphics.fillStyle(beam.color, 0.32);
      this._beamGraphics.fillRoundedRect(
        beamRect.x,
        mouthY - h * 0.72,
        beamRect.width,
        h * 1.44,
        10
      );
      this._beamGraphics.fillStyle(beam.color, 0.85);
      this._beamGraphics.fillRoundedRect(
        beamRect.x,
        mouthY - h * 0.42,
        beamRect.width,
        h * 0.84,
        8
      );
      this._beamGraphics.fillStyle(0xecfccb, 0.92);
      this._beamGraphics.fillRect(
        beamRect.x,
        mouthY - h * 0.15,
        beamRect.width,
        h * 0.3
      );
      this._beamGraphics.fillStyle(0xd9f99d, 0.95);
      this._beamGraphics.fillCircle(mouthX, mouthY, h * 0.45);
    }

    // Dano periódico em todos os inimigos atingidos pelo jato
    beam.tickTimerMs -= deltaMs;
    if (beam.tickTimerMs <= 0) {
      beam.tickTimerMs = beam.tickIntervalMs;
      for (const target of targets) {
        if (!target || target.isDead?.() || target.isInvulnerable?.()) continue;
        const hurtbox = target.getHurtbox ? target.getHurtbox() : target.hurtbox;
        if (Hitbox.intersects(beamRect, hurtbox)) {
          this._dealAttackDamage(beam.attack, owner, target, facing);
        }
      }
    }
  }

  _stopCobraBeam() {
    this.cobraBeam = null;
    this._beamGraphics?.clear?.();
  }

  // ---- PIROTECNIA (madeira da rua em chamas + AoE) ----------------------------------------

  triggerPyrotechnics(attack, owner = this.player, targets = []) {
    const origin = this._getOrigin(owner);
    const radius = attack.aoe?.radius ?? 230;
    const color = attack.aoe?.color ?? 0xf97316;
    const hitTargets = [];

    for (const target of targets) {
      if (!target || target.isDead?.() || target.isInvulnerable?.()) continue;
      const tOrigin = target.getCombatOrigin
        ? target.getCombatOrigin()
        : { x: target.x ?? 0, y: target.y ?? 0 };
      const dist = Math.hypot(tOrigin.x - origin.x, tOrigin.y - origin.y);
      if (dist <= radius) {
        this._dealAttackDamage(attack, owner, target);
        hitTargets.push(target);
      }
    }

    this.effects?.announce?.('PIROTECNIA!', {
      color: '#fb923c',
      sub: 'Madeira em chamas!',
      size: 38,
      holdMs: 800,
    });
    this.effects?.ring?.(origin.x, origin.y, color, {
      radius,
      durationMs: 420,
      width: 7,
    });
    this.effects?.ring?.(origin.x, origin.y, 0xfacc15, {
      radius: radius * 0.72,
      durationMs: 320,
      width: 5,
    });
    this.effects?.sparks?.(origin.x, origin.y, color, 34, {
      speed: [160, 440],
      lifespan: 460,
      scale: 1.4,
    });
    this.effects?.shake?.(220, 0.009);

    // Visual temporário de pedaço de madeira em chamas girando
    if (this.scene?.add?.graphics) {
      const wood = this.scene.add.graphics({ x: origin.x, y: origin.y }).setDepth(50);
      wood.fillStyle(0x78350f, 1);
      wood.fillRoundedRect(-44, -6, 88, 12, 4);
      wood.fillStyle(0xf97316, 0.9);
      wood.fillCircle(-38, -4, 13);
      wood.fillCircle(38, -4, 13);
      wood.fillStyle(0xfef08a, 0.95);
      wood.fillCircle(-38, -6, 6);
      wood.fillCircle(38, -6, 6);
      this._trackTempVisual(wood, 520, (elapsed, dur) => {
        wood.rotation = (elapsed / dur) * Math.PI * 3;
        wood.alpha = Math.max(0, 1 - elapsed / dur);
      });
    }

    return { hitCount: hitTargets.length, radius };
  }

  // ---- MARMITÃO NO COFFEE CORNER COM KETCHUP (Açougue: cura 50% HP) -----------------------

  triggerMarmitao(attack, owner = this.player) {
    const state = owner?.state;
    if (!state || state.isDead?.()) return { healed: 0 };

    const healAmount = Math.max(
      1,
      Math.round((state.effectiveStats?.maxHp ?? 100) * (attack.healRatio ?? 0.5))
    );
    const healed = state.heal?.(healAmount) ?? 0;
    const origin = this._getOrigin(owner);

    this.effects?.announce?.('MARMITÃO COM KETCHUP!', {
      color: '#f87171',
      sub: healed > 0 ? `+${healed} HP (Coffee Corner)` : 'HP no máximo!',
      size: 34,
      holdMs: 950,
    });
    this.effects?.floatingText?.(
      origin.x,
      origin.y - 44,
      healed > 0 ? `+${healed} HP` : 'Marmitão!',
      { color: '#4ade80', fontSize: '20px', fontStyle: 'bold' }
    );
    this.effects?.sparks?.(origin.x, origin.y, 0xef4444, 20, {
      speed: [80, 240],
      lifespan: 420,
      scale: 1.1,
    });
    this.effects?.ring?.(origin.x, origin.y, 0x4ade80, {
      radius: 90,
      durationMs: 400,
      width: 5,
    });

    return { healed, targetHeal: healAmount };
  }

  // ---- MANIFESTAÇÃO COMUNISTA (Tonegi: placa + comunistas vermelhos) ----------------------

  triggerCommunistRally(attack, owner = this.player) {
    const origin = this._getOrigin(owner);
    const cfg = attack.summons ?? {
      count: 7,
      lifetimeMs: 5500,
      baseDamage: 18,
      color: 0xdc2626,
      overlayTexture: 'tonegi_comunismo',
      slogans: ['TRABALHADORES DO LIBA, UNI-VOS!'],
    };

    const slogans = cfg.slogans ?? ['TRABALHADORES DO LIBA, UNI-VOS!'];
    const slogan = slogans[Math.floor(this.random() * slogans.length) % slogans.length];
    const spawned = [];

    if (this.antManager?.spawnAlly) {
      const count = cfg.count ?? 7;
      for (let i = 0; i < count; i += 1) {
        const offsetX = (i - (count - 1) / 2) * 34;
        const ally = this.antManager.spawnAlly(origin.x + offsetX, origin.y - 6, {
          lifetimeMs: cfg.lifetimeMs ?? 5500,
          baseDamage: cfg.baseDamage ?? 18,
          variant: 'communist',
          color: cfg.color ?? 0xdc2626,
        });
        if (ally) spawned.push(ally);
      }
    }

    this.effects?.announce?.('MANIFESTAÇÃO COMUNISTA!', {
      color: '#ef4444',
      sub: slogan,
      size: 36,
      holdMs: 1100,
    });
    this.effects?.flash?.(180, 220, 38, 38);
    this.effects?.shake?.(220, 0.007);
    this._showTransparentOverlay(cfg.overlayTexture ?? 'tonegi_comunismo', {
      alpha: 0.34,
      durationMs: 1300,
    });

    return { spawnedCount: spawned.length, slogan };
  }

  // ---- Six or Seven (foto transparente + raios de "6" e "7" atingindo todos) --------------

  triggerSixOrSeven(attack, owner = this.player, targets = []) {
    const origin = this._getOrigin(owner);
    const cfg = attack.lightning ?? {
      overlayTexture: 'combo_67',
      overlayAlpha: 0.42,
      durationMs: 1600,
      boltCount: 16,
      color: 0xfacc15,
    };

    const hitTargets = [];
    for (const target of targets) {
      if (!target || target.isDead?.() || target.isInvulnerable?.()) continue;
      this._dealAttackDamage(attack, owner, target);
      hitTargets.push(target);
      const tOrigin = target.getCombatOrigin
        ? target.getCombatOrigin()
        : { x: target.x ?? 0, y: target.y ?? 0 };
      this.effects?.ring?.(tOrigin.x, tOrigin.y, cfg.color ?? 0xfacc15, {
        radius: 68,
        durationMs: 360,
        width: 4,
      });
    }

    this.effects?.announce?.('SIX OR SEVEN!', {
      color: '#facc15',
      sub: '6 7 6 7 6 7!',
      size: 46,
      holdMs: 1200,
    });
    this.effects?.flash?.(240, 250, 204, 21);
    this.effects?.shake?.(340, 0.011);

    // Exibe a foto especial em transparência na tela
    this._showTransparentOverlay(cfg.overlayTexture ?? 'combo_67', {
      alpha: cfg.overlayAlpha ?? 0.42,
      durationMs: cfg.durationMs ?? 1600,
    });

    // Dispara vários "6" e "7" em formato de raio ao redor
    const boltCount = cfg.boltCount ?? 16;
    if (this.scene?.add?.text) {
      for (let i = 0; i < boltCount; i += 1) {
        const angle = (i / boltCount) * Math.PI * 2;
        const label = i % 2 === 0 ? '6' : '7';
        const glyph = this.scene.add
          .text(origin.x, origin.y, label, {
            fontFamily: TYPOGRAPHY.DISPLAY,
            fontSize: '34px',
            fontStyle: 'bold',
            color: i % 2 === 0 ? '#facc15' : '#38bdf8',
            stroke: '#020617',
            strokeThickness: 6,
          })
          .setOrigin(0.5)
          .setDepth(116);
        const speed = 260 + (i % 3) * 90;
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;
        this._trackTempVisual(glyph, 900, (elapsed, dur) => {
          const t = elapsed / 1000;
          glyph.x = origin.x + vx * t;
          glyph.y = origin.y + vy * t;
          glyph.rotation = angle + t * 5;
          glyph.alpha = Math.max(0, 1 - elapsed / dur);
        });
      }
    }

    return { hitCount: hitTargets.length, overlayTexture: cfg.overlayTexture ?? 'combo_67' };
  }

  _showTransparentOverlay(textureKey, { alpha = 0.4, durationMs = 1500 } = {}) {
    if (!this.scene?.add?.image) return null;
    if (this.scene.textures?.exists && !this.scene.textures.exists(textureKey)) {
      return null;
    }
    const width = this.scene.logicalWidth ?? 960;
    const height = this.scene.logicalHeight ?? 540;
    const img = this.scene.add
      .image(width / 2, height / 2, textureKey)
      .setOrigin(0.5)
      .setDepth(115)
      .setScrollFactor?.(0) ?? null;
    if (!img) return null;
    img.setDisplaySize?.(width, height);
    img.setAlpha?.(alpha);
    this._trackTempVisual(img, durationMs, (elapsed, dur) => {
      const ratio = elapsed / dur;
      const fade = ratio > 0.6 ? (1 - ratio) / 0.4 : 1;
      img.setAlpha?.(Math.max(0, alpha * fade));
    });
    return img;
  }

  _trackTempVisual(obj, durationMs, onStep = null) {
    if (!obj) return;
    this._tempVisuals.push({ obj, elapsedMs: 0, durationMs, onStep });
  }

  update(deltaMs, { targets = [], worldBounds = null, layout = null } = {}) {
    // Atualiza projéteis do jogador
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const proj = this.projectiles[i];
      if (!proj || proj.destroyed) {
        this.projectiles.splice(i, 1);
        continue;
      }
      const alive = proj.update(deltaMs, { targets, worldBounds, layout });
      if (!alive) {
        this.projectiles.splice(i, 1);
      }
    }

    // Atualiza Gorfo Secreto da Cobra
    this._updateCobraBeam(deltaMs, targets);

    // Atualiza visuais temporários (overlay Six or Seven, madeira em chamas, raios 6/7)
    for (let i = this._tempVisuals.length - 1; i >= 0; i -= 1) {
      const item = this._tempVisuals[i];
      item.elapsedMs += deltaMs;
      if (item.elapsedMs >= item.durationMs) {
        item.obj?.destroy?.();
        this._tempVisuals.splice(i, 1);
      } else {
        item.onStep?.(item.elapsedMs, item.durationMs);
      }
    }
  }

  clear() {
    for (const proj of this.projectiles) {
      proj?.destroy?.();
    }
    this.projectiles = [];
    this._stopCobraBeam();
    for (const item of this._tempVisuals) {
      item.obj?.destroy?.();
    }
    this._tempVisuals = [];
  }

  destroy() {
    this.clear();
    this._beamGraphics?.destroy?.();
    this._beamGraphics = null;
  }
}
