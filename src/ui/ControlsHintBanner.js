import { TYPOGRAPHY } from '../constants/typography.js';

export function getControlsHintLabel(muted = false) {
  const soundState = muted ? 'Mudo' : 'Som';
  return `A/D: Mover | W/Espaço: Pular | F: Dash | Z/X/C: Golpes\nShift+Z/X/C: Especiais | Shift+Espaço: Super | TAB: Guia | M: ${soundState} | ESC: Pausa`;
}

export function getControlsHintLines(muted = false) {
  const soundState = muted ? 'Mudo' : 'Som';
  return [
    [
      { text: 'A/D', isKey: true },
      { text: ': Mover  |  ', isKey: false },
      { text: 'W/Espaço', isKey: true },
      { text: ': Pular  |  ', isKey: false },
      { text: 'F', isKey: true },
      { text: ': Dash  |  ', isKey: false },
      { text: 'Z/X/C', isKey: true },
      { text: ': Golpes', isKey: false },
    ],
    [
      { text: 'Shift+Z/X/C', isKey: true },
      { text: ': Especiais  |  ', isKey: false },
      { text: 'Shift+Espaço', isKey: true },
      { text: ': Super  |  ', isKey: false },
      { text: 'TAB', isKey: true },
      { text: ': Guia  |  ', isKey: false },
      { text: 'M', isKey: true },
      { text: `: ${soundState}  |  `, isKey: false },
      { text: 'ESC', isKey: true },
      { text: ': Pausa', isKey: false },
    ],
  ];
}

/**
 * Faixa superior direita de atalhos de teclado da MainScene.
 */
export class ControlsHintBanner {
  constructor(scene, { width, isMuted = () => false } = {}) {
    this.scene = scene;
    this.width = width;
    this.isMuted = isMuted;
    this.container = null;
    this.fallbackText = null;

    if (typeof scene.add?.container !== 'function') {
      this.fallbackText = scene.add
        .text(width - 14, 10, getControlsHintLabel(this.isMuted()), {
          fontFamily: TYPOGRAPHY.UI,
          fontSize: '10.5px',
          color: '#94a3b8',
          align: 'right',
        })
        .setOrigin(1, 0)
        .setDepth(22)
        .setScrollFactor(0);
      return;
    }

    this.container = scene.add
      .container(0, 0)
      .setDepth(22)
      .setScrollFactor(0);
    this.refresh();
  }

  refresh() {
    const muted = Boolean(this.isMuted());
    if (!this.container) {
      this.fallbackText?.setText?.(getControlsHintLabel(muted));
      return;
    }

    this.container.removeAll?.(true);
    const rightX = (this.width ?? this.scene.logicalWidth ?? 960) - 14;
    const startY = 10;
    const lineHeight = 16;
    const lines = getControlsHintLines(muted);

    lines.forEach((segments, lineIdx) => {
      const y = startY + lineIdx * lineHeight;
      const nodes = segments.map((seg) =>
        this.scene.add
          .text(0, y, seg.text, {
            fontFamily: TYPOGRAPHY.UI,
            fontSize: '10.5px',
            fontStyle: seg.isKey ? 'bold' : 'normal',
            color: seg.isKey ? '#ffffff' : '#94a3b8',
            stroke: '#020617',
            strokeThickness: 2.5,
          })
          .setOrigin(0, 0)
      );

      let totalW = 0;
      for (const n of nodes) {
        totalW += n.width || 0;
      }

      let cursorX = rightX - totalW;
      for (const n of nodes) {
        n.setX(cursorX);
        cursorX += n.width || 0;
        this.container.add(n);
      }
    });
  }

  destroy() {
    this.container?.destroy?.(true);
    this.fallbackText?.destroy?.();
    this.container = null;
    this.fallbackText = null;
  }
}
