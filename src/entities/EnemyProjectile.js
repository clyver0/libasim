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
      speed = ENEMY_CONFIG.PROJECTILE.DEFAULT_SPEED,
      radius = ENEMY_CONFIG.PROJECTILE.DEFAULT_RADIUS,
      damage = 11,
      knockback = 18,
      maxRange = ENEMY_CONFIG.PROJECTILE.DEFAULT_MAX_RANGE,
      lifetimeMs = ENEMY_CONFIG.PROJECTILE.DEFAULT_LIFETIME_MS,
      color = ENEMY_CONFIG.PROJECTILE.DEFAULT_COLOR,
      attack = null,
    } = {}
  ) {
    projectileSeq += 1;
    this.scene = scene;
    this.id = id ?? `eproj_${projectileSeq}`;
    this.ownerId = ownerId;
    this.x = x;
    this.y = y;
    this.direction = direction >= 0 ? 1 : -1;
    this.speed = Math.max(40, speed);
    this.vx = this.direction * this.speed;
    this.vy = 0;
    this.radius = Math.max(4, radius);
    this.damage = damage;
    this.knockback = knockback;
    this.maxRange = Math.max(60, maxRange);
    this.lifetimeMs = Math.max(100, lifetimeMs);
    this.color = color;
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
      this.destroy();
      return false;
    }

    // Colisão com o jogador
    if (player && !player.isDead?.()) {
      const playerBox = player.getHurtbox?.();
      if (this._intersectsBox(playerBox)) {
        this.hitPlayer = true;
        player.onHit?.({
          damage: this.damage,
          knockback: this.knockback,
          direction: this.direction,
          attack: this.attack,
          projectileId: this.id,
        });
        this.destroy();
        return false;
      }
    }

    this._redrawVisual();
    return true;
  }

  destroy() {
    if (this.destroyed) return;
    this.active = false;
    this.destroyed = true;
    this.visual?.destroy?.();
  }
}
