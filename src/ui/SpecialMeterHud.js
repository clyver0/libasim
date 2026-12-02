import { getAbilityIconName } from '../constants/styleguide.js';
import { TYPOGRAPHY } from '../constants/typography.js';
import { createIconImage, ensureIconTexture } from './IconFactory.js';

const LIME_PUNCH = 0xb8ff2c;
const LIME_PUNCH_HEX = '#b8ff2c';
const INACTIVE_WHITE = 0xffffff;
const INACTIVE_WHITE_HEX = '#ffffff';
const ERROR_RED = 0xf43f5e;

/**
 * HUD minimalista do Medidor Vertical de Hits no lado direito da tela.
 *
 * - Barra vertical de 6 segmentos (preenchimento progressivo suavizado por acertos).
 * - Círculos com ícones reais (Lucide) dos 3 Especiais alinhados a 1/6, 2/6, 3/6 e Super em 6/6.
 * - Cor Lime Punch (`#B8FF2C`) quando ativos (disponíveis) e Branco (`#FFFFFF`) quando inativos.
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
        iconName: getAbilityIconName(this.specials[0]?.id),
        glyph: this.specials[0]?.shortLabel?.slice(0, 1) ?? '1',
        hint: 'Z+F',
        isSuper: false,
      },
      {
        key: 2,
        cost: 2,
        iconName: getAbilityIconName(this.specials[1]?.id),
        glyph: this.specials[1]?.shortLabel?.slice(0, 1) ?? '2',
        hint: 'X+F',
        isSuper: false,
      },
      {
        key: 3,
        cost: 3,
        iconName: getAbilityIconName(this.specials[2]?.id),
        glyph: this.specials[2]?.shortLabel?.slice(0, 1) ?? '3',
        hint: 'C+F',
        isSuper: false,
      },
      {
        key: 'super',
        cost: 6,
        iconName: getAbilityIconName(this.superDef?.id) ?? 'Star',
        glyph: '★',
        hint: 'Z+X+C',
        isSuper: true,
      },
    ];

    const circleX = this.barX - 24;
    for (const spec of specs) {
      const y = this._segmentToY(spec.cost, 6);
      const radius = spec.isSuper ? 14 : 12;
      const iconSize = spec.isSuper ? 16 : 14;

      const whiteTex = ensureIconTexture(this.scene, spec.iconName, {
        color: INACTIVE_WHITE_HEX,
        size: iconSize,
      });
      const limeTex = ensureIconTexture(this.scene, spec.iconName, {
        color: LIME_PUNCH_HEX,
        size: iconSize,
      });

      const iconImage =
        whiteTex && limeTex
          ? createIconImage(this.scene, circleX, y, spec.iconName, {
              color: INACTIVE_WHITE_HEX,
              size: iconSize,
              depth: 46,
              scrollFactor: 0,
            })
          : null;

      const labelText = !iconImage
        ? this.scene.add
            .text(circleX, y, spec.glyph, {
              fontFamily: TYPOGRAPHY.DISPLAY,
              fontSize: spec.isSuper ? '14px' : '11px',
              fontStyle: 'bold',
              color: INACTIVE_WHITE_HEX,
              stroke: '#020617',
              strokeThickness: 3,
            })
            .setOrigin(0.5)
            .setDepth(46)
            .setScrollFactor?.(0)
        : null;

      const hintText = this.scene.add
        .text(circleX - radius - 5, y, spec.hint, {
          fontFamily: TYPOGRAPHY.UI,
          fontSize: '9px',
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
        x: circleX,
        y,
        radius,
        iconSize,
        whiteTex,
        limeTex,
        iconImage,
        labelText,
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

      // Preenchimento vertical Lime Punch
      const fillH = Math.round(this.barHeight * ratio);
      if (fillH > 0) {
        g.fillStyle(LIME_PUNCH, superActive ? 1 : 0.92);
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
      const hasAnyReady = targetValue >= 1;
      g.lineStyle(
        1.5,
        hasAnyReady ? LIME_PUNCH : INACTIVE_WHITE,
        hasAnyReady ? 0.9 : 0.45
      );
      g.strokeRoundedRect?.(
        this.barX - this.barWidth / 2,
        this.barTopY,
        this.barWidth,
        this.barHeight,
        5
      );

      // Círculos de Especial 1, 2, 3 e Super
      for (const node of this.nodeItems) {
        const ready = Boolean(
          snapshot.slotReady?.[node.key] ?? targetValue >= node.cost
        );
        const isErr =
          this._insufficientTimerMs > 0 && this._insufficientSlot === node.key;
        const shakeX = isErr ? Math.sin(this._insufficientTimerMs * 0.09) * 3 : 0;
        const nx = node.x + shakeX;

        const activeColor = isErr
          ? ERROR_RED
          : ready
            ? LIME_PUNCH
            : INACTIVE_WHITE;
        const activeHex = isErr
          ? '#fb7185'
          : ready
            ? LIME_PUNCH_HEX
            : INACTIVE_WHITE_HEX;

        g.lineStyle(1.4, activeColor, ready || isErr ? 0.92 : 0.35);
        g.lineBetween?.(
          nx + node.radius,
          node.y,
          this.barX - this.barWidth / 2 - 2,
          node.y
        );

        if (ready || isErr) {
          g.fillStyle(activeColor, node.isSuper ? 0.28 : 0.2);
          g.fillCircle?.(nx, node.y, node.radius + 3);
        }
        g.fillStyle(0x020617, ready ? 0.88 : 0.62);
        g.fillCircle?.(nx, node.y, node.radius);
        g.lineStyle(ready || isErr ? 2.4 : 1.5, activeColor, ready ? 1 : 0.55);
        g.strokeCircle?.(nx, node.y, node.radius);

        if (node.iconImage) {
          const targetTex = ready ? node.limeTex : node.whiteTex;
          if (targetTex && node.iconImage.texture?.key !== targetTex) {
            node.iconImage.setTexture?.(targetTex);
            node.iconImage.setDisplaySize?.(node.iconSize, node.iconSize);
          }
          node.iconImage.setPosition?.(nx, node.y);
          node.iconImage.setAlpha?.(ready ? 1 : 0.55);
        }
        node.labelText?.setColor?.(activeHex);
        node.labelText?.setPosition?.(nx, node.y);
        node.labelText?.setAlpha?.(ready ? 1 : 0.55);
        node.hintText?.setColor?.(activeHex);
        node.hintText?.setAlpha?.(ready ? 0.96 : 0.45);

        if (
          ready &&
          !node.wasReady &&
          this.scene?.tweens?.add &&
          (node.iconImage || node.labelText)
        ) {
          this.scene.tweens.add({
            targets: node.iconImage ?? node.labelText,
            scale: { from: 1.35, to: 1 },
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
      node.hintText?.destroy?.();
    }
    this.nodeItems = [];
  }
}
