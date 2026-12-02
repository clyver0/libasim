import { DamageCalculator } from '../combat/DamageCalculator.js';
import { COMBAT } from '../constants/combat.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { getEntityHurtbox, getEntityOrigin } from '../utils/entityBounds.js';

let playerProjectileSeq = 0;

/**
 * Projétil disparado pelo jogador (botão C = Tiro/Ranged, Explosão Anti Passarinho
 * e projéteis radiais "6"/"7" do combo Six or Seven).
 * Suporta vetor (vx, vy) arbitrário, visual de texto (`glyph`), impacto simples ou
 * explosão em área (`explosive: true`), reutilizando DamageCalculator.
 */
export class PlayerProjectile {
  constructor(
    scene,
    {
      id = null,
      attacker = null,
      attack = null,
      x = 0,
      y = 0,
      direction = 1,
      vx = null,
      vy = null,
      speed = COMBAT.PLAYER_PROJECTILE.DEFAULT_SPEED,
      radius = COMBAT.PLAYER_PROJECTILE.DEFAULT_RADIUS,
      maxRange = COMBAT.PLAYER_PROJECTILE.DEFAULT_MAX_RANGE,
      lifetimeMs = COMBAT.PLAYER_PROJECTILE.DEFAULT_LIFETIME_MS,
      color = COMBAT.PLAYER_PROJECTILE.DEFAULT_COLOR,
      glyph = null,
      glyphColor = null,
      ignoreGround = false,
      piercing = false,
      visualStyle = 'default',
      cardWidth = 18,
      cardHeight = 26,
      cardScale = 1,
      cardAccentColor = null,
      fadeOutStartRatio = 0.78,
      explosive = false,
      explosionRadius = 125,
      onHit = null,
      onExplode = null,
    } = {}
  ) {
    playerProjectileSeq += 1;
    this.scene = scene;
    this.id = id ?? `pproj_${playerProjectileSeq}`;
    this.attacker = attacker;
    this.attack = attack ?? {
      id: 'special',
      type: 'SPECIAL',
      name: 'Tiro',
      isCombo: false,
      isRanged: true,
      baseDamage: 14,
      knockback: 22,
      knockbackY: -90,
      hitstunMs: 180,
      color,
    };
    this.x = x;
    this.y = y;
    this.speed = Math.max(60, speed);
    if (typeof vx === 'number' && typeof vy === 'number') {
      this.vx = vx;
      this.vy = vy;
      this.direction = vx < 0 ? -1 : 1;
    } else {
      this.direction = direction >= 0 ? 1 : -1;
      this.vx = this.direction * this.speed;
      this.vy = 0;
    }
    this.radius = Math.max(4, radius);
    this.maxRange = Math.max(80, maxRange);
    this.lifetimeMs = Math.max(100, lifetimeMs);
    this.initialLifetimeMs = this.lifetimeMs;
    this.color = color;
    this.glyph = glyph;
    this.ignoreGround = Boolean(ignoreGround);
    this.piercing = Boolean(piercing);
    this.hitTargets = new Set();
    this.visualStyle = visualStyle ?? 'default';
    this.cardWidth = Math.max(8, cardWidth);
    this.cardHeight = Math.max(10, cardHeight);
    this.cardScale = Math.max(0.25, cardScale);
    this.cardAccentColor = cardAccentColor ?? color;
    this.fadeOutStartRatio = Math.min(0.95, Math.max(0.1, fadeOutStartRatio));
    this.explosive = Boolean(explosive);
    this.explosionRadius = Math.max(24, explosionRadius);
    this.onHit = onHit;
    this.onExplode = onExplode;

    this.traveledDistance = 0;
    this.elapsedMs = 0;
    this.active = true;
    this.destroyed = false;
    this.hitCount = 0;

    this.visual = null;
    this.textVisual = null;
    if (this.glyph && scene?.add?.text) {
      this.textVisual = scene.add
        .text(x, y, String(this.glyph), {
          fontFamily: TYPOGRAPHY.DISPLAY,
          fontSize: '34px',
          fontStyle: 'bold',
          color: glyphColor ?? (this.glyph === '6' ? '#facc15' : '#38bdf8'),
          stroke: '#020617',
          strokeThickness: 6,
        })
        .setOrigin(0.5)
        .setDepth(116);
    } else {
      this.visual = scene?.add?.graphics?.({ x, y }) ?? null;
      this.visual?.setDepth?.(48);
      this._redrawVisual();
    }
  }

  getBounds() {
    if (this.visualStyle === 'magic_card') {
      const halfW = Math.max(
        this.radius,
        (this.cardWidth * this.cardScale) / 2
      );
      const halfH = Math.max(
        this.radius,
        (this.cardHeight * this.cardScale) / 2
      );
      return {
        x: this.x - halfW,
        y: this.y - halfH,
        width: halfW * 2,
        height: halfH * 2,
      };
    }
    return {
      x: this.x - this.radius,
      y: this.y - this.radius,
      width: this.radius * 2,
      height: this.radius * 2,
    };
  }

  _intersectsBox(box) {
    if (!box) return false;
    const b = this.getBounds();
    return (
      b.x < box.x + box.width &&
      b.x + b.width > box.x &&
      b.y < box.y + box.height &&
      b.y + b.height > box.y
    );
  }

  _redrawVisual() {
    if (this.destroyed) return;
    if (this.textVisual) {
      this.textVisual.setPosition?.(this.x, this.y);
      this.textVisual.rotation = (this.elapsedMs / 1000) * 6 * this.direction;
      return;
    }
    if (!this.visual) return;
    if (this.visualStyle === 'magic_card') {
      this._drawMagicCardVisual();
      return;
    }
    this.visual.clear();
    const r = this.radius;
    const pulse = 1 + Math.sin(this.elapsedMs * 0.03) * 0.14;

    // Rastro energético atrás do projétil
    this.visual.fillStyle(this.color, 0.28);
    this.visual.fillEllipse(-this.direction * r * 1.8, 0, r * 3.4, r * 1.15);
    this.visual.fillStyle(this.color, 0.4);
    this.visual.fillCircle(0, 0, r * (this.explosive ? 1.7 : 1.35) * pulse);

    // Núcleo da bala
    this.visual.fillStyle(0x020617, 0.92);
    this.visual.fillCircle(0, 0, r + 1.8);
    this.visual.fillStyle(this.color, 1);
    this.visual.fillCircle(0, 0, r);
    this.visual.fillStyle(0xfef08a, 0.95);
    this.visual.fillCircle(this.direction * 2, -1, r * 0.45);
    this.visual.setPosition?.(this.x, this.y);
  }

  _drawMagicCardVisual() {
    this.visual.clear();
    const s = this.cardScale;
    const w = this.cardWidth * s;
    const h = this.cardHeight * s;
    const halfW = w / 2;
    const halfH = h / 2;
    const pad = Math.max(1.5, 2 * s);

    // Brilho mágico atrás da carta
    this.visual.fillStyle(this.cardAccentColor, 0.28);
    this.visual.fillRoundedRect?.(
      -halfW - pad * 1.4,
      -halfH - pad * 1.4,
      w + pad * 2.8,
      h + pad * 2.8,
      Math.max(3, 4 * s)
    );

    // Borda preta clássica de carta de Magic
    this.visual.fillStyle(0x090d16, 0.98);
    this.visual.fillRoundedRect?.(-halfW, -halfH, w, h, Math.max(2, 3 * s));

    // Moldura dourada/bege
    this.visual.fillStyle(0xd97706, 0.95);
    this.visual.fillRoundedRect?.(
      -halfW + pad,
      -halfH + pad,
      w - pad * 2,
      h - pad * 2,
      Math.max(1.5, 2 * s)
    );

    // Arte superior com cor da mana
    this.visual.fillStyle(this.cardAccentColor, 0.95);
    this.visual.fillRect?.(
      -halfW + pad * 1.6,
      -halfH + pad * 2,
      w - pad * 3.2,
      h * 0.42
    );

    // Caixa de texto inferior
    this.visual.fillStyle(0xfef3c7, 0.92);
    this.visual.fillRect?.(
      -halfW + pad * 1.6,
      pad * 0.6,
      w - pad * 3.2,
      h * 0.34
    );

    // Fade-out rápido no trecho final do alcance/tempo de vida
    const rangeProgress = this.maxRange > 0 ? this.traveledDistance / this.maxRange : 0;
    const timeProgress =
      this.initialLifetimeMs > 0
        ? 1 - Math.max(0, this.lifetimeMs) / this.initialLifetimeMs
        : 0;
    const progress = Math.max(rangeProgress, timeProgress);
    const alpha =
      progress > this.fadeOutStartRatio
        ? Math.max(
            0,
            1 - (progress - this.fadeOutStartRatio) / (1 - this.fadeOutStartRatio)
          )
        : 1;
    this.visual.setAlpha?.(alpha);
    this.visual.setPosition?.(this.x, this.y);
    this.visual.rotation = (this.elapsedMs / 1000) * 9 * this.direction;
  }

  _applyDamageToTarget(target, directionOverride = null) {
    const attackerStats = this.attacker?.state?.getCombatStats
      ? this.attacker.state.getCombatStats()
      : this.attacker?.state?.effectiveStats ?? this.attacker?.stats ?? {};
    const targetStats = target?.state?.getCombatStats
      ? target.state.getCombatStats()
      : target?.state?.effectiveStats ?? target?.stats ?? {};

    const damage = DamageCalculator.calculateDamage({
      attack: this.attack,
      attackerStats,
      targetStats,
    });

    const dir = directionOverride ?? this.direction;
    const hitInfo = {
      attackInstanceId: playerProjectileSeq,
      attack: this.attack,
      damage,
      knockback: this.attack.knockback ?? 20,
      direction: dir,
      directionVector: { x: dir, y: 0 },
      projectileId: this.id,
      fromSpecial: Boolean(this.attack?.isCharacterSpecial),
    };

    target.onHit?.(hitInfo);
    this.onHit?.(target, hitInfo);
    this.hitCount += 1;
    return hitInfo;
  }

  _triggerExplosion(targets = []) {
    const hitTargets = [];
    for (const target of targets) {
      if (!target || target.isDead?.() || target.isInvulnerable?.()) continue;
      const origin = getEntityOrigin(target);
      const dist = Math.hypot(origin.x - this.x, origin.y - this.y);
      if (dist <= this.explosionRadius) {
        const dir = origin.x >= this.x ? 1 : -1;
        this._applyDamageToTarget(target, dir);
        hitTargets.push(target);
      }
    }
    this.onExplode?.({
      x: this.x,
      y: this.y,
      radius: this.explosionRadius,
      color: this.color,
      hitCount: hitTargets.length,
    });
  }

  update(deltaMs, { targets = [], worldBounds = null, layout = null } = {}) {
    if (!this.active || this.destroyed) return false;

    const dt = Math.max(0, deltaMs) / 1000;
    const stepX = this.vx * dt;
    const stepY = this.vy * dt;
    this.x += stepX;
    this.y += stepY;
    this.traveledDistance += Math.hypot(stepX, stepY);
    this.elapsedMs += deltaMs;
    this.lifetimeMs -= deltaMs;

    // Colisão com alvos
    for (const target of targets) {
      if (!target || target.isDead?.() || target.isInvulnerable?.()) continue;
      const targetKey = target.id ?? target;
      if (this.piercing && this.hitTargets.has(targetKey)) continue;
      const hurtbox = getEntityHurtbox(target);
      if (this._intersectsBox(hurtbox)) {
        if (this.explosive) {
          this._triggerExplosion(targets);
          this.destroy();
          return false;
        }
        if (this.piercing) {
          this.hitTargets.add(targetKey);
          this._applyDamageToTarget(target);
          continue;
        }
        this._applyDamageToTarget(target);
        this.destroy();
        return false;
      }
    }

    // Limite de alcance ou tempo de vida
    if (this.lifetimeMs <= 0 || this.traveledDistance >= this.maxRange) {
      if (this.explosive) {
        this._triggerExplosion(targets);
      }
      this.destroy();
      return false;
    }

    // Limites do mundo
    if (worldBounds) {
      if (
        this.x - this.radius < worldBounds.left ||
        this.x + this.radius > worldBounds.right ||
        (typeof worldBounds.top === 'number' && this.y < worldBounds.top) ||
        (typeof worldBounds.bottom === 'number' && this.y > worldBounds.bottom)
      ) {
        this.destroy();
        return false;
      }
    }

    // Colisão com o chão (ignorada para projéteis radiais como "6" e "7")
    const ground = layout?.ground;
    if (
      !this.ignoreGround &&
      ground &&
      this.y + this.radius >= ground.y - ground.height / 2
    ) {
      if (this.explosive) {
        this._triggerExplosion(targets);
      }
      this.destroy();
      return false;
    }

    this._redrawVisual();
    return true;
  }

  destroy() {
    if (this.destroyed) return;
    this.active = false;
    this.destroyed = true;
    this.visual?.destroy?.();
    this.textVisual?.destroy?.();
  }
}
