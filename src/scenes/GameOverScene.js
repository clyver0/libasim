import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager.js';
import { SOUND_KEYS, registerDefaultSoundBank } from '../audio/SoundBank.js';
import {
  HUD_PANEL_FILL_ALPHA,
  UI_CORNER_RADIUS,
  UI_GLASS_BORDER_ALPHA,
  UI_ICONS,
} from '../constants/styleguide.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { InputController } from '../systems/InputController.js';
import { createDomButton } from '../ui/UiButton.js';
import { setupCrispScene } from '../utils/display.js';

const base = (import.meta.env?.BASE_URL ?? './').replace(/\/?$/, '/');

function coverImageScale(scene, textureKey, width, height, extraMargin = 1.07) {
  const source = scene.textures?.get?.(textureKey)?.getSourceImage?.();
  const sw = source?.naturalWidth || source?.width || width;
  const sh = source?.naturalHeight || source?.height || height;
  return Math.max(width / sw, height / sh) * extraMargin;
}

export function formatGameOverSummaryLines(summary = {}) {
  const upgradesCount = Array.isArray(summary.acquiredUpgrades)
    ? summary.acquiredUpgrades.length
    : 0;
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

export class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameOverScene' });
    this.fxTimeMs = 0;
    this.pointerNorm = { x: 0, y: 0 };
    this.particles = [];
    this.domOverlay = null;
  }

  init(data = {}) {
    this.summary = data.summary ?? {};
  }

  preload() {
    this.load.image('gameover_bg', `${base}menus/gameover_bg.jpg`);
  }

  create() {
    const { width, height } = setupCrispScene(this);
    this.logicalWidth = width;
    this.logicalHeight = height;
    this.fxTimeMs = 0;
    this.pointerNorm = { x: 0, y: 0 };

    registerDefaultSoundBank(audioManager);
    audioManager.play(SOUND_KEYS.DEFEAT);

    this.cameras.main.fadeIn?.(320, 9, 13, 22);
    this.inputController = new InputController(this);
    this.escapeKey = this.input.keyboard?.addKey?.(
      Phaser.Input.Keyboard.KeyCodes.ESC
    );

    this.input.on?.('pointermove', (pointer) => {
      this.pointerNorm.x = (pointer.x / width - 0.5) * 2;
      this.pointerNorm.y = (pointer.y / height - 0.5) * 2;
    });

    this.bgBaseScale = coverImageScale(this, 'gameover_bg', width, height, 1.08);
    this.bgImage = this.add
      .image(width / 2, height / 2, 'gameover_bg')
      .setOrigin(0.5)
      .setScale(this.bgBaseScale)
      .setDepth(1);

    // Vinheta cinematográfica + gradiente suave na esquerda
    const scrim = this.add.graphics().setDepth(3);
    const steps = 16;
    const maxX = width * 0.55;
    for (let i = 0; i < steps; i += 1) {
      const t = i / steps;
      scrim.fillStyle(0x050811, (1 - t) * 0.62);
      scrim.fillRect((maxX / steps) * i, 0, maxX / steps + 1, height);
    }
    scrim.fillStyle(0x050811, 0.25);
    scrim.fillRect(0, 0, width, 40);
    scrim.fillRect(0, height - 50, width, 50);

    // Partículas flutuantes sutis no clima crepúsculo/roxo-dourado
    this.particlesGfx = this.add.graphics().setDepth(5);
    const palette = [0xfef08a, 0xe879f9, 0xfdba74, 0xffffff];
    this.particles = Array.from({ length: 38 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.1 + Math.random() * 2.3,
      vx: -6 + Math.random() * 12,
      vy: -(7 + Math.random() * 16),
      alpha: 0.2 + Math.random() * 0.5,
      phase: Math.random() * Math.PI * 2,
      speed: 0.0012 + Math.random() * 0.0024,
      color: palette[Math.floor(Math.random() * palette.length)],
    }));

    this._createDomOverlay();

    this.events.once('shutdown', () => {
      this._destroyDomOverlay();
    });
  }

  _createDomOverlay() {
    if (typeof document === 'undefined') return;
    const canvas = this.game?.canvas;
    if (!canvas?.getBoundingClientRect) return;

    const root = document.createElement('div');
    root.style.position = 'fixed';
    root.style.zIndex = '30';
    root.style.boxSizing = 'border-box';
    root.style.overflow = 'hidden';
    root.style.fontFamily = TYPOGRAPHY.UI;
    root.style.userSelect = 'none';
    root.style.display = 'flex';
    root.style.flexDirection = 'column';
    root.style.justifyContent = 'space-between';
    root.style.padding = '52px 52px 24px';

    const mainRow = document.createElement('div');
    mainRow.style.display = 'flex';
    mainRow.style.justifyContent = 'space-between';
    mainRow.style.alignItems = 'flex-end';
    mainRow.style.flex = '1';
    mainRow.style.gap = '24px';

    // Coluna esquerda: título minimalista "its over." + botões estilo menu inicial
    const leftCol = document.createElement('div');
    leftCol.style.display = 'flex';
    leftCol.style.flexDirection = 'column';
    leftCol.style.justifyContent = 'space-between';
    leftCol.style.height = '100%';

    const titleEl = document.createElement('div');
    titleEl.textContent = 'its over.';
    titleEl.style.fontFamily = TYPOGRAPHY.UI;
    titleEl.style.fontSize = '52px';
    titleEl.style.fontWeight = '600';
    titleEl.style.letterSpacing = '-0.5px';
    titleEl.style.color = '#f8fafc';
    titleEl.style.textShadow = '0 4px 22px rgba(0, 0, 0, 0.85)';

    const actionsCol = document.createElement('div');
    actionsCol.style.display = 'flex';
    actionsCol.style.flexDirection = 'column';
    actionsCol.style.alignItems = 'flex-start';
    actionsCol.style.gap = '10px';
    actionsCol.style.marginBottom = '34px';

    const retryBtn = createDomButton({
      label: 'Tentar novamente',
      iconName: UI_ICONS.play,
      variant: 'primary',
      mode: 'menu',
      fontSize: '21px',
      onClick: () => this.retryRun(),
    });
    retryBtn.setActiveHighlight(true);

    const menuBtn = createDomButton({
      label: 'Seleção de personagem',
      variant: 'secondary',
      mode: 'menu',
      fontSize: '18px',
      onClick: () => this.goToTitle(),
    });

    actionsCol.appendChild(retryBtn);
    actionsCol.appendChild(menuBtn);

    leftCol.appendChild(titleEl);
    leftCol.appendChild(actionsCol);

    // Coluna direita: estatísticas compactas e minimalistas com backdrop-blur e números destacados
    const s = this.summary ?? {};
    const upgradesCount = Array.isArray(s.acquiredUpgrades)
      ? s.acquiredUpgrades.length
      : 0;
    const shopsCount =
      (s.officialShopsVisited ?? 0) + (s.specialShopsVisited ?? 0);

    const statsCard = document.createElement('div');
    statsCard.style.width = '226px';
    statsCard.style.padding = '12px 14px';
    statsCard.style.marginBottom = '34px';
    statsCard.style.borderRadius = `${UI_CORNER_RADIUS}px`;
    statsCard.style.background = `rgba(0, 0, 0, ${HUD_PANEL_FILL_ALPHA})`;
    statsCard.style.backdropFilter = 'blur(10px)';
    statsCard.style.webkitBackdropFilter = 'blur(10px)';
    statsCard.style.border = `1px solid rgba(255, 255, 255, ${UI_GLASS_BORDER_ALPHA})`;
    statsCard.style.display = 'flex';
    statsCard.style.flexDirection = 'column';
    statsCard.style.gap = '6px';

    const statItems = [
      { label: 'Personagem', value: s.characterName ?? 'Personagem', color: '#ffffff' },
      { label: 'Inimigos', value: String(s.defeatedEnemies ?? 0), color: '#f87171' },
      { label: 'Boss', value: s.bossSpawned ? 'Sim' : 'Não', color: s.bossSpawned ? '#facc15' : '#e2e8f0' },
      { label: 'Lojas', value: String(shopsCount), color: '#ffffff' },
      { label: 'Upgrades', value: String(upgradesCount), color: '#facc15' },
      { label: 'Bebidas', value: String(s.drinksCollected ?? 0), color: '#38bdf8' },
      { label: 'Tempo', value: `${s.elapsedSeconds ?? 0}s`, color: '#ffffff' },
    ];

    for (const item of statItems) {
      const row = document.createElement('div');
      row.style.display = 'flex';
      row.style.justifyContent = 'space-between';
      row.style.alignItems = 'baseline';
      row.style.fontSize = '11.5px';
      row.style.color = '#cbd5e1';
      row.innerHTML = `<span>${item.label}</span><strong style="font-size:13px;color:${item.color};text-shadow:0 1px 4px rgba(0,0,0,0.85)">${item.value}</strong>`;
      statsCard.appendChild(row);
    }

    mainRow.appendChild(leftCol);
    mainRow.appendChild(statsCard);

    const footer = document.createElement('div');
    footer.style.fontSize = '11.5px';
    footer.style.color = '#94a3b8';
    footer.style.textShadow = '0 1px 6px rgba(0, 0, 0, 0.95)';
    footer.innerHTML =
      '<strong style="color:#ffffff">Enter / Espaço</strong>: tentar novamente  •  <strong style="color:#ffffff">ESC</strong>: seleção de personagem';

    root.appendChild(mainRow);
    root.appendChild(footer);
    document.body.appendChild(root);

    const syncPosition = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      root.style.left = `${rect.left}px`;
      root.style.top = `${rect.top}px`;
      root.style.width = `${rect.width}px`;
      root.style.height = `${rect.height}px`;
    };
    syncPosition();
    window.addEventListener('resize', syncPosition);

    this.domOverlay = { root, syncPosition };
  }

  _destroyDomOverlay() {
    if (!this.domOverlay) return;
    if (typeof window !== 'undefined' && this.domOverlay.syncPosition) {
      window.removeEventListener('resize', this.domOverlay.syncPosition);
    }
    this.domOverlay.root?.remove?.();
    this.domOverlay = null;
  }

  update(_time, delta = 16.67) {
    this.fxTimeMs += delta;
    if (this.bgImage) {
      const breath = 1 + Math.sin(this.fxTimeMs * 0.0003) * 0.016;
      this.bgImage.setScale(this.bgBaseScale * breath);
      const tx = this.logicalWidth / 2 - this.pointerNorm.x * 10;
      const ty = this.logicalHeight / 2 - this.pointerNorm.y * 6;
      this.bgImage.x += (tx - this.bgImage.x) * 0.05;
      this.bgImage.y += (ty - this.bgImage.y) * 0.05;
    }

    if (this.particlesGfx?.clear) {
      this.particlesGfx.clear();
      const dt = delta / 1000;
      for (const p of this.particles) {
        p.x += (p.vx + Math.sin(this.fxTimeMs * p.speed + p.phase) * 8) * dt;
        p.y += p.vy * dt;
        if (p.y < -10) {
          p.y = this.logicalHeight + 10;
          p.x = Math.random() * this.logicalWidth;
        }
        if (p.x < -10) p.x = this.logicalWidth + 10;
        if (p.x > this.logicalWidth + 10) p.x = -10;

        const twinkle =
          p.alpha * (0.55 + 0.45 * Math.sin(this.fxTimeMs * p.speed * 2 + p.phase));
        this.particlesGfx.fillStyle(p.color, twinkle * 0.25);
        this.particlesGfx.fillCircle(p.x, p.y, p.r * 2.2);
        this.particlesGfx.fillStyle(p.color, twinkle);
        this.particlesGfx.fillCircle(p.x, p.y, p.r);
      }
    }

    if (this.inputController.isActionJustPressed('CONFIRM')) {
      this.retryRun();
    } else if (this.escapeKey && Phaser.Input.Keyboard.JustDown(this.escapeKey)) {
      this.goToTitle();
    }
  }

  retryRun() {
    audioManager.play(SOUND_KEYS.UI_CONFIRM);
    this._destroyDomOverlay();
    this.scene.start('MainScene', {
      characterId: this.summary.characterId,
    });
  }

  goToTitle() {
    audioManager.play(SOUND_KEYS.UI_MOVE);
    this._destroyDomOverlay();
    this.scene.start('TitleScene');
  }
}
