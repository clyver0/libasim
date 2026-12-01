/**
 * Camada DOM com animações em CSS (`transform` e `filter`) sincronizada com a posição
 * do jogador na câmera do Phaser.
 *
 * Usada nos Especiais 1 ("O que você faria nesta situação?" — queijo com pelos) e
 * 2 ("Pisa Ligeiro" — formiga com cabeça do Tonegi) para manter sprite fixo de imagem
 * animando ataques, caminhada, pulo e dano via CSS puro sem alterar física ou hitboxes.
 */

import { ASSET_BASE } from '../utils/assetUrl.js';

export function computeCssActionStyle({
  facing = 1,
  pose = 'idle',
  moving = false,
  grounded = true,
  flash = false,
  animTimeMs = 0,
  scale = 1,
} = {}) {
  const dir = facing < 0 ? -1 : 1;
  const t = animTimeMs * 0.014;
  let tx = 0;
  let ty = 0;
  let rotDeg = 0;
  let sx = scale;
  let sy = scale;
  let skewDeg = 0;
  let filter = 'drop-shadow(0 6px 8px rgba(0,0,0,0.55))';

  if (pose === 'light' || pose === 'combo_fast') {
    tx = dir * 16;
    sx *= 1.24;
    sy *= 0.88;
    skewDeg = -dir * 12;
    filter = 'brightness(1.25) saturate(1.3) drop-shadow(0 0 10px rgba(250,204,21,0.8))';
  } else if (pose === 'heavy' || pose === 'combo_heavy') {
    tx = dir * 20;
    ty = -6;
    rotDeg = dir * 18;
    sx *= 1.3;
    sy *= 0.86;
    filter = 'brightness(1.35) contrast(1.2) drop-shadow(0 0 14px rgba(249,115,22,0.9))';
  } else if (pose === 'special' || pose === 'combo_special') {
    sx *= 1.18 + Math.sin(t * 2) * 0.08;
    sy *= 1.18 - Math.sin(t * 2) * 0.08;
    filter = 'brightness(1.4) saturate(1.6) drop-shadow(0 0 16px rgba(56,189,248,0.95))';
  } else if (!grounded) {
    sx *= 0.88;
    sy *= 1.16;
    rotDeg = dir * -8;
  } else if (moving) {
    ty = -Math.abs(Math.sin(t)) * 8;
    rotDeg = Math.sin(t) * 9;
    sx *= 1.05;
    sy *= 0.96;
  } else {
    const breath = Math.sin(animTimeMs * 0.006) * 0.04;
    sx *= 1 - breath;
    sy *= 1 + breath;
  }

  if (flash) {
    filter = 'brightness(3.2) contrast(1.4) drop-shadow(0 0 12px rgba(255,255,255,0.95))';
  }

  const transform =
    `translate(-50%, -100%) ` +
    `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) ` +
    `scaleX(${(dir * sx).toFixed(3)}) scaleY(${sy.toFixed(3)}) ` +
    `rotate(${rotDeg.toFixed(1)}deg) skewX(${skewDeg.toFixed(1)}deg)`;

  return { transform, filter };
}

export class CssSpriteOverlay {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.el = null;
    this.fallbackBadge = null;
    this.currentSrc = null;
    this.baseWidthPx = 88;
  }

  show({ imageSrc = null, fallbackEmoji = '🧀', widthPx = 88 } = {}) {
    this.active = true;
    this.baseWidthPx = widthPx;
    this.currentSrc = imageSrc;

    if (typeof document === 'undefined' || !this.scene?.game?.canvas) {
      return;
    }

    const parent = this.scene.game.canvas.parentElement ?? document.body;
    if (!this.el) {
      const container = document.createElement('div');
      container.style.position = 'fixed';
      container.style.left = '0px';
      container.style.top = '0px';
      container.style.pointerEvents = 'none';
      container.style.zIndex = '40';
      container.style.willChange = 'transform, filter';
      container.style.transition = 'filter 60ms linear';
      parent.appendChild(container);
      this.el = container;
    }

    this.el.innerHTML = '';
    this.el.style.display = 'block';

    if (imageSrc) {
      const img = document.createElement('img');
      const resolvedSrc = imageSrc.startsWith('http') || imageSrc.startsWith('/') || imageSrc.startsWith('./')
        ? imageSrc
        : `${ASSET_BASE}${imageSrc}`;
      img.src = resolvedSrc;
      img.style.width = `${widthPx}px`;
      img.style.height = 'auto';
      img.style.display = 'block';
      img.style.imageRendering = 'pixelated';
      img.onerror = () => {
        if (!this.el) return;
        this.el.innerHTML = `<div style="font-size:${Math.round(widthPx * 0.72)}px;line-height:1;user-select:none;">${fallbackEmoji}</div>`;
      };
      this.el.appendChild(img);
    } else {
      this.el.innerHTML = `<div style="font-size:${Math.round(widthPx * 0.72)}px;line-height:1;user-select:none;">${fallbackEmoji}</div>`;
    }
  }

  sync(player) {
    if (!this.active || !this.el || !player?.body || !this.scene?.game?.canvas) {
      return;
    }

    const canvas = this.scene.game.canvas;
    const rect = canvas.getBoundingClientRect?.();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    const cam = this.scene.cameras?.main;
    const logicalW = this.scene.logicalWidth ?? 960;
    const logicalH = this.scene.logicalHeight ?? 540;
    const scaleX = rect.width / logicalW;
    const scaleY = rect.height / logicalH;

    const worldX = player.body.x + player.body.halfWidth;
    const worldY = player.body.y + player.body.height;
    const zoom = cam?.zoom ?? 1;
    const screenX =
      rect.left +
      ((worldX - (cam?.scrollX ?? 0) - logicalW / 2) * zoom + logicalW / 2) *
        scaleX;
    const screenY =
      rect.top +
      ((worldY - (cam?.scrollY ?? 0) - logicalH / 2) * zoom + logicalH / 2) *
        scaleY;

    const style = computeCssActionStyle({
      facing: player.facing,
      pose: player.combatPose,
      moving: Math.abs(player.body.velocity?.x ?? 0) > 12,
      grounded: player.isGrounded?.() ?? true,
      flash: (player.flashTimerMs ?? 0) > 0,
      animTimeMs: player.animTimeMs ?? 0,
      scale: zoom,
    });

    this.el.style.left = `${screenX.toFixed(1)}px`;
    this.el.style.top = `${screenY.toFixed(1)}px`;
    this.el.style.transform = style.transform;
    this.el.style.filter = style.filter;
  }

  hide() {
    this.active = false;
    if (this.el) {
      this.el.style.display = 'none';
    }
  }

  destroy() {
    this.active = false;
    if (this.el?.parentElement) {
      this.el.parentElement.removeChild(this.el);
    }
    this.el = null;
  }
}
