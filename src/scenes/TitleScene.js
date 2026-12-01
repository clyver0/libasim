import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager.js';
import { MusicDirector } from '../audio/MusicDirector.js';
import { SOUND_KEYS, registerDefaultSoundBank } from '../audio/SoundBank.js';
import { GAMEPLAY } from '../constants/gameplay.js';
import {
  ATTRIBUTE_STYLE,
  UI_CORNER_RADIUS,
  UI_ICONS,
  getAbilityIconName,
} from '../constants/styleguide.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { CHARACTERS } from '../data/characters.js';
import { InputController } from '../systems/InputController.js';
import { StatCalculator } from '../systems/StatCalculator.js';
import { createIconSvgString } from '../ui/IconFactory.js';
import { createDomButton } from '../ui/UiButton.js';
import { setupCrispScene } from '../utils/display.js';

const base = (import.meta.env?.BASE_URL ?? './').replace(/\/?$/, '/');

function coverImageScale(scene, textureKey, width, height, extraMargin = 1.07) {
  const source = scene.textures?.get?.(textureKey)?.getSourceImage?.();
  const sw = source?.naturalWidth || source?.width || width;
  const sh = source?.naturalHeight || source?.height || height;
  return Math.max(width / sw, height / sh) * extraMargin;
}

export class TitleScene extends Phaser.Scene {
  constructor() {
    super({ key: 'TitleScene' });
    this.screenMode = 'title'; // 'title' | 'select'
    this.titleMenuIndex = 0;
    this.selectedIndex = 0;
    this.fxTimeMs = 0;
    this.pointerNorm = { x: 0, y: 0 };
    this.particles = [];
    this.domOverlay = null;
  }

  preload() {
    this.load.image('menu_main_bg', `${base}menus/main_menu_bg.jpg`);
    this.load.image('menu_select_bg', `${base}menus/char_select_bg.jpg`);
    for (const character of CHARACTERS) {
      if (character.portraitKey && character.portraitSrc) {
        this.load.image(character.portraitKey, character.portraitSrc);
      }
    }
  }

  create() {
    const { width, height } = setupCrispScene(this);
    this.logicalWidth = width;
    this.logicalHeight = height;
    this.screenMode = 'title';
    this.titleMenuIndex = 0;
    this.selectedIndex = 0;
    this.fxTimeMs = 0;
    this.pointerNorm = { x: 0, y: 0 };

    registerDefaultSoundBank(audioManager);
    this.musicDirector = new MusicDirector({ audio: audioManager });
    this.musicDirector.startMenu();

    this.cameras.main.fadeIn?.(350, 5, 8, 17);
    this.inputController = new InputController(this);
    this.escapeKey = this.input.keyboard?.addKey?.(
      Phaser.Input.Keyboard.KeyCodes.ESC
    );
    this.upKey = this.input.keyboard?.addKey?.(
      Phaser.Input.Keyboard.KeyCodes.UP
    );
    this.downKey = this.input.keyboard?.addKey?.(
      Phaser.Input.Keyboard.KeyCodes.DOWN
    );
    this.wKey = this.input.keyboard?.addKey?.(
      Phaser.Input.Keyboard.KeyCodes.W
    );
    this.sKey = this.input.keyboard?.addKey?.(
      Phaser.Input.Keyboard.KeyCodes.S
    );

    this.input.on?.('pointermove', (pointer) => {
      this.pointerNorm.x = (pointer.x / width - 0.5) * 2;
      this.pointerNorm.y = (pointer.y / height - 0.5) * 2;
    });

    this._createBackgroundLayers(width, height);
    this._createAtmosphericFx(width, height);
    this._createDomOverlay();
    this._setScreenMode('title', { animate: false });

    this.events.once('shutdown', () => {
      this._destroyDomOverlay();
    });
  }

  _createBackgroundLayers(width, height) {
    this.mainBgBaseScale = coverImageScale(this, 'menu_main_bg', width, height, 1.08);
    this.selectBgBaseScale = coverImageScale(
      this,
      'menu_select_bg',
      width,
      height,
      1.08
    );

    this.mainBg = this.add
      .image(width / 2, height / 2, 'menu_main_bg')
      .setOrigin(0.5)
      .setScale(this.mainBgBaseScale)
      .setDepth(1);

    this.selectBg = this.add
      .image(width / 2, height / 2, 'menu_select_bg')
      .setOrigin(0.5)
      .setScale(this.selectBgBaseScale)
      .setDepth(2)
      .setAlpha(0)
      .setVisible(false);

    // Vinheta cinematográfica + gradiente escuro suave na esquerda (estilo Kena)
    this.scrimGfx = this.add.graphics().setDepth(4);
    this._drawScrim('title');
  }

  _drawScrim(mode) {
    const g = this.scrimGfx;
    if (!g?.clear) return;
    const w = this.logicalWidth;
    const h = this.logicalHeight;
    g.clear();

    if (mode === 'title') {
      // Gradiente escuro à esquerda para destacar título e menu sem esconder a foto
      const steps = 18;
      const maxX = w * 0.52;
      for (let i = 0; i < steps; i += 1) {
        const t = i / steps;
        const alpha = (1 - t) * 0.68;
        g.fillStyle(0x050811, alpha);
        g.fillRect((maxX / steps) * i, 0, maxX / steps + 1, h);
      }
      // Vinheta suave nas bordas superior e inferior
      g.fillStyle(0x050811, 0.28);
      g.fillRect(0, 0, w, 46);
      g.fillRect(0, h - 56, w, 56);
    } else {
      // Escurecimento uniforme sutil para destacar os cards glass com backdrop-blur
      g.fillStyle(0x050811, 0.36);
      g.fillRect(0, 0, w, h);
    }
  }

  _createAtmosphericFx(width, height) {
    this.raysGfx = this.add.graphics().setDepth(5);
    this.particlesGfx = this.add.graphics().setDepth(6);

    const palette = [0xfef08a, 0x7dd3fc, 0xfdba74, 0xffffff, 0xc4b5fd];
    this.particles = Array.from({ length: 52 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.2 + Math.random() * 2.8,
      vx: -8 + Math.random() * 18,
      vy: -(10 + Math.random() * 24),
      alpha: 0.25 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      speed: 0.0015 + Math.random() * 0.003,
      color: palette[Math.floor(Math.random() * palette.length)],
    }));
  }

  _updateAtmosphericFx(delta) {
    this.fxTimeMs += delta;
    const w = this.logicalWidth;
    const h = this.logicalHeight;

    // Movimento sutil Ken Burns + paralaxe do mouse no fundo ativo
    const activeBg = this.screenMode === 'title' ? this.mainBg : this.selectBg;
    const baseScale =
      this.screenMode === 'title' ? this.mainBgBaseScale : this.selectBgBaseScale;
    if (activeBg) {
      const breath = 1 + Math.sin(this.fxTimeMs * 0.00035) * 0.018;
      activeBg.setScale(baseScale * breath);
      const targetX = w / 2 - this.pointerNorm.x * 12;
      const targetY = h / 2 - this.pointerNorm.y * 8;
      activeBg.x += (targetX - activeBg.x) * 0.06;
      activeBg.y += (targetY - activeBg.y) * 0.06;
    }

    // Raios de luz volumétricos diagonais sutis
    if (this.raysGfx?.clear) {
      this.raysGfx.clear();
      const pulse1 = 0.045 + Math.sin(this.fxTimeMs * 0.0009) * 0.02;
      const pulse2 = 0.035 + Math.cos(this.fxTimeMs * 0.0007 + 1.2) * 0.018;
      const rayColor = this.screenMode === 'title' ? 0x93c5fd : 0xfde68a;

      this.raysGfx.fillStyle(rayColor, pulse1);
      this.raysGfx.beginPath();
      this.raysGfx.moveTo(w * 0.56, 0);
      this.raysGfx.lineTo(w * 0.72, 0);
      this.raysGfx.lineTo(w * 0.38, h);
      this.raysGfx.lineTo(w * 0.2, h);
      this.raysGfx.closePath();
      this.raysGfx.fillPath();

      this.raysGfx.fillStyle(0xffffff, pulse2);
      this.raysGfx.beginPath();
      this.raysGfx.moveTo(w * 0.78, 0);
      this.raysGfx.lineTo(w * 0.88, 0);
      this.raysGfx.lineTo(w * 0.62, h);
      this.raysGfx.lineTo(w * 0.5, h);
      this.raysGfx.closePath();
      this.raysGfx.fillPath();
    }

    // Partículas flutuantes brilhantes (vagalumes / poeira luminosa)
    if (this.particlesGfx?.clear) {
      this.particlesGfx.clear();
      const dt = delta / 1000;
      for (const p of this.particles) {
        p.x += (p.vx + Math.sin(this.fxTimeMs * p.speed + p.phase) * 10) * dt;
        p.y += p.vy * dt;
        if (p.y < -12) {
          p.y = h + 12;
          p.x = Math.random() * w;
        }
        if (p.x < -12) p.x = w + 12;
        if (p.x > w + 12) p.x = -12;

        const twinkle =
          p.alpha * (0.55 + 0.45 * Math.sin(this.fxTimeMs * p.speed * 2 + p.phase));
        this.particlesGfx.fillStyle(p.color, twinkle * 0.28);
        this.particlesGfx.fillCircle(p.x, p.y, p.r * 2.4);
        this.particlesGfx.fillStyle(p.color, twinkle);
        this.particlesGfx.fillCircle(p.x, p.y, p.r);
      }
    }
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
    root.style.pointerEvents = 'auto';

    // === TELA 1: MENU PRINCIPAL (ESTILO KENA) ===
    const titleView = document.createElement('div');
    titleView.style.position = 'absolute';
    titleView.style.inset = '0';
    titleView.style.display = 'flex';
    titleView.style.flexDirection = 'column';
    titleView.style.justifyContent = 'space-between';
    titleView.style.padding = '52px 56px 26px';

    const titleBlock = document.createElement('div');
    titleBlock.style.display = 'flex';
    titleBlock.style.flexDirection = 'column';
    titleBlock.style.gap = '4px';

    const gameTitle = document.createElement('div');
    gameTitle.textContent = GAMEPLAY.GAME_TITLE.toUpperCase();
    gameTitle.style.fontFamily = TYPOGRAPHY.DISPLAY;
    gameTitle.style.fontSize = '66px';
    gameTitle.style.fontWeight = '700';
    gameTitle.style.lineHeight = '0.92';
    gameTitle.style.letterSpacing = '4px';
    gameTitle.style.color = '#f8fafc';
    gameTitle.style.textShadow =
      '0 4px 24px rgba(0, 0, 0, 0.85), 0 0 28px rgba(250, 204, 21, 0.35)';

    titleBlock.appendChild(gameTitle);

    // Menu vertical limpo na esquerda (estilo Kena)
    const menuList = document.createElement('div');
    menuList.style.display = 'flex';
    menuList.style.flexDirection = 'column';
    menuList.style.alignItems = 'flex-start';
    menuList.style.gap = '12px';
    menuList.style.marginTop = 'auto';
    menuList.style.marginBottom = '46px';

    const menuItems = [
      {
        id: 'play',
        getLabel: () => 'Jogar',
        getIcon: () => UI_ICONS.play,
        onClick: () => {
          audioManager.play(SOUND_KEYS.UI_CONFIRM);
          this._setScreenMode('select', { animate: true });
        },
      },
    ];

    const menuItemEls = menuItems.map((item, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.style.background = 'transparent';
      btn.style.border = 'none';
      btn.style.padding = '4px 6px 4px 0';
      btn.style.cursor = 'pointer';
      btn.style.display = 'flex';
      btn.style.alignItems = 'center';
      btn.style.gap = '10px';
      btn.style.fontFamily = TYPOGRAPHY.DISPLAY;
      btn.style.fontSize = '26px';
      btn.style.letterSpacing = '1.8px';
      btn.style.color = '#e2e8f0';
      btn.style.textShadow = '0 2px 12px rgba(0, 0, 0, 0.95)';
      btn.style.transition = 'transform 140ms ease, color 140ms ease, opacity 140ms ease';

      const iconWrap = document.createElement('span');
      const labelSpan = document.createElement('span');
      btn.appendChild(iconWrap);
      btn.appendChild(labelSpan);

      btn.addEventListener('mouseenter', () => {
        if (this.titleMenuIndex !== idx) {
          this.titleMenuIndex = idx;
          audioManager.play(SOUND_KEYS.UI_MOVE);
          this._refreshTitleMenuDom();
        }
      });
      btn.addEventListener('click', () => item.onClick());

      menuList.appendChild(btn);
      return { item, btn, iconWrap, labelSpan };
    });

    const titleFooter = document.createElement('div');
    titleFooter.style.display = 'flex';
    titleFooter.style.justifyContent = 'space-between';
    titleFooter.style.alignItems = 'center';
    titleFooter.style.fontSize = '11.5px';
    titleFooter.style.color = '#94a3b8';
    titleFooter.style.textShadow = '0 1px 6px rgba(0, 0, 0, 0.95)';
    titleFooter.innerHTML =
      '<span><strong style="color:#ffffff">Enter</strong>: jogar • <strong style="color:#ffffff">M</strong>: som</span><span>Version 0.1.0</span>';

    titleView.appendChild(titleBlock);
    titleView.appendChild(menuList);
    titleView.appendChild(titleFooter);

    // === TELA 2: SELEÇÃO DE PERSONAGEM (FOTO DO BAR + CARDS COM BACKDROP-BLUR) ===
    const selectView = document.createElement('div');
    selectView.style.position = 'absolute';
    selectView.style.inset = '0';
    selectView.style.display = 'none';
    selectView.style.flexDirection = 'column';
    selectView.style.justifyContent = 'space-between';
    selectView.style.padding = '22px 28px 18px';

    const selectHeader = document.createElement('div');
    selectHeader.style.display = 'flex';
    selectHeader.style.justifyContent = 'space-between';
    selectHeader.style.alignItems = 'center';

    const backBtn = createDomButton({
      label: '← Voltar [ESC]',
      variant: 'secondary',
      mode: 'glass',
      fontSize: '12px',
      onClick: () => {
        audioManager.play(SOUND_KEYS.UI_MOVE);
        this._setScreenMode('title', { animate: true });
      },
    });

    const selectTitle = document.createElement('div');
    selectTitle.textContent = 'ESCOLHA SEU PERSONAGEM';
    selectTitle.style.fontFamily = TYPOGRAPHY.DISPLAY;
    selectTitle.style.fontSize = '30px';
    selectTitle.style.letterSpacing = '2px';
    selectTitle.style.color = '#f8fafc';
    selectTitle.style.textShadow = '0 3px 14px rgba(0, 0, 0, 0.9)';

    const headerSpacer = document.createElement('div');
    headerSpacer.style.width = '112px';

    selectHeader.appendChild(backBtn);
    selectHeader.appendChild(selectTitle);
    selectHeader.appendChild(headerSpacer);

    // Cards dos personagens com backdrop-filter: blur(12px) real
    const cardsRow = document.createElement('div');
    cardsRow.style.display = 'grid';
    cardsRow.style.gridTemplateColumns = `repeat(${CHARACTERS.length}, 1fr)`;
    cardsRow.style.gap = '18px';
    cardsRow.style.alignItems = 'stretch';
    cardsRow.style.margin = '10px 0';

    const cardEls = CHARACTERS.map((character, idx) => {
      const effective = StatCalculator.calculateEffectiveStats({
        baseStats: character.baseStats,
        multipliers: character.multipliers,
      });
      const gpMods = StatCalculator.calculateGameplayModifiers({
        characterMultipliers: character.multipliers,
      });
      const moveSpeed = Math.round(260 * gpMods.moveSpeedMultiplier);

      const card = document.createElement('div');
      card.style.background = 'rgba(0, 0, 0, 0.28)';
      card.style.backdropFilter = 'blur(12px)';
      card.style.webkitBackdropFilter = 'blur(12px)';
      card.style.borderRadius = `${UI_CORNER_RADIUS + 2}px`;
      card.style.border = '2px solid rgba(255, 255, 255, 0.2)';
      card.style.padding = '14px 16px';
      card.style.display = 'flex';
      card.style.flexDirection = 'column';
      card.style.alignItems = 'center';
      card.style.gap = '6px';
      card.style.cursor = 'pointer';
      card.style.transition =
        'transform 160ms ease, border-color 160ms ease, background 160ms ease, box-shadow 160ms ease';

      const portrait = document.createElement('img');
      portrait.src = character.portraitSrc;
      portrait.alt = character.name;
      portrait.style.width = '78px';
      portrait.style.height = '78px';
      portrait.style.objectFit = 'contain';
      portrait.style.filter = 'drop-shadow(0 6px 12px rgba(0, 0, 0, 0.65))';

      const nameEl = document.createElement('div');
      nameEl.textContent = character.name;
      nameEl.style.fontFamily = TYPOGRAPHY.DISPLAY;
      nameEl.style.fontSize = '25px';
      nameEl.style.letterSpacing = '1px';
      nameEl.style.color = character.colorHex ?? '#f8fafc';
      nameEl.style.textShadow = '0 2px 8px rgba(0, 0, 0, 0.9)';

      const roleEl = document.createElement('div');
      roleEl.textContent = character.role ?? '';
      roleEl.style.fontSize = '11.5px';
      roleEl.style.fontWeight = '600';
      roleEl.style.color = '#e2e8f0';
      roleEl.style.textAlign = 'center';
      roleEl.style.minHeight = '28px';

      const statsList = document.createElement('div');
      statsList.style.width = '100%';
      statsList.style.display = 'flex';
      statsList.style.flexDirection = 'column';
      statsList.style.gap = '5px';
      statsList.style.marginTop = '4px';

      const statRows = [
        {
          icon: ATTRIBUTE_STYLE.hp.icon,
          colorHex: ATTRIBUTE_STYLE.hp.colorHex,
          text: `${ATTRIBUTE_STYLE.hp.fullLabel}: ${effective.maxHp}`,
        },
        {
          icon: ATTRIBUTE_STYLE.strength.icon,
          colorHex: ATTRIBUTE_STYLE.strength.colorHex,
          text: `${ATTRIBUTE_STYLE.strength.fullLabel}: ${effective.strength}`,
        },
        {
          icon: ATTRIBUTE_STYLE.drinkResistance.icon,
          colorHex: ATTRIBUTE_STYLE.drinkResistance.colorHex,
          text: `${ATTRIBUTE_STYLE.drinkResistance.fullLabel}: ${effective.drinkResistance}`,
        },
        {
          icon: ATTRIBUTE_STYLE.moveSpeed.icon,
          colorHex: ATTRIBUTE_STYLE.moveSpeed.colorHex,
          text: `${ATTRIBUTE_STYLE.moveSpeed.fullLabel}: ${moveSpeed}`,
        },
        {
          icon: getAbilityIconName(character.ability?.id),
          colorHex: character.colorHex ?? ATTRIBUTE_STYLE.special.colorHex,
          text: `[E] ${character.ability?.name ?? '-'}`,
        },
      ];

      for (const r of statRows) {
        const row = document.createElement('div');
        row.style.display = 'flex';
        row.style.alignItems = 'center';
        row.style.gap = '7px';
        row.style.fontSize = '12.5px';
        row.style.fontWeight = '700';
        row.style.color = r.colorHex;
        row.style.textShadow = '0 1px 4px rgba(0, 0, 0, 0.9)';
        row.innerHTML = `${createIconSvgString(r.icon, {
          color: r.colorHex,
          size: 14,
        })}<span>${r.text}</span>`;
        statsList.appendChild(row);
      }

      card.appendChild(portrait);
      card.appendChild(nameEl);
      card.appendChild(roleEl);
      card.appendChild(statsList);

      card.addEventListener('mouseenter', () => {
        if (this.selectedIndex !== idx) {
          card.style.borderColor = 'rgba(255, 255, 255, 0.45)';
          card.style.background = 'rgba(0, 0, 0, 0.34)';
        }
      });
      card.addEventListener('mouseleave', () => {
        this._refreshSelectCardsDom();
      });
      card.addEventListener('click', () => {
        if (this.selectedIndex !== idx) {
          this.selectedIndex = idx;
          audioManager.play(SOUND_KEYS.UI_MOVE);
          this._refreshSelectCardsDom();
        }
      });
      card.addEventListener('dblclick', () => {
        this.selectedIndex = idx;
        this.startGame();
      });

      cardsRow.appendChild(card);
      return { card, character };
    });

    const selectFooter = document.createElement('div');
    selectFooter.style.display = 'flex';
    selectFooter.style.flexDirection = 'column';
    selectFooter.style.alignItems = 'center';
    selectFooter.style.gap = '8px';

    const startBtn = createDomButton({
      label: 'Jogar',
      iconName: UI_ICONS.play,
      variant: 'primary',
      mode: 'glass',
      fontSize: '18px',
      onClick: () => this.startGame(),
    });

    const selectHint = document.createElement('div');
    selectHint.innerHTML =
      '<strong style="color:#ffffff">Setas / A-D</strong>: escolher lutador  •  <strong style="color:#ffffff">Enter / Espaço</strong>: iniciar  •  <strong style="color:#ffffff">ESC</strong>: voltar';
    selectHint.style.fontSize = '11.5px';
    selectHint.style.color = '#94a3b8';
    selectHint.style.textShadow = '0 1px 6px rgba(0, 0, 0, 0.95)';

    selectFooter.appendChild(startBtn);
    selectFooter.appendChild(selectHint);

    selectView.appendChild(selectHeader);
    selectView.appendChild(cardsRow);
    selectView.appendChild(selectFooter);

    root.appendChild(titleView);
    root.appendChild(selectView);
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

    this.domOverlay = {
      root,
      titleView,
      selectView,
      menuItemEls,
      cardEls,
      syncPosition,
    };

    this._refreshTitleMenuDom();
    this._refreshSelectCardsDom();
  }

  _refreshTitleMenuDom() {
    if (!this.domOverlay) return;
    this.domOverlay.menuItemEls.forEach(({ item, btn, iconWrap, labelSpan }, idx) => {
      const active = idx === this.titleMenuIndex;
      const color = active ? '#facc15' : '#e2e8f0';
      btn.style.color = color;
      btn.style.opacity = active ? '1' : '0.78';
      btn.style.transform = active ? 'translateX(8px)' : 'translateX(0px)';
      iconWrap.innerHTML = createIconSvgString(item.getIcon(), {
        color,
        size: 18,
      });
      labelSpan.textContent = item.getLabel();
    });
  }

  _refreshSelectCardsDom() {
    if (!this.domOverlay) return;
    this.domOverlay.cardEls.forEach(({ card, character }, idx) => {
      const active = idx === this.selectedIndex;
      const colorHex = character.colorHex ?? '#38bdf8';
      card.style.border = active
        ? `2.5px solid ${colorHex}`
        : '1.5px solid rgba(255, 255, 255, 0.18)';
      card.style.background = active
        ? 'rgba(0, 0, 0, 0.42)'
        : 'rgba(0, 0, 0, 0.24)';
      card.style.transform = active ? 'scale(1.03)' : 'scale(1)';
      card.style.boxShadow = active
        ? `0 12px 30px rgba(0, 0, 0, 0.55), 0 0 18px ${colorHex}44`
        : '0 6px 18px rgba(0, 0, 0, 0.35)';
    });
  }

  _setScreenMode(mode, { animate = true } = {}) {
    this.screenMode = mode;
    this._drawScrim(mode);

    if (mode === 'title') {
      this.mainBg?.setVisible(true);
      if (animate && this.tweens?.add && this.selectBg) {
        this.tweens.add({
          targets: this.selectBg,
          alpha: 0,
          duration: 240,
          onComplete: () => this.selectBg?.setVisible(false),
        });
      } else {
        this.selectBg?.setAlpha(0).setVisible(false);
      }
      if (this.domOverlay) {
        this.domOverlay.titleView.style.display = 'flex';
        this.domOverlay.selectView.style.display = 'none';
        this._refreshTitleMenuDom();
      }
    } else {
      this.selectBg?.setVisible(true);
      if (animate && this.tweens?.add && this.selectBg) {
        this.selectBg.setAlpha(0);
        this.tweens.add({
          targets: this.selectBg,
          alpha: 1,
          duration: 280,
        });
      } else {
        this.selectBg?.setAlpha(1);
      }
      if (this.domOverlay) {
        this.domOverlay.titleView.style.display = 'none';
        this.domOverlay.selectView.style.display = 'flex';
        this._refreshSelectCardsDom();
      }
    }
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
    this._updateAtmosphericFx(delta);

    if (this.inputController.isActionJustPressed('MUTE_AUDIO')) {
      audioManager.toggleMute();
      this._refreshTitleMenuDom();
    }

    if (this.screenMode === 'title') {
      if (this.inputController.isActionJustPressed('CONFIRM')) {
        audioManager.play(SOUND_KEYS.UI_CONFIRM);
        this._setScreenMode('select', { animate: true });
      }
      return;
    }

    // Tela de Seleção de Personagem
    if (this.escapeKey && Phaser.Input.Keyboard.JustDown(this.escapeKey)) {
      audioManager.play(SOUND_KEYS.UI_MOVE);
      this._setScreenMode('title', { animate: true });
      return;
    }

    if (this.inputController.isActionJustPressed('MOVE_LEFT')) {
      this.selectedIndex =
        (this.selectedIndex - 1 + CHARACTERS.length) % CHARACTERS.length;
      audioManager.play(SOUND_KEYS.UI_MOVE);
      this._refreshSelectCardsDom();
    } else if (this.inputController.isActionJustPressed('MOVE_RIGHT')) {
      this.selectedIndex = (this.selectedIndex + 1) % CHARACTERS.length;
      audioManager.play(SOUND_KEYS.UI_MOVE);
      this._refreshSelectCardsDom();
    }

    if (this.inputController.isActionJustPressed('CONFIRM')) {
      this.startGame();
    }
  }

  startGame() {
    audioManager.play(SOUND_KEYS.UI_CONFIRM);
    this._destroyDomOverlay();
    const selectedCharacter = CHARACTERS[this.selectedIndex] ?? CHARACTERS[0];
    this.scene.start('MainScene', { characterId: selectedCharacter.id });
  }
}
