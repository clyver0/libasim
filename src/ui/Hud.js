import { GAMEPLAY } from '../constants/gameplay.js';
import {
  ATTRIBUTE_STYLE,
  HUD_PANEL_FILL_ALPHA,
  HUD_PANEL_FILL_COLOR,
  UI_CORNER_RADIUS,
  UI_GLASS_BORDER_ALPHA,
  UI_GLASS_BORDER_COLOR,
  UI_ICONS,
  getAbilityIconName,
  hexIntToCss,
} from '../constants/styleguide.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { summarizeUpgradeEffects } from '../data/upgrades.js';
import {
  createIconImage,
  createIconSvgString,
  ensureIconTexture,
} from './IconFactory.js';
import { drawRoundedSurface } from './UiSurface.js';

/**
 * Formata os dados de estado do jogador para exibição textual na HUD.
 * Função pura exportada para facilitar testes independentes da engine.
 */
export function formatHudLines(snapshot) {
  const lines = [
    `${snapshot.characterName}`,
    `HP: ${snapshot.hp} / ${snapshot.maxHp}`,
    `Força: ${snapshot.strength}`,
    `Resistência a bebidas: ${snapshot.drinkResistance}`,
  ];
  if (typeof snapshot.moveSpeed === 'number') {
    lines.push(`Velocidade: ${snapshot.moveSpeed}`);
  }
  return lines;
}

export function formatActiveEffects(activeEffects = []) {
  if (!Array.isArray(activeEffects) || activeEffects.length === 0) {
    return [];
  }

  return activeEffects.map((effect) => {
    const seconds = (Math.max(0, effect.remainingMs ?? 0) / 1000).toFixed(1);
    return `${effect.name}: ${seconds}s`;
  });
}

export function formatDetailedActiveEffects(activeEffects = []) {
  if (!Array.isArray(activeEffects) || activeEffects.length === 0) {
    return [];
  }

  return activeEffects.map((effect) => {
    const details = effect.effectSummary ? `\n   ${effect.effectSummary}` : '';
    return `${effect.name}${details}`;
  });
}

export function formatAcquiredUpgradesList(upgrades = []) {
  if (!Array.isArray(upgrades) || upgrades.length === 0) {
    return [];
  }

  return upgrades.map((upg) => {
    const summary = summarizeUpgradeEffects(upg, { separator: ', ', maxItems: 3 });
    return summary ? `▸ ${upg.name}\n   ${summary}` : `▸ ${upg.name}`;
  });
}

export function formatBossHudLabel(bossSnapshot) {
  if (!bossSnapshot) return '';
  const phaseTag =
    bossSnapshot.statusTag ??
    (bossSnapshot.phase >= 2 ? ' [FASE 2 — ENFURECIDO]' : ' [FASE 1]');
  return `${bossSnapshot.name}${phaseTag} — ${bossSnapshot.hp} / ${bossSnapshot.maxHp}`;
}

/**
 * HUD completa com containers transparentes (`bg-black/25`) e cantos arredondados uniformes:
 * - Esquerda: modal do personagem com atributos em ícones e Especial integrado na base.
 * - Direita (abaixo dos comandos): painel detalhado de bebidas ativas e painel de upgrades.
 */
export class Hud {
  constructor(
    scene,
    initialSnapshot,
    enemyProgress = null,
    { tooltip = null } = {}
  ) {
    this.scene = scene;
    this.tooltip = tooltip;
    this.lastSnapshot = initialSnapshot;
    this.lastEnemyProgress = enemyProgress;
    this.lastUpgradesCount = -1;
    this.lastAbilityKey = '';
    this.lastAbilityIconName = null;

    const screenW = GAMEPLAY.SCREEN_WIDTH;
    const panelX = 14;
    const panelY = 14;
    const panelW = 224;
    const panelH = 160;
    const padX = 10;

    this.panelX = panelX;
    this.panelY = panelY;
    this.panelW = panelW;
    this.panelH = panelH;

    const charColorInt = initialSnapshot?.color ?? 0x38bdf8;
    const charColorHex = hexIntToCss(
      initialSnapshot?.colorHex ?? charColorInt,
      '#38bdf8'
    );

    // Superfície arredondada limpa (bg-black/25) sem sombra dupla opaca
    this.panelDecor = scene.add.graphics?.()?.setDepth?.(19) ?? null;
    drawRoundedSurface(this.panelDecor, panelX, panelY, panelW, panelH, {
      radius: UI_CORNER_RADIUS,
      fillColor: HUD_PANEL_FILL_COLOR,
      fillAlpha: HUD_PANEL_FILL_ALPHA,
      borderColor: UI_GLASS_BORDER_COLOR,
      borderAlpha: UI_GLASS_BORDER_ALPHA,
    });

    // Área interativa invisível para tooltip sem duplicar opacidade
    this.panel = scene.add
      .rectangle(panelX, panelY, panelW, panelH, 0x000000, this.panelDecor ? 0.001 : HUD_PANEL_FILL_ALPHA)
      .setOrigin(0, 0)
      .setDepth(20);
    this.panel.setInteractive?.();

    // Nome do personagem: na cor principal dele, sem bolinha antes, compacto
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

    // Barra de HP fina e minimalista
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

    // Atributos com ícones do Styleguide (sem nome completo) e espaçamento compacto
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
      drinkResistance: makeStatCell(col1X, row2Y, ATTRIBUTE_STYLE.drinkResistance),
      moveSpeed: makeStatCell(col2X, row2Y, ATTRIBUTE_STYLE.moveSpeed),
    };

    // Bloco do Especial integrado na base da modal do personagem (compacto, cor do personagem + ícone personalizado)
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

    // Coluna direita (abaixo das 2 linhas de comandos no topo direito):
    // 1. Painel detalhado de bebidas ativas (`bg-black/25`, rounded)
    this.rightColWidth = 264;
    this.rightColX = screenW - this.rightColWidth - 14;
    this.rightColTopY = 48;
    this.effectsPanelHeight = 0;

    this.effectsPanelGfx = scene.add.graphics?.()?.setDepth?.(19) ?? null;
    this.effectsPanelGfx?.setVisible?.(false);

    this.effectsBarsGfx = scene.add.graphics?.()?.setDepth?.(22) ?? null;
    this.effectsBarsGfx?.setVisible?.(false);

    this.effectsPanel = scene.add
      .rectangle(
        this.rightColX,
        this.rightColTopY,
        this.rightColWidth,
        44,
        0x000000,
        this.effectsPanelGfx ? 0.001 : HUD_PANEL_FILL_ALPHA
      )
      .setOrigin(0, 0)
      .setDepth(20)
      .setVisible(false);

    this.effectsIcon = createIconImage(
      scene,
      this.rightColX + 16,
      this.rightColTopY + 16,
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
      .text(this.rightColX + 30, this.rightColTopY + 8, '', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '12px',
        color: '#f1f5f9',
        stroke: '#020617',
        strokeThickness: 2.5,
        lineSpacing: 3,
        wordWrap: { width: this.rightColWidth - 40 },
      })
      .setDepth(21)
      .setVisible(false);

    // 2. Painel de UPGRADES ATIVOS na direita (abaixo das bebidas ativas quando visíveis)
    this.upgradesY = this.rightColTopY;
    this.upgradesPanelHeight = 56;

    this.upgradesPanelGfx = scene.add.graphics?.()?.setDepth?.(19) ?? null;
    this.upgradesPanelGfx?.setVisible?.(false);

    this.upgradesPanel = scene.add
      .rectangle(
        this.rightColX,
        this.upgradesY,
        this.rightColWidth,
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
      this.rightColX + 18,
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
      .text(this.rightColX + 30, this.upgradesY + 7, 'UPGRADES ATIVOS', {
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
      .text(this.rightColX + 12, this.upgradesY + 27, '', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '11px',
        color: '#e2e8f0',
        stroke: '#020617',
        strokeThickness: 2,
        lineSpacing: 3,
        wordWrap: { width: this.rightColWidth - 22 },
      })
      .setDepth(21)
      .setVisible(false);

    // Barra destacada do Boss Final no topo central (abaixo do título da fase) — bg-black/25 e rounded
    const centerX = screenW / 2;
    this.bossContainer =
      scene.add.container?.(centerX, 82)?.setDepth?.(25) ?? null;
    if (this.bossContainer) {
      this.bossPanelGfx = scene.add.graphics?.() ?? null;
      drawRoundedSurface(this.bossPanelGfx, -205, -24, 410, 48, {
        radius: UI_CORNER_RADIUS,
        fillColor: HUD_PANEL_FILL_COLOR,
        fillAlpha: HUD_PANEL_FILL_ALPHA,
        borderColor: 0xdc2626,
        borderAlpha: 0.9,
        borderWidth: 2,
      });
      this.bossLabel = scene.add
        .text(0, -10, '', {
          fontFamily: TYPOGRAPHY.DISPLAY,
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#f8fafc',
          stroke: '#020617',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      this.bossHpBg = scene.add
        .rectangle(-186, 9, 372, 10, 0x000000, 0.4)
        .setOrigin(0, 0.5);
      this.bossHpFill = scene.add
        .rectangle(-186, 9, 372, 10, 0xdc2626, 1)
        .setOrigin(0, 0.5);
      this.bossContainer.add(
        this.bossPanelGfx
          ? [this.bossPanelGfx, this.bossLabel, this.bossHpBg, this.bossHpFill]
          : [this.bossLabel, this.bossHpBg, this.bossHpFill]
      );
      this.bossContainer.setVisible(false);
    }

    // Garante que toda a HUD permaneça fixa na tela durante a movimentação da câmera
    for (const uiObj of [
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
      this.effectsPanelGfx,
      this.effectsBarsGfx,
      this.effectsPanel,
      this.effectsIcon,
      this.effectsText,
      this.upgradesPanelGfx,
      this.upgradesPanel,
      this.upgradesIcon,
      this.upgradesTitle,
      this.upgradesListText,
      this.bossContainer,
    ]) {
      uiObj?.setScrollFactor?.(0);
    }

    this.currentUpgrades = [];
    this.domHud = this._createCharacterGlassOverlay(initialSnapshot);
    this._setupTooltips();
    this.update(initialSnapshot, enemyProgress, [], { acquiredUpgrades: [] });
  }

  _createCharacterGlassOverlay(initialSnapshot) {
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
    for (const obj of [
      this.panelDecor,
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
    ]) {
      obj?.setVisible?.(false);
    }

    const colorHex = hexIntToCss(
      initialSnapshot?.colorHex ?? initialSnapshot?.color,
      '#38bdf8'
    );
    titleEl.style.color = colorHex;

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

  setDrinkTimersVisible() {
    // Carregamento central de bebidas removido; apenas o painel detalhado no topo direito é exibido.
  }

  _layoutRightColumn() {
    const hasEffects = this.effectsPanel?.visible && this.effectsPanelHeight > 0;
    const nextUpgradesY = hasEffects
      ? this.rightColTopY + this.effectsPanelHeight + 8
      : this.rightColTopY;

    this.upgradesY = nextUpgradesY;
    this.upgradesPanel?.setPosition?.(this.rightColX, nextUpgradesY);
    this.upgradesIcon?.setPosition?.(this.rightColX + 18, nextUpgradesY + 15);
    this.upgradesTitle?.setPosition?.(this.rightColX + 30, nextUpgradesY + 7);
    this.upgradesListText?.setPosition?.(this.rightColX + 12, nextUpgradesY + 27);

    if (this.upgradesPanel?.visible && this.upgradesPanelGfx) {
      drawRoundedSurface(
        this.upgradesPanelGfx,
        this.rightColX,
        nextUpgradesY,
        this.rightColWidth,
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

  updateAbility(snapshot, definition) {
    if (!snapshot) return;

    const charColor =
      this.lastSnapshot?.color ?? definition?.color ?? 0x38bdf8;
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
      statusLabel = '[E] PRONTA!';
      barColor = 0x4ade80;
    } else if (snapshot.chargeType === 'kills') {
      statusLabel = `Carga: ${snapshot.kills}/${snapshot.killsRequired}`;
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
      this.domHud.abilityBarFill.style.background = hexIntToCss(barColor, '#ffffff');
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

      // Barra de progresso fina na base da caixa do especial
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

  _setupTooltips() {
    if (!this.tooltip) return;

    this.tooltip.attach(this.panel, () => {
      const s = this.lastSnapshot ?? {};
      return {
        title: `${s.characterName ?? 'Personagem'} — Atributos`,
        description: [
          `HP (${s.hp}/${s.maxHp}): vida restante antes da derrota.`,
          `Força (${s.strength}): multiplica o dano dos golpes e combos.`,
          `Resistência (${s.drinkResistance}): reduz a duração da embriaguez.`,
          typeof s.moveSpeed === 'number'
            ? `Velocidade (${s.moveSpeed}): rapidez de deslocamento.`
            : null,
        ]
          .filter(Boolean)
          .join('\n'),
      };
    });

    if (this.effectsPanel?.setInteractive) {
      this.effectsPanel.setInteractive();
      this.tooltip.attach(this.effectsPanel, () => ({
        title: 'Bebidas Ativas',
        description:
          'Bônus temporários ativos agora. Repetir uma bebida acumula um novo efeito com tempo próprio e cura novamente!',
      }));
    }

    if (this.upgradesPanel) {
      this.tooltip.attach(this.upgradesPanel, () => {
        if (!this.currentUpgrades?.length) return null;
        return {
          title: `Upgrades da Run (${this.currentUpgrades.length})`,
          description: this.currentUpgrades
            .map((u) => `• ${u.name}: ${u.description}`)
            .join('\n'),
        };
      });
    }
  }

  update(
    snapshot,
    enemyProgress = null,
    activeEffects = null,
    { acquiredUpgrades = null, bossSnapshot = undefined } = {}
  ) {
    if (snapshot) {
      this.lastSnapshot = snapshot;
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

    if (enemyProgress) {
      this.lastEnemyProgress = enemyProgress;
    }

    if (Array.isArray(activeEffects)) {
      const detailedLines = formatDetailedActiveEffects(activeEffects);
      if (detailedLines.length === 0) {
        this.effectsPanelHeight = 0;
        this.effectsPanelGfx?.setVisible?.(false);
        this.effectsBarsGfx?.setVisible?.(false);
        this.effectsPanel.setVisible(false);
        this.effectsIcon?.setVisible?.(false);
        this.effectsText.setVisible(false);
      } else {
        const accentColor =
          activeEffects[activeEffects.length - 1]?.color ?? 0x38bdf8;
        this.effectsText.setText(detailedLines.join('\n\n')).setVisible(true);
        const textH = this.effectsText.height || detailedLines.length * 36;
        const boxH = Math.max(42, textH + 22);
        this.effectsPanelHeight = boxH;

        drawRoundedSurface(
          this.effectsPanelGfx,
          this.rightColX,
          this.rightColTopY,
          this.rightColWidth,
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
        this.effectsPanel
          .setSize(this.rightColWidth, boxH)
          .setVisible(true);
        this.effectsIcon?.setVisible?.(true);

        // Barrinha de progresso para cada bebida ativa (sem texto de segundos)
        if (this.effectsBarsGfx?.clear) {
          const g = this.effectsBarsGfx;
          g.clear();
          const barX = this.rightColX + 30;
          const barW = this.rightColWidth - 42;
          const count = activeEffects.length;
          const topY = this.rightColTopY + 8;
          const stepY = count > 0 ? textH / count : 36;

          activeEffects.forEach((effect, idx) => {
            const remainingMs = Math.max(0, Number(effect?.remainingMs) || 0);
            const durationMs = Math.max(1, Number(effect?.durationMs) || 1);
            const progress = Math.max(0, Math.min(1, remainingMs / durationMs));
            const barY = Math.round(topY + (idx + 1) * stepY - 6);
            const barColor = effect?.color ?? 0x38bdf8;

            g.fillStyle(0x000000, 0.5);
            g.fillRoundedRect(barX, barY, barW, 4, 2);
            const fillW = Math.round(barW * progress);
            if (fillW > 0) {
              g.fillStyle(barColor, 0.98);
              g.fillRoundedRect(barX, barY, fillW, 4, 2);
            }
          });
          g.setVisible(true);
        }
      }
      this._layoutRightColumn();
    }

    if (Array.isArray(acquiredUpgrades)) {
      this.updateUpgrades(acquiredUpgrades);
    }

    if (bossSnapshot !== undefined) {
      this.updateBossStatus(bossSnapshot);
    }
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
      ?.setSize(this.rightColWidth, this.upgradesPanelHeight)
      .setVisible(true);
    this.upgradesPanelGfx?.setVisible?.(true);
    this._layoutRightColumn();
  }

  updateBossStatus(bossSnapshot = null) {
    if (!this.bossContainer) return;

    if (!bossSnapshot || bossSnapshot.hp <= 0) {
      this.bossContainer.setVisible(false);
      return;
    }

    const ratio = Math.max(0, Math.min(1, bossSnapshot.hp / bossSnapshot.maxHp));
    const accent = bossSnapshot.phase >= 2 ? 0xa855f7 : 0xdc2626;
    if (this.bossPanelGfx) {
      drawRoundedSurface(this.bossPanelGfx, -205, -24, 410, 48, {
        radius: UI_CORNER_RADIUS,
        fillColor: HUD_PANEL_FILL_COLOR,
        fillAlpha: HUD_PANEL_FILL_ALPHA,
        borderColor: accent,
        borderAlpha: 0.9,
        borderWidth: 2,
      });
    }
    this.bossHpFill.width = Math.round(372 * ratio);
    this.bossHpFill.setFillStyle(accent, 1);
    this.bossLabel.setText(formatBossHudLabel(bossSnapshot));
    this.bossContainer.setVisible(true);
  }

  destroy() {
    const safeDestroy = (obj) => {
      try {
        obj?.destroy?.();
      } catch {
        // Ignora caso o SceneManager já tenha destruído o objeto durante shutdown
      }
    };

    if (this.domHud) {
      if (typeof window !== 'undefined' && this.domHud.syncPosition) {
        window.removeEventListener('resize', this.domHud.syncPosition);
      }
      this.domHud.root?.remove?.();
      this.domHud = null;
    }

    safeDestroy(this.panelDecor);
    safeDestroy(this.panel);
    safeDestroy(this.titleText);
    safeDestroy(this.hpBarBg);
    safeDestroy(this.hpBarFill);
    safeDestroy(this.hpBarGloss);
    for (const cell of Object.values(this.statCells ?? {})) {
      safeDestroy(cell.icon);
      safeDestroy(cell.text);
    }
    safeDestroy(this.abilityBoxGfx);
    safeDestroy(this.abilityIcon);
    safeDestroy(this.abilityTitle);
    safeDestroy(this.abilityStatus);
    safeDestroy(this.effectsPanelGfx);
    safeDestroy(this.effectsBarsGfx);
    safeDestroy(this.effectsPanel);
    safeDestroy(this.effectsIcon);
    safeDestroy(this.effectsText);
    safeDestroy(this.upgradesPanelGfx);
    safeDestroy(this.upgradesPanel);
    safeDestroy(this.upgradesIcon);
    safeDestroy(this.upgradesTitle);
    safeDestroy(this.upgradesListText);
    safeDestroy(this.bossContainer);
  }
}
