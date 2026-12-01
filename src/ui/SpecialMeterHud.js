import { TYPOGRAPHY } from '../constants/typography.js';

const LIME_PUNCH = 0xb8ff2c;
const LIME_PUNCH_HEX = '#b8ff2c';
const INACTIVE_WHITE = 0xffffff;
const INACTIVE_WHITE_HEX = '#ffffff';

/**
 * HUD minimalista do Medidor Vertical de Hits no lado direito da tela.
 *
 * - Barra vertical de 6 segmentos (preenchimento progressivo por acertos).
 * - Círculos com ícones dos 3 Especiais alinhados aos custos 1/6, 2/6, 3/6 e do Super em 6/6.
 * - Cor Lime Punch quando ativo (disponível para uso) e Branco quando inativo.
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

    this.barHeight = 228;
    this.barWidth = 12;
    this.barX = width - 24;
    this.barBottomY = Math.round(height * 0.72);
    this.barTopY = this.barBottomY - this.barHeight;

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
    const ratio = Math.max(0, Math.min(1, segmentCost / Math.max(1, maxSegments)));
    return Math.round(this.barBottomY - ratio * this.barHeight);
  }

  _createNodes() {
    if (!this.scene?.add?.text) return;

    const specs = [
      {
        key: 1,
        cost: 1,
        glyph: this.specials[0]?.shortLabel?.slice(0, 1) ?? '1',
        hint: 'Z+F',
        isSuper: false,
      },
      {
        key: 2,
        cost: 2,
        glyph: this.specials[1]?.shortLabel?.slice(0, 1) ?? '2',
        hint: 'X+F',
        isSuper: false,
      },
      {
        key: 3,
        cost: 3,
        glyph: this.specials[2]?.shortLabel?.slice(0, 1) ?? '3',
        hint: 'C+F',
        isSuper: false,
      },
      {
        key: 'super',
        cost: 6,
        glyph: '★',
        hint: 'Z+X+C',
        isSuper: true,
      },
    ];

    const circleX = this.barX - 28;
    for (const spec of specs) {
      const y = this._segmentToY(spec.cost, 6);
      const radius = spec.isSuper ? 16 : 13;

      const labelText = this.scene.add
        .text(circleX, y, spec.glyph, {
          fontFamily: TYPOGRAPHY.DISPLAY,
          fontSize: spec.isSuper ? '15px' : '12px',
          fontStyle: 'bold',
          color: INACTIVE_WHITE_HEX,
          stroke: '#020617',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(46)
        .setScrollFactor?.(0);

      const hintText = this.scene.add
        .text(circleX - radius - 6, y, spec.hint, {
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
      if (node.labelText) list.push(node.labelText);
      if (node.hintText) list.push(node.hintText);
    }
    return list;
  }

  update(snapshot, { superActive = false } = {}) {
    if (!snapshot) return;
    const g = this.graphics;
    const max = snapshot.max ?? 6;
    const value = Math.max(0, Math.min(max, snapshot.value ?? 0));
    const ratio = max > 0 ? value / max : 0;

    const stateKey = `${Math.round(value * 50)}:${superActive ? 1 : 0}`;
    if (stateKey === this._lastStateKey) return;
    this._lastStateKey = stateKey;

    if (g) {
      g.clear();

      // Trilha minimalista vertical
      g.fillStyle(0x020617, 0.62);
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

      // Divisórias sutis dos 6 segmentos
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
      const hasAnyReady = value >= 1;
      g.lineStyle(1.5, hasAnyReady ? LIME_PUNCH : INACTIVE_WHITE, hasAnyReady ? 0.9 : 0.45);
      g.strokeRoundedRect?.(
        this.barX - this.barWidth / 2,
        this.barTopY,
        this.barWidth,
        this.barHeight,
        5
      );

      // Círculos de Especial 1, 2, 3 e Super
      for (const node of this.nodeItems) {
        const ready = Boolean(snapshot.slotReady?.[node.key] ?? value >= node.cost);
        const activeColor = ready ? LIME_PUNCH : INACTIVE_WHITE;
        const activeHex = ready ? LIME_PUNCH_HEX : INACTIVE_WHITE_HEX;

        // Linha conectora fina até a marca do segmento na barra
        g.lineStyle(1.4, activeColor, ready ? 0.9 : 0.35);
        g.lineBetween?.(
          node.x + node.radius,
          node.y,
          this.barX - this.barWidth / 2 - 2,
          node.y
        );

        // Fundo e contorno do círculo
        if (ready) {
          g.fillStyle(LIME_PUNCH, node.isSuper ? 0.28 : 0.2);
          g.fillCircle?.(node.x, node.y, node.radius + 3);
        }
        g.fillStyle(0x020617, ready ? 0.86 : 0.62);
        g.fillCircle?.(node.x, node.y, node.radius);
        g.lineStyle(ready ? 2.4 : 1.5, activeColor, ready ? 1 : 0.55);
        g.strokeCircle?.(node.x, node.y, node.radius);

        node.labelText?.setColor?.(activeHex);
        node.labelText?.setAlpha?.(ready ? 1 : 0.6);
        node.hintText?.setColor?.(activeHex);
        node.hintText?.setAlpha?.(ready ? 0.95 : 0.45);

        if (ready && !node.wasReady && this.scene?.tweens?.add && node.labelText) {
          this.scene.tweens.add({
            targets: node.labelText,
            scale: { from: 1.4, to: 1 },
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
      node.labelText?.destroy?.();
      node.hintText?.destroy?.();
    }
    this.nodeItems = [];
  }
}
