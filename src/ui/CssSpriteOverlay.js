import { ASSET_BASE } from '../utils/assetUrl.js';

/**
 * Camada DOM com animações puras em CSS (`transform` e `filter`) sincronizada
 * pós-câmera (`postupdate`) com o corpo físico do jogador.
 *
 * - Usada em "O que você faria nesta situação?" (queijo com pelos) e
 *   "Pisa Ligeiro" (formiga com a cabeça do Tonegi).
 * - Se os arquivos externos (`tonegi_cheese.png` / `tonegi_ant.png`) ainda não existirem,
 *   gera sprites pixel art em `<canvas>` offscreen como placeholder visual real (sem emoji).
 */
export function computeCssActionStyle({
  facing = 1,
  pose = 'idle',
  moving = false,
  grounded = true,
  flash = false,
  dashing = false,
  animTimeMs = 0,
  attackProgress = 0,
  scale = 1,
} = {}) {
  const dir = facing < 0 ? -1 : 1;
  const t = animTimeMs * 0.015;
  const prog = Math.max(0, Math.min(1, Number(attackProgress) || 0));
  let tx = 0;
  let ty = 0;
  let rotDeg = 0;
  let sx = scale;
  let sy = scale;
  let skewDeg = 0;
  let filter = 'drop-shadow(0 6px 8px rgba(0,0,0,0.58))';

  if (pose === 'light' || pose === 'combo_fast') {
    const thrust = prog < 0.25 ? -0.4 : prog < 0.7 ? 1 : 0.35;
    tx = dir * 18 * thrust;
    sx *= thrust > 0 ? 1.28 : 0.9;
    sy *= thrust > 0 ? 0.86 : 1.08;
    skewDeg = -dir * 14 * thrust;
    filter =
      'brightness(1.28) saturate(1.35) drop-shadow(0 0 12px rgba(250,204,21,0.85))';
  } else if (pose === 'heavy' || pose === 'combo_heavy') {
    const swing = prog < 0.28 ? -0.35 : prog < 0.72 ? 1 : 0.3;
    tx = dir * 22 * swing;
    ty = swing > 0 ? -8 : 2;
    rotDeg = dir * 22 * swing;
    sx *= swing > 0 ? 1.34 : 0.88;
    sy *= swing > 0 ? 0.84 : 1.12;
    filter =
      'brightness(1.38) contrast(1.22) drop-shadow(0 0 15px rgba(249,115,22,0.92))';
  } else if (pose === 'special' || pose === 'combo_special' || pose === 'pogo') {
    const pulse = Math.sin(t * 2.1);
    sx *= 1.2 + pulse * 0.1;
    sy *= 1.2 - pulse * 0.1;
    rotDeg = dir * pulse * 10;
    filter =
      'brightness(1.42) saturate(1.65) drop-shadow(0 0 18px rgba(56,189,248,0.95))';
  } else if (dashing) {
    tx = dir * 10;
    sx *= 1.36;
    sy *= 0.76;
    skewDeg = -dir * 16;
    filter = 'brightness(1.2) drop-shadow(0 0 12px rgba(251,191,36,0.85))';
  } else if (!grounded) {
    sx *= 0.88;
    sy *= 1.18;
    rotDeg = dir * -9;
  } else if (moving) {
    ty = -Math.abs(Math.sin(t)) * 9;
    rotDeg = Math.sin(t) * 10;
    sx *= 1.06;
    sy *= 0.95;
  } else {
    const breath = Math.sin(animTimeMs * 0.007) * 0.05;
    sx *= 1 - breath;
    sy *= 1 + breath;
  }

  if (flash) {
    filter =
      'brightness(3.2) contrast(1.45) drop-shadow(0 0 14px rgba(255,255,255,0.98))';
  }

  const transform =
    `translate(-50%, -100%) ` +
    `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) ` +
    `scaleX(${(dir * sx).toFixed(3)}) scaleY(${sy.toFixed(3)}) ` +
    `rotate(${rotDeg.toFixed(1)}deg) skewX(${skewDeg.toFixed(1)}deg)`;

  return { transform, filter };
}

function buildFallbackCheeseDataUrl() {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 84;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  // Cunhinha de queijo pixel-art com contorno escuro
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.moveTo(8, 66);
  ctx.lineTo(88, 66);
  ctx.lineTo(74, 16);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(14, 62);
  ctx.lineTo(82, 62);
  ctx.lineTo(71, 21);
  ctx.closePath();
  ctx.fill();

  // Face lateral mais escura
  ctx.fillStyle = '#eab308';
  ctx.fillRect(14, 52, 68, 10);

  // Furos do queijo
  ctx.fillStyle = '#a16207';
  for (const [hx, hy, hr] of [
    [44, 46, 6],
    [64, 38, 5],
    [58, 54, 4],
    [34, 56, 3.5],
  ]) {
    ctx.beginPath();
    ctx.arc(hx, hy, hr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pelos pretos encaracolados (meme do queijo com pelos)
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.4;
  for (const [px, py, dx, dy] of [
    [34, 43, -9, -11],
    [48, 35, 3, -13],
    [60, 27, 8, -11],
    [72, 32, 13, -7],
    [40, 62, -4, 11],
    [68, 62, 6, 12],
    [22, 56, -11, -3],
  ]) {
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + dx * 0.3, py - 8, px + dx, py + dy);
    ctx.stroke();
  }
  return c.toDataURL('image/png');
}

function buildFallbackAntDataUrl(scene) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 104;
  c.height = 84;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  // Patas
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 4;
  for (const lx of [28, 46, 62]) {
    ctx.beginPath();
    ctx.moveTo(lx, 56);
    ctx.lineTo(lx - 8, 76);
    ctx.moveTo(lx, 56);
    ctx.lineTo(lx + 8, 76);
    ctx.stroke();
  }

  // Abdômen e tórax de formiga estilizada
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.ellipse(24, 50, 17, 13, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.ellipse(24, 50, 14, 10, -0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(48, 52, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.arc(48, 52, 8.5, 0, Math.PI * 2);
  ctx.fill();

  // Cabeça real do Tonegi se disponível na textura portrait_tonegi, ou retrato pixel art
  const portraitTex = scene?.textures?.exists?.('portrait_tonegi')
    ? scene.textures.get('portrait_tonegi')?.getSourceImage?.()
    : null;
  if (portraitTex) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(72, 34, 21, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(portraitTex, 48, 10, 48, 48);
    ctx.restore();
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(72, 34, 21, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(72, 36, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5d0b5';
    ctx.beginPath();
    ctx.arc(72, 38, 13, 0, Math.PI * 2);
    ctx.fill();
    // Cabelo + bigode
    ctx.fillStyle = '#111827';
    ctx.fillRect(58, 22, 28, 10);
    ctx.fillRect(67, 42, 12, 3.5);
  }

  // Antenas
  ctx.strokeStyle = '#090d16';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(74, 14);
  ctx.lineTo(84, 3);
  ctx.moveTo(68, 14);
  ctx.lineTo(62, 3);
  ctx.stroke();

  return c.toDataURL('image/png');
}

export class CssSpriteOverlay {
  constructor(scene) {
    this.scene = scene;
    this.active = false;
    this.suppressed = false;
    this.el = null;
    this.currentSrc = null;
    this.baseWidthPx = 88;
    this._player = null;
    this._onPostUpdate = () => {
      if (this.active && this._player) {
        this._applyDomSync(this._player);
      }
    };
    scene?.events?.on?.('postupdate', this._onPostUpdate);
  }

  _buildFallbackUrl(kind) {
    return kind === 'ant'
      ? buildFallbackAntDataUrl(this.scene)
      : buildFallbackCheeseDataUrl();
  }

  show({
    imageSrc = null,
    fallbackKind = 'cheese',
    widthPx = 88,
    player = null,
  } = {}) {
    this.active = true;
    this.baseWidthPx = widthPx;
    this.currentSrc = imageSrc;
    if (player) this._player = player;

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
      container.style.zIndex = '15';
      container.style.willChange = 'transform, filter';
      container.style.transition = 'filter 50ms linear';
      parent.appendChild(container);
      this.el = container;
    }

    this.el.innerHTML = '';
    this.el.style.display = this.suppressed ? 'none' : 'block';

    const img = document.createElement('img');
    img.style.width = `${widthPx}px`;
    img.style.height = 'auto';
    img.style.display = 'block';
    img.style.imageRendering = 'pixelated';

    const fallbackUrl = this._buildFallbackUrl(fallbackKind);
    if (imageSrc) {
      const resolvedSrc =
        imageSrc.startsWith('http') ||
        imageSrc.startsWith('/') ||
        imageSrc.startsWith('./')
          ? imageSrc
          : `${ASSET_BASE}${imageSrc}`;
      img.onerror = () => {
        if (fallbackUrl && img.src !== fallbackUrl) {
          img.onerror = null;
          img.src = fallbackUrl;
        }
      };
      img.src = resolvedSrc;
    } else if (fallbackUrl) {
      img.src = fallbackUrl;
    }

    this.el.appendChild(img);
    if (this._player) {
      this._applyDomSync(this._player);
    }
  }

  setSuppressed(suppressed) {
    const next = Boolean(suppressed);
    if (this.suppressed === next) return;
    this.suppressed = next;
    if (this.el && this.active) {
      this.el.style.display = this.suppressed ? 'none' : 'block';
    }
  }

  sync(player) {
    if (player) this._player = player;
    this._applyDomSync(player ?? this._player);
  }

  _applyDomSync(player) {
    if (
      !this.active ||
      this.suppressed ||
      !this.el ||
      !player?.body ||
      !this.scene?.game?.canvas
    ) {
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
      dashing: (player.dashTimerMs ?? 0) > 0,
      animTimeMs: player.animTimeMs ?? 0,
      attackProgress: player.attackProgress ?? 0,
      scale: zoom,
    });

    this.el.style.left = `${screenX.toFixed(1)}px`;
    this.el.style.top = `${screenY.toFixed(1)}px`;
    this.el.style.transform = style.transform;
    this.el.style.filter = style.filter;
  }

  hide() {
    this.active = false;
    this._player = null;
    if (this.el) {
      this.el.style.display = 'none';
    }
  }

  destroy() {
    this.active = false;
    this._player = null;
    if (this.scene?.events?.off && this._onPostUpdate) {
      this.scene.events.off('postupdate', this._onPostUpdate);
    }
    if (this.el?.parentElement) {
      this.el.parentElement.removeChild(this.el);
    }
    this.el = null;
  }
}
