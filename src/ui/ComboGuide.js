import { CONTROLS } from '../constants/controls.js';
import { GAMEPLAY } from '../constants/gameplay.js';
import {
  MODAL_BACKDROP_ALPHA,
  MODAL_BACKDROP_COLOR,
  UI_CORNER_RADIUS,
  UI_ICONS,
} from '../constants/styleguide.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { BASIC_ATTACKS, COMBOS } from '../data/attacks.js';
import { createIconImage } from './IconFactory.js';
import { drawRoundedSurface } from './UiSurface.js';

/**
 * Painel de interface com o guia de golpes individuais (Z/X/C), dash, Super (60s) e combos.
 * Mantém todos os combos do catálogo sem tags de dificuldade/personagem e com nomes destacados em branco.
 */
export class ComboGuide {
  constructor(scene, controls = CONTROLS, combos = COMBOS) {
    this.scene = scene;
    this.visible = false;

    const width = GAMEPLAY.SCREEN_WIDTH;
    const height = GAMEPLAY.SCREEN_HEIGHT;
    const panelWidth = 760;
    const panelHeight = 478;

    this.container = scene.add.container(width / 2, height / 2);
    this.container.setDepth(140);
    this.container.setScrollFactor?.(0);

    const backdrop = scene.add.rectangle(
      0,
      0,
      width,
      height,
      MODAL_BACKDROP_COLOR,
      MODAL_BACKDROP_ALPHA
    );

    const panelGfx = scene.add.graphics?.() ?? null;
    if (panelGfx) {
      drawRoundedSurface(
        panelGfx,
        -panelWidth / 2,
        -panelHeight / 2,
        panelWidth,
        panelHeight,
        {
          radius: UI_CORNER_RADIUS,
          fillColor: 0x090d16,
          fillAlpha: 0.94,
          borderColor: 0x38bdf8,
          borderAlpha: 0.9,
          borderWidth: 2,
          glassSheen: true,
        }
      );
      panelGfx.fillStyle(0x0f172a, 0.9);
      panelGfx.fillRoundedRect(
        -panelWidth / 2 + 2,
        -panelHeight / 2 + 2,
        panelWidth - 4,
        44,
        { tl: UI_CORNER_RADIUS - 1, tr: UI_CORNER_RADIUS - 1, bl: 0, br: 0 }
      );
    }

    const title = scene.add
      .text(12, -panelHeight / 2 + 24, 'GUIA DE COMBATE, COMBOS & SUPER (60s)', {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#38bdf8',
      })
      .setOrigin(0.5);

    const titleIcon = createIconImage(
      scene,
      -(title.width ? title.width / 2 : 190) - 6,
      -panelHeight / 2 + 24,
      UI_ICONS.combat,
      { color: '#38bdf8', size: 20 }
    );

    const keyLabels = {
      LIGHT: 'Z',
      HEAVY: 'X',
      SPECIAL: 'C',
      DASH: (controls.DASH ?? ['F']).join('/'),
    };

    const leftX = -panelWidth / 2 + 26;
    const startY = -panelHeight / 2 + 60;

    const basicsText = scene.add
      .text(
        leftX,
        startY,
        `[Z/J] ${BASIC_ATTACKS.LIGHT.name}  •  [X/K] ${BASIC_ATTACKS.HEAVY.name}  •  [C/L] ${BASIC_ATTACKS.SPECIAL.name} (Ranged)  •  [${keyLabels.DASH}] Dash  •  [E/Q] Super (60s)`,
        {
          fontFamily: TYPOGRAPHY.UI,
          fontSize: '12.5px',
          color: '#cbd5e1',
          wordWrap: { width: panelWidth - 52 },
        }
      )
      .setOrigin(0, 0);

    const sectionTitle = scene.add
      .text(leftX, startY + 28, 'Combos & Especiais', {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0, 0);

    // Lista todos os combos sem tags ([Simples]/[Difícil]/[Extremo]/[Personagem]) e com nome destacado em branco
    const comboNodes = [];
    const listTopY = startY + 54;
    const rowStep = Math.min(26, Math.floor((panelHeight - 160) / Math.max(1, combos.length)));

    combos.forEach((combo, idx) => {
      const rowY = listTopY + idx * rowStep;
      const seqText = combo.sequence
        .map((cmd) => keyLabels[cmd] ?? cmd)
        .join(' → ');

      const bullet = scene.add
        .text(leftX + 6, rowY, '•', {
          fontFamily: TYPOGRAPHY.UI,
          fontSize: '13px',
          color: '#38bdf8',
        })
        .setOrigin(0, 0);

      const nameText = scene.add
        .text(leftX + 20, rowY, `${combo.name}:`, {
          fontFamily: TYPOGRAPHY.UI,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0, 0);

      const seqX = leftX + 20 + (nameText.width || combo.name.length * 7.5 + 10) + 10;
      const seqNode = scene.add
        .text(seqX, rowY, seqText, {
          fontFamily: TYPOGRAPHY.UI,
          fontSize: '12.5px',
          color: '#cbd5e1',
        })
        .setOrigin(0, 0);

      comboNodes.push(bullet, nameText, seqNode);
    });

    const footer = scene.add
      .text(
        0,
        panelHeight / 2 - 20,
        `Pressione [${controls.COMBO_GUIDE.join(' / ')}] para fechar`,
        {
          fontFamily: TYPOGRAPHY.UI,
          fontSize: '12px',
          color: '#94a3b8',
        }
      )
      .setOrigin(0.5);

    const children = [
      backdrop,
      ...(panelGfx ? [panelGfx] : []),
      ...(titleIcon ? [titleIcon] : []),
      title,
      basicsText,
      sectionTitle,
      ...comboNodes,
      footer,
    ];
    this.container.add(children);
    this.container.setVisible(false);
  }

  toggle() {
    this.visible = !this.visible;
    this.container.setVisible(this.visible);
    return this.visible;
  }

  destroy() {
    this.container?.destroy();
  }
}
