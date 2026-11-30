import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager.js';
import { SOUND_KEYS, registerDefaultSoundBank } from '../audio/SoundBank.js';
import { InputController } from '../systems/InputController.js';
import { UI_CORNER_RADIUS, UI_ICONS } from '../constants/styleguide.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { createCyberNightBackdrop } from '../ui/ArenaBackdrop.js';
import { createIconImage } from '../ui/IconFactory.js';
import { createPhaserButton } from '../ui/UiButton.js';
import { drawRoundedSurface } from '../ui/UiSurface.js';
import { setupCrispScene } from '../utils/display.js';

export function formatVictorySummaryLines(summary = {}) {
  const upgradesCount = Array.isArray(summary.acquiredUpgrades)
    ? summary.acquiredUpgrades.length
    : 0;
  return [
    `Personagem: ${summary.characterName ?? 'Personagem'}`,
    `Inimigos comuns derrotados: ${summary.defeatedEnemies ?? 0}`,
    `Boss Final derrotado: ${summary.bossDefeated ? 'Sim' : 'Não'}`,
    `Lojas oficiais visitadas: ${summary.officialShopsVisited ?? 0}`,
    `Lojas especiais (Coquinho Extra): ${summary.specialShopsVisited ?? 0}`,
    `Upgrades adquiridos: ${upgradesCount}`,
    `Bebidas coletadas: ${summary.drinksCollected ?? 0}`,
    `Tempo de partida: ${summary.elapsedSeconds ?? 0}s`,
  ];
}

export class VictoryScene extends Phaser.Scene {
  constructor() {
    super({ key: 'VictoryScene' });
  }

  init(data = {}) {
    this.summary = data.summary ?? {};
  }

  create() {
    const { width, height } = setupCrispScene(this);
    registerDefaultSoundBank(audioManager);
    audioManager.play(SOUND_KEYS.VICTORY);

    createCyberNightBackdrop(this, width, height, 'victory-city');
    this.cameras.main.fadeIn?.(250, 9, 13, 22);
    this.inputController = new InputController(this);
    this.escapeKey = this.input.keyboard.addKey(
      Phaser.Input.Keyboard.KeyCodes.ESC
    );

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
    this.scene.start('MainScene', {
      characterId: this.summary.characterId,
    });
  }

  goToTitle() {
    this.scene.start('TitleScene');
  }

  update() {
    if (Phaser.Input.Keyboard.JustDown(this.escapeKey)) {
      this.goToTitle();
      return;
    }
    if (this.inputController.isActionJustPressed('CONFIRM')) {
      this.restartRun();
    }
  }
}
