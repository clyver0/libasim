import { DamageCalculator } from '../combat/DamageCalculator.js';
import { COMBAT } from '../constants/combat.js';
import { TYPOGRAPHY } from '../constants/typography.js';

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
    this.color = color;
    this.glyph = glyph;
    this.ignoreGround = Boolean(ignoreGround);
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
      const origin = target.getCombatOrigin
        ? target.getCombatOrigin()
        : { x: target.x ?? 0, y: target.y ?? 0 };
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
      const hurtbox = target.getHurtbox ? target.getHurtbox() : target.hurtbox;
      if (this._intersectsBox(hurtbox)) {
        if (this.explosive) {
          this._triggerExplosion(targets);
        } else {
          this._applyDamageToTarget(target);
        }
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
