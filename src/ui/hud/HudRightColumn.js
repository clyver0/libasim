import { GAMEPLAY } from '../../constants/gameplay.js';
import {
  HUD_PANEL_FILL_ALPHA,
  HUD_PANEL_FILL_COLOR,
  UI_CORNER_RADIUS,
  UI_ICONS,
} from '../../constants/styleguide.js';
import { TYPOGRAPHY } from '../../constants/typography.js';
import { summarizeUpgradeEffects } from '../../data/upgrades.js';
import { createIconImage } from '../IconFactory.js';
import { drawRoundedSurface } from '../UiSurface.js';

export function shouldShowEffectProgressBar(effect) {
  if (!effect || effect.isPhaseBuff) return false;
  return Number(effect.durationMs) > 0;
}

export function formatDetailedActiveEffects(activeEffects = []) {
  if (!Array.isArray(activeEffects) || activeEffects.length === 0) {
    return [];
  }

  return activeEffects.map((effect) => {
    const summaryText = effect.effectSummary ?? effect.summary ?? '';
    const details = summaryText ? `\n   ${summaryText}` : '';
    const prefix =
      effect.sourceType === 'super'
        ? '★ '
        : effect.sourceType === 'special'
          ? '✦ '
          : '';
    return `${prefix}${effect.name}${details}`;
  });
}

export function formatAcquiredUpgradesList(upgrades = []) {
  if (!Array.isArray(upgrades) || upgrades.length === 0) {
    return [];
  }

  return upgrades.map((upg) => {
    const summary = summarizeUpgradeEffects(upg, {
      separator: ', ',
      maxItems: 3,
    });
    return summary ? `▸ ${upg.name}\n   ${summary}` : `▸ ${upg.name}`;
  });
}

/**
 * Coluna direita da HUD (abaixo dos comandos):
 * 1. Painel detalhado de bebidas ativas com barras de progresso
 * 2. Painel dinâmico de upgrades ativos
 */
export class HudRightColumn {
  constructor(
    scene,
    { screenW = GAMEPLAY.SCREEN_WIDTH, width = 232, topY = 48 } = {}
  ) {
    this.scene = scene;
    this.width = width;
    this.x = screenW - width - 78;
    this.topY = topY;
    this.effectsPanelHeight = 0;
    this.upgradesY = topY;
    this.upgradesPanelHeight = 56;
    this.lastUpgradesCount = -1;
    this.currentUpgrades = [];
    this._effectEntryTexts = [];

    // Painel de bebidas ativas
    this.effectsPanelGfx = scene.add.graphics?.()?.setDepth?.(19) ?? null;
    this.effectsPanelGfx?.setVisible?.(false);

    this.effectsBarsGfx = scene.add.graphics?.()?.setDepth?.(22) ?? null;
    this.effectsBarsGfx?.setVisible?.(false);

    this.effectsPanel = scene.add
      .rectangle(
        this.x,
        this.topY,
        this.width,
        44,
        0x000000,
        this.effectsPanelGfx ? 0.001 : HUD_PANEL_FILL_ALPHA
      )
      .setOrigin(0, 0)
      .setDepth(20)
      .setVisible(false);

    this.effectsIcon = createIconImage(
      scene,
      this.x + 16,
      this.topY + 16,
      UI_ICONS.drink,
      {
        color: '#38bdf8',
        size: 16,
        depth: 21,
        scrollFactor: 0,
      }
    );
    this.effectsIcon?.setVisible?.(false);

    this.effectsText = scene.add
      .text(this.x + 30, this.topY + 8, '', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '12px',
        color: '#f1f5f9',
        stroke: '#020617',
        strokeThickness: 2.5,
        lineSpacing: 3,
        wordWrap: { width: this.width - 40 },
      })
      .setDepth(21)
      .setVisible(false);

    // Painel de upgrades ativos
    this.upgradesPanelGfx = scene.add.graphics?.()?.setDepth?.(19) ?? null;
    this.upgradesPanelGfx?.setVisible?.(false);

    this.upgradesPanel = scene.add
      .rectangle(
        this.x,
        this.upgradesY,
        this.width,
        this.upgradesPanelHeight,
        0x000000,
        this.upgradesPanelGfx ? 0.001 : HUD_PANEL_FILL_ALPHA
      )
      .setOrigin(0, 0)
      .setDepth(20)
      .setVisible(false);
    this.upgradesPanel.setInteractive?.();

    this.upgradesIcon = createIconImage(
      scene,
      this.x + 18,
      this.upgradesY + 15,
      UI_ICONS.upgrades,
      {
        color: '#38bdf8',
        size: 15,
        depth: 21,
        scrollFactor: 0,
      }
    );
    this.upgradesIcon?.setVisible?.(false);

    this.upgradesTitle = scene.add
      .text(this.x + 30, this.upgradesY + 7, 'UPGRADES ATIVOS', {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#38bdf8',
        stroke: '#020617',
        strokeThickness: 2.5,
      })
      .setDepth(21)
      .setVisible(false);

    this.upgradesListText = scene.add
      .text(this.x + 12, this.upgradesY + 27, '', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '11px',
        color: '#e2e8f0',
        stroke: '#020617',
        strokeThickness: 2,
        lineSpacing: 3,
        wordWrap: { width: this.width - 22 },
      })
      .setDepth(21)
      .setVisible(false);

    for (const uiObj of this._getPhaserObjects()) {
      uiObj?.setScrollFactor?.(0);
    }
  }

  _getPhaserObjects() {
    return [
      this.effectsPanelGfx,
      this.effectsBarsGfx,
      this.effectsPanel,
      this.effectsIcon,
      this.effectsText,
      ...this._effectEntryTexts,
      this.upgradesPanelGfx,
      this.upgradesPanel,
      this.upgradesIcon,
      this.upgradesTitle,
      this.upgradesListText,
    ];
  }

  _getOrCreateEffectEntryText(idx) {
    if (!this._effectEntryTexts[idx]) {
      const txt = this.scene.add
        .text(this.x + 30, this.topY + 8, '', {
          fontFamily: TYPOGRAPHY.UI,
          fontSize: '12px',
          color: '#f1f5f9',
          stroke: '#020617',
          strokeThickness: 2.5,
          lineSpacing: 3,
          wordWrap: { width: this.width - 40 },
        })
        .setDepth(21)
        .setVisible(false);
      txt?.setScrollFactor?.(0);
      this._effectEntryTexts[idx] = txt;
    }
    return this._effectEntryTexts[idx];
  }

  layout() {
    const hasEffects = this.effectsPanel?.visible && this.effectsPanelHeight > 0;
    const nextUpgradesY = hasEffects
      ? this.topY + this.effectsPanelHeight + 8
      : this.topY;

    this.upgradesY = nextUpgradesY;
    this.upgradesPanel?.setPosition?.(this.x, nextUpgradesY);
    this.upgradesIcon?.setPosition?.(this.x + 18, nextUpgradesY + 15);
    this.upgradesTitle?.setPosition?.(this.x + 30, nextUpgradesY + 7);
    this.upgradesListText?.setPosition?.(this.x + 12, nextUpgradesY + 27);

    if (this.upgradesPanel?.visible && this.upgradesPanelGfx) {
      drawRoundedSurface(
        this.upgradesPanelGfx,
        this.x,
        nextUpgradesY,
        this.width,
        this.upgradesPanelHeight,
        {
          radius: UI_CORNER_RADIUS,
          fillColor: HUD_PANEL_FILL_COLOR,
          fillAlpha: HUD_PANEL_FILL_ALPHA,
          borderColor: 0x38bdf8,
          borderAlpha: 0.65,
        }
      );
    }
  }

  updateActiveEffects(activeEffects = []) {
    const detailedLines = formatDetailedActiveEffects(activeEffects);
    if (detailedLines.length === 0) {
      this.effectsPanelHeight = 0;
      this.effectsPanelGfx?.setVisible?.(false);
      this.effectsBarsGfx?.setVisible?.(false);
      this.effectsPanel.setVisible(false);
      this.effectsIcon?.setVisible?.(false);
      this.effectsText.setVisible(false);
      for (const entryTxt of this._effectEntryTexts) {
        entryTxt?.setVisible?.(false);
      }
    } else {
      const accentColor =
        activeEffects[activeEffects.length - 1]?.color ?? 0x38bdf8;
      // Mantém effectsText atualizado para compatibilidade, mas renderiza por item para evitar sobreposição
      this.effectsText.setText(detailedLines.join('\n\n')).setVisible(false);

      const barX = this.x + 30;
      const barW = this.width - 42;
      const g = this.effectsBarsGfx;
      g?.clear?.();

      let cursorY = this.topY + 8;
      let drewAnyBar = false;

      activeEffects.forEach((effect, idx) => {
        const entryText = this._getOrCreateEffectEntryText(idx);
        const label = detailedLines[idx] ?? '';
        entryText
          ?.setPosition?.(this.x + 30, cursorY)
          ?.setText?.(label)
          ?.setVisible?.(true);

        const lineCount = Math.max(1, label.split('\n').length);
        const entryH = entryText?.height || lineCount * 16;
        cursorY += entryH;

        if (shouldShowEffectProgressBar(effect) && g?.fillRoundedRect) {
          const remainingMs = Math.max(0, Number(effect?.remainingMs) || 0);
          const durationMs = Math.max(1, Number(effect?.durationMs) || 1);
          const progress = Math.max(0, Math.min(1, remainingMs / durationMs));
          const barY = Math.round(cursorY + 4);
          const barColor = effect?.color ?? 0x38bdf8;

          g.fillStyle(0x000000, 0.5);
          g.fillRoundedRect(barX, barY, barW, 4, 2);
          const fillW = Math.round(barW * progress);
          if (fillW > 0) {
            g.fillStyle(barColor, 0.98);
            g.fillRoundedRect(barX, barY, fillW, 4, 2);
          }
          drewAnyBar = true;
          cursorY += 10;
        }

        if (idx < activeEffects.length - 1) {
          cursorY += 8;
        }
      });

      for (let i = activeEffects.length; i < this._effectEntryTexts.length; i += 1) {
        this._effectEntryTexts[i]?.setVisible?.(false);
      }

      const boxH = Math.max(42, Math.ceil(cursorY - this.topY + 10));
      this.effectsPanelHeight = boxH;

      drawRoundedSurface(
        this.effectsPanelGfx,
        this.x,
        this.topY,
        this.width,
        boxH,
        {
          radius: UI_CORNER_RADIUS,
          fillColor: HUD_PANEL_FILL_COLOR,
          fillAlpha: HUD_PANEL_FILL_ALPHA,
          borderColor: accentColor,
          borderAlpha: 0.85,
        }
      );
      this.effectsPanelGfx?.setVisible?.(true);
      this.effectsPanel.setSize(this.width, boxH).setVisible(true);
      this.effectsIcon?.setVisible?.(true);
      g?.setVisible?.(drewAnyBar);
    }
    this.layout();
  }

  updateUpgrades(upgrades = []) {
    this.currentUpgrades = upgrades;
    if (upgrades.length === 0) {
      this.upgradesPanelGfx?.setVisible?.(false);
      this.upgradesPanel?.setVisible(false);
      this.upgradesIcon?.setVisible?.(false);
      this.upgradesTitle?.setVisible(false);
      this.upgradesListText?.setVisible(false);
      this.lastUpgradesCount = 0;
      return;
    }

    if (upgrades.length === this.lastUpgradesCount) {
      return;
    }
    this.lastUpgradesCount = upgrades.length;

    const visibleUpgrades = upgrades.slice(-8);
    const lines = formatAcquiredUpgradesList(visibleUpgrades);
    const headerSuffix = ` (${upgrades.length})`;

    this.upgradesIcon?.setVisible?.(true);
    this.upgradesTitle
      ?.setText(`UPGRADES ATIVOS${headerSuffix}`)
      .setVisible(true);
    this.upgradesListText?.setText(lines.join('\n')).setVisible(true);

    const listHeight = this.upgradesListText?.height || lines.length * 28;
    this.upgradesPanelHeight = Math.max(54, 34 + listHeight);
    this.upgradesPanel
      ?.setSize(this.width, this.upgradesPanelHeight)
      .setVisible(true);
    this.upgradesPanelGfx?.setVisible?.(true);
    this.layout();
  }

  destroy(safeDestroy) {
    for (const obj of this._getPhaserObjects()) {
      safeDestroy(obj);
    }
  }
}
