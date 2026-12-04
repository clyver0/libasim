import { getAbilityIconName } from '../constants/styleguide.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { createIconImage, ensureIconTexture } from './IconFactory.js';

const LIME_PUNCH = 0xb8ff2c;
const LIME_PUNCH_HEX = '#b8ff2c';
const SUPER_YELLOW = 0xfacc15;
const SUPER_YELLOW_HEX = '#facc15';
const INACTIVE_WHITE = 0xffffff;
const INACTIVE_WHITE_HEX = '#ffffff';
const ERROR_RED = 0xf43f5e;
const ERROR_RED_HEX = '#fb7185';

/**
 * HUD minimalista do Medidor Vertical de Hits no lado direito da tela.
 *
 * - Barra vertical de 6 segmentos (preenchimento progressivo suavizado por acertos).
 * - Ícones limpos (sem círculo nem linha conectora) dos 3 Especiais alinhados a 1/6, 2/6, 3/6 e Super em 6/6.
 * - Nome do especial + atalho em duas linhas à esquerda de cada ícone.
 * - Especiais 1-3 em Lime Punch (`#B8FF2C`) quando prontos; Super com ícone fixo de Estrela,
 *   tamanho maior e destaque em Amarelo (`#FACC15`) quando pronto/ativo.
 */
export class SpecialMeterHud {
  constructor(
    scene,
    { width = 960, height = 540, specials = [], superDef = null } = {}
  ) {
    this.scene = scene;
    this.width = width;
    this.height = height;
    this.specials = specials;
    this.superDef = superDef;

    this.barHeight = 234;
    this.barWidth = 10;
    this.barX = width - 18;
    this.barBottomY = Math.round(height * 0.79);
    this.barTopY = this.barBottomY - this.barHeight;

    this.visible = true;
    this._displayValue = 0;
    this._insufficientSlot = null;
    this._insufficientTimerMs = 0;

    this.graphics = scene?.add?.graphics?.() ?? null;
    this.graphics?.setDepth?.(44)?.setScrollFactor?.(0);

    this.nodeItems = [];
    this._createNodes();

    this._lastStateKey = '';
    this.update({
      value: 0,
      max: 6,
      ratio: 0,
      filledSegments: 0,
      slotReady: { 1: false, 2: false, 3: false, super: false },
    });
  }

  _segmentToY(segmentCost, maxSegments = 6) {
    const ratio = Math.max(
      0,
      Math.min(1, segmentCost / Math.max(1, maxSegments))
    );
    return Math.round(this.barBottomY - ratio * this.barHeight);
  }

  _createNodes() {
    if (!this.scene?.add?.text) return;

    const specs = [
      {
        key: 1,
        cost: 1,
        name:
          this.specials[0]?.name ??
          this.specials[0]?.shortLabel ??
          'Especial 1',
        iconName: getAbilityIconName(this.specials[0]?.id),
        glyph: this.specials[0]?.shortLabel?.slice(0, 1) ?? '1',
        hint: 'Shift+Z',
        isSuper: false,
      },
      {
        key: 2,
        cost: 2,
        name:
          this.specials[1]?.name ??
          this.specials[1]?.shortLabel ??
          'Especial 2',
        iconName: getAbilityIconName(this.specials[1]?.id),
        glyph: this.specials[1]?.shortLabel?.slice(0, 1) ?? '2',
        hint: 'Shift+X',
        isSuper: false,
      },
      {
        key: 3,
        cost: 3,
        name:
          this.specials[2]?.name ??
          this.specials[2]?.shortLabel ??
          'Especial 3',
        iconName: getAbilityIconName(this.specials[2]?.id),
        glyph: this.specials[2]?.shortLabel?.slice(0, 1) ?? '3',
        hint: 'Shift+C',
        isSuper: false,
      },
      {
        key: 'super',
        cost: 6,
        name: this.superDef?.name ?? 'Super',
        iconName: 'Star',
        glyph: '★',
        hint: 'Shift+Espaço',
        isSuper: true,
      },
    ];

    const iconX = this.barX - 22;
    for (const spec of specs) {
      const y = this._segmentToY(spec.cost, 6);
      const iconSize = spec.isSuper ? 26 : 18;
      const readyHex = spec.isSuper ? SUPER_YELLOW_HEX : LIME_PUNCH_HEX;
      const textRightX = iconX - Math.round(iconSize / 2) - 8;

      const whiteTex = ensureIconTexture(this.scene, spec.iconName, {
        color: INACTIVE_WHITE_HEX,
        size: iconSize,
      });
      const activeTex = ensureIconTexture(this.scene, spec.iconName, {
        color: readyHex,
        size: iconSize,
      });

      const iconImage =
        whiteTex && activeTex
          ? createIconImage(this.scene, iconX, y, spec.iconName, {
              color: INACTIVE_WHITE_HEX,
              size: iconSize,
              depth: 46,
              scrollFactor: 0,
            })
          : null;

      const labelText = !iconImage
        ? this.scene.add
            .text(iconX, y, spec.glyph, {
              fontFamily: TYPOGRAPHY.DISPLAY,
              fontSize: spec.isSuper ? '22px' : '14px',
              fontStyle: 'bold',
              color: INACTIVE_WHITE_HEX,
              stroke: '#020617',
              strokeThickness: 3,
            })
            .setOrigin(0.5)
            .setDepth(46)
            .setScrollFactor?.(0)
        : null;

      const nameText = this.scene.add
        .text(textRightX, y - (spec.isSuper ? 7 : 6), spec.name, {
          fontFamily: spec.isSuper ? TYPOGRAPHY.DISPLAY : TYPOGRAPHY.UI,
          fontSize: spec.isSuper ? '13.5px' : '11px',
          fontStyle: 'bold',
          color: INACTIVE_WHITE_HEX,
          stroke: '#020617',
          strokeThickness: spec.isSuper ? 3.5 : 2.5,
        })
        .setOrigin(1, 0.5)
        .setDepth(45)
        .setScrollFactor?.(0);

      const hintText = this.scene.add
        .text(textRightX, y + (spec.isSuper ? 8 : 7), spec.hint, {
          fontFamily: TYPOGRAPHY.UI,
          fontSize: spec.isSuper ? '9.5px' : '8.5px',
          fontStyle: 'bold',
          color: INACTIVE_WHITE_HEX,
          stroke: '#020617',
          strokeThickness: 2.5,
        })
        .setOrigin(1, 0.5)
        .setDepth(45)
        .setScrollFactor?.(0);

      this.nodeItems.push({
        ...spec,
        x: iconX,
        y,
        iconSize,
        whiteTex,
        activeTex,
        iconImage,
        labelText,
        nameText,
        hintText,
        wasReady: false,
      });
    }
  }

  getDisplayObjects() {
    const list = [];
    if (this.graphics) list.push(this.graphics);
    for (const node of this.nodeItems) {
      if (node.iconImage) list.push(node.iconImage);
      if (node.labelText) list.push(node.labelText);
      if (node.nameText) list.push(node.nameText);
      if (node.hintText) list.push(node.hintText);
    }
    return list;
  }

  setVisible(visible) {
    const next = Boolean(visible);
    if (this.visible === next) return;
    this.visible = next;
    for (const obj of this.getDisplayObjects()) {
      obj?.setVisible?.(next);
    }
  }

  notifyInsufficient(slotKey) {
    this._insufficientSlot = slotKey;
    this._insufficientTimerMs = 280;
    this._lastStateKey = '';
  }

  update(snapshot, { superActive = false, deltaMs = 16.67 } = {}) {
    if (!snapshot) return;
    if (this._insufficientTimerMs > 0) {
      this._insufficientTimerMs = Math.max(
        0,
        this._insufficientTimerMs - Math.max(0, deltaMs)
      );
      if (this._insufficientTimerMs === 0) {
        this._insufficientSlot = null;
      }
    }

    const g = this.graphics;
    const max = snapshot.max ?? 6;
    const targetValue = Math.max(0, Math.min(max, snapshot.value ?? 0));
    const lerp = 1 - Math.exp(-16 * (Math.max(1, deltaMs) / 1000));
    this._displayValue += (targetValue - this._displayValue) * lerp;
    if (Math.abs(targetValue - this._displayValue) < 0.015) {
      this._displayValue = targetValue;
    }

    const ratio = max > 0 ? this._displayValue / max : 0;
    const errActive = this._insufficientTimerMs > 0 ? 1 : 0;
    const stateKey = `${Math.round(this._displayValue * 60)}:${Math.floor(targetValue + 1e-6)}:${superActive ? 1 : 0}:${errActive}:${this.visible ? 1 : 0}`;
    if (stateKey === this._lastStateKey) return;
    this._lastStateKey = stateKey;

    if (g) {
      g.clear();

      // Trilha minimalista vertical
      g.fillStyle(0x020617, 0.58);
      g.fillRoundedRect?.(
        this.barX - this.barWidth / 2 - 2,
        this.barTopY - 2,
        this.barWidth + 4,
        this.barHeight + 4,
        6
      );

      g.fillStyle(0x1e293b, 0.72);
      g.fillRoundedRect?.(
        this.barX - this.barWidth / 2,
        this.barTopY,
        this.barWidth,
        this.barHeight,
        5
      );

      // Preenchimento vertical (Amarelo durante Super ativo, Lime Punch nos demais casos)
      const fillH = Math.round(this.barHeight * ratio);
      const barFillColor = superActive ? SUPER_YELLOW : LIME_PUNCH;
      if (fillH > 0) {
        g.fillStyle(barFillColor, superActive ? 1 : 0.92);
        g.fillRoundedRect?.(
          this.barX - this.barWidth / 2,
          this.barBottomY - fillH,
          this.barWidth,
          fillH,
          4
        );
      }

      // Divisórias dos 6 segmentos
      g.lineStyle(1.4, 0x020617, 0.85);
      for (let seg = 1; seg < max; seg += 1) {
        const sy = this._segmentToY(seg, max);
        g.lineBetween?.(
          this.barX - this.barWidth / 2,
          sy,
          this.barX + this.barWidth / 2,
          sy
        );
      }

      // Borda da barra
      const hasAnyReady = targetValue >= 1 || superActive;
      g.lineStyle(
        1.5,
        superActive ? SUPER_YELLOW : hasAnyReady ? LIME_PUNCH : INACTIVE_WHITE,
        hasAnyReady ? 0.9 : 0.45
      );
      g.strokeRoundedRect?.(
        this.barX - this.barWidth / 2,
        this.barTopY,
        this.barWidth,
        this.barHeight,
        5
      );

      // Ícones limpos + nome/atalho de Especial 1, 2, 3 e Super
      for (const node of this.nodeItems) {
        const ready = Boolean(
          snapshot.slotReady?.[node.key] ?? targetValue >= node.cost
        );
        const isHighlighted = ready || (node.isSuper && superActive);
        const isErr =
          this._insufficientTimerMs > 0 && this._insufficientSlot === node.key;
        const shakeX = isErr ? Math.sin(this._insufficientTimerMs * 0.09) * 3 : 0;
        const nx = node.x + shakeX;

        const activeHex = isErr
          ? ERROR_RED_HEX
          : isHighlighted
            ? node.isSuper
              ? SUPER_YELLOW_HEX
              : LIME_PUNCH_HEX
            : INACTIVE_WHITE_HEX;

        if (node.iconImage) {
          const targetTex = isHighlighted ? node.activeTex : node.whiteTex;
          if (targetTex && node.iconImage.texture?.key !== targetTex) {
            node.iconImage.setTexture?.(targetTex);
            node.iconImage.setDisplaySize?.(node.iconSize, node.iconSize);
          }
          node.iconImage.setPosition?.(nx, node.y);
          node.iconImage.setAlpha?.(isHighlighted ? 1 : 0.55);
        }
        node.labelText?.setColor?.(activeHex);
        node.labelText?.setPosition?.(nx, node.y);
        node.labelText?.setAlpha?.(isHighlighted ? 1 : 0.55);
        node.nameText?.setColor?.(activeHex);
        node.nameText?.setAlpha?.(isHighlighted ? 1 : 0.62);
        node.hintText?.setColor?.(activeHex);
        node.hintText?.setAlpha?.(isHighlighted ? 0.92 : 0.45);

        if (
          ready &&
          !node.wasReady &&
          this.scene?.tweens?.add &&
          (node.iconImage || node.labelText)
        ) {
          const target = node.iconImage ?? node.labelText;
          const baseScale =
            target === node.iconImage && target.width > 0
              ? node.iconSize / target.width
              : 1;
          this.scene.tweens.killTweensOf?.(target);
          this.scene.tweens.add({
            targets: target,
            scale: {
              from: baseScale * (node.isSuper ? 1.25 : 1.2),
              to: baseScale,
            },
            duration: 180,
            ease: 'Back.Out',
          });
        }
        node.wasReady = ready;
      }
    }
  }

  destroy() {
    this.graphics?.destroy?.();
    this.graphics = null;
    for (const node of this.nodeItems) {
      node.iconImage?.destroy?.();
      node.labelText?.destroy?.();
      node.nameText?.destroy?.();
      node.hintText?.destroy?.();
    }
    this.nodeItems = [];
  }
}
