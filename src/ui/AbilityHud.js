import { TYPOGRAPHY } from '../constants/typography.js';

/**
 * HUD do nome da fase no topo central (2.5x maior, sem prefixo "FASE X" nem contador de inimigos).
 * O bloco do especial foi integrado à modal do personagem em `Hud.js`; este componente
 * apenas encaminha `update()` para o `hud` quando fornecido.
 */
export class AbilityHud {
  constructor(scene, { width = 960, hud = null } = {}) {
    this.scene = scene;
    this.hud = hud;

    this.phaseText = scene.add
      .text(width / 2, 6, '', {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#38bdf8',
        stroke: '#090d16',
        strokeThickness: 7,
        letterSpacing: 1.5,
      })
      .setOrigin(0.5, 0)
      .setDepth(31);

    this.phaseText?.setScrollFactor?.(0);
  }

  setHud(hud) {
    this.hud = hud;
  }

  setPhase(phase) {
    const phaseName = phase?.venueName ?? phase?.subtitle ?? phase?.name ?? '';
    this.phaseText?.setText(phaseName);
    if (phase?.color) {
      this.phaseText?.setColor(phase.color);
    }
  }

  setDrunkLevelLabel() {
    // Removido da HUD conforme Styleguide (sem opção de modular bebida/música).
  }

  update() {
    // Exibição de Super removida do cartão de perfil; mantida exclusivamente em SpecialMeterHud.
  }

  destroy() {
    this.phaseText?.destroy?.();
    this.phaseText = null;
  }
}
