import { SOUND_KEYS } from '../../audio/SoundBank.js';
import {
  MODAL_BACKDROP_ALPHA,
  MODAL_BACKDROP_COLOR,
} from '../../constants/styleguide.js';
import { TYPOGRAPHY } from '../../constants/typography.js';

/**
 * Modal de DevTools / Modo Secreto (ativada pela sequência 12345 em ambiente de desenvolvimento).
 * Extraída da MainScene para isolar construção de UI, navegação por foco e estado visual.
 */
export class SecretModeModal {
  constructor(scene) {
    this.scene = scene;
    this.overlay = null;
    this.openState = false;
    this.focusIndex = 0;
    this._focusActions = [];
    this._refreshFn = null;
  }

  isOpen() {
    return this.openState;
  }

  open(enabled = Boolean(this.scene.player?.cheatMode)) {
    const scene = this.scene;
    if (!scene.isDevToolsAvailable) return;
    if (this.overlay) {
      this.overlay.destroy(true);
      this.overlay = null;
    }

    const width = scene.logicalWidth;
    const height = scene.logicalHeight;
    this.openState = true;
    scene.secretModeModalOpen = true;
    scene.hud?.setDrinkTimersVisible(false);
    scene.drunkEffect?.setSuppressed(true);
    scene.physics?.world?.pause?.();
    if (scene.time) scene.time.paused = true;

    const overlay = scene.add
      .container(0, 0)
      .setDepth(110)
      .setScrollFactor(0);
    const background = scene.add
      .rectangle(
        width / 2,
        height / 2,
        width,
        height,
        MODAL_BACKDROP_COLOR,
        MODAL_BACKDROP_ALPHA
      )
      .setInteractive();
    const panelW = 580;
    const panelH = 426;
    const cx = width / 2;
    const cy = height / 2;

    const panel = scene.add
      .rectangle(cx, cy, panelW, panelH, 0x0f172a, 0.99)
      .setStrokeStyle(3, enabled ? 0xfacc15 : 0x38bdf8);

    const headerTag = scene.add
      .text(cx, cy - 186, 'DEV TOOLS · AMBIENTE DE DESENVOLVIMENTO', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#94a3b8',
        align: 'center',
      })
      .setOrigin(0.5);

    const title = scene.add
      .text(cx, cy - 160, '', {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#facc15',
        align: 'center',
      })
      .setOrigin(0.5);

    const cheatBtn = scene.add
      .rectangle(cx - 134, cy - 123, 244, 28, 0x1e293b, 1)
      .setStrokeStyle(1.5, 0xfacc15)
      .setInteractive({ useHandCursor: true });
    const cheatBtnText = scene.add
      .text(cx - 134, cy - 123, '', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5);

    const fillMeterBtn = scene.add
      .rectangle(cx + 134, cy - 123, 244, 28, 0x14532d, 1)
      .setStrokeStyle(1.5, 0xb8ff2c)
      .setInteractive({ useHandCursor: true });
    const fillMeterBtnText = scene.add
      .text(cx + 134, cy - 123, 'ENCHER BARRA ESPECIAL (6/6)', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '11.5px',
        fontStyle: 'bold',
        color: '#b8ff2c',
      })
      .setOrigin(0.5);

    const sectionTitle = scene.add
      .text(
        cx,
        cy - 86,
        'PROGRESSÃO DE FASES (CENÁRIO · PERSPECTIVA · BUILD SIMULADA)',
        {
          fontFamily: TYPOGRAPHY.UI,
          fontSize: '11.5px',
          fontStyle: 'bold',
          color: '#7dd3fc',
          align: 'center',
        }
      )
      .setOrigin(0.5);

    const phaseButtons = [];
    const phases = scene.phaseSystem?.config?.PHASES ?? [];
    const btnW = 122;
    const btnGap = 12;
    const rowStartX = cx - ((phases.length - 1) * (btnW + btnGap)) / 2;
    const phaseRowY = cy - 50;

    phases.forEach((p, idx) => {
      const bx = rowStartX + idx * (btnW + btnGap);
      const rect = scene.add
        .rectangle(bx, phaseRowY, btnW, 38, 0x1e293b, 1)
        .setStrokeStyle(1.5, 0x475569)
        .setInteractive({ useHandCursor: true });
      const label = scene.add
        .text(bx, phaseRowY, `${p.name}`, {
          fontFamily: TYPOGRAPHY.UI,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#f8fafc',
          align: 'center',
        })
        .setOrigin(0.5);
      rect.on('pointerup', () => {
        scene.audio?.play(SOUND_KEYS.UPGRADE_PICK);
        scene.devToolsController?.selectPhase(p.id, {
          simulateLoadout: true,
          source: 'modal_select',
        });
      });
      phaseButtons.push({ phase: p, rect, label });
    });

    const actionRowY = cy + 4;
    const nextBtn = scene.add
      .rectangle(cx - 134, actionRowY, 244, 34, 0x0369a1, 1)
      .setStrokeStyle(1.5, 0x38bdf8)
      .setInteractive({ useHandCursor: true });
    const nextBtnText = scene.add
      .text(cx - 134, actionRowY, 'AVANÇAR PRÓXIMA FASE', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5);

    const autoBtn = scene.add
      .rectangle(cx + 134, actionRowY, 244, 34, 0x1e293b, 1)
      .setStrokeStyle(1.5, 0x64748b)
      .setInteractive({ useHandCursor: true });
    const autoBtnText = scene.add
      .text(cx + 134, actionRowY, '', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '11.5px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5);

    const bossRowY = cy + 46;
    const miniBossBtn = scene.add
      .rectangle(cx - 134, bossRowY, 244, 32, 0x431407, 1)
      .setStrokeStyle(1.5, 0xfb923c)
      .setInteractive({ useHandCursor: true });
    const miniBossBtnText = scene.add
      .text(cx - 134, bossRowY, 'IR PARA MINI-BOSS (50)', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '11.5px',
        fontStyle: 'bold',
        color: '#fdba74',
      })
      .setOrigin(0.5);

    const finalBossBtn = scene.add
      .rectangle(cx + 134, bossRowY, 244, 32, 0x450a0a, 1)
      .setStrokeStyle(1.5, 0xf87171)
      .setInteractive({ useHandCursor: true });
    const finalBossBtnText = scene.add
      .text(cx + 134, bossRowY, 'IR PARA BOSS FINAL (100)', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '11.5px',
        fontStyle: 'bold',
        color: '#fca5a5',
      })
      .setOrigin(0.5);

    const statusSummary = scene.add
      .text(cx, cy + 94, '', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '12px',
        color: '#e2e8f0',
        align: 'center',
        lineSpacing: 4,
      })
      .setOrigin(0.5);

    const hint = scene.add
      .text(
        cx,
        cy + 134,
        'Setas: Navegar • Enter: Selecionar • Esc / Espaço: Fechar',
        {
          fontFamily: TYPOGRAPHY.UI,
          fontSize: '11px',
          color: '#94a3b8',
          align: 'center',
        }
      )
      .setOrigin(0.5);

    const button = scene.add
      .rectangle(cx, cy + 174, 190, 34, 0x0284c7, 1)
      .setStrokeStyle(1.5, 0x7dd3fc)
      .setInteractive({ useHandCursor: true });
    const buttonText = scene.add
      .text(cx, cy + 174, 'CONTINUAR PARTIDA', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '12.5px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5);

    const triggerCheatToggle = () => {
      if (!scene.player) return;
      const nextCheat = !scene.player.cheatMode;
      scene.player.setCheatMode(nextCheat);
      scene.audio?.play(SOUND_KEYS.ABILITY_ACTIVATE);
      this.refresh();
    };
    const triggerFillMeter = () => {
      if (!scene.specialMeter) return;
      scene.specialMeter.fill(6);
      scene.specialMeterHud?.update?.(scene.specialMeter.getSnapshot(), {
        superActive: Boolean(scene.abilityRuntime?.isActive?.()),
      });
      scene.audio?.play(SOUND_KEYS.ABILITY_ACTIVATE);
      this.refresh();
    };
    const triggerNextPhase = () => {
      if (!scene.devToolsController?.getSnapshot().canAdvance) return;
      scene.audio?.play(SOUND_KEYS.UPGRADE_PICK);
      scene.devToolsController.advanceToNextPhase({
        simulateLoadout: true,
        source: 'modal_next',
      });
    };
    const triggerAutoToggle = () => {
      scene.audio?.play(SOUND_KEYS.ABILITY_ACTIVATE);
      scene.devToolsController?.toggleAutoProgression();
      this.refresh();
    };
    const triggerGoToBoss = (bossType) => {
      scene.audio?.play(SOUND_KEYS.BOSS_SPAWN);
      scene.devToolsController?.prepareBossEncounter(bossType);
      this.close();
      for (const enemy of [...(scene.enemies ?? [])]) {
        scene.removeEnemyWithoutDefeat(enemy);
      }
      if (bossType === 'mini') {
        scene._spawnBoss1Breno?.();
      } else {
        scene._spawnBoss?.();
      }
    };

    cheatBtn.on('pointerup', triggerCheatToggle);
    fillMeterBtn.on('pointerup', triggerFillMeter);
    nextBtn.on('pointerup', triggerNextPhase);
    autoBtn.on('pointerup', triggerAutoToggle);
    miniBossBtn.on('pointerup', () => triggerGoToBoss('mini'));
    finalBossBtn.on('pointerup', () => triggerGoToBoss('final'));
    button.on('pointerup', () => this.close());

    this._focusActions = [
      ...phaseButtons.map((b) => () => {
        scene.audio?.play(SOUND_KEYS.UPGRADE_PICK);
        scene.devToolsController?.selectPhase(b.phase.id, {
          simulateLoadout: true,
          source: 'modal_select',
        });
      }),
      triggerNextPhase,
      triggerAutoToggle,
      () => triggerGoToBoss('mini'),
      () => triggerGoToBoss('final'),
      triggerCheatToggle,
      triggerFillMeter,
      () => this.close(),
    ];
    this.focusIndex = Math.min(
      Math.max(0, (scene.phaseSystem?.currentPhaseId ?? 1) - 1),
      Math.max(0, phaseButtons.length - 1)
    );

    this._refreshFn = () => {
      const cheatActive = Boolean(scene.player?.cheatMode);
      const devSnap = scene.devToolsController?.getSnapshot() ?? {
        currentPhaseId: scene.phaseSystem?.currentPhaseId ?? 1,
        canAdvance: false,
        autoProgressionEnabled: false,
        simulatedEnemiesInStep: 0,
        enemiesPerPhase: 25,
      };
      const curPhase = scene.phaseSystem?.getPhase(devSnap.currentPhaseId);
      const upgradesCount =
        scene.upgradeSystem?.getAcquiredUpgrades().length ?? 0;
      const drinksCount =
        scene.drinkEffectManager?.getActiveEffects().length ?? 0;

      const focusIdx = this.focusIndex ?? 0;
      const focusColor = 0xf8fafc;

      panel.setStrokeStyle?.(3, cheatActive ? 0xfacc15 : 0x38bdf8);
      title.setText?.(
        cheatActive ? 'MODO IMORTAL ATIVADO' : 'MODO IMORTAL DESATIVADO'
      );
      title.setColor?.(cheatActive ? '#facc15' : '#38bdf8');
      cheatBtn.setFillStyle?.(cheatActive ? 0x422006 : 0x1e293b, 1);
      const cheatFocused = focusIdx === phaseButtons.length + 4;
      cheatBtn.setStrokeStyle?.(
        cheatFocused ? 2.5 : 1.5,
        cheatFocused ? focusColor : cheatActive ? 0xfacc15 : 0x64748b
      );
      cheatBtnText.setText?.(
        cheatActive ? 'Alternar Modo Imortal: ON' : 'Alternar Modo Imortal: OFF'
      );

      phaseButtons.forEach((item, idx) => {
        const isCurrent = item.phase.id === devSnap.currentPhaseId;
        const isFocused = focusIdx === idx;
        const accent = Number.parseInt(item.phase.color.replace('#', ''), 16);
        item.rect.setFillStyle?.(isCurrent ? 0x0c4a6e : 0x1e293b, 1);
        item.rect.setStrokeStyle?.(
          isFocused || isCurrent ? 2.5 : 1.5,
          isFocused ? focusColor : isCurrent ? accent : 0x475569
        );
        item.label.setColor?.(isCurrent ? item.phase.color : '#cbd5e1');
      });

      const nextFocused = focusIdx === phaseButtons.length;
      nextBtn.setFillStyle?.(devSnap.canAdvance ? 0x0369a1 : 0x1e293b, 1);
      nextBtn.setStrokeStyle?.(
        nextFocused ? 2.5 : 1.5,
        nextFocused ? focusColor : devSnap.canAdvance ? 0x38bdf8 : 0x334155
      );
      nextBtnText.setColor?.(devSnap.canAdvance ? '#f8fafc' : '#64748b');

      const autoOn = devSnap.autoProgressionEnabled;
      const autoFocused = focusIdx === phaseButtons.length + 1;
      autoBtn.setFillStyle?.(autoOn ? 0x14532d : 0x1e293b, 1);
      autoBtn.setStrokeStyle?.(
        autoFocused ? 2.5 : 1.5,
        autoFocused ? focusColor : autoOn ? 0x4ade80 : 0x64748b
      );
      autoBtnText.setText?.(
        autoOn
          ? `AUTO (25 INIMIGOS): ON [${devSnap.simulatedEnemiesInStep}/${devSnap.enemiesPerPhase}]`
          : 'AUTO (A CADA 25 INIMIGOS): OFF'
      );
      autoBtnText.setColor?.(autoOn ? '#86efac' : '#cbd5e1');

      const miniBossFocused = focusIdx === phaseButtons.length + 2;
      miniBossBtn.setStrokeStyle?.(
        miniBossFocused ? 2.5 : 1.5,
        miniBossFocused ? focusColor : 0xfb923c
      );

      const finalBossFocused = focusIdx === phaseButtons.length + 3;
      finalBossBtn.setStrokeStyle?.(
        finalBossFocused ? 2.5 : 1.5,
        finalBossFocused ? focusColor : 0xf87171
      );

      const closeFocused = focusIdx === phaseButtons.length + 6;
      const fillFocused = focusIdx === phaseButtons.length + 5;
      fillMeterBtn.setStrokeStyle?.(
        fillFocused ? 2.5 : 1.5,
        fillFocused ? focusColor : 0xb8ff2c
      );
      button.setStrokeStyle?.(
        closeFocused ? 2.5 : 1.5,
        closeFocused ? focusColor : 0x7dd3fc
      );

      const meterSnap = scene.specialMeter?.getSnapshot?.();
      const meterTxt = meterSnap
        ? `${meterSnap.value.toFixed(1)}/${meterSnap.max}`
        : '-';
      statusSummary.setText?.(
        `${curPhase?.name ?? 'FASE 1'} (${curPhase?.subtitle ?? ''}) · Visitas Loja: ${scene.difficultySystem?.officialShopVisits ?? 0}\n` +
          `Abates: ${scene.spawnSystem?.defeatedCount ?? 0} · Upgrades: ${upgradesCount} · Bebidas: ${drinksCount} · Barra: ${meterTxt}`
      );
    };

    const childNodes = [
      background,
      panel,
      headerTag,
      title,
      cheatBtn,
      cheatBtnText,
      fillMeterBtn,
      fillMeterBtnText,
      sectionTitle,
      ...phaseButtons.flatMap((b) => [b.rect, b.label]),
      nextBtn,
      nextBtnText,
      autoBtn,
      autoBtnText,
      miniBossBtn,
      miniBossBtnText,
      finalBossBtn,
      finalBossBtnText,
      statusSummary,
      hint,
      button,
      buttonText,
    ];
    overlay.add(childNodes);
    this.overlay = overlay;
    scene.secretModeModal = overlay;
    this.refresh();
  }

  refresh() {
    this._refreshFn?.();
  }

  moveFocus(delta) {
    const total = this._focusActions.length;
    if (total <= 0) return;
    this.focusIndex = (this.focusIndex + delta + total) % total;
    this.refresh();
  }

  activateFocus() {
    this._focusActions[this.focusIndex]?.();
  }

  handleKeyDown(event) {
    if (!this.openState) return;
    const key = String(event?.key ?? '');
    if (key === 'Escape' || key === ' ') {
      this.close();
      return;
    }
    if (key === 'Enter') {
      this.activateFocus();
      return;
    }
    if (key === 'ArrowLeft' || key === 'ArrowUp') {
      this.moveFocus(-1);
      return;
    }
    if (key === 'ArrowRight' || key === 'ArrowDown') {
      this.moveFocus(1);
    }
  }

  close() {
    if (!this.openState) return;
    const scene = this.scene;
    this.openState = false;
    scene.secretModeModalOpen = false;
    this._refreshFn = null;
    this._focusActions = [];
    this.overlay?.destroy(true);
    this.overlay = null;
    scene.secretModeModal = null;
    if (scene.time) scene.time.paused = false;
    if (!scene.runEnded) scene.physics?.world?.resume?.();
    scene.drunkEffect?.setSuppressed(scene.drunkFxShopSuppressed);
    scene.hud?.setDrinkTimersVisible(!scene.shopSystem?.isOpen());
  }

  destroy() {
    this.overlay?.destroy?.(true);
    this.overlay = null;
    this.openState = false;
    this._refreshFn = null;
    this._focusActions = [];
    if (this.scene) {
      this.scene.secretModeModal = null;
      this.scene.secretModeModalOpen = false;
    }
  }
}
