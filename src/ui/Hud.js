import { GAMEPLAY } from '../constants/gameplay.js';
import {
  ATTRIBUTE_STYLE,
  UI_ICONS,
  getAbilityIconName,
  hexIntToCss,
} from '../constants/styleguide.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { summarizeUpgradeEffects } from '../data/upgrades.js';
import { createIconImage, ensureIconTexture } from './IconFactory.js';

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
    const seconds = (Math.max(0, effect.remainingMs ?? 0) / 1000).toFixed(1);
    const details = effect.effectSummary ? `\n   ${effect.effectSummary}` : '';
    return `${effect.name} (${seconds}s)${details}`;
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
    bossSnapshot.phase >= 2 ? ' [FASE 2 — ENFURECIDO]' : ' [FASE 1]';
  return `${bossSnapshot.name}${phaseTag} — ${bossSnapshot.hp} / ${bossSnapshot.maxHp}`;
}

/**
 * HUD completa com modal do personagem (atributos com ícones do Styleguide e Especial
 * integrado na base com a cor do personagem), bebidas ativas e upgrades adquiridos.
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
    const panelY = 74;
    const panelW = 264;
    const panelH = 216;
    const padX = 14;

    this.panelX = panelX;
    this.panelY = panelY;
    this.panelW = panelW;
    this.panelH = panelH;

    const charColorInt = initialSnapshot?.color ?? 0x38bdf8;
    const charColorHex = hexIntToCss(
      initialSnapshot?.colorHex ?? charColorInt,
      '#38bdf8'
    );

    this.panelDecor = scene.add.graphics?.()?.setDepth?.(19) ?? null;
    if (this.panelDecor?.fillRoundedRect) {
      this.panelDecor.fillStyle(0x020617, 0.5);
      this.panelDecor.fillRoundedRect(panelX + 4, panelY + 4, panelW, panelH, 10);
      this.panelDecor.fillStyle(0x0b1120, 0.92);
      this.panelDecor.fillRoundedRect(panelX, panelY, panelW, panelH, 10);
      this.panelDecor.lineStyle(1.5, 0x334155, 0.95);
      this.panelDecor.strokeRoundedRect(panelX, panelY, panelW, panelH, 10);
    }

    this.panel = scene.add
      .rectangle(panelX, panelY, panelW, panelH, 0x0f172a, this.panelDecor ? 0.01 : 0.88)
      .setOrigin(0, 0)
      .setDepth(20);
    this.panel.setInteractive?.();

    // Nome do personagem: maior, na cor principal dele, sem bolinha antes
    this.titleText = scene.add
      .text(panelX + padX, panelY + 9, '', {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '25px',
        fontStyle: 'bold',
        color: charColorHex,
        stroke: '#020617',
        strokeThickness: 4,
      })
      .setDepth(21);

    // Barra de HP ampliada
    const hpBarY = panelY + 42;
    const hpBarW = panelW - padX * 2;
    this.hpBarW = hpBarW;

    this.hpBarBg =
      scene.add
        .rectangle(panelX + padX, hpBarY, hpBarW, 13, 0x1e293b, 1)
        .setOrigin(0, 0)
        .setStrokeStyle?.(1, 0x334155, 0.9) ??
      scene.add.rectangle(panelX + padX, hpBarY, hpBarW, 13, 0x1e293b, 1).setOrigin(0, 0);
    this.hpBarBg.setDepth(21);

    this.hpBarFill = scene.add
      .rectangle(panelX + padX, hpBarY, hpBarW, 13, ATTRIBUTE_STYLE.hp.color, 1)
      .setOrigin(0, 0)
      .setDepth(22);

    this.hpBarGloss = scene.add
      .rectangle(panelX + padX, hpBarY + 1, hpBarW, 4, 0xffffff, 0.24)
      .setOrigin(0, 0)
      .setDepth(23);

    // Atributos com ícones do Styleguide (sem nome completo) e fonte maior
    const row1Y = panelY + 74;
    const row2Y = panelY + 104;
    const col1X = panelX + padX + 10;
    const col2X = panelX + padX + 132;

    const makeStatCell = (x, y, style) => {
      const icon = createIconImage(scene, x, y, style.icon, {
        color: style.colorHex,
        size: 18,
        depth: 21,
        scrollFactor: 0,
      });
      const text = scene.add
        .text(x + 15, y, '', {
          fontFamily: TYPOGRAPHY.UI,
          fontSize: '16px',
          fontStyle: 'bold',
          color: style.colorHex,
          stroke: '#020617',
          strokeThickness: 2.5,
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

    // Bloco do Especial integrado na base da modal do personagem (cor do personagem + ícone personalizado)
    this.abilityBoxX = panelX + padX;
    this.abilityBoxY = panelY + 130;
    this.abilityBoxW = panelW - padX * 2;
    this.abilityBoxH = 74;

    this.abilityBoxGfx = scene.add.graphics?.()?.setDepth?.(21) ?? null;
    this.abilityIcon = createIconImage(
      scene,
      this.abilityBoxX + 22,
      this.abilityBoxY + 24,
      ATTRIBUTE_STYLE.special.icon,
      {
        color: '#ffffff',
        size: 24,
        depth: 22,
        scrollFactor: 0,
      }
    );
    this.abilityTitle = scene.add
      .text(this.abilityBoxX + 42, this.abilityBoxY + 9, '', {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '17px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#020617',
        strokeThickness: 3,
      })
      .setDepth(22);

    this.abilityStatus = scene.add
      .text(this.abilityBoxX + 42, this.abilityBoxY + 32, '', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '12.5px',
        fontStyle: 'bold',
        color: '#f1f5f9',
      })
      .setDepth(22);

    // Painel de bebidas ativas (abaixo da modal do personagem) — nomes completos com cor certa e ícone Lucide
    const effectsY = panelY + panelH + 8;
    this.effectsPanel = scene.add
      .rectangle(panelX, effectsY, 272, 44, 0x090d16, 0.93)
      .setOrigin(0, 0)
      .setStrokeStyle(1.5, 0x38bdf8, 1)
      .setDepth(20)
      .setVisible(false);

    this.effectsIcon = createIconImage(
      scene,
      panelX + 16,
      effectsY + 16,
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
      .text(panelX + 30, effectsY + 8, '', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '12px',
        color: '#f1f5f9',
        lineSpacing: 3,
        wordWrap: { width: 232 },
      })
      .setDepth(21)
      .setVisible(false);

    // Painel lateral no canto superior direito: UPGRADES ADQUIRIDOS detalhados (ícone Lucide, sem emoji)
    const upgWidth = 244;
    const upgX = screenW - upgWidth - 14;
    const upgY = 14;

    this.upgradesPanel = scene.add
      .rectangle(upgX, upgY, upgWidth, 56, 0x090d16, 0.9)
      .setOrigin(0, 0)
      .setStrokeStyle(1.5, 0x38bdf8, 0.85)
      .setDepth(20)
      .setVisible(false);
    this.upgradesPanel.setInteractive?.();

    this.upgradesIcon = createIconImage(
      scene,
      upgX + 18,
      upgY + 15,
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
      .text(upgX + 30, upgY + 7, 'UPGRADES ATIVOS', {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#38bdf8',
      })
      .setDepth(21)
      .setVisible(false);

    this.upgradesListText = scene.add
      .text(upgX + 12, upgY + 27, '', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '11px',
        color: '#e2e8f0',
        lineSpacing: 3,
        wordWrap: { width: upgWidth - 22 },
      })
      .setDepth(21)
      .setVisible(false);

    // Barra destacada do Boss Final no topo central (abaixo do título da fase)
    const centerX = screenW / 2;
    this.bossContainer =
      scene.add.container?.(centerX, 82)?.setDepth?.(25) ?? null;
    if (this.bossContainer) {
      this.bossPanel = scene.add
        .rectangle(0, 0, 410, 48, 0x090d16, 0.94)
        .setStrokeStyle(2.5, 0xdc2626);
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
        .rectangle(-186, 9, 372, 10, 0x1e293b, 1)
        .setOrigin(0, 0.5);
      this.bossHpFill = scene.add
        .rectangle(-186, 9, 372, 10, 0xdc2626, 1)
        .setOrigin(0, 0.5);
      this.bossContainer.add([
        this.bossPanel,
        this.bossLabel,
        this.bossHpBg,
        this.bossHpFill,
      ]);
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
      this.effectsPanel,
      this.effectsIcon,
      this.effectsText,
      this.upgradesPanel,
      this.upgradesIcon,
      this.upgradesTitle,
      this.upgradesListText,
      this.bossContainer,
    ]) {
      uiObj?.setScrollFactor?.(0);
    }

    this.drinkTimersVisible = true;
    this.drinkTimers = this._createDrinkTimers(screenW);
    this.currentUpgrades = [];
    this._setupTooltips();
    this.update(initialSnapshot, enemyProgress, [], { acquiredUpgrades: [] });
  }

  _createDrinkTimers(screenW) {
    if (typeof this.scene?.add?.container !== 'function') return null;

    const container = this.scene.add
      .container(0, 0)
      .setDepth(200)
      .setScrollFactor(0);
    const cardWidth = 196;
    const cardHeight = 26;
    const barWidth = 176;
    const slots = [];

    for (let index = 0; index < 6; index += 1) {
      const column = index % 2;
      const row = Math.floor(index / 2);
      const x = screenW / 2 + (column === 0 ? -104 : 104);
      const y = 76 + row * 28;
      const card = this.scene.add.container(x, y).setVisible(false);
      const background = this.scene.add
        .rectangle(0, 0, cardWidth, cardHeight, 0x020617, 0.94)
        .setStrokeStyle(1, 0x334155, 0.95);
      const label = this.scene.add
        .text(-cardWidth / 2 + 8, -9, '', {
          fontSize: '10.5px',
          fontStyle: 'bold',
          color: '#f8fafc',
        })
        .setOrigin(0, 0.5);
      const timer = this.scene.add
        .text(cardWidth / 2 - 8, -9, '', {
          fontSize: '10px',
          color: '#cbd5e1',
        })
        .setOrigin(1, 0.5);
      const barBackground = this.scene.add
        .rectangle(-barWidth / 2, 7, barWidth, 4, 0x1e293b, 1)
        .setOrigin(0, 0.5);
      const barFill = this.scene.add
        .rectangle(-barWidth / 2, 7, barWidth, 4, 0x38bdf8, 1)
        .setOrigin(0, 0.5);

      card.add([background, label, timer, barBackground, barFill]);
      container.add(card);
      slots.push({ card, label, timer, barFill });
    }

    const overflow = this.scene.add
      .text(screenW / 2, 152, '', {
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#cbd5e1',
        stroke: '#020617',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0);
    container.add(overflow);
    return { container, slots, overflow, barWidth };
  }

  setDrinkTimersVisible(visible) {
    this.drinkTimersVisible = Boolean(visible);
    if (this.drinkTimers) {
      this.drinkTimers.container.setVisible(
        this.drinkTimersVisible &&
          this.drinkTimers.slots.some((slot) => slot.card.visible)
      );
    }
  }

  updateDrinkTimers(activeEffects = []) {
    if (!this.drinkTimers) return;
    const effects = Array.isArray(activeEffects)
      ? [...activeEffects]
          .filter(
            (effect) =>
              Number(effect?.remainingMs) > 0 &&
              Number(effect?.durationMs) > 0
          )
          .sort((a, b) => a.remainingMs - b.remainingMs)
      : [];
    const visibleEffects = effects.slice(0, this.drinkTimers.slots.length);
    const occurrences = new Map();

    this.drinkTimers.slots.forEach((slot, index) => {
      const effect = visibleEffects[index];
      if (!effect) {
        slot.card.setVisible(false);
        return;
      }

      const name = String(effect.name ?? effect.drinkId ?? 'Bebida');
      const occurrence = (occurrences.get(name) ?? 0) + 1;
      occurrences.set(name, occurrence);
      const duplicateSuffix =
        effects.filter((item) => (item.name ?? item.drinkId) === name).length > 1
          ? ` #${occurrence}`
          : '';
      const maxNameLength = duplicateSuffix ? 19 : 23;
      const label =
        name.length > maxNameLength
          ? `${name.slice(0, maxNameLength - 1)}…`
          : name;
      const remainingMs = Math.max(0, Number(effect.remainingMs) || 0);
      const durationMs = Math.max(1, Number(effect.durationMs) || 1);
      const progress = Math.max(0, Math.min(1, remainingMs / durationMs));
      slot.label.setText(`${label}${duplicateSuffix}`);
      slot.timer.setText(`${(remainingMs / 1000).toFixed(1)}s`);
      slot.barFill.width = this.drinkTimers.barWidth * progress;
      slot.barFill.setFillStyle(effect.color ?? 0x38bdf8, 1);
      slot.card.setVisible(true);
    });

    const overflowCount = Math.max(
      0,
      effects.length - this.drinkTimers.slots.length
    );
    this.drinkTimers.overflow
      .setText(overflowCount > 0 ? `+${overflowCount} efeitos ativos` : '')
      .setVisible(overflowCount > 0);
    this.drinkTimers.container.setVisible(
      this.drinkTimersVisible && effects.length > 0
    );
  }

  updateAbility(snapshot, definition) {
    if (!snapshot) return;

    const charColor =
      this.lastSnapshot?.color ?? definition?.color ?? 0x38bdf8;
    const cooldownSec = Math.ceil((snapshot.cooldownRemainingMs ?? 0) / 1000);
    const activeDeci = Math.ceil((snapshot.remainingMs ?? 0) / 100);
    const key = `${snapshot.state}|${Math.round(snapshot.progress * 100)}|${snapshot.kills}|${cooldownSec}|${activeDeci}|${charColor}`;
    if (key === this.lastAbilityKey) return;
    this.lastAbilityKey = key;

    const abilityIconName = getAbilityIconName(snapshot.id ?? definition?.id);
    if (this.abilityIcon && abilityIconName !== this.lastAbilityIconName) {
      this.lastAbilityIconName = abilityIconName;
      const texKey = ensureIconTexture(this.scene, abilityIconName, {
        color: '#ffffff',
        size: 24,
      });
      this.abilityIcon.setTexture?.(texKey);
      this.abilityIcon.setDisplaySize?.(24, 24);
    }

    let statusLabel;
    let barColor = 0xffffff;
    if (snapshot.state === 'active') {
      statusLabel = `ATIVA  ${(snapshot.remainingMs / 1000).toFixed(1)}s`;
      barColor = 0xfacc15;
    } else if (snapshot.state === 'ready') {
      statusLabel = '[E] PRONTA! (ou Q)';
      barColor = 0x4ade80;
    } else if (snapshot.chargeType === 'kills') {
      statusLabel = `Carga: ${snapshot.kills}/${snapshot.killsRequired}`;
    } else {
      statusLabel = `Recarga: ${(snapshot.cooldownRemainingMs / 1000).toFixed(0)}s`;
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

    const g = this.abilityBoxGfx;
    if (g?.clear) {
      const bx = this.abilityBoxX;
      const by = this.abilityBoxY;
      const bw = this.abilityBoxW;
      const bh = this.abilityBoxH;
      const isReady = snapshot.state === 'ready';
      const isActive = snapshot.state === 'active';

      g.clear();
      // Div do especial com a cor principal do personagem
      g.fillStyle(charColor, isReady || isActive ? 0.36 : 0.24);
      g.fillRoundedRect(bx, by, bw, bh, 8);
      g.lineStyle(
        isReady || isActive ? 2.5 : 2,
        isReady ? 0x4ade80 : charColor,
        0.98
      );
      g.strokeRoundedRect(bx, by, bw, bh, 8);

      // Barra de progresso na base da caixa do especial
      const barX = bx + 10;
      const barY = by + bh - 13;
      const barW = bw - 20;
      g.fillStyle(0x020617, 0.72);
      g.fillRect(barX, barY, barW, 6);
      g.fillStyle(barColor, 0.98);
      g.fillRect(barX, barY, Math.round(barW * Math.max(0, Math.min(1, snapshot.progress))), 6);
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
    }

    if (enemyProgress) {
      this.lastEnemyProgress = enemyProgress;
    }

    if (Array.isArray(activeEffects)) {
      this.updateDrinkTimers(activeEffects);
      const detailedLines = formatDetailedActiveEffects(activeEffects);
      if (detailedLines.length === 0) {
        this.effectsPanel.setVisible(false);
        this.effectsIcon?.setVisible?.(false);
        this.effectsText.setVisible(false);
      } else {
        const accentColor =
          activeEffects[activeEffects.length - 1]?.color ?? 0x38bdf8;
        this.effectsText.setText(detailedLines.join('\n')).setVisible(true);
        const textH = this.effectsText.height || detailedLines.length * 32;
        this.effectsPanel
          .setSize(272, Math.max(38, textH + 16))
          .setStrokeStyle(1.5, accentColor, 0.95)
          .setVisible(true);
        this.effectsIcon?.setVisible?.(true);
      }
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
    this.upgradesPanel
      ?.setSize(244, Math.max(54, 34 + listHeight))
      .setVisible(true);
  }

  updateBossStatus(bossSnapshot = null) {
    if (!this.bossContainer) return;

    if (!bossSnapshot || bossSnapshot.hp <= 0) {
      this.bossContainer.setVisible(false);
      return;
    }

    const ratio = Math.max(0, Math.min(1, bossSnapshot.hp / bossSnapshot.maxHp));
    const accent = bossSnapshot.phase >= 2 ? 0xa855f7 : 0xdc2626;
    this.bossPanel.setStrokeStyle(2, accent);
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
    safeDestroy(this.effectsPanel);
    safeDestroy(this.effectsIcon);
    safeDestroy(this.effectsText);
    safeDestroy(this.upgradesPanel);
    safeDestroy(this.upgradesIcon);
    safeDestroy(this.upgradesTitle);
    safeDestroy(this.upgradesListText);
    safeDestroy(this.bossContainer);
    safeDestroy(this.drinkTimers?.container);
  }
}
