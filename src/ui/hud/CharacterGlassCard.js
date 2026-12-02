import { GAMEPLAY } from '../../constants/gameplay.js';
import {
  ATTRIBUTE_STYLE,
  HUD_PANEL_FILL_ALPHA,
  HUD_PANEL_FILL_COLOR,
  UI_CORNER_RADIUS,
  UI_GLASS_BORDER_ALPHA,
  UI_GLASS_BORDER_COLOR,
  getAbilityIconName,
  hexIntToCss,
} from '../../constants/styleguide.js';
import { TYPOGRAPHY } from '../../constants/typography.js';
import {
  createIconImage,
  createIconSvgString,
  ensureIconTexture,
} from '../IconFactory.js';
import { drawRoundedSurface } from '../UiSurface.js';

/**
 * Cartão superior esquerdo da HUD (atributos do personagem, barra de HP e bloco de Super),
 * com camada glassmórfica DOM sincronizada com o canvas e fallback completo em Phaser.
 */
export class CharacterGlassCard {
  constructor(
    scene,
    initialSnapshot,
    { panelX = 14, panelY = 14, panelW = 224, panelH = 160 } = {}
  ) {
    this.scene = scene;
    this.panelX = panelX;
    this.panelY = panelY;
    this.panelW = panelW;
    this.panelH = panelH;
    this.lastAbilityKey = '';
    this.lastAbilityIconName = null;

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

    this.abilityBoxX = panelX + padX;
    this.abilityBoxY = panelY + 94;
    this.abilityBoxW = panelW - padX * 2;
    this.abilityBoxH = 56;

    this.abilityBoxGfx = scene.add.graphics?.()?.setDepth?.(21) ?? null;
    this.abilityIcon = createIconImage(
      scene,
      this.abilityBoxX + 18,
      this.abilityBoxY + 20,
      ATTRIBUTE_STYLE.special.icon,
      {
        color: '#ffffff',
        size: 19,
        depth: 22,
        scrollFactor: 0,
      }
    );
    this.abilityTitle = scene.add
      .text(this.abilityBoxX + 34, this.abilityBoxY + 8, '', {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '14.5px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#020617',
        strokeThickness: 2.5,
      })
      .setDepth(22);

    this.abilityStatus = scene.add
      .text(this.abilityBoxX + 34, this.abilityBoxY + 26, '', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#f1f5f9',
      })
      .setDepth(22);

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
      this.abilityBoxGfx,
      this.abilityIcon,
      this.abilityTitle,
      this.abilityStatus,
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

    const abilityBox = document.createElement('div');
    abilityBox.style.marginTop = 'auto';
    abilityBox.style.padding = '6px 8px 7px';
    abilityBox.style.borderRadius = `${UI_CORNER_RADIUS - 2}px`;
    abilityBox.style.display = 'flex';
    abilityBox.style.flexDirection = 'column';
    abilityBox.style.gap = '5px';

    const abilityHeader = document.createElement('div');
    abilityHeader.style.display = 'flex';
    abilityHeader.style.alignItems = 'center';
    abilityHeader.style.gap = '7px';

    const abilityIconWrap = document.createElement('div');
    abilityIconWrap.innerHTML = createIconSvgString(ATTRIBUTE_STYLE.special.icon, {
      color: '#ffffff',
      size: 18,
    });

    const abilityTextCol = document.createElement('div');
    abilityTextCol.style.display = 'flex';
    abilityTextCol.style.flexDirection = 'column';
    abilityTextCol.style.minWidth = '0';

    const abilityTitleEl = document.createElement('div');
    abilityTitleEl.style.fontFamily = TYPOGRAPHY.DISPLAY;
    abilityTitleEl.style.fontSize = '14.5px';
    abilityTitleEl.style.fontWeight = '700';
    abilityTitleEl.style.color = '#ffffff';
    abilityTitleEl.style.lineHeight = '1.05';
    abilityTitleEl.style.textShadow = '0 1px 2px rgba(2, 6, 23, 0.95)';
    abilityTitleEl.style.whiteSpace = 'nowrap';
    abilityTitleEl.style.overflow = 'hidden';
    abilityTitleEl.style.textOverflow = 'ellipsis';

    const abilityStatusEl = document.createElement('div');
    abilityStatusEl.style.fontSize = '11px';
    abilityStatusEl.style.fontWeight = '700';
    abilityStatusEl.style.lineHeight = '1.1';
    abilityStatusEl.style.color = '#f1f5f9';
    abilityStatusEl.style.display = 'none';

    abilityTextCol.appendChild(abilityTitleEl);
    abilityTextCol.appendChild(abilityStatusEl);
    abilityHeader.appendChild(abilityIconWrap);
    abilityHeader.appendChild(abilityTextCol);

    const abilityBarTrack = document.createElement('div');
    abilityBarTrack.style.width = '100%';
    abilityBarTrack.style.height = '4px';
    abilityBarTrack.style.borderRadius = '999px';
    abilityBarTrack.style.background = 'rgba(0, 0, 0, 0.5)';
    abilityBarTrack.style.overflow = 'hidden';

    const abilityBarFill = document.createElement('div');
    abilityBarFill.style.height = '100%';
    abilityBarFill.style.width = '0%';
    abilityBarFill.style.borderRadius = '999px';
    abilityBarFill.style.background = '#ffffff';
    abilityBarTrack.appendChild(abilityBarFill);

    abilityBox.appendChild(abilityHeader);
    abilityBox.appendChild(abilityBarTrack);

    root.appendChild(titleEl);
    root.appendChild(hpTrack);
    root.appendChild(statsGrid);
    root.appendChild(abilityBox);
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
      abilityBox,
      abilityIconWrap,
      abilityTitleEl,
      abilityStatusEl,
      abilityBarFill,
      lastIconName: null,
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

  updateAbility(snapshot, definition, lastSnapshot = null) {
    if (!snapshot) return;

    const charColor = lastSnapshot?.color ?? definition?.color ?? 0x38bdf8;
    const key = `${snapshot.state}|${Math.round(snapshot.progress * 100)}|${snapshot.kills}|${charColor}`;
    if (key === this.lastAbilityKey) return;
    this.lastAbilityKey = key;

    const abilityIconName = getAbilityIconName(snapshot.id ?? definition?.id);
    if (this.abilityIcon && abilityIconName !== this.lastAbilityIconName) {
      this.lastAbilityIconName = abilityIconName;
      const texKey = ensureIconTexture(this.scene, abilityIconName, {
        color: '#ffffff',
        size: 19,
      });
      this.abilityIcon.setTexture?.(texKey);
      this.abilityIcon.setDisplaySize?.(19, 19);
    }

    let statusLabel = '';
    let barColor = 0xffffff;
    if (snapshot.state === 'active') {
      statusLabel = `ATIVA  ${(snapshot.remainingMs / 1000).toFixed(1)}s`;
      barColor = 0xfacc15;
    } else if (snapshot.state === 'ready') {
      statusLabel =
        snapshot.chargeType === 'meter' ? '[Z+X+C] PRONTA!' : '[E] PRONTA!';
      barColor = snapshot.chargeType === 'meter' ? 0xb8ff2c : 0x4ade80;
    } else if (snapshot.chargeType === 'kills') {
      statusLabel = `Carga: ${snapshot.kills}/${snapshot.killsRequired}`;
    } else if (snapshot.chargeType === 'meter') {
      const segs = Math.floor(snapshot.meterSegments ?? 0);
      const req = snapshot.meterRequired ?? 6;
      statusLabel = `Hits: ${segs}/${req}`;
    }

    this.abilityTitle?.setText(snapshot.name ?? 'Especial');
    this.abilityStatus?.setText(statusLabel);
    this.abilityStatus?.setColor(
      snapshot.state === 'ready'
        ? '#bbf7d0'
        : snapshot.state === 'active'
          ? '#fef08a'
          : '#f1f5f9'
    );

    if (this.domHud) {
      const charHex = hexIntToCss(charColor, '#38bdf8');
      const isReady = snapshot.state === 'ready';
      const isActive = snapshot.state === 'active';
      const r = (charColor >> 16) & 0xff;
      const gCh = (charColor >> 8) & 0xff;
      const b = charColor & 0xff;

      this.domHud.abilityBox.style.background = `rgba(${r}, ${gCh}, ${b}, ${isReady || isActive ? 0.36 : 0.24})`;
      this.domHud.abilityBox.style.border = `${isReady || isActive ? 2 : 1.5}px solid ${isReady ? '#4ade80' : charHex}`;
      this.domHud.abilityTitleEl.textContent = snapshot.name ?? 'Especial';
      this.domHud.abilityStatusEl.textContent = statusLabel;
      this.domHud.abilityStatusEl.style.display = statusLabel ? 'block' : 'none';
      this.domHud.abilityStatusEl.style.color = isReady
        ? '#bbf7d0'
        : isActive
          ? '#fef08a'
          : '#f1f5f9';
      this.domHud.abilityBarFill.style.width = `${Math.round(Math.max(0, Math.min(1, snapshot.progress)) * 100)}%`;
      this.domHud.abilityBarFill.style.background = hexIntToCss(
        barColor,
        '#ffffff'
      );
      if (this.domHud.lastIconName !== abilityIconName) {
        this.domHud.lastIconName = abilityIconName;
        this.domHud.abilityIconWrap.innerHTML = createIconSvgString(
          abilityIconName,
          { color: '#ffffff', size: 18 }
        );
      }
    }

    const g = this.abilityBoxGfx;
    if (g?.clear) {
      const bx = this.abilityBoxX;
      const by = this.abilityBoxY;
      const bw = this.abilityBoxW;
      const bh = this.abilityBoxH;
      const isReady = snapshot.state === 'ready';
      const isActive = snapshot.state === 'active';

      drawRoundedSurface(g, bx, by, bw, bh, {
        radius: UI_CORNER_RADIUS,
        fillColor: charColor,
        fillAlpha: isReady || isActive ? 0.36 : 0.25,
        borderColor: isReady ? 0x4ade80 : charColor,
        borderAlpha: 0.95,
        borderWidth: isReady || isActive ? 2.5 : 1.8,
        glassSheen: true,
      });

      const barX = bx + 8;
      const barY = by + bh - 9;
      const barW = bw - 16;
      g.fillStyle(0x000000, 0.55);
      g.fillRoundedRect(barX, barY, barW, 4, 2);
      const fillW = Math.round(
        barW * Math.max(0, Math.min(1, snapshot.progress))
      );
      if (fillW > 0) {
        g.fillStyle(barColor, 0.98);
        g.fillRoundedRect(barX, barY, fillW, 4, 2);
      }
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
