import { TYPOGRAPHY } from '../constants/typography.js';

/**
 * Overlays de transição de fase e anúncios de chefes na MainScene:
 * - Seta pulsante "SIGA!" durante abertura de fase
 * - Banner textual centralizado (spawn/derrota de chefes)
 */
export class PhaseBannerOverlay {
  constructor(scene, { width, height } = {}) {
    this.scene = scene;
    const arrowX = width - 118;
    const arrowY = height / 2 - 24;
    const g = scene.add.graphics();
    g.fillStyle(0x090d16, 0.9);
    g.fillRoundedRect(-84, -34, 168, 68, 14);
    g.lineStyle(3, 0xfacc15, 1);
    g.strokeRoundedRect(-84, -34, 168, 68, 14);

    // Seta cartunesca desenhada apontando para a direita
    g.fillStyle(0xfacc15, 1);
    g.fillRect(14, -10, 32, 20);
    g.fillTriangle(44, -22, 44, 22, 72, 0);
    g.lineStyle(2.5, 0x090d16, 1);
    g.strokeTriangle?.(44, -22, 44, 22, 72, 0);

    const label = scene.add
      .text(-28, 0, 'SIGA!', {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#facc15',
        stroke: '#090d16',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    this.arrowContainer = scene.add
      .container(arrowX, arrowY, [g, label])
      .setDepth(92)
      .setScrollFactor(0)
      .setVisible(false);
  }

  getArrowContainer() {
    return this.arrowContainer;
  }

  setArrowVisible(visible) {
    this.arrowContainer?.setVisible?.(Boolean(visible));
  }

  updateArrowPulse(elapsedMs) {
    if (!this.arrowContainer) return;
    const pulse = 1 + Math.sin(elapsedMs * 0.012) * 0.07;
    this.arrowContainer.setScale?.(pulse);
  }

  showBannerText(message, color = '#facc15') {
    const scene = this.scene;
    if (!scene?.add?.text) return null;
    const banner = scene.add
      .text((scene.logicalWidth ?? 960) / 2, 118, message, {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '25px',
        fontStyle: 'bold',
        color,
        stroke: '#090d16',
        strokeThickness: 6,
        letterSpacing: 1,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(80);

    if (scene.tweens?.add) {
      scene.tweens.add({
        targets: banner,
        y: banner.y - 24,
        alpha: 0,
        duration: 1500,
        onComplete: () => banner.destroy(),
      });
    } else {
      banner.destroy();
    }
    return banner;
  }

  destroy() {
    this.arrowContainer?.destroy?.(true);
    this.arrowContainer = null;
  }
}
