import {
  HUD_PANEL_FILL_ALPHA,
  HUD_PANEL_FILL_COLOR,
  UI_CORNER_RADIUS,
  UI_GLASS_BORDER_ALPHA,
  UI_GLASS_BORDER_COLOR,
} from '../constants/styleguide.js';

/**
 * Desenha uma superfície arredondada padronizada (rounded) com acabamento limpo
 * estilo glassmorphism (`bg-black/25` por padrão na HUD), sem sombras duplas opacas.
 */
export function drawRoundedSurface(
  graphics,
  x,
  y,
  width,
  height,
  {
    radius = UI_CORNER_RADIUS,
    fillColor = HUD_PANEL_FILL_COLOR,
    fillAlpha = HUD_PANEL_FILL_ALPHA,
    borderColor = UI_GLASS_BORDER_COLOR,
    borderAlpha = UI_GLASS_BORDER_ALPHA,
    borderWidth = 1.5,
    glassSheen = true,
    clear = true,
  } = {}
) {
  if (!graphics?.fillRoundedRect) return graphics;

  const r = Math.min(radius, Math.floor(Math.min(width, height) / 2));
  if (clear) graphics.clear();

  // Fundo principal translúcido (ex.: bg-black/25)
  graphics.fillStyle(fillColor, fillAlpha);
  graphics.fillRoundedRect(x, y, width, height, r);

  // Reflexo superior sutil simulando acabamento glass/frosted sem poluir a transparência
  if (glassSheen && height >= 24) {
    graphics.fillStyle(0xffffff, 0.05);
    graphics.fillRoundedRect(
      x + 1,
      y + 1,
      Math.max(2, width - 2),
      Math.max(4, Math.min(22, Math.round(height * 0.28))),
      { tl: Math.max(2, r - 1), tr: Math.max(2, r - 1), bl: 0, br: 0 }
    );
  }

  // Borda limpa
  if (borderWidth > 0 && borderAlpha > 0) {
    graphics.lineStyle(borderWidth, borderColor, borderAlpha);
    graphics.strokeRoundedRect(x, y, width, height, r);
  }

  return graphics;
}

/**
 * Cria um objeto Phaser Graphics desenhado como painel arredondado reutilizável.
 */
export function createRoundedPanel(
  scene,
  x,
  y,
  width,
  height,
  options = {}
) {
  const gfx = scene?.add?.graphics?.();
  if (!gfx) return null;
  if (options.depth !== undefined) gfx.setDepth?.(options.depth);
  if (options.scrollFactor !== undefined) {
    gfx.setScrollFactor?.(options.scrollFactor);
  }
  drawRoundedSurface(gfx, x, y, width, height, options);
  return gfx;
}
