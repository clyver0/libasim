import Phaser from 'phaser';
import { SOUND_KEYS } from '../audio/SoundBank.js';
import { UI_CORNER_RADIUS, UI_ICONS } from '../constants/styleguide.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { createCyberNightBackdrop } from '../ui/ArenaBackdrop.js';
import { createIconImage } from '../ui/IconFactory.js';
import { createPhaserButton } from '../ui/UiButton.js';
import { drawRoundedSurface } from '../ui/UiSurface.js';
import {
  formatVictorySummaryLines,
  setupEndRunScene,
} from './hooks/EndRunSceneBase.js';

export { formatVictorySummaryLines };

export class VictoryScene extends Phaser.Scene {
  constructor() {
    super({ key: 'VictoryScene' });
    this.endRunHook = null;
  }

  init(data = {}) {
    this.summary = data.summary ?? {};
  }

  create() {
    this.endRunHook = setupEndRunScene(this, {
      soundKey: SOUND_KEYS.VICTORY,
      fadeInMs: 250,
      onConfirm: () => this.restartRun(),
      onEscape: () => this.goToTitle(),
    });
    const { width, height } = this.endRunHook;

    createCyberNightBackdrop(this, width, height, 'victory-city');

    const panelGfx = this.add.graphics?.() ?? null;
    if (panelGfx) {
      drawRoundedSurface(panelGfx, width / 2 - 321, height / 2 - 210, 642, 420, {
        radius: UI_CORNER_RADIUS,
        fillColor: 0x090d16,
        fillAlpha: 0.92,
        borderColor: 0x22c55e,
        borderAlpha: 0.95,
        borderWidth: 2.5,
      });
    } else {
      this.add
        .rectangle(width / 2, height / 2, 642, 420, 0x090d16, 0.96)
        .setStrokeStyle(2.5, 0x22c55e);
    }

    const titleText = this.add
      .text(width / 2 + 16, 86, 'VITÓRIA! RUN CONCLUÍDA!', {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#4ade80',
        stroke: '#020617',
        strokeThickness: 6,
      })
      .setOrigin(0.5);
    createIconImage(
      this,
      width / 2 + 16 - (titleText.width ? titleText.width / 2 : 175) - 20,
      86,
      UI_ICONS.victory,
      { color: '#4ade80', size: 32 }
    );

    this.add
      .text(width / 2, 126, 'Você atravessou todas as fases e derrotou o Boss Final!', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '15px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5);

    const lines = formatVictorySummaryLines(this.summary);
    this.add
      .text(width / 2, 248, lines.join('\n'), {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '15px',
        color: '#f8fafc',
        align: 'center',
        lineSpacing: 7,
      })
      .setOrigin(0.5);

    createPhaserButton(this, width / 2 - 122, 406, {
      label: 'JOGAR NOVAMENTE',
      width: 214,
      height: 44,
      variant: 'success',
      onClick: () => this.restartRun(),
    });

    createPhaserButton(this, width / 2 + 122, 406, {
      label: 'SELEÇÃO DE PERSONAGEM',
      width: 214,
      height: 44,
      variant: 'secondary',
      fontSize: '13px',
      onClick: () => this.goToTitle(),
    });

    this.add
      .text(
        width / 2,
        450,
        'Enter / Espaço: Jogar Novamente   •   ESC: Seleção de Personagem',
        {
          fontSize: '12px',
          color: '#94a3b8',
        }
      )
      .setOrigin(0.5);
  }

  restartRun() {
    this.endRunHook?.startMainRun();
  }

  goToTitle() {
    this.endRunHook?.startTitleScene();
  }

  update() {
    this.endRunHook?.handleUpdateInput({ escapeFirst: true });
  }
}
