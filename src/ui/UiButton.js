import {
  HUD_PANEL_FILL_ALPHA,
  HUD_PANEL_FILL_COLOR,
  UI_CORNER_RADIUS,
  UI_GLASS_BORDER_ALPHA,
  UI_GLASS_BORDER_COLOR,
} from '../constants/styleguide.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { createIconSvgString } from './IconFactory.js';
import { drawRoundedSurface } from './UiSurface.js';

const VARIANT_ACCENT = Object.freeze({
  primary: { hex: '#facc15', int: 0xfacc15 },
  secondary: { hex: '#e2e8f0', int: 0x94a3b8 },
  danger: { hex: '#f87171', int: 0xf87171 },
  success: { hex: '#4ade80', int: 0x4ade80 },
});

/**
 * Componente único de botão DOM no estilo minimalista do menu inicial (Kena-like):
 * - `mode: 'menu'` (padrão): limpo, sem caixa pesada, texto + ícone com destaque e leve deslize no hover.
 * - `mode: 'glass'`: pílula translúcida `bg-black/25` com `backdrop-filter: blur(10px)` e borda sutil.
 */
export function createDomButton({
  label = '',
  iconName = null,
  variant = 'primary',
  mode = 'menu',
  fontSize = null,
  onClick = null,
} = {}) {
  const accent = VARIANT_ACCENT[variant] ?? VARIANT_ACCENT.primary;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.style.cursor = 'pointer';
  btn.style.display = 'inline-flex';
  btn.style.alignItems = 'center';
  btn.style.justifyContent = mode === 'glass' ? 'center' : 'flex-start';
  btn.style.gap = '9px';
  btn.style.fontFamily = TYPOGRAPHY.UI;
  btn.style.fontWeight = '700';
  btn.style.letterSpacing = '0.8px';
  btn.style.textShadow = '0 2px 10px rgba(0, 0, 0, 0.92)';
  btn.style.transition =
    'transform 140ms ease, color 140ms ease, background 140ms ease, border-color 140ms ease, opacity 140ms ease';

  if (mode === 'glass') {
    btn.style.fontSize = fontSize ?? '14px';
    btn.style.padding = '9px 20px';
    btn.style.borderRadius = `${UI_CORNER_RADIUS}px`;
    btn.style.background = `rgba(0, 0, 0, ${HUD_PANEL_FILL_ALPHA})`;
    btn.style.backdropFilter = 'blur(10px)';
    btn.style.webkitBackdropFilter = 'blur(10px)';
    btn.style.border = `1.5px solid rgba(255, 255, 255, ${UI_GLASS_BORDER_ALPHA})`;
    btn.style.color = '#f8fafc';
  } else {
    btn.style.fontSize = fontSize ?? '20px';
    btn.style.padding = '4px 6px 4px 0';
    btn.style.background = 'transparent';
    btn.style.border = 'none';
    btn.style.color = '#e2e8f0';
  }

  const iconWrap = document.createElement('span');
  iconWrap.style.display = iconName ? 'inline-flex' : 'none';
  const labelSpan = document.createElement('span');
  labelSpan.textContent = label;
  btn.appendChild(iconWrap);
  btn.appendChild(labelSpan);

  const setVisualState = (hovered) => {
    const color = hovered ? accent.hex : mode === 'glass' ? '#f8fafc' : '#e2e8f0';
    btn.style.color = color;
    if (mode === 'glass') {
      btn.style.borderColor = hovered
        ? accent.hex
        : `rgba(255, 255, 255, ${UI_GLASS_BORDER_ALPHA})`;
      btn.style.background = hovered
        ? 'rgba(0, 0, 0, 0.42)'
        : `rgba(0, 0, 0, ${HUD_PANEL_FILL_ALPHA})`;
      btn.style.transform = hovered ? 'translateY(-1px)' : 'translateY(0px)';
    } else {
      btn.style.opacity = hovered ? '1' : '0.84';
      btn.style.transform = hovered ? 'translateX(7px)' : 'translateX(0px)';
    }
    if (iconName) {
      iconWrap.innerHTML = createIconSvgString(iconName, {
        color,
        size: mode === 'glass' ? 15 : 18,
      });
    }
  };

  setVisualState(false);

  btn.addEventListener('mouseenter', () => setVisualState(true));
  btn.addEventListener('mouseleave', () => setVisualState(false));
  if (typeof onClick === 'function') {
    btn.addEventListener('click', onClick);
  }

  btn.setActiveHighlight = setVisualState;
  btn.setLabel = (nextLabel) => {
    labelSpan.textContent = nextLabel;
  };
  return btn;
}

/**
 * Componente único de botão Phaser no mesmo estilo minimalista glass (`bg-black/25`, rounded,
 * borda sutil e destaque no hover) para menus internos como Pausa e Vitória.
 */
export function createPhaserButton(
  scene,
  x,
  y,
  {
    label = '',
    width = 272,
    height = 42,
    variant = 'primary',
    onClick = null,
    fontSize = '14px',
  } = {}
) {
  const accent = VARIANT_ACCENT[variant] ?? VARIANT_ACCENT.primary;
  const gfx = scene.add.graphics?.() ?? null;

  const draw = (hovered) => {
    if (!gfx) return;
    drawRoundedSurface(gfx, x - width / 2, y - height / 2, width, height, {
      radius: UI_CORNER_RADIUS,
      fillColor: HUD_PANEL_FILL_COLOR,
      fillAlpha: hovered ? 0.48 : HUD_PANEL_FILL_ALPHA,
      borderColor: hovered ? accent.int : UI_GLASS_BORDER_COLOR,
      borderAlpha: hovered ? 0.95 : 0.28,
      borderWidth: hovered ? 1.8 : 1.2,
      glassSheen: true,
    });
  };
  draw(false);

  const hitArea = scene.add
    .rectangle(x, y, width, height, 0x000000, gfx ? 0.001 : 0.35)
    .setInteractive({ useHandCursor: true });

  const text = scene.add
    .text(x, y, label, {
      fontFamily: TYPOGRAPHY.UI,
      fontSize,
      fontStyle: 'bold',
      color: '#f8fafc',
      stroke: '#020617',
      strokeThickness: 2.5,
    })
    .setOrigin(0.5);

  hitArea.on('pointerover', () => {
    draw(true);
    text.setColor?.(accent.hex);
  });
  hitArea.on('pointerout', () => {
    draw(false);
    text.setColor?.('#f8fafc');
  });
  if (typeof onClick === 'function') {
    hitArea.on('pointerup', onClick);
  }

  return {
    objects: gfx ? [gfx, hitArea, text] : [hitArea, text],
    gfx,
    hitArea,
    text,
  };
}
