import { DamageCalculator } from '../combat/DamageCalculator.js';
import { Hitbox } from '../combat/Hitbox.js';
import { getComboById } from '../data/attacks.js';
import { PlayerProjectile } from '../entities/PlayerProjectile.js';

/**
 * Runtime desacoplado dos efeitos especiais dos combos e disparos ranged (C):
 *  - Tiro (C) e Explosão Anti Passarinho (Z -> X -> C) via PlayerProjectile
 *  - GORFO SECRETO DA COBRA (jato líquido laser de 3s pela boca; também disparado pela Cachaça de Cobra)
 *  - PIROTECNIA (madeira em chamas AoE ao redor do jogador)
 *  - MARMITÃO NO COFFEE CORNER COM KETCHUP (Açougue: cura 50% do HP)
 *  - MANIFESTAÇÃO COMUNISTA (Tonegi: invoca comunistas vermelhos)
 *  - Chamar Perna e Bruno (Piri: invoca dois aliados hiperpoderosos)
 *  - Garras da Tia Lia (varredura sequencial de garras de gato)
 *  - Prisão do Malbec (prende inimigos próximos com cordas por 3s)
 *  - Six or Seven (foto transparente + enxurrada de projéteis "6" e "7" com dano por colisão)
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
    this.clawSweeps = [];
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
      case 'perna_e_bruno':
        return this.triggerPernaEBruno(attack, owner);
      case 'tia_lia_claws':
        return this.triggerTiaLiaClaws(attack, owner, targets);
      case 'malbec_prison':
        return this.triggerMalbecPrison(attack, owner, targets);
      case 'six_or_seven':
        return this.triggerSixOrSeven(attack, owner);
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

    this.effects?.announce?.('MARMITÃO NO COFFEE CORNER COM KETCHUP!', {
      color: '#f87171',
      size: 30,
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

  // ---- MANIFESTAÇÃO COMUNISTA (Tonegi: comunistas vermelhos) ------------------------------

  triggerCommunistRally(attack, owner = this.player) {
    const origin = this._getOrigin(owner);
    const cfg = attack.summons ?? {
      count: 7,
      lifetimeMs: 5500,
      baseDamage: 18,
      color: 0xdc2626,
      overlayTexture: 'tonegi_comunismo',
    };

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
      size: 36,
      holdMs: 1100,
    });
    this.effects?.flash?.(180, 220, 38, 38);
    this.effects?.shake?.(220, 0.007);
    this._showTransparentOverlay(cfg.overlayTexture ?? 'tonegi_comunismo', {
      alpha: 0.34,
      durationMs: 1300,
    });

    return { spawnedCount: spawned.length };
  }

  // ---- Chamar Perna e Bruno (Piri: 2 aliados hiperpoderosos) ------------------------------

  triggerPernaEBruno(attack, owner = this.player) {
    const origin = this._getOrigin(owner);
    const facing = owner?.facing ?? 1;
    const cfg = attack.summons ?? {
      lifetimeMs: 7500,
      baseDamage: 38,
      moveSpeed: 330,
      knockback: 54,
      hp: 999,
      allies: [
        { name: 'Perna', variant: 'perna', color: 0x10b981 },
        { name: 'Bruno', variant: 'bruno', color: 0x3b82f6 },
      ],
    };

    const spawned = [];
    if (this.antManager?.spawnAlly) {
      const allies = cfg.allies ?? [
        { name: 'Perna', variant: 'perna', color: 0x10b981 },
        { name: 'Bruno', variant: 'bruno', color: 0x3b82f6 },
      ];
      allies.forEach((spec, idx) => {
        const offsetX =
          typeof spec.spawnOffsetX === 'number'
            ? facing * spec.spawnOffsetX
            : facing * (idx === 0 ? 56 : -56);
        const ally = this.antManager.spawnAlly(origin.x + offsetX, origin.y - 8, {
          lifetimeMs: cfg.lifetimeMs ?? 7500,
          baseDamage: spec.baseDamage ?? cfg.baseDamage ?? 38,
          moveSpeed: spec.moveSpeed ?? cfg.moveSpeed ?? 330,
          knockback: spec.knockback ?? cfg.knockback ?? 54,
          hp: cfg.hp ?? 999,
          variant: spec.variant,
          color: spec.color,
          label: spec.name,
          flankSide: spec.flankSide ?? (idx === 0 ? -1 : 1),
          attackPose: spec.attackPose ?? 'light',
        });
        if (ally) spawned.push(ally);
      });
    }

    this.effects?.announce?.('CHAMAR PERNA E BRUNO!', {
      color: '#10b981',
      size: 38,
      holdMs: 1000,
    });
    this.effects?.flash?.(160, 16, 185, 129);
    this.effects?.shake?.(220, 0.008);
    this.effects?.ring?.(origin.x, origin.y, 0x10b981, {
      radius: 110,
      durationMs: 420,
      width: 6,
    });

    return { spawnedCount: spawned.length, names: spawned.map((a) => a.label ?? a.variant) };
  }

  // ---- Garras da Tia Lia (varredura sequencial de garras de gato) -------------------------

  triggerTiaLiaClaws(attack, owner = this.player, targets = []) {
    const origin = this._getOrigin(owner);
    const facing = owner?.facing ?? 1;
    const cfg = attack.claws ?? {
      count: 6,
      stepIntervalMs: 90,
      stepSpacing: 80,
      width: 92,
      height: 112,
      color: 0xf472b6,
    };

    const sweep = {
      owner,
      attack,
      originX: origin.x,
      originY: origin.y,
      facing,
      count: cfg.count ?? 6,
      stepIntervalMs: cfg.stepIntervalMs ?? 90,
      stepSpacing: cfg.stepSpacing ?? 80,
      width: cfg.width ?? 92,
      height: cfg.height ?? 112,
      color: cfg.color ?? 0xf472b6,
      nextStep: 0,
      timerMs: 0,
      totalHits: 0,
    };

    this.effects?.announce?.('GARRAS DA TIA LIA!', {
      color: '#f472b6',
      size: 38,
      holdMs: 900,
    });
    this.effects?.shake?.(200, 0.007);

    // Dispara a primeira garra imediatamente
    this._fireClawStep(sweep, targets);
    if (sweep.nextStep < sweep.count) {
      this.clawSweeps.push(sweep);
    }

    return { count: sweep.count, immediateHits: sweep.totalHits };
  }

  _fireClawStep(sweep, targets = []) {
    const idx = sweep.nextStep;
    sweep.nextStep += 1;
    sweep.timerMs = sweep.stepIntervalMs;

    const cx = sweep.originX + sweep.facing * (64 + idx * sweep.stepSpacing);
    const cy = sweep.originY - 6;
    const clawRect = {
      x: cx - sweep.width / 2,
      y: cy - sweep.height / 2,
      width: sweep.width,
      height: sweep.height,
    };

    for (const target of targets) {
      if (!target || target.isDead?.() || target.isInvulnerable?.()) continue;
      const hurtbox = target.getHurtbox ? target.getHurtbox() : target.hurtbox;
      if (Hitbox.intersects(clawRect, hurtbox)) {
        this._dealAttackDamage(sweep.attack, sweep.owner, target, sweep.facing);
        sweep.totalHits += 1;
      }
    }

    // Visual de 3 marcas paralelas de garra de gato rasgando o ar
    if (this.scene?.add?.graphics) {
      const g = this.scene.add.graphics({ x: cx, y: cy }).setDepth(52);
      const d = sweep.facing;
      const offsets = [-22, 0, 22];
      for (const oy of offsets) {
        g.lineStyle(6, sweep.color, 0.45);
        g.lineBetween(-d * 34, oy - 28, d * 34, oy + 28);
        g.lineStyle(2.8, 0xfdf2f8, 0.95);
        g.lineBetween(-d * 30, oy - 24, d * 30, oy + 24);
      }
      this._trackTempVisual(g, 280, (elapsed, dur) => {
        g.alpha = Math.max(0, 1 - elapsed / dur);
      });
    }
    this.effects?.sparks?.(cx, cy, sweep.color, 10, {
      speed: [90, 240],
      lifespan: 240,
      scale: 0.9,
    });
  }

  _updateClawSweeps(deltaMs, targets = []) {
    for (let i = this.clawSweeps.length - 1; i >= 0; i -= 1) {
      const sweep = this.clawSweeps[i];
      sweep.timerMs -= deltaMs;
      while (sweep.timerMs <= 0 && sweep.nextStep < sweep.count) {
        this._fireClawStep(sweep, targets);
      }
      if (sweep.nextStep >= sweep.count) {
        this.clawSweeps.splice(i, 1);
      }
    }
  }

  // ---- Prisão do Malbec (prende inimigos próximos com cordas por 3s) ----------------------

  triggerMalbecPrison(attack, owner = this.player, targets = []) {
    const origin = this._getOrigin(owner);
    const radius = attack.prison?.radius ?? 310;
    const durationMs = attack.prison?.durationMs ?? 3000;
    const color = attack.prison?.color ?? 0x9f1239;
    const trappedTargets = [];

    for (const target of targets) {
      if (!target || target.isDead?.() || target.isInvulnerable?.()) continue;
      const tOrigin = target.getCombatOrigin
        ? target.getCombatOrigin()
        : { x: target.x ?? 0, y: target.y ?? 0 };
      const dist = Math.hypot(tOrigin.x - origin.x, tOrigin.y - origin.y);
      if (dist <= radius) {
        const applied = target.trap?.(durationMs);
        if (applied !== false) {
          trappedTargets.push(target);
          this.effects?.ring?.(tOrigin.x, tOrigin.y, 0xd97706, {
            radius: 44,
            durationMs: 360,
            width: 5,
          });
        }
      }
    }

    this.effects?.announce?.('PRISÃO DO MALBEC!', {
      color: '#fb7185',
      size: 38,
      holdMs: 950,
    });
    this.effects?.ring?.(origin.x, origin.y, color, {
      radius,
      durationMs: 440,
      width: 6,
    });
    this.effects?.sparks?.(origin.x, origin.y, 0xd97706, 24, {
      speed: [100, 320],
      lifespan: 380,
      scale: 1.1,
    });
    this.effects?.shake?.(180, 0.006);

    return { trappedCount: trappedTargets.length, durationMs, radius };
  }

  // ---- Six or Seven (foto transparente + enxurrada de projéteis "6" e "7") ----------------

  triggerSixOrSeven(attack, owner = this.player) {
    const origin = this._getOrigin(owner);
    const cfg = attack.lightning ?? {
      overlayTexture: 'combo_67',
      overlayAlpha: 0.42,
      durationMs: 1800,
      boltCount: 40,
      speedMin: 460,
      speedMax: 720,
      maxRange: 940,
      lifetimeMs: 1850,
      radius: 18,
      color: 0xfacc15,
    };

    const boltCount = cfg.boltCount ?? 40;
    const speedMin = cfg.speedMin ?? 460;
    const speedMax = cfg.speedMax ?? 720;
    const maxRange = cfg.maxRange ?? 940;
    const lifetimeMs = cfg.lifetimeMs ?? 1850;
    const radius = cfg.radius ?? 18;

    const spawnedProjectiles = [];
    for (let i = 0; i < boltCount; i += 1) {
      const angle = (i / boltCount) * Math.PI * 2;
      const ringFactor = i % 2 === 0 ? 1 : 0.78;
      const speed = (speedMin + ((i % 4) / 3) * (speedMax - speedMin)) * ringFactor;
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      const glyph = i % 2 === 0 ? '6' : '7';

      const proj = new PlayerProjectile(this.scene, {
        attacker: owner,
        attack,
        x: origin.x + Math.cos(angle) * 18,
        y: origin.y + Math.sin(angle) * 18,
        vx,
        vy,
        speed,
        radius,
        maxRange,
        lifetimeMs,
        color: cfg.color ?? 0xfacc15,
        glyph,
        glyphColor: glyph === '6' ? '#facc15' : '#38bdf8',
        ignoreGround: true,
        onHit: (target, hitInfo) => this.onHit?.(target, hitInfo),
      });
      this.projectiles.push(proj);
      spawnedProjectiles.push(proj);
    }

    this.effects?.announce?.('SIX OR SEVEN!', {
      color: '#facc15',
      size: 46,
      holdMs: 1200,
    });
    this.effects?.flash?.(240, 250, 204, 21);
    this.effects?.shake?.(340, 0.011);

    this._showTransparentOverlay(cfg.overlayTexture ?? 'combo_67', {
      alpha: cfg.overlayAlpha ?? 0.42,
      durationMs: cfg.durationMs ?? 1800,
    });

    return {
      projectileCount: spawnedProjectiles.length,
      maxRange,
      overlayTexture: cfg.overlayTexture ?? 'combo_67',
    };
  }

  _showTransparentOverlay(textureKey, { alpha = 0.4, durationMs = 1500 } = {}) {
    if (!this.scene?.add?.image) return null;
    if (this.scene.textures?.exists && !this.scene.textures.exists(textureKey)) {
      return null;
    }
    const width = this.scene.logicalWidth ?? 960;
    const height = this.scene.logicalHeight ?? 540;
    const img =
      this.scene.add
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
    // Atualiza projéteis do jogador (Tiro C, Explosão Anti Passarinho, projéteis "6" e "7")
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

    // Atualiza varredura sequencial das Garras da Tia Lia
    this._updateClawSweeps(deltaMs, targets);

    // Atualiza Gorfo Secreto da Cobra
    this._updateCobraBeam(deltaMs, targets);

    // Atualiza visuais temporários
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
    this.clawSweeps = [];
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
