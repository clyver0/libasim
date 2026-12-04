import { GAMEPLAY } from '../../constants/gameplay.js';
import {
  ATTRIBUTE_STYLE,
  HUD_PANEL_FILL_ALPHA,
  HUD_PANEL_FILL_COLOR,
  UI_CORNER_RADIUS,
  UI_GLASS_BORDER_ALPHA,
  UI_GLASS_BORDER_COLOR,
  hexIntToCss,
} from '../../constants/styleguide.js';
import { TYPOGRAPHY } from '../../constants/typography.js';
import { createIconImage, createIconSvgString } from '../IconFactory.js';
import { drawRoundedSurface } from '../UiSurface.js';

/**
 * Cartão superior esquerdo da HUD (atributos do personagem e barra de HP),
 * com camada glassmórfica DOM sincronizada com o canvas e fallback completo em Phaser.
 */
export class CharacterGlassCard {
  constructor(
    scene,
    initialSnapshot,
    { panelX = 14, panelY = 14, panelW = 224, panelH = 96 } = {}
  ) {
    this.scene = scene;
    this.panelX = panelX;
    this.panelY = panelY;
    this.panelW = panelW;
    this.panelH = panelH;

    const padX = 10;
    const charColorInt = initialSnapshot?.color ?? 0x38bdf8;
    const charColorHex = hexIntToCss(
      initialSnapshot?.colorHex ?? charColorInt,
      '#38bdf8'
    );

    this.panelDecor = scene.add.graphics?.()?.setDepth?.(19) ?? null;
    drawRoundedSurface(this.panelDecor, panelX, panelY, panelW, panelH, {
      radius: UI_CORNER_RADIUS,
      fillColor: HUD_PANEL_FILL_COLOR,
      fillAlpha: HUD_PANEL_FILL_ALPHA,
      borderColor: UI_GLASS_BORDER_COLOR,
      borderAlpha: UI_GLASS_BORDER_ALPHA,
    });

    this.panel = scene.add
      .rectangle(
        panelX,
        panelY,
        panelW,
        panelH,
        0x000000,
        this.panelDecor ? 0.001 : HUD_PANEL_FILL_ALPHA
      )
      .setOrigin(0, 0)
      .setDepth(20);
    this.panel.setInteractive?.();

    this.titleText = scene.add
      .text(panelX + padX, panelY + 7, '', {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '20px',
        fontStyle: 'bold',
        color: charColorHex,
        stroke: '#020617',
        strokeThickness: 3,
      })
      .setDepth(21);

    const hpBarY = panelY + 33;
    const hpBarW = panelW - padX * 2;
    this.hpBarW = hpBarW;

    this.hpBarBg = scene.add
      .rectangle(panelX + padX, hpBarY, hpBarW, 5, 0x000000, 0.4)
      .setOrigin(0, 0)
      .setDepth(21);

    this.hpBarFill = scene.add
      .rectangle(panelX + padX, hpBarY, hpBarW, 5, ATTRIBUTE_STYLE.hp.color, 1)
      .setOrigin(0, 0)
      .setDepth(22);

    this.hpBarGloss = scene.add
      .rectangle(panelX + padX, hpBarY, hpBarW, 2, 0xffffff, 0.2)
      .setOrigin(0, 0)
      .setDepth(23);

    const row1Y = panelY + 53;
    const row2Y = panelY + 75;
    const col1X = panelX + padX + 8;
    const col2X = panelX + padX + 110;

    const makeStatCell = (x, y, style) => {
      const icon = createIconImage(scene, x, y, style.icon, {
        color: style.colorHex,
        size: 14,
        depth: 21,
        scrollFactor: 0,
      });
      const text = scene.add
        .text(x + 12, y, '', {
          fontFamily: TYPOGRAPHY.UI,
          fontSize: '13.5px',
          fontStyle: 'bold',
          color: style.colorHex,
          stroke: '#020617',
          strokeThickness: 2,
        })
        .setOrigin(0, 0.5)
        .setDepth(21);
      return { icon, text };
    };

    this.statCells = {
      hp: makeStatCell(col1X, row1Y, ATTRIBUTE_STYLE.hp),
      strength: makeStatCell(col2X, row1Y, ATTRIBUTE_STYLE.strength),
      drinkResistance: makeStatCell(
        col1X,
        row2Y,
        ATTRIBUTE_STYLE.drinkResistance
      ),
      moveSpeed: makeStatCell(col2X, row2Y, ATTRIBUTE_STYLE.moveSpeed),
    };

    for (const uiObj of this._getPhaserObjects()) {
      uiObj?.setScrollFactor?.(0);
    }

    this.domHud = this._createDomOverlay(initialSnapshot);
  }

  _getPhaserObjects() {
    return [
      this.panelDecor,
      this.panel,
      this.titleText,
      this.hpBarBg,
      this.hpBarFill,
      this.hpBarGloss,
      this.statCells.hp.icon,
      this.statCells.hp.text,
      this.statCells.strength.icon,
      this.statCells.strength.text,
      this.statCells.drinkResistance.icon,
      this.statCells.drinkResistance.text,
      this.statCells.moveSpeed.icon,
      this.statCells.moveSpeed.text,
    ];
  }

  _createDomOverlay(initialSnapshot) {
    if (typeof document === 'undefined') return null;
    const canvas = this.scene?.game?.canvas;
    if (!canvas?.getBoundingClientRect) return null;

    const root = document.createElement('div');
    root.style.position = 'fixed';
    root.style.pointerEvents = 'none';
    root.style.zIndex = '20';
    root.style.boxSizing = 'border-box';
    root.style.padding = '8px 10px 9px';
    root.style.borderRadius = `${UI_CORNER_RADIUS}px`;
    root.style.background = `rgba(0, 0, 0, ${HUD_PANEL_FILL_ALPHA})`;
    root.style.backdropFilter = 'blur(10px)';
    root.style.webkitBackdropFilter = 'blur(10px)';
    root.style.border = `1px solid rgba(255, 255, 255, ${UI_GLASS_BORDER_ALPHA})`;
    root.style.boxShadow = 'inset 0 1px 0 rgba(255, 255, 255, 0.12)';
    root.style.display = 'flex';
    root.style.flexDirection = 'column';
    root.style.gap = '6px';
    root.style.fontFamily = TYPOGRAPHY.UI;
    root.style.userSelect = 'none';

    const titleEl = document.createElement('div');
    titleEl.style.fontFamily = TYPOGRAPHY.DISPLAY;
    titleEl.style.fontSize = '20px';
    titleEl.style.fontWeight = '700';
    titleEl.style.lineHeight = '1';
    titleEl.style.letterSpacing = '0.5px';
    titleEl.style.textShadow = '0 1px 3px rgba(2, 6, 23, 0.95)';

    const hpTrack = document.createElement('div');
    hpTrack.style.width = '100%';
    hpTrack.style.height = '5px';
    hpTrack.style.borderRadius = '999px';
    hpTrack.style.background = 'rgba(0, 0, 0, 0.42)';
    hpTrack.style.overflow = 'hidden';

    const hpFill = document.createElement('div');
    hpFill.style.height = '100%';
    hpFill.style.width = '100%';
    hpFill.style.borderRadius = '999px';
    hpFill.style.background = ATTRIBUTE_STYLE.hp.colorHex;
    hpFill.style.transition = 'width 90ms linear, background-color 140ms ease';
    hpTrack.appendChild(hpFill);

    const statsGrid = document.createElement('div');
    statsGrid.style.display = 'grid';
    statsGrid.style.gridTemplateColumns = '1fr 1fr';
    statsGrid.style.gap = '4px 10px';
    statsGrid.style.padding = '1px 0';

    const makeDomStat = (style) => {
      const row = document.createElement('div');
      row.style.display = 'flex';
      row.style.alignItems = 'center';
      row.style.gap = '5px';
      row.style.color = style.colorHex;
      row.style.fontSize = '13.5px';
      row.style.fontWeight = '700';
      row.style.lineHeight = '1.1';
      row.style.textShadow = '0 1px 2px rgba(2, 6, 23, 0.9)';
      row.innerHTML = createIconSvgString(style.icon, {
        color: style.colorHex,
        size: 14,
      });
      const val = document.createElement('span');
      row.appendChild(val);
      statsGrid.appendChild(row);
      return val;
    };

    const stats = {
      hp: makeDomStat(ATTRIBUTE_STYLE.hp),
      strength: makeDomStat(ATTRIBUTE_STYLE.strength),
      drinkResistance: makeDomStat(ATTRIBUTE_STYLE.drinkResistance),
      moveSpeed: makeDomStat(ATTRIBUTE_STYLE.moveSpeed),
    };

    root.appendChild(titleEl);
    root.appendChild(hpTrack);
    root.appendChild(statsGrid);
    document.body.appendChild(root);

    const syncPosition = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      const scaleX = rect.width / GAMEPLAY.SCREEN_WIDTH;
      const scaleY = rect.height / GAMEPLAY.SCREEN_HEIGHT;
      root.style.left = `${rect.left + this.panelX * scaleX}px`;
      root.style.top = `${rect.top + this.panelY * scaleY}px`;
      root.style.width = `${this.panelW * scaleX}px`;
      root.style.minHeight = `${this.panelH * scaleY}px`;
    };
    syncPosition();
    window.addEventListener('resize', syncPosition);

    // Oculta os elementos Phaser duplicados (mantendo `this.panel` invisível para o Tooltip)
    for (const obj of this._getPhaserObjects()) {
      if (obj !== this.panel) {
        obj?.setVisible?.(false);
      }
    }

    titleEl.style.color = hexIntToCss(
      initialSnapshot?.colorHex ?? initialSnapshot?.color,
      '#38bdf8'
    );

    return {
      root,
      titleEl,
      hpFill,
      stats,
      syncPosition,
    };
  }

  setGlassOverlayVisible(visible) {
    if (!this.domHud?.root) return;
    this.domHud.root.style.display = visible ? 'flex' : 'none';
    if (visible) {
      this.domHud.syncPosition?.();
    }
  }

  updateStats(snapshot) {
    if (!snapshot) return;
    const charColorHex = hexIntToCss(
      snapshot.colorHex ?? snapshot.color,
      '#f8fafc'
    );
    this.titleText.setText(snapshot.characterName ?? '');
    this.titleText.setColor?.(charColorHex);

    this.statCells.hp.text.setText(`${snapshot.hp}/${snapshot.maxHp}`);
    this.statCells.strength.text.setText(`${snapshot.strength}`);
    this.statCells.drinkResistance.text.setText(`${snapshot.drinkResistance}`);
    this.statCells.moveSpeed.text.setText(
      typeof snapshot.moveSpeed === 'number' ? `${snapshot.moveSpeed}` : '-'
    );

    const ratio =
      snapshot.maxHp > 0
        ? Math.max(0, Math.min(1, snapshot.hp / snapshot.maxHp))
        : 0;
    const barColor =
      ratio > 0.5
        ? ATTRIBUTE_STYLE.hp.color
        : ratio > 0.25
          ? 0xf59e0b
          : 0xef4444;
    const fillW = Math.round(this.hpBarW * ratio);
    this.hpBarFill.width = fillW;
    this.hpBarGloss.width = fillW;
    this.hpBarFill.setFillStyle(barColor, 1);

    if (this.domHud) {
      this.domHud.titleEl.textContent = snapshot.characterName ?? '';
      this.domHud.titleEl.style.color = charColorHex;
      this.domHud.hpFill.style.width = `${Math.round(ratio * 100)}%`;
      this.domHud.hpFill.style.background = hexIntToCss(
        barColor,
        ATTRIBUTE_STYLE.hp.colorHex
      );
      this.domHud.stats.hp.textContent = `${snapshot.hp}/${snapshot.maxHp}`;
      this.domHud.stats.strength.textContent = `${snapshot.strength}`;
      this.domHud.stats.drinkResistance.textContent = `${snapshot.drinkResistance}`;
      this.domHud.stats.moveSpeed.textContent =
        typeof snapshot.moveSpeed === 'number' ? `${snapshot.moveSpeed}` : '-';
    }
  }

  destroy(safeDestroy) {
    if (this.domHud) {
      if (typeof window !== 'undefined' && this.domHud.syncPosition) {
        window.removeEventListener('resize', this.domHud.syncPosition);
      }
      this.domHud.root?.remove?.();
      this.domHud = null;
    }
    for (const obj of this._getPhaserObjects()) {
      safeDestroy(obj);
    }
  }
}
