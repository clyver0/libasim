import { ANT_CONFIG } from '../constants/expansion.js';
import { PHYSICS } from '../constants/physics.js';
import { CHARACTER_BODY_SCALE } from '../data/characters.js';
import { CharacterAppearanceSystem } from '../systems/CharacterAppearanceSystem.js';

/**
 * Desenha uma formiga estilizada (cabeça, tórax, abdômen, patas animadas e antenas)
 * em um objeto Graphics. Coordenadas relativas ao centro do corpo físico.
 */
export function drawAnt(
  graphics,
  { color = 0x1f2937, facing = 1, timeMs = 0, scale = 1, flash = false, variant = 'ant' } = {}
) {
  if (!graphics) return;
  graphics.clear();
  const c = flash ? 0xffffff : color;
  const d = facing >= 0 ? 1 : -1;
  const s = scale;
  const t = timeMs * 0.03;

  if (
    variant === 'mini_tonegi' ||
    variant === 'communist' ||
    variant === 'perna' ||
    variant === 'bruno'
  ) {
    const stride = Math.sin(t) * 5 * s;
    const isCom = variant === 'communist';
    const isBrawler = variant === 'perna' || variant === 'bruno';
    // Aura poderosa para Perna e Bruno
    if (isBrawler) {
      graphics.fillStyle(c, 0.22);
      graphics.fillCircle(0, -4 * s, 14 * s);
    }
    // Corpo stick-figure
    graphics.lineStyle((isBrawler ? 3.2 : 2.4) * s, c, 1);
    graphics.lineBetween(0, -10 * s, 0, 1 * s); // tronco
    graphics.lineBetween(0, 1 * s, stride, 8 * s); // perna 1
    graphics.lineBetween(0, 1 * s, -stride, 8 * s); // perna 2
    graphics.lineBetween(0, -6 * s, d * 8 * s, -4 * s); // braço frente
    graphics.lineBetween(0, -6 * s, -d * 5 * s, -3 * s); // braço trás

    // Cabeça
    graphics.fillStyle(c, 1);
    graphics.fillCircle(0, -13 * s, (isBrawler ? 4.8 : 4.2) * s);

    if (isCom) {
      // Placa / bandeira vermelha erguida
      graphics.lineStyle(1.6 * s, 0xfef08a, 1);
      graphics.lineBetween(d * 7 * s, -4 * s, d * 9 * s, -22 * s);
      graphics.fillStyle(0xdc2626, 1);
      graphics.fillRect(d * 9 * s - (d < 0 ? 12 * s : 0), -23 * s, 12 * s, 8 * s);
      graphics.fillStyle(0xfacc15, 1);
      graphics.fillCircle(d * 15 * s - (d < 0 ? 12 * s : 0), -19 * s, 1.8 * s);
    } else if (isBrawler) {
      // Luvas brilhantes de impacto
      graphics.fillStyle(0xfacc15, 1);
      graphics.fillCircle(d * 8.5 * s, -4 * s, 3 * s);
    } else {
      // Faixa ninja do Mini-Tonegi
      graphics.fillStyle(0xef4444, 1);
      graphics.fillRect(-4.2 * s, -15 * s, 8.4 * s, 2 * s);
      graphics.lineStyle(1.6 * s, 0xef4444, 1);
      graphics.lineBetween(-d * 4 * s, -14 * s, -d * 9 * s, -12 * s + Math.sin(t) * 2 * s);
    }
    return;
  }

  // Patas (6) com ciclo alternado
  graphics.lineStyle(1.2 * s, 0x0f172a, 1);
  for (let i = 0; i < 3; i += 1) {
    const baseX = d * (-2 + i * 3.2) * s;
    const swing = Math.sin(t + i * 2.1) * 2.2 * s;
    graphics.lineBetween(baseX, 1 * s, baseX + swing, 5 * s);
    graphics.lineBetween(baseX, 1 * s, baseX - swing, 5 * s);
  }

  // Abdômen, tórax e cabeça
  graphics.fillStyle(c, 1);
  graphics.fillCircle(-d * 6 * s, 0, 4.3 * s);
  graphics.fillCircle(0, -0.5 * s, 3.1 * s);
  graphics.fillCircle(d * 5.2 * s, -1 * s, 2.7 * s);

  // Brilho e olho
  graphics.fillStyle(0xffffff, 0.35);
  graphics.fillCircle(-d * 7 * s, -1.6 * s, 1.1 * s);
  graphics.fillStyle(0xf8fafc, 1);
  graphics.fillCircle(d * 6.2 * s, -1.6 * s, 0.9 * s);

  // Antenas
  graphics.lineStyle(1 * s, 0x0f172a, 1);
  const wig = Math.sin(t * 0.7) * 1.2 * s;
  graphics.lineBetween(d * 6.5 * s, -2.8 * s, d * 10 * s, -6.5 * s + wig);
  graphics.lineBetween(d * 5 * s, -3.2 * s, d * 8 * s, -7.5 * s - wig);
}

/**
 * Decisão de movimento pura da formiga (testável sem engine): persegue o alvo no eixo X e
 * salta quando o alvo está acima ou quando bate em um obstáculo lateral.
 */
export function decideAntMove({
  x,
  y,
  targetX,
  targetY,
  grounded,
  blockedSide = false,
  jumpCooldownMs = 0,
  jumpTriggerY = ANT_CONFIG.JUMP_HEIGHT_TRIGGER_Y,
  stopDistance = 3,
}) {
  const dx = targetX - x;
  const dir = Math.abs(dx) > stopDistance ? Math.sign(dx) : 0;
  const targetAbove = y - targetY > jumpTriggerY;
  const jump = Boolean(grounded && jumpCooldownMs <= 0 && (targetAbove || (blockedSide && dir !== 0)));
  return { dir, jump };
}

/**
 * Formiga: usada como inimigo hostil (chuva da Fase 4) e como auxiliar do Tonegi.
 * Mantém corpo físico dedicado + visual Graphics, e expõe a interface de alvo do CombatSystem
 * (`id`, `isDead`, `isInvulnerable`, `getHurtbox`, `onHit`, `stats`).
 */
export class Ant {
  constructor(
    scene,
    x,
    y,
    {
      id,
      faction = 'hostile',
      variant = 'ant',
      color = null,
      label = null,
      flankSide = 0,
      attackPose = 'light',
      bodyScale = null,
      visualTypes = null,
      stats,
      onDeath = null,
    } = {}
  ) {
    this.scene = scene;
    this.id = id;
    this.faction = faction;
    this.variant = variant;
    this.label = label;
    this.flankSide = flankSide;
    this.attackPose = attackPose;
    this.attackAnimTimerMs = 0;
    this.attackAnimTotalMs = 220;
    this.hurtCooldownMs = 0;
    this._attackToggle = 0;
    this.stats = { damageReduction: 0 };
    this.hp = stats.hp;
    this.maxHp = stats.hp;
    this.damage = stats.damage;
    this.moveSpeed = stats.moveSpeed;
    this.jumpVelocity = stats.jumpVelocity;
    this.knockback = stats.knockback ?? 0;
    this.contactCooldownMaxMs = stats.contactCooldownMs ?? 600;
    this.lifetimeMs = stats.lifetimeMs ?? 10000;
    this.onDeath = onDeath;

    this.facing = 1;
    this.dead = false;
    this.destroyed = false;
    this.contactCooldownMs = 0;
    this.jumpCooldownMs = 0;
    this.flashMs = 0;
    this.knockbackTimerMs = 0;
    this.animTimeMs = Math.random() * 400;
    this._redrawTimerMs = 0;
    this._isTonegiClone = variant === 'mini_tonegi';
    this._isPlayerStyleAlly =
      variant === 'perna' || variant === 'bruno' || this._isTonegiClone;
    this.bodyScale = bodyScale ?? (this._isTonegiClone ? CHARACTER_BODY_SCALE.SMALL : 1);
    this.baseVisualTypes =
      visualTypes ??
      (this._isTonegiClone
        ? ['ninja_headband', 'rocket_shoes']
        : ['boxing_gloves', 'hero_cape']);
    this.visualScale = this._isTonegiClone
      ? this.bodyScale
      : this._isPlayerStyleAlly
        ? 1.05
        : variant === 'communist'
          ? 1.15
          : faction === 'ally'
            ? 0.95
            : 0.85;
    this.color =
      color ??
      (variant === 'communist'
        ? 0xdc2626
        : faction === 'ally'
          ? 0xfbbf24
          : 0x1f2937);

    const w = this._isTonegiClone
      ? Math.round(PHYSICS.PLAYER_BODY_WIDTH * this.bodyScale)
      : this._isPlayerStyleAlly
        ? PHYSICS.PLAYER_BODY_WIDTH
        : ANT_CONFIG.BODY_WIDTH;
    const h = this._isTonegiClone
      ? Math.round(PHYSICS.PLAYER_BODY_HEIGHT * this.bodyScale)
      : this._isPlayerStyleAlly
        ? PHYSICS.PLAYER_BODY_HEIGHT
        : ANT_CONFIG.BODY_HEIGHT;
    this.collider = scene.add.rectangle(x, y, w, h, 0xffffff, 0);
    scene.physics.add.existing(this.collider);
    this.body = this.collider.body;
    this.body.setCollideWorldBounds?.(true);
    this.body.setSize(w, h);

    this.visual = scene.add.graphics({ x, y }).setDepth(14);
    if (this._isTonegiClone) {
      this.visual.setScale?.(this.bodyScale);
    }
    this._labelOffsetY = this._isPlayerStyleAlly ? -44 : -34;
    this.labelText =
      label && scene.add?.text
        ? scene.add
            .text(x, y + this._labelOffsetY, label, {
              fontSize: '12px',
              fontStyle: 'bold',
              color: '#f8fafc',
              stroke: '#020617',
              strokeThickness: 3,
            })
            .setOrigin(0.5)
            .setDepth(16)
        : null;
    this._redrawVisual();

    this._onPostUpdate = () => this.syncVisualToBody();
    scene.events?.on?.('postupdate', this._onPostUpdate);
  }

  triggerAttackAnim(durationMs = 220, pose = null) {
    if (pose) this.attackPose = pose;
    this.attackAnimTotalMs = Math.max(1, durationMs);
    this.attackAnimTimerMs = Math.max(this.attackAnimTimerMs, durationMs);
  }

  _redrawVisual() {
    if (!this.visual || this.destroyed) return;
    if (this._isPlayerStyleAlly) {
      const pose = this.attackAnimTimerMs > 0 ? this.attackPose : 'idle';
      const attackProgress =
        this.attackAnimTimerMs > 0
          ? 1 - this.attackAnimTimerMs / Math.max(1, this.attackAnimTotalMs)
          : 0;
      CharacterAppearanceSystem.renderCharacter(this.visual, {
        color: this.flashMs > 0 ? 0xffffff : this.color,
        facing: this.facing,
        pose,
        footY: PHYSICS.PLAYER_BODY_HEIGHT / 2,
        baseVisualTypes: this.baseVisualTypes,
        motion: {
          animTimeMs: this.animTimeMs,
          vx: this.body?.velocity?.x ?? 0,
          vy: this.body?.velocity?.y ?? 0,
          grounded: this.isGrounded(),
          attackProgress,
        },
      });
      return;
    }
    drawAnt(this.visual, {
      color: this.color,
      facing: this.facing,
      timeMs: this.animTimeMs,
      scale: this.visualScale,
      flash: this.flashMs > 0,
      variant: this.variant,
    });
  }

  isDead() {
    return this.dead;
  }

  isInvulnerable() {
    return false;
  }

  isGrounded() {
    return Boolean(this.body?.blocked?.down || this.body?.touching?.down);
  }

  getCombatOrigin() {
    return { x: this.body.x + this.body.halfWidth, y: this.body.y + this.body.halfHeight };
  }

  getHurtbox() {
    return { x: this.body.x, y: this.body.y, width: this.body.width, height: this.body.height };
  }

  onHit(hitInfo) {
    if (this.dead) return false;
    this.hp -= Math.max(1, hitInfo?.damage ?? 1);
    this.flashMs = 90;
    const dir = hitInfo?.direction ?? 1;
    this.body.setVelocityX?.(dir * (hitInfo?.knockback ?? 0) * 5);
    this.knockbackTimerMs = 140;
    if (this.hp <= 0) this.kill('hit');
    return true;
  }

  /** Mata a formiga uma única vez e notifica o dono (efeitos visuais, contagem etc.). */
  kill(reason = 'killed') {
    if (this.dead) return false;
    this.dead = true;
    this.deathReason = reason;
    this.body.enable = false;
    this.onDeath?.(this, reason);
    return true;
  }

  /** `move` vem de `decideAntMove`. */
  update(deltaMs, move) {
    if (this.dead || this.destroyed) return;
    this.animTimeMs += deltaMs;
    this.lifetimeMs -= deltaMs;
    if (this.contactCooldownMs > 0) this.contactCooldownMs = Math.max(0, this.contactCooldownMs - deltaMs);
    if (this.jumpCooldownMs > 0) this.jumpCooldownMs = Math.max(0, this.jumpCooldownMs - deltaMs);
    if (this.flashMs > 0) this.flashMs = Math.max(0, this.flashMs - deltaMs);
    if (this.hurtCooldownMs > 0) {
      this.hurtCooldownMs = Math.max(0, this.hurtCooldownMs - deltaMs);
    }
    if (this.attackAnimTimerMs > 0) {
      this.attackAnimTimerMs = Math.max(0, this.attackAnimTimerMs - deltaMs);
    }

    if (this.lifetimeMs <= 0) {
      this.kill('expired');
      return;
    }

    if (this.knockbackTimerMs > 0) {
      this.knockbackTimerMs -= deltaMs;
    } else if (move) {
      this.body.setVelocityX(move.dir * this.moveSpeed);
      if (move.dir !== 0) this.facing = move.dir >= 0 ? 1 : -1;
      if (move.jump) {
        this.body.setVelocityY(this.jumpVelocity);
        this.jumpCooldownMs = ANT_CONFIG.JUMP_COOLDOWN_MS;
      }
    }

    this._redrawTimerMs -= deltaMs;
    if (this._redrawTimerMs <= 0) {
      this._redrawTimerMs = this._isPlayerStyleAlly ? 25 : 50;
      this._redrawVisual();
    }
  }

  syncVisualToBody() {
    if (this.destroyed || !this.body) return;
    const cx = this.body.x + this.body.halfWidth;
    const cy = this.body.y + this.body.halfHeight;
    this.visual?.setPosition(cx, cy);
    this.labelText?.setPosition?.(cx, cy + (this._labelOffsetY ?? -34));
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene?.events?.off?.('postupdate', this._onPostUpdate);
    this.visual?.destroy();
    this.labelText?.destroy?.();
    this.collider?.destroy();
  }
}
