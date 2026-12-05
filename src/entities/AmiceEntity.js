import { MIGUEL_CONFIG } from '../constants/boss.js';
import { TYPOGRAPHY } from '../constants/typography.js';

/**
 * NPC Amice — atravessa a arena devagar durante o Evento da Amice, vindo sempre
 * do lado oposto ao que o Miguel está, abrindo a janela única de vulnerabilidade.
 * Renderização procedural provisória pronta para receber spritesheet definitivo (#23).
 */
export class AmiceEntity {
  constructor(
    scene,
    {
      arenaLeft = 0,
      arenaWidth = 960,
      groundTopY = 480,
      startFromLeft = true,
      onFinishedCrossing = null,
    } = {}
  ) {
    this.scene = scene;
    this.arenaLeft = arenaLeft;
    this.arenaWidth = arenaWidth;
    this.groundTopY = groundTopY;
    this.direction = startFromLeft ? 1 : -1;
    this.onFinishedCrossing = onFinishedCrossing;

    const pad = 42;
    this.x = startFromLeft ? arenaLeft - pad : arenaLeft + arenaWidth + pad;
    this.y = groundTopY;
    this.exitX = startFromLeft ? arenaLeft + arenaWidth + pad : arenaLeft - pad;

    this.walkSpeed = MIGUEL_CONFIG.AMICE.WALK_SPEED;
    this.hurrying = false;
    this.finished = false;
    this.destroyed = false;
    this.animTimeMs = 0;

    this.visual = scene?.add?.graphics?.() ?? null;
    this.visual?.setDepth?.(43);

    this.nameLabel =
      scene?.add
        ?.text?.(this.x, this.y - MIGUEL_CONFIG.AMICE.BODY_HEIGHT - 16, 'AMICE', {
          fontFamily: TYPOGRAPHY.DISPLAY,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#fbcfe8',
          stroke: '#090d16',
          strokeThickness: 4,
        })
        ?.setOrigin?.(0.5)
        ?.setDepth?.(45) ?? null;

    this._redraw();
  }

  hurryExit() {
    this.hurrying = true;
  }

  update(deltaMs) {
    if (this.destroyed || this.finished) return;
    const dt = Math.max(0, deltaMs ?? 0) / 1000;
    this.animTimeMs += Math.max(0, deltaMs ?? 0);

    const speed = this.hurrying
      ? MIGUEL_CONFIG.AMICE.EXIT_FAST_SPEED
      : this.walkSpeed;
    this.x += this.direction * speed * dt;

    const reachedEnd =
      this.direction > 0 ? this.x >= this.exitX : this.x <= this.exitX;
    if (reachedEnd) {
      this.finished = true;
      this.onFinishedCrossing?.(this);
      this.destroy();
      return;
    }

    this._redraw();
  }

  _redraw() {
    if (!this.visual || this.destroyed) return;
    const g = this.visual;
    g.clear();

    const x = this.x;
    const y = this.y;
    const stepBob = Math.abs(Math.sin(this.animTimeMs * 0.008)) * 3.5;
    const legSwing = Math.sin(this.animTimeMs * 0.008) * 6;
    const dir = this.direction;

    // Sombra suave no chão
    g.fillStyle(0x020617, 0.35);
    g.fillEllipse(x, y - 2, 34, 9);

    // Aura romântica sutil ao redor da Amice
    g.fillStyle(0xf472b6, 0.14);
    g.fillCircle(x, y - 34 - stepBob, 28 + Math.sin(this.animTimeMs * 0.006) * 3);

    // Pernas caminhando
    g.lineStyle(4, 0xfde2e4, 1);
    g.lineBetween(x - 4, y - 20 - stepBob, x - 4 + legSwing, y - 2);
    g.lineBetween(x + 4, y - 20 - stepBob, x + 4 - legSwing, y - 2);

    // Vestido rosa/lilás
    g.fillStyle(0xec4899, 1);
    g.lineStyle(2, 0x831843, 1);
    g.beginPath();
    g.moveTo(x - 8, y - 42 - stepBob);
    g.lineTo(x + 8, y - 42 - stepBob);
    g.lineTo(x + 14, y - 16 - stepBob);
    g.lineTo(x - 14, y - 16 - stepBob);
    g.closePath();
    g.fillPath();
    g.strokePath();

    // Cabeça e cabelo comprido
    const headY = y - 53 - stepBob;
    g.fillStyle(0x3b1d14, 1);
    g.fillCircle(x - dir * 3, headY + 2, 13);
    g.fillRect(x - 11 - dir * 2, headY + 1, 14, 16);

    g.fillStyle(0xfed7aa, 1);
    g.lineStyle(2, 0x7c2d12, 0.7);
    g.fillCircle(x, headY, 10.5);
    g.strokeCircle(x, headY, 10.5);

    // Olho na direção da caminhada
    g.fillStyle(0x0f172a, 1);
    g.fillCircle(x + dir * 4, headY - 1, 2);

    // Coraçãozinho flutuando suave
    const heartFloat = (this.animTimeMs * 0.03) % 18;
    g.fillStyle(0xfb7185, 0.85 - heartFloat / 24);
    g.fillCircle(x - dir * 12, headY - 10 - heartFloat, 3);
    g.fillCircle(x - dir * 8, headY - 10 - heartFloat, 3);

    this.nameLabel?.setPosition?.(x, y - MIGUEL_CONFIG.AMICE.BODY_HEIGHT - 16 - stepBob);
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.visual?.destroy?.();
    this.nameLabel?.destroy?.();
    this.visual = null;
    this.nameLabel = null;
  }
}
