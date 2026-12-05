import Phaser from 'phaser';
import { GAMEPLAY } from '../constants/gameplay.js';
import {
  MODAL_BACKDROP_ALPHA,
  MODAL_BACKDROP_COLOR,
  UI_CORNER_RADIUS,
  getAttributeStyle,
} from '../constants/styleguide.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { getUpgradeEffectEntries } from '../data/upgrades.js';
import { createIconImage } from './IconFactory.js';
import { drawRoundedSurface } from './UiSurface.js';

function coverBackground(scene, image, textureKey, width, height) {
  const source = scene.textures?.get?.(textureKey)?.getSourceImage?.();
  const sourceWidth = source?.naturalWidth || source?.width;
  const sourceHeight = source?.naturalHeight || source?.height;

  if (sourceWidth > 0 && sourceHeight > 0) {
    image.setScale(Math.max(width / sourceWidth, height / sourceHeight));
  } else {
    image.setDisplaySize(width, height);
  }
}

/**
 * Interface polida de Loja (Oficial Chiquinho Promos e Especial Coquinho Extra).
 */
export class ShopUI {
  constructor(scene, { onSelectOption = null, tooltip = null } = {}) {
    this.scene = scene;
    this.onSelectOption = onSelectOption;
    this.tooltip = tooltip;
    this.visible = false;
    this.selectionLocked = false;
    this.selectedIndex = 0;
    this.currentOptions = [];
    this.cardElements = [];

    const width = GAMEPLAY.SCREEN_WIDTH;
    const height = GAMEPLAY.SCREEN_HEIGHT;

    this.container = scene.add.container(width / 2, height / 2).setDepth(130);
    this.container.setScrollFactor?.(0);
    this.container.setVisible(false);

    this.officialArtwork = scene.add
      .image(0, 0, 'shop_chiquinho_promos')
      .setOrigin(0.5)
      .setVisible(false);
    coverBackground(scene, this.officialArtwork, 'shop_chiquinho_promos', width, height);

    this.noiaArtwork = scene.add
      .image(0, 0, 'shop_noia_background')
      .setOrigin(0.5)
      .setVisible(false);
    coverBackground(scene, this.noiaArtwork, 'shop_noia_background', width, height);

    this.backdrop = scene.add.rectangle(
      0,
      0,
      width,
      height,
      MODAL_BACKDROP_COLOR,
      MODAL_BACKDROP_ALPHA
    );

    this.headerBar = scene.add
      .rectangle(0, -208, width, 112, 0x020617, 0.62)
      .setStrokeStyle(1, 0x1e293b);

    this.titleText = scene.add
      .text(0, -226, '', {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#f8fafc',
        stroke: '#020617',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    this.subtitleText = scene.add
      .text(0, -192, '', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '13px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5);

    this.footerText = scene.add
      .text(
        0,
        242,
        'Setas / A-D: navegar   •   Enter / Espaço / Clique ou [1] [2] [3]: escolher upgrade',
        {
          fontSize: '12px',
          color: '#94a3b8',
        }
      )
      .setOrigin(0.5);

    this.cardsContainer = scene.add.container(0, 16);
    this.container.add([
      this.officialArtwork,
      this.noiaArtwork,
      this.backdrop,
      this.headerBar,
      this.titleText,
      this.subtitleText,
      this.cardsContainer,
      this.footerText,
    ]);

    if (scene.input?.keyboard) {
      this.quickKeys = [
        scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ONE),
        scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.TWO),
        scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.THREE),
      ];
    } else {
      this.quickKeys = [];
    }
  }

  open(session) {
    if (!session) return;

    this.visible = true;
    this.selectionLocked = false;
    this.selectedIndex = 0;
    this.currentOptions = session.options ?? [];
    this.currentTheme = session.theme;

    const accentColor = session.theme?.accentColor ?? 0x38bdf8;

    this.titleText
      .setText(`${session.theme?.title ?? 'LOJA'}`)
      .setColor(session.theme?.accentHex ?? '#38bdf8');
    this.subtitleText.setText(session.theme?.subtitle ?? '');
    const isOfficial = session.theme?.id === 'official';
    this.officialArtwork.setVisible(isOfficial);
    this.noiaArtwork.setVisible(session.theme?.id === 'special');
    this.cardsContainer.setPosition(0, 16);

    this._rebuildCards(accentColor);
    this.container.setVisible(true);
  }

  close() {
    this.visible = false;
    this.selectionLocked = false;
    this.currentOptions = [];
    this.tooltip?.hide();
    this.officialArtwork.setVisible(false);
    this.noiaArtwork.setVisible(false);
    this.container.setVisible(false);
    this._clearCards();
  }

  _clearCards() {
    for (const card of this.cardElements) {
      try {
        card.bg?.disableInteractive?.();
        card.root?.destroy?.();
      } catch {
        // Ignora caso já destruído pelo shutdown da cena
      }
    }
    this.cardElements = [];
    try {
      this.cardsContainer?.removeAll?.(true);
    } catch {
      // Ignora em shutdown
    }
  }

  _rebuildCards(accentColor) {
    this._clearCards();

    if (this.currentOptions.length === 0) {
      const emptyLabel = this.scene.add
        .text(
          0,
          0,
          'Todos os upgrades compatíveis já foram adquiridos!\nPressione Enter ou clique para continuar.',
          {
            fontSize: '15px',
            color: '#e2e8f0',
            align: 'center',
          }
        )
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      emptyLabel.on('pointerup', () => this._confirmSelection(0));
      this.cardsContainer.add(emptyLabel);
      return;
    }

    const cardWidth = 232;
    const cardHeight = 250;
    const spacing = 250;
    const startX = -((this.currentOptions.length - 1) * spacing) / 2;

    this.currentOptions.forEach((upgrade, index) => {
      const x = startX + index * spacing;
      const root = this.scene.add.container(x, 0);
      const swatchColor = upgrade.visual?.color ?? accentColor;

      const bgGfx = this.scene.add.graphics?.() ?? null;
      const bg = this.scene.add
        .rectangle(0, 0, cardWidth, cardHeight, 0x131c31, bgGfx ? 0.001 : 0.96)
        .setInteractive({ useHandCursor: true });

      const badge = this.scene.add
        .text(-cardWidth / 2 + 18, -cardHeight / 2 + 16, `TECLA [${index + 1}]`, {
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#64748b',
        })
        .setOrigin(0, 0.5);

      const medallionOuter = this.scene.add
        .circle(0, -cardHeight / 2 + 52, 20, swatchColor, 0.2)
        .setStrokeStyle(2, swatchColor, 0.95);
      const medallionInner = this.scene.add.circle(
        0,
        -cardHeight / 2 + 52,
        9,
        swatchColor,
        1
      );

      const nameText = this.scene.add
        .text(0, -26, upgrade.name, {
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#f8fafc',
          align: 'center',
          wordWrap: { width: cardWidth - 24 },
        })
        .setOrigin(0.5);

      const effectEntries = getUpgradeEffectEntries(upgrade, { maxItems: 3 });
      const statsRow = this.scene.add.container(0, 8);
      if (effectEntries.length > 0) {
        const pillGap = 8;
        const pillWidth = Math.min(
          68,
          Math.floor((cardWidth - 24 - pillGap * (effectEntries.length - 1)) / effectEntries.length)
        );
        const totalRowW =
          effectEntries.length * pillWidth +
          (effectEntries.length - 1) * pillGap;
        const rowStartX = -totalRowW / 2 + pillWidth / 2;

        effectEntries.forEach((entry, entryIdx) => {
          const style = getAttributeStyle(entry.attrKey);
          const pillX = rowStartX + entryIdx * (pillWidth + pillGap);
          const pillGfx = this.scene.add.graphics?.() ?? null;
          if (pillGfx) {
            drawRoundedSurface(pillGfx, pillX - pillWidth / 2, -12, pillWidth, 24, {
              radius: 8,
              fillColor: style.color,
              fillAlpha: 0.18,
              borderColor: style.color,
              borderAlpha: 0.78,
              borderWidth: 1,
              glassSheen: false,
            });
          }
          const icon = createIconImage(
            this.scene,
            pillX - pillWidth / 2 + 12,
            0,
            style.icon,
            { color: style.colorHex, size: 13 }
          );
          const valText = this.scene.add
            .text(pillX + (icon ? 7 : 0), 0, entry.valueText, {
              fontFamily: TYPOGRAPHY.UI,
              fontSize: '11.5px',
              fontStyle: 'bold',
              color: style.colorHex,
            })
            .setOrigin(0.5);
          statsRow.add([
            ...(pillGfx ? [pillGfx] : []),
            ...(icon ? [icon] : []),
            valText,
          ]);
        });
      }

      const descText = this.scene.add
        .text(0, 48, upgrade.description, {
          fontSize: '12.5px',
          color: '#cbd5e1',
          align: 'center',
          lineSpacing: 3,
          wordWrap: { width: cardWidth - 26 },
        })
        .setOrigin(0.5);

      const btnGfx = this.scene.add.graphics?.() ?? null;
      const btnBg = this.scene.add.rectangle(
        0,
        cardHeight / 2 - 24,
        cardWidth - 28,
        30,
        0x1e293b,
        btnGfx ? 0.001 : 1
      );

      const chooseHint = this.scene.add
        .text(0, cardHeight / 2 - 24, 'ADQUIRIR UPGRADE', {
          fontSize: '11.5px',
          fontStyle: 'bold',
          color: '#e2e8f0',
        })
        .setOrigin(0.5);

      bg.on('pointerover', () => {
        if (!this.visible || this.selectionLocked) return;
        this.selectedIndex = index;
        this._refreshHighlight(accentColor);
      });

      // Usa pointerup + trava de seleção para nunca destruir o card no meio de pointerdown
      bg.on('pointerup', () => {
        this._confirmSelection(index);
      });

      if (this.tooltip) {
        this.tooltip.attach(bg, () => ({
          title: `${upgrade.name} (#${upgrade.number})`,
          description: upgrade.temporaryDrinkEffect
            ? `${upgrade.description}\nO efeito especial dura 15 segundos.`
            : `${upgrade.description}\nEfeito mecânico e visual ativos durante toda a partida.`,
        }));
      }

      root.add([
        ...(bgGfx ? [bgGfx] : []),
        bg,
        badge,
        medallionOuter,
        medallionInner,
        nameText,
        statsRow,
        descText,
        ...(btnGfx ? [btnGfx] : []),
        btnBg,
        chooseHint,
      ]);
      this.cardsContainer.add(root);
      this.cardElements.push({
        root,
        bgGfx,
        bg,
        badge,
        btnGfx,
        btnBg,
        chooseHint,
        cardWidth,
        cardHeight,
      });
    });

    this._refreshHighlight(accentColor);
  }

  _refreshHighlight(accentColor = this.currentTheme?.accentColor ?? 0x38bdf8) {
    this.cardElements.forEach((card, idx) => {
      const active = idx === this.selectedIndex;
      if (card.bgGfx) {
        drawRoundedSurface(
          card.bgGfx,
          -card.cardWidth / 2,
          -card.cardHeight / 2,
          card.cardWidth,
          card.cardHeight,
          {
            radius: UI_CORNER_RADIUS,
            fillColor: active ? 0x0f172a : 0x131c31,
            fillAlpha: 0.94,
            borderColor: active ? accentColor : 0x334155,
            borderAlpha: 0.95,
            borderWidth: active ? 3 : 1.5,
          }
        );
      } else {
        card.bg.setFillStyle(active ? 0x0f172a : 0x131c31, 0.99);
        card.bg.setStrokeStyle(active ? 3 : 1.5, active ? accentColor : 0x334155);
      }
      if (card.btnGfx) {
        drawRoundedSurface(
          card.btnGfx,
          -(card.cardWidth - 28) / 2,
          card.cardHeight / 2 - 39,
          card.cardWidth - 28,
          30,
          {
            radius: Math.min(UI_CORNER_RADIUS, 10),
            fillColor: active ? accentColor : 0x1e293b,
            fillAlpha: active ? 0.25 : 0.95,
            borderColor: active ? accentColor : 0x475569,
            borderAlpha: 0.95,
            borderWidth: 1.5,
            glassSheen: false,
          }
        );
      } else {
        card.btnBg.setFillStyle(active ? accentColor : 0x1e293b, active ? 0.22 : 1);
        card.btnBg.setStrokeStyle(1.5, active ? accentColor : 0x475569);
      }
      card.chooseHint.setColor(
        active ? this.currentTheme?.accentHex ?? '#38bdf8' : '#94a3b8'
      );
    });
  }

  _confirmSelection(index) {
    if (!this.visible || this.selectionLocked) return;
    this.selectionLocked = true;
    this.tooltip?.hide();
    if (typeof this.onSelectOption === 'function') {
      this.onSelectOption(index);
    }
  }

  handleInput(inputController) {
    if (!this.visible || this.selectionLocked || !inputController) return;

    const count = this.currentOptions.length;
    if (count > 0) {
      if (inputController.isActionJustPressed('MOVE_LEFT')) {
        this.selectedIndex = (this.selectedIndex - 1 + count) % count;
        this._refreshHighlight();
      } else if (inputController.isActionJustPressed('MOVE_RIGHT')) {
        this.selectedIndex = (this.selectedIndex + 1) % count;
        this._refreshHighlight();
      }

      for (let i = 0; i < Math.min(count, this.quickKeys.length); i += 1) {
        if (
          this.quickKeys[i] &&
          Phaser.Input.Keyboard.JustDown(this.quickKeys[i])
        ) {
          this._confirmSelection(i);
          return;
        }
      }
    }

    if (inputController.isActionJustPressed('CONFIRM')) {
      this._confirmSelection(this.selectedIndex);
    }
  }

  destroy() {
    this.visible = false;
    this.cardElements = [];
    try {
      this.container?.destroy?.();
    } catch {
      // Ignora em shutdown
    }
  }
}
