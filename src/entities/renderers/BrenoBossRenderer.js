import { BRENO_CONFIG } from '../../constants/boss.js';

/**
 * Renderizador procedural do Boss 1 — Breno (`BrenoBoss`):
 * - Busto gigante no fundo estilo Momodora (olhos, expressões de raiva/pânico, punhos, saquinho)
 * - Modo caído vulnerável na arena com barra regressiva
 * - Camada de ataques na frente (`attackVisual`): círculos de mira, mãos caindo, terremoto e agarrão
 */
export class BrenoBossRenderer {
  constructor(boss) {
    this.boss = boss;
  }

  drawTargetCircle(g, x, y, radius, { color, locked, progress, label }) {
    const b = this.boss;
    const pulse = locked ? 1 + Math.sin(b.animTimeMs * 0.045) * 0.08 : 1;
    const r = radius * pulse;

    g.fillStyle(color, locked ? 0.34 : 0.14 + progress * 0.14);
    g.fillEllipse(x, y - 4, r * 2, Math.max(26, r * 0.44));

    g.lineStyle(locked ? 5 : 3, color, locked ? 1 : 0.78);
    g.strokeEllipse(x, y - 4, r * 2, Math.max(26, r * 0.44));

    const innerScale = locked
      ? Math.max(0.18, 1 - progress * 0.82)
      : Math.max(0.25, progress);
    g.lineStyle(
      locked ? 3 : 2,
      locked ? 0xffffff : color,
      locked ? 0.95 : 0.55
    );
    g.strokeEllipse(
      x,
      y - 4,
      r * 2 * innerScale,
      Math.max(12, r * 0.44 * innerScale)
    );

    if (b.targetLabelText) {
      b.targetLabelText.setText?.(locked ? `${label} !!` : label);
      b.targetLabelText.setColor?.(locked ? '#fef08a' : '#f8fafc');
      b.targetLabelText.setPosition?.(x, y - 28);
      b.targetLabelText.setVisible?.(true);
    }
  }

  redrawVisual() {
    const b = this.boss;
    if (!b.visual || b.destroyed) return;
    const g = b.visual;
    g.clear();

    const S = BRENO_CONFIG.STATES;
    const KEYS = BRENO_CONFIG.ATTACK_KEYS;
    const behavior = b.state.behaviorState;
    const rage = b.state.isCheirarPoActive();

    // Modo caído de cabeça no chão da arena (VULNERABLE — 5s)
    if (behavior === S.VULNERABLE) {
      const cx = b.fallenX;
      const cy = b.groundTopY;
      const flash = b.flashTimerMs > 0;
      const skin = flash ? 0xffffff : 0xfdba74;
      const shirt = flash ? 0xffffff : 0x7c2d12;

      g.fillStyle(0x020617, 0.5);
      g.fillEllipse(cx, cy - 4, 260, 32);

      g.fillStyle(shirt, 1);
      g.fillEllipse(cx + 38, cy - 54, 190, 96);
      g.lineStyle(5, 0x0f172a, 1);
      g.strokeEllipse(cx + 38, cy - 54, 190, 96);

      g.fillStyle(skin, 1);
      g.fillCircle(cx - 48, cy - 52, 54);
      g.lineStyle(5, 0x0f172a, 1);
      g.strokeCircle(cx - 48, cy - 52, 54);

      g.fillStyle(0x1e293b, 1);
      g.fillEllipse(cx - 56, cy - 92, 86, 26);

      g.lineStyle(4, 0x0f172a, 1);
      g.lineBetween(cx - 70, cy - 64, cx - 56, cy - 50);
      g.lineBetween(cx - 56, cy - 64, cx - 70, cy - 50);
      g.lineBetween(cx - 42, cy - 64, cx - 28, cy - 50);
      g.lineBetween(cx - 28, cy - 64, cx - 42, cy - 50);

      for (let i = 0; i < 4; i += 1) {
        const ang = b.animTimeMs * 0.0055 + (i * Math.PI * 2) / 4;
        const sx = cx - 48 + Math.cos(ang) * 62;
        const sy = cy - 118 + Math.sin(ang) * 14;
        g.fillStyle(0xfacc15, 1);
        g.fillCircle(sx, sy, 6);
      }

      const ratio = Math.max(
        0,
        b.state.vulnerableTimerMs / BRENO_CONFIG.VULNERABLE_DURATION_MS
      );
      g.fillStyle(0x0f172a, 0.92);
      g.fillRect(cx - 96, cy - 146, 192, 12);
      g.fillStyle(0x38bdf8, 1);
      g.fillRect(cx - 94, cy - 144, Math.round(188 * ratio), 8);
      return;
    }

    // Modo monstro gigante no fundo (apenas o busto ocupando toda a tela)
    const swayX = Math.sin(b.animTimeMs * 0.0016) * (rage ? 16 : 7);
    const swayY = Math.cos(b.animTimeMs * 0.0022) * (rage ? 10 : 5);
    const risingOffsetY =
      behavior === S.RISING
        ? (b.state.stateTimerMs / Math.max(1, BRENO_CONFIG.RISING_DURATION_MS)) *
          180
        : 0;
    const hitShakeX =
      behavior === S.EXPOSED_HIT ? Math.sin(b.animTimeMs * 0.12) * 26 : 0;
    const shockOffsetY =
      behavior === S.EXPOSED_HIT
        ? -34 + Math.cos(b.animTimeMs * 0.1) * 14
        : behavior === S.EXPOSED_DIALOGUE
          ? -12
          : 0;

    const cx = b.bgX + swayX + hitShakeX;
    const faceY = b.faceY + swayY + shockOffsetY + risingOffsetY;
    const chestY = b.groundTopY + 135 + swayY * 0.6 + risingOffsetY;

    const bodyColor = rage ? 0x7f1d1d : 0x3b1708;
    const bodyShade = rage ? 0x450a0a : 0x230d05;
    const skinColor = rage ? 0xfca5a5 : 0xfdba74;
    const skinShade = rage ? 0xf87171 : 0xea9a52;
    const eyePupilColor = rage ? 0xef4444 : 0x0f172a;

    g.fillStyle(rage ? 0x991b1b : 0x020617, rage ? 0.34 : 0.36);
    g.fillEllipse(cx, faceY + 110, b.arenaWidth * 1.15, 580);

    g.fillStyle(bodyColor, 0.96);
    g.fillEllipse(cx, chestY, b.arenaWidth * 1.12, 540);
    g.lineStyle(8, 0x090d16, 0.92);
    g.strokeEllipse(cx, chestY, b.arenaWidth * 1.12, 540);

    g.fillStyle(bodyShade, 0.72);
    g.fillEllipse(cx, chestY + 60, b.arenaWidth * 0.82, 340);
    g.lineStyle(6, 0x0f172a, 0.75);
    g.lineBetween(cx - 135, faceY + 138, cx, faceY + 235);
    g.lineBetween(cx + 135, faceY + 138, cx, faceY + 235);

    g.fillStyle(skinShade, 0.96);
    g.fillRect(cx - 95, faceY + 86, 190, 128);
    g.lineStyle(6, 0x090d16, 0.9);
    g.strokeRect(cx - 95, faceY + 86, 190, 128);

    g.fillStyle(skinShade, 0.96);
    g.fillCircle(cx - 144, faceY + 8, 34);
    g.fillCircle(cx + 144, faceY + 8, 34);
    g.lineStyle(6, 0x090d16, 0.9);
    g.strokeCircle(cx - 144, faceY + 8, 34);
    g.strokeCircle(cx + 144, faceY + 8, 34);

    g.fillStyle(skinColor, 0.98);
    g.fillCircle(cx, faceY, 142);
    g.lineStyle(7, 0x090d16, 0.95);
    g.strokeCircle(cx, faceY, 142);

    g.fillStyle(0x0f172a, 1);
    g.fillEllipse(cx, faceY - 118, 252, 74);
    g.fillEllipse(cx - 98, faceY - 82, 82, 66);
    g.fillEllipse(cx + 98, faceY - 82, 82, 66);

    const panicked = behavior === S.EXPOSED_DIALOGUE;
    const angryTilt = panicked
      ? -18
      : rage ||
          behavior === S.TELEGRAPH ||
          behavior === S.TELEGRAPH_LOCK ||
          behavior === S.ATTACKING
        ? 22
        : 8;
    g.lineStyle(12, 0x0f172a, 1);
    g.lineBetween(
      cx - 92,
      faceY - 48 - angryTilt * 0.4,
      cx - 22,
      faceY - 40 + angryTilt * 0.5
    );
    g.lineBetween(
      cx + 92,
      faceY - 48 - angryTilt * 0.4,
      cx + 22,
      faceY - 40 + angryTilt * 0.5
    );

    const pupilShift = panicked ? 0 : b._eyeLookX * 9;
    const eyeH = panicked ? 48 : 34;
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(cx - 54, faceY - 12, 54, eyeH);
    g.fillEllipse(cx + 54, faceY - 12, 54, eyeH);
    g.lineStyle(4, 0x0f172a, 1);
    g.strokeEllipse(cx - 54, faceY - 12, 54, eyeH);
    g.strokeEllipse(cx + 54, faceY - 12, 54, eyeH);

    const pupilR = panicked ? 6 : rage ? 14 : 11;
    g.fillStyle(eyePupilColor, 1);
    g.fillCircle(cx - 54 + pupilShift, faceY - 10, pupilR);
    g.fillCircle(cx + 54 + pupilShift, faceY - 10, pupilR);
    g.fillStyle(0xffffff, 0.9);
    g.fillCircle(cx - 58 + pupilShift, faceY - 15, panicked ? 2.5 : 4);
    g.fillCircle(cx + 50 + pupilShift, faceY - 15, panicked ? 2.5 : 4);

    if (panicked) {
      g.fillStyle(0x38bdf8, 0.95);
      g.fillTriangle(
        cx + 92,
        faceY - 82,
        cx + 78,
        faceY - 52,
        cx + 106,
        faceY - 52
      );
      g.fillCircle(cx + 92, faceY - 50, 14);
      g.lineStyle(3, 0x0284c7, 1);
      g.strokeCircle(cx + 92, faceY - 50, 14);
    }

    g.lineStyle(5, 0x9a3412, 0.75);
    g.lineBetween(cx - 10, faceY + 8, cx - 18, faceY + 34);
    g.lineBetween(cx + 10, faceY + 8, cx + 18, faceY + 34);
    g.fillStyle(0x431407, 0.8);
    g.fillCircle(cx - 10, faceY + 34, 5);
    g.fillCircle(cx + 10, faceY + 34, 5);

    if (panicked) {
      g.fillStyle(0x450a0a, 1);
      g.fillEllipse(cx, faceY + 78, 66, 44);
      g.lineStyle(5, 0x090d16, 1);
      g.strokeEllipse(cx, faceY + 78, 66, 44);
    } else if (
      behavior === S.EXPOSED_HIT ||
      (b.state.activeAttackKey === KEYS.FETINHO &&
        (behavior === S.TELEGRAPH || behavior === S.ATTACKING))
    ) {
      g.fillStyle(0x450a0a, 1);
      g.fillEllipse(cx, faceY + 76, 98, 60);
      g.lineStyle(5, 0x090d16, 1);
      g.strokeEllipse(cx, faceY + 76, 98, 60);
      g.fillStyle(0xf8fafc, 1);
      g.fillRect(cx - 34, faceY + 48, 68, 12);
    } else if (rage) {
      g.fillStyle(0x7f1d1d, 1);
      g.fillEllipse(cx, faceY + 74, 88, 34);
      g.lineStyle(5, 0x090d16, 1);
      g.strokeEllipse(cx, faceY + 74, 88, 34);
    } else {
      g.lineStyle(6, 0x090d16, 1);
      g.lineBetween(cx - 52, faceY + 72, cx + 52, faceY + 68);
    }

    const slamActive =
      b.state.activeAttackKey === KEYS.GROUND_SLAM &&
      (behavior === S.TELEGRAPH ||
        behavior === S.TELEGRAPH_LOCK ||
        behavior === S.ATTACKING);
    const stealActive =
      b.state.activeAttackKey === KEYS.STEAL_20_REAIS &&
      (behavior === S.TELEGRAPH ||
        behavior === S.TELEGRAPH_LOCK ||
        behavior === S.ATTACKING ||
        behavior === S.GRABBING_PLAYER);

    const dualHandsActive =
      b.state.isDesperationPhase() && (slamActive || stealActive);
    if (!slamActive && !dualHandsActive) {
      g.fillStyle(skinColor, 0.94);
      g.fillCircle(cx - 415, faceY + 190, 92);
      g.lineStyle(7, 0x090d16, 0.9);
      g.strokeCircle(cx - 415, faceY + 190, 92);
    }
    if (!stealActive && !dualHandsActive) {
      g.fillStyle(skinColor, 0.94);
      g.fillCircle(cx + 415, faceY + 190, 92);
      g.lineStyle(7, 0x090d16, 0.9);
      g.strokeCircle(cx + 415, faceY + 190, 92);
    }

    if (
      behavior === S.TELEGRAPH &&
      b.state.activeAttackKey === KEYS.CHEIRAR_PO
    ) {
      const sniffBob = Math.sin(b.animTimeMs * 0.025) * 8;
      g.fillStyle(0xf8fafc, 0.98);
      g.fillRect(cx - 34, faceY + 26 + sniffBob, 68, 66);
      g.lineStyle(4, 0x64748b, 1);
      g.strokeRect(cx - 34, faceY + 26 + sniffBob, 68, 66);
      g.fillStyle(0xe2e8f0, 1);
      g.fillEllipse(cx, faceY + 56 + sniffBob, 44, 24);
      g.lineStyle(4, 0xf8fafc, 0.85);
      g.lineBetween(cx - 12, faceY + 34, cx - 18, faceY + 54);
      g.lineBetween(cx + 12, faceY + 34, cx + 18, faceY + 54);
    }
  }

  redrawAttackVisual() {
    const b = this.boss;
    if (!b.attackVisual || b.destroyed) return;
    const g = b.attackVisual;
    g.clear();
    b.targetLabelText?.setVisible?.(false);

    const S = BRENO_CONFIG.STATES;
    const KEYS = BRENO_CONFIG.ATTACK_KEYS;
    const behavior = b.state.behaviorState;

    // 1) BATER NO CHÃO
    if (b.state.activeAttackKey === KEYS.GROUND_SLAM) {
      const cfg = BRENO_CONFIG.ATTACKS.ground_slam;
      const targetXs = b._getDualTargetXs(
        b.slamTargetX,
        cfg.dualHandOffset ?? 250
      );
      if (behavior === S.TELEGRAPH_LOCK) {
        const progress = Math.max(
          0,
          Math.min(
            1,
            1 - b.state.stateTimerMs / Math.max(1, b.state.stateDurationMs)
          )
        );
        const handY = 54 + progress * 48;
        for (const tx of targetXs) {
          this.drawTargetCircle(g, tx, b.groundTopY, cfg.circleRadius, {
            color: 0xef4444,
            locked: true,
            progress,
            label: 'BATER NO CHÃO',
          });
          g.fillStyle(0xfdba74, 0.96);
          g.fillRoundedRect?.(
            tx - cfg.handWidth / 2,
            handY - 40,
            cfg.handWidth,
            86,
            20
          );
          g.lineStyle(4, 0x090d16, 1);
          g.strokeRoundedRect?.(
            tx - cfg.handWidth / 2,
            handY - 40,
            cfg.handWidth,
            86,
            20
          );
        }
      } else if (behavior === S.ATTACKING) {
        const tremorX =
          b.slamImpactFlashMs > 0 ? Math.sin(b.animTimeMs * 0.14) * 5 : 0;
        for (const tx of targetXs) {
          const hx = tx + tremorX;
          g.fillStyle(0x020617, 0.55);
          g.fillEllipse(hx, b.groundTopY - 3, cfg.handWidth * 1.25, 22);

          g.fillStyle(0xfdba74, 1);
          g.fillRoundedRect?.(
            hx - cfg.handWidth / 2,
            b.groundTopY - cfg.handHeight,
            cfg.handWidth,
            cfg.handHeight,
            20
          );
          g.lineStyle(5, 0x090d16, 1);
          g.strokeRoundedRect?.(
            hx - cfg.handWidth / 2,
            b.groundTopY - cfg.handHeight,
            cfg.handWidth,
            cfg.handHeight,
            20
          );
        }
      }
    }

    // Onda visual intensa de terremoto no chão
    if (b.slamImpactFlashMs > 0) {
      const t = 1 - b.slamImpactFlashMs / 780;
      const radius = 90 + t * (b.arenaWidth * 0.95);
      g.lineStyle(11 * (1 - t), 0xf97316, 0.95 * (1 - t));
      g.lineBetween(
        Math.max(b.arenaLeft, b.slamTargetX - radius),
        b.groundTopY - 3,
        Math.min(b.arenaLeft + b.arenaWidth, b.slamTargetX + radius),
        b.groundTopY - 3
      );
      g.lineStyle(5 * (1 - t), 0xfef08a, 0.85 * (1 - t));
      g.lineBetween(
        Math.max(b.arenaLeft, b.slamTargetX - radius * 0.75),
        b.groundTopY - 7,
        Math.min(b.arenaLeft + b.arenaWidth, b.slamTargetX + radius * 0.75),
        b.groundTopY - 7
      );
    }

    // 2) ROUBAR 20 REAIS
    if (b.state.activeAttackKey === KEYS.STEAL_20_REAIS) {
      const cfg = BRENO_CONFIG.ATTACKS.steal_20_reais;
      const targetXs = b._getDualTargetXs(
        b.stealTargetX,
        cfg.dualHandOffset ?? 230
      );
      if (behavior === S.TELEGRAPH_LOCK) {
        const progress = Math.max(
          0,
          Math.min(
            1,
            1 - b.state.stateTimerMs / Math.max(1, b.state.stateDurationMs)
          )
        );
        const handY = 62 + progress * 46;
        for (const tx of targetXs) {
          this.drawTargetCircle(g, tx, b.groundTopY, cfg.circleRadius, {
            color: 0x22c55e,
            locked: true,
            progress,
            label: 'ROUBAR R$ 20',
          });
          g.fillStyle(0x4ade80, 0.92);
          g.fillRoundedRect?.(
            tx - cfg.handWidth / 2,
            handY - 36,
            cfg.handWidth,
            78,
            18
          );
          g.lineStyle(4, 0x090d16, 1);
          g.strokeRoundedRect?.(
            tx - cfg.handWidth / 2,
            handY - 36,
            cfg.handWidth,
            78,
            18
          );
        }
      } else if (behavior === S.ATTACKING) {
        for (const tx of targetXs) {
          g.fillStyle(0x22c55e, 1);
          g.fillRoundedRect?.(
            tx - cfg.handWidth / 2,
            b.groundTopY - cfg.handHeight,
            cfg.handWidth,
            cfg.handHeight,
            18
          );
          g.lineStyle(5, 0x090d16, 1);
          g.strokeRoundedRect?.(
            tx - cfg.handWidth / 2,
            b.groundTopY - cfg.handHeight,
            cfg.handWidth,
            cfg.handHeight,
            18
          );
        }
      }
    }

    // 3) JOGADOR AGARRADO
    if (b.state.isGrabbingPlayer()) {
      const cfg = BRENO_CONFIG.ATTACKS.steal_20_reais;
      const shakeOffset =
        b._grabShakeMs > 0 ? Math.sin(b.animTimeMs * 0.09) * 10 : 0;
      const hx = b.stealHoldX + shakeOffset;
      const hy = b.stealHoldY + Math.sin(b.animTimeMs * 0.008) * 5;

      g.fillStyle(0x22c55e, 0.92);
      g.fillRoundedRect?.(
        hx - cfg.handWidth / 2,
        hy - cfg.handHeight / 2,
        cfg.handWidth,
        cfg.handHeight,
        20
      );
      g.lineStyle(5, 0x090d16, 1);
      g.strokeRoundedRect?.(
        hx - cfg.handWidth / 2,
        hy - cfg.handHeight / 2,
        cfg.handWidth,
        cfg.handHeight,
        20
      );
    }
  }
}
