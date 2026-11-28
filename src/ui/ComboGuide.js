import { CONTROLS } from '../constants/controls.js';
import { GAMEPLAY } from '../constants/gameplay.js';
import {
  MODAL_BACKDROP_ALPHA,
  MODAL_BACKDROP_COLOR,
  UI_ICONS,
} from '../constants/styleguide.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { BASIC_ATTACKS, COMBOS, COMBO_TIERS } from '../data/attacks.js';
import { createIconImage } from './IconFactory.js';

const TIER_LABELS = {
  [COMBO_TIERS.SIMPLE]: 'Simples',
  [COMBO_TIERS.HARD]: 'Difícil',
  [COMBO_TIERS.EXTREME]: 'Extremo',
};

const CHAR_TAGS = {
  acougue: 'Açougue',
  tonegi: 'Tonegi',
  piri: 'Piri',
};

/**
 * Painel de interface com o guia de golpes individuais (Z/X/C), dash, Super (60s) e combos em camadas.
 */
export class ComboGuide {
  constructor(scene, controls = CONTROLS, combos = COMBOS) {
    this.scene = scene;
    this.visible = false;

    const width = GAMEPLAY.SCREEN_WIDTH;
    const height = GAMEPLAY.SCREEN_HEIGHT;
    const panelWidth = 740;
    const panelHeight = 440;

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

    const shadow = scene.add.rectangle(0, 6, panelWidth + 6, panelHeight + 6, 0x000000, 0.55);

    const bg = scene.add
      .rectangle(0, 0, panelWidth, panelHeight, 0x090d16, 0.96)
      .setStrokeStyle(2.5, 0x38bdf8);

    const header = scene.add
      .rectangle(0, -panelHeight / 2 + 24, panelWidth - 4, 44, 0x0f172a, 0.95);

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

    const basicLines = [
      `Base:  [Z/J] ${BASIC_ATTACKS.LIGHT.name}  •  [X/K] ${BASIC_ATTACKS.HEAVY.name}  •  [C/L] ${BASIC_ATTACKS.SPECIAL.name} (Ranged)  •  [${keyLabels.DASH}] Dash  •  [E/Q] Super (60s)`,
      '',
      'Combos (Simples • Difíceis • Extremo):',
      ...combos.map((combo) => {
        const tierLabel = TIER_LABELS[combo.tier] ?? 'Combo';
        const ownerTag = combo.characterId
          ? ` [${CHAR_TAGS[combo.characterId] ?? combo.characterId}]`
          : '';
        const seqText = combo.sequence.map((cmd) => keyLabels[cmd] ?? cmd).join(' → ');
        return `  • [${tierLabel}]${ownerTag} ${combo.name}:  ${seqText}`;
      }),
    ].join('\n');

    const bodyText = scene.add
      .text(-panelWidth / 2 + 24, -panelHeight / 2 + 56, basicLines, {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '12.5px',
        color: '#e2e8f0',
        lineSpacing: 7,
        wordWrap: { width: panelWidth - 48 },
      })
      .setOrigin(0, 0);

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

    this.container.add(
      titleIcon
        ? [backdrop, shadow, bg, header, titleIcon, title, bodyText, footer]
        : [backdrop, shadow, bg, header, title, bodyText, footer]
    );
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
