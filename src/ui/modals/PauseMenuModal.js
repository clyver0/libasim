import {
  MODAL_BACKDROP_ALPHA,
  MODAL_BACKDROP_COLOR,
  UI_CORNER_RADIUS,
} from '../../constants/styleguide.js';
import { createPhaserButton } from '../UiButton.js';
import { drawRoundedSurface } from '../UiSurface.js';

/**
 * Overlay de menu de pausa da MainScene (ESC / P).
 */
export class PauseMenuModal {
  constructor(
    scene,
    {
      width,
      height,
      onResume,
      onShowCombos,
      onRestart,
      onReturnToTitle,
    } = {}
  ) {
    this.scene = scene;
    this.container = scene.add
      .container(0, 0)
      .setDepth(100)
      .setScrollFactor(0)
      .setVisible(false);

    const background = scene.add
      .rectangle(
        width / 2,
        height / 2,
        width,
        height,
        MODAL_BACKDROP_COLOR,
        MODAL_BACKDROP_ALPHA
      )
      .setInteractive();
    const panelGfx = scene.add.graphics?.() ?? null;
    if (panelGfx) {
      drawRoundedSurface(panelGfx, width / 2 - 180, height / 2 - 172, 360, 344, {
        radius: UI_CORNER_RADIUS,
        fillColor: 0x0f172a,
        fillAlpha: 0.96,
        borderColor: 0x38bdf8,
        borderAlpha: 0.95,
        borderWidth: 2,
      });
    }
    const title = scene.add
      .text(width / 2, height / 2 - 128, 'JOGO PAUSADO', {
        fontSize: '25px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5);
    this.container.add(
      panelGfx ? [background, panelGfx, title] : [background, title]
    );

    const addButton = (y, label, onClick, variant = 'secondary') => {
      const btn = createPhaserButton(scene, width / 2, y, {
        label,
        width: 284,
        height: 42,
        variant,
        onClick,
      });
      this.container.add(btn.objects);
    };

    addButton(height / 2 - 64, 'CONTINUAR', () => onResume?.(), 'primary');
    addButton(
      height / 2 - 10,
      'MOSTRAR COMBOS',
      () => onShowCombos?.(),
      'secondary'
    );
    addButton(
      height / 2 + 44,
      'REINICIAR PARTIDA',
      () => onRestart?.(),
      'danger'
    );
    addButton(
      height / 2 + 98,
      'VOLTAR À SELEÇÃO',
      () => onReturnToTitle?.(),
      'secondary'
    );
  }

  setVisible(visible) {
    this.container?.setVisible?.(Boolean(visible));
  }

  getContainer() {
    return this.container;
  }

  destroy() {
    this.container?.destroy?.(true);
    this.container = null;
  }
}
