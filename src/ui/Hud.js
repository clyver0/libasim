import { GAMEPLAY } from '../constants/gameplay.js';
import { BossHealthBar, formatBossHudLabel } from './hud/BossHealthBar.js';
import { CharacterGlassCard } from './hud/CharacterGlassCard.js';
import {
  HudRightColumn,
  formatAcquiredUpgradesList,
  formatDetailedActiveEffects,
} from './hud/HudRightColumn.js';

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

export {
  formatAcquiredUpgradesList,
  formatBossHudLabel,
  formatDetailedActiveEffects,
};

/**
 * Fachada da HUD completa, compondo:
 * - `CharacterGlassCard`: atributos, barra de HP e Super (DOM glass + fallback Phaser)
 * - `HudRightColumn`: bebidas ativas com barras de progresso e lista de upgrades
 * - `BossHealthBar`: barra destacada de chefes no topo central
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
    this.currentUpgrades = [];

    const screenW = GAMEPLAY.SCREEN_WIDTH;

    this.characterCard = new CharacterGlassCard(scene, initialSnapshot, {
      panelX: 14,
      panelY: 14,
      panelW: 224,
      panelH: 160,
    });
    this.rightColumn = new HudRightColumn(scene, {
      screenW,
      width: 232,
      topY: 48,
    });
    this.bossBar = new BossHealthBar(scene, {
      centerX: screenW / 2,
      y: 82,
    });

    // Referências espelhadas para compatibilidade com código/testes existentes
    this.panelX = this.characterCard.panelX;
    this.panelY = this.characterCard.panelY;
    this.panelW = this.characterCard.panelW;
    this.panelH = this.characterCard.panelH;
    this.panel = this.characterCard.panel;
    this.titleText = this.characterCard.titleText;
    this.hpBarFill = this.characterCard.hpBarFill;
    this.statCells = this.characterCard.statCells;
    this.domHud = this.characterCard.domHud;
    this.effectsPanel = this.rightColumn.effectsPanel;
    this.effectsText = this.rightColumn.effectsText;
    this.upgradesPanel = this.rightColumn.upgradesPanel;
    this.upgradesTitle = this.rightColumn.upgradesTitle;
    this.upgradesListText = this.rightColumn.upgradesListText;
    this.bossContainer = this.bossBar.container;
    this.bossLabel = this.bossBar.label;
    this.bossHpFill = this.bossBar.hpFill;

    this._setupTooltips();
    this.update(initialSnapshot, enemyProgress, [], { acquiredUpgrades: [] });
  }

  setGlassOverlayVisible(visible) {
    this.characterCard?.setGlassOverlayVisible(visible);
  }

  setDrinkTimersVisible() {
    // Carregamento central de bebidas removido; apenas o painel detalhado no topo direito é exibido.
  }

  _layoutRightColumn() {
    this.rightColumn?.layout();
  }

  updateAbility(snapshot, definition) {
    this.characterCard?.updateAbility(snapshot, definition, this.lastSnapshot);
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
        title: 'Buffs Ativos (Bebidas & Especiais)',
        description:
          'Bônus temporários e de fase ativos agora, incluindo bebidas e efeitos concedidos por Especiais e Supers.',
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
      this.characterCard?.updateStats(snapshot);
    }

    if (enemyProgress) {
      this.lastEnemyProgress = enemyProgress;
    }

    if (Array.isArray(activeEffects)) {
      this.rightColumn?.updateActiveEffects(activeEffects);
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
    this.rightColumn?.updateUpgrades(upgrades);
  }

  updateBossStatus(bossSnapshot = null) {
    this.bossBar?.update(bossSnapshot);
  }

  destroy() {
    const safeDestroy = (obj) => {
      try {
        obj?.destroy?.();
      } catch {
        // Ignora caso o SceneManager já tenha destruído o objeto durante shutdown
      }
    };

    this.characterCard?.destroy(safeDestroy);
    this.domHud = null;
    this.rightColumn?.destroy(safeDestroy);
    this.bossBar?.destroy(safeDestroy);
  }
}
