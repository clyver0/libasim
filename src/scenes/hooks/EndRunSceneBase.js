import Phaser from 'phaser';
import { audioManager } from '../../audio/AudioManager.js';
import { SOUND_KEYS, registerDefaultSoundBank } from '../../audio/SoundBank.js';
import { InputController } from '../../systems/InputController.js';
import { setupCrispScene } from '../../utils/display.js';

/**
 * Formatador parametrizado de linhas de resumo de fim de partida
 * (compartilhado entre GameOverScene e VictoryScene).
 */
export function formatEndRunSummaryLines(
  summary = {},
  { variant = 'gameover' } = {}
) {
  const upgradesCount = Array.isArray(summary.acquiredUpgrades)
    ? summary.acquiredUpgrades.length
    : 0;

  if (variant === 'victory') {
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

  return [
    `Personagem: ${summary.characterName ?? 'Personagem'}`,
    `Inimigos derrotados: ${summary.defeatedEnemies ?? 0}`,
    `Boss alcançado: ${summary.bossSpawned ? 'Sim' : 'Não'}`,
    `Lojas visitadas: ${(summary.officialShopsVisited ?? 0) + (summary.specialShopsVisited ?? 0)}`,
    `Upgrades adquiridos: ${upgradesCount}`,
    `Bebidas coletadas: ${summary.drinksCollected ?? 0}`,
    `Tempo de sobrevivência: ${summary.elapsedSeconds ?? 0}s`,
  ];
}

export function formatGameOverSummaryLines(summary = {}) {
  return formatEndRunSummaryLines(summary, { variant: 'gameover' });
}

export function formatVictorySummaryLines(summary = {}) {
  return formatEndRunSummaryLines(summary, { variant: 'victory' });
}

/**
 * Hook de ciclo de vida compartilhado para cenas de encerramento de run
 * (GameOverScene e VictoryScene): setup de tela, áudio inicial, fade-in,
 * InputController + tecla ESC e transições padronizadas de reinício/menu.
 */
export function setupEndRunScene(
  scene,
  { soundKey, fadeInMs = 250, onConfirm, onEscape } = {}
) {
  const { width, height } = setupCrispScene(scene);
  scene.logicalWidth = width;
  scene.logicalHeight = height;

  registerDefaultSoundBank(audioManager);
  if (soundKey) {
    audioManager.play(soundKey);
  }

  scene.cameras?.main?.fadeIn?.(fadeInMs, 9, 13, 22);
  scene.inputController = new InputController(scene);
  scene.escapeKey = scene.input.keyboard?.addKey?.(
    Phaser.Input.Keyboard.KeyCodes.ESC
  );

  const handleUpdateInput = ({ escapeFirst = false } = {}) => {
    const escPressed = Boolean(
      scene.escapeKey && Phaser.Input.Keyboard.JustDown(scene.escapeKey)
    );
    const confirmPressed = Boolean(
      scene.inputController?.isActionJustPressed('CONFIRM')
    );

    if (escapeFirst) {
      if (escPressed) {
        onEscape?.();
        return;
      }
      if (confirmPressed) {
        onConfirm?.();
      }
      return;
    }

    if (confirmPressed) {
      onConfirm?.();
    } else if (escPressed) {
      onEscape?.();
    }
  };

  const startMainRun = ({ playSound = false, beforeStart = null } = {}) => {
    if (playSound) audioManager.play(SOUND_KEYS.UI_CONFIRM);
    beforeStart?.();
    scene.scene.start('MainScene', {
      characterId: scene.summary?.characterId,
    });
  };

  const startTitleScene = ({ playSound = false, beforeStart = null } = {}) => {
    if (playSound) audioManager.play(SOUND_KEYS.UI_MOVE);
    beforeStart?.();
    scene.scene.start('TitleScene');
  };

  return {
    width,
    height,
    handleUpdateInput,
    startMainRun,
    startTitleScene,
  };
}
