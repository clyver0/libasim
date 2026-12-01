import { ENEMY_CONFIG } from '../constants/enemies.js';

let projectileSeq = 0;

/**
 * Projétil telegrafado disparado pelo arquétipo Ranged.
 * Entidade leve e desacoplada com colisão AABB/círculo contra o jogador,
 * alcance máximo, tempo de vida e destruição limpa ao sair dos limites ou colidir.
 */
export class EnemyProjectile {
  constructor(
    scene,
    {
      id = null,
      ownerId = null,
      x = 0,
      y = 0,
      direction = 1,
      vx = null,
      vy = null,
      speed = ENEMY_CONFIG.PROJECTILE.DEFAULT_SPEED,
      radius = ENEMY_CONFIG.PROJECTILE.DEFAULT_RADIUS,
      damage = 11,
      knockback = 18,
      maxRange = ENEMY_CONFIG.PROJECTILE.DEFAULT_MAX_RANGE,
      lifetimeMs = ENEMY_CONFIG.PROJECTILE.DEFAULT_LIFETIME_MS,
      color = ENEMY_CONFIG.PROJECTILE.DEFAULT_COLOR,
      attack = null,
      explosive = false,
      explosionRadius = 64,
      onExplode = null,
    } = {}
  ) {
    projectileSeq += 1;
    this.scene = scene;
    this.id = id ?? `eproj_${projectileSeq}`;
    this.ownerId = ownerId;
    this.x = x;
    this.y = y;
    this.speed = Math.max(40, speed);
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
    this.damage = damage;
    this.knockback = knockback;
    this.maxRange = Math.max(60, maxRange);
    this.lifetimeMs = Math.max(100, lifetimeMs);
    this.color = color;
    this.explosive = Boolean(explosive);
    this.explosionRadius = Math.max(16, explosionRadius);
    this.onExplode = onExplode;
    this.exploded = false;
    this.attack = attack ?? {
      id: 'ranged_shot',
      name: 'Disparo Telegrafado',
      isRanged: true,
      isCombo: false,
    };

    this.traveledDistance = 0;
    this.elapsedMs = 0;
    this.active = true;
    this.destroyed = false;
    this.hitPlayer = false;

    this.visual = scene?.add?.graphics?.({ x, y }) ?? null;
    this.visual?.setDepth?.(46);
    this._redrawVisual();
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
    if (!this.visual || this.destroyed) return;
    this.visual.clear();
    const r = this.radius;
    const pulse = 1 + Math.sin(this.elapsedMs * 0.025) * 0.14;

    // Cauda energética na direção oposta ao movimento
    this.visual.fillStyle(this.color, 0.25);
    this.visual.fillCircle(-this.direction * r * 1.4, 0, r * 0.85 * pulse);
    this.visual.fillStyle(this.color, 0.35);
    this.visual.fillCircle(0, 0, r * 1.55 * pulse);

    // Núcleo brilhante com contorno escuro de alto contraste
    this.visual.fillStyle(0x020617, 0.9);
    this.visual.fillCircle(0, 0, r + 2);
    this.visual.fillStyle(this.color, 1);
    this.visual.fillCircle(0, 0, r);
    this.visual.fillStyle(0xf8fafc, 0.95);
    this.visual.fillCircle(this.direction * 2, -1, r * 0.45);
    this.visual.setPosition?.(this.x, this.y);
  }

  update(deltaMs, { player = null, worldBounds = null, layout = null } = {}) {
    if (!this.active || this.destroyed) return false;

    const dt = Math.max(0, deltaMs) / 1000;
    const stepX = this.vx * dt;
    const stepY = this.vy * dt;
    this.x += stepX;
    this.y += stepY;
    this.traveledDistance += Math.hypot(stepX, stepY);
    this.elapsedMs += deltaMs;
    this.lifetimeMs -= deltaMs;

    // Limite de alcance ou tempo de vida
    if (this.lifetimeMs <= 0 || this.traveledDistance >= this.maxRange) {
      this.destroy();
      return false;
    }

    // Limites do mundo / paredes laterais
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

    // Colisão com o chão sólido se descer abaixo do nível do solo
    const ground = layout?.ground;
    if (ground && this.y + this.radius >= ground.y - ground.height / 2) {
      this.y = ground.y - ground.height / 2;
      if (this.explosive) {
        this._explode(player);
      }
      this.destroy();
      return false;
    }

    // Colisão com o jogador
    if (player && !player.isDead?.()) {
      const playerBox = player.getHurtbox?.();
      if (this._intersectsBox(playerBox)) {
        if (this.explosive) {
          this._explode(player, { directHit: true });
        } else {
          this.hitPlayer = true;
          player.onHit?.({
            damage: this.damage,
            knockback: this.knockback,
            direction: this.direction,
            attack: this.attack,
            projectileId: this.id,
          });
        }
        this.destroy();
        return false;
      }
    }

    this._redrawVisual();
    return true;
  }

  _explode(player = null, { directHit = false } = {}) {
    if (this.exploded) return;
    this.exploded = true;

    const r = this.explosionRadius;
    if (player && !player.isDead?.() && !this.hitPlayer) {
      const playerBox = player.getHurtbox?.();
      const explosionBox = {
        x: this.x - r,
        y: this.y - r,
        width: r * 2,
        height: r * 2,
      };
      const inRange =
        directHit ||
        (playerBox &&
          explosionBox.x < playerBox.x + playerBox.width &&
          explosionBox.x + explosionBox.width > playerBox.x &&
          explosionBox.y < playerBox.y + playerBox.height &&
          explosionBox.y + explosionBox.height > playerBox.y);

      if (inRange) {
        this.hitPlayer = true;
        const pOrigin = player.getCombatOrigin?.() ?? { x: this.x };
        const dir = pOrigin.x >= this.x ? 1 : -1;
        player.onHit?.({
          damage: this.damage,
          knockback: this.knockback,
          direction: dir,
          attack: this.attack,
          projectileId: this.id,
        });
      }
    }

    // Explosão visual fallback caso não haja EffectsManager externo
    if (this.scene?.add?.circle && this.scene?.tweens?.add) {
      const blast = this.scene.add
        .circle(this.x, this.y, Math.max(10, r * 0.25), this.color, 0.55)
        .setStrokeStyle?.(4, 0xfef08a, 0.95)
        ?.setDepth?.(53);
      if (blast) {
        this.scene.tweens.add({
          targets: blast,
          scale: r / Math.max(10, r * 0.25),
          alpha: 0,
          duration: 280,
          ease: 'Cubic.Out',
          onComplete: () => blast.destroy(),
        });
      }
    }

    this.onExplode?.({
      x: this.x,
      y: this.y,
      radius: r,
      color: this.color,
      projectile: this,
    });
  }

  destroy() {
    if (this.destroyed) return;
    this.active = false;
    this.destroyed = true;
    this.visual?.destroy?.();
  }
}
