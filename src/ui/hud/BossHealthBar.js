import { GAMEPLAY } from '../../constants/gameplay.js';
import {
  HUD_PANEL_FILL_ALPHA,
  HUD_PANEL_FILL_COLOR,
  UI_CORNER_RADIUS,
} from '../../constants/styleguide.js';
import { TYPOGRAPHY } from '../../constants/typography.js';
import { drawRoundedSurface } from '../UiSurface.js';

export function formatBossHudLabel(bossSnapshot) {
  if (!bossSnapshot) return '';
  const phaseTag =
    bossSnapshot.statusTag ??
    (bossSnapshot.phase >= 2 ? ' [FASE 2 — ENFURECIDO]' : ' [FASE 1]');
  return `${bossSnapshot.name}${phaseTag} — ${bossSnapshot.hp} / ${bossSnapshot.maxHp}`;
}

/**
 * Barra destacada de chefes no topo central da HUD (Breno, Mini-Boss e Boss Final).
 */
export class BossHealthBar {
  constructor(scene, { centerX = GAMEPLAY.SCREEN_WIDTH / 2, y = 82 } = {}) {
    this.scene = scene;
    this.container = scene.add.container?.(centerX, y)?.setDepth?.(25) ?? null;
    this.panelGfx = null;
    this.label = null;
    this.hpBg = null;
    this.hpFill = null;

    if (this.container) {
      this.panelGfx = scene.add.graphics?.() ?? null;
      drawRoundedSurface(this.panelGfx, -205, -24, 410, 48, {
        radius: UI_CORNER_RADIUS,
        fillColor: HUD_PANEL_FILL_COLOR,
        fillAlpha: HUD_PANEL_FILL_ALPHA,
        borderColor: 0xdc2626,
        borderAlpha: 0.9,
        borderWidth: 2,
      });
      this.label = scene.add
        .text(0, -10, '', {
          fontFamily: TYPOGRAPHY.DISPLAY,
          fontSize: '16px',
          fontStyle: 'bold',
          color: '#f8fafc',
          stroke: '#020617',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      this.hpBg = scene.add
        .rectangle(-186, 9, 372, 10, 0x000000, 0.4)
        .setOrigin(0, 0.5);
      this.hpFill = scene.add
        .rectangle(-186, 9, 372, 10, 0xdc2626, 1)
        .setOrigin(0, 0.5);
      this.container.add(
        this.panelGfx
          ? [this.panelGfx, this.label, this.hpBg, this.hpFill]
          : [this.label, this.hpBg, this.hpFill]
      );
      this.container.setVisible(false);
      this.container.setScrollFactor?.(0);
    }
  }

  update(bossSnapshot = null) {
    if (!this.container) return;

    if (!bossSnapshot || bossSnapshot.hp <= 0) {
      this.container.setVisible(false);
      return;
    }

    const ratio = Math.max(
      0,
      Math.min(1, bossSnapshot.hp / bossSnapshot.maxHp)
    );
    let accent = bossSnapshot.phase >= 2 ? 0xa855f7 : 0xdc2626;
    if (bossSnapshot.vulnerable && bossSnapshot.typeId === 'boss_final_miguel') {
      accent = 0xf472b6;
    } else if (bossSnapshot.isStoned) {
      accent = 0x22c55e;
    } else if (bossSnapshot.typeId === 'boss_final_miguel') {
      accent = 0x3b82f6;
    }
    if (this.panelGfx) {
      drawRoundedSurface(this.panelGfx, -205, -24, 410, 48, {
        radius: UI_CORNER_RADIUS,
        fillColor: HUD_PANEL_FILL_COLOR,
        fillAlpha: HUD_PANEL_FILL_ALPHA,
        borderColor: accent,
        borderAlpha: 0.9,
        borderWidth: 2,
      });
    }
    this.hpFill.width = Math.round(372 * ratio);
    this.hpFill.setFillStyle(accent, 1);
    this.label.setText(formatBossHudLabel(bossSnapshot));
    this.container.setVisible(true);
  }

  destroy(safeDestroy) {
    safeDestroy(this.container);
  }
}
