import { MIGUEL_CONFIG } from '../../constants/boss.js';

/**
 * Renderizador procedural do Boss Final — Miguel (`MiguelBoss`).
 * Desacoplado da lógica de combate/IA e preparado para futura substituição
 * pelos spritesheets definitivos das issues #23 e #30.
 */
export class MiguelRenderer {
  constructor(boss) {
    this.boss = boss;
  }

  render() {
    const b = this.boss;
    if (b.destroyed) return;
    this._renderAttackEffects(b);
    this._renderBody(b);
  }

  _renderBody(b) {
    const g = b.visual;
    if (!g) return;
    g.clear();

    const S = MIGUEL_CONFIG.STATES;
    const state = b.state;
    const x = b.x;
    const y = b.y;
    const dir = b.facing >= 0 ? 1 : -1;
    const isStoned = state.isStoned();
    const isVuln = state.isVulnerable();
    const isSurprised = state.behaviorState === S.AMICE_SURPRISED;
    const isSmoking = state.behaviorState === S.TRANSITION_SMOKE;
    const isSpray = b.activeAttack?.type === MIGUEL_CONFIG.ATTACK_KEYS.GOSTO_ROXO;
    const isDashing =
      b.activeAttack?.type === MIGUEL_CONFIG.ATTACK_KEYS.DASH_VELOZ &&
      b.activeAttack?.isMovingFast;
    const flash = b.flashTimerMs > 0;
    const bob =
      b.y < b.groundTopY - 4
        ? Math.sin(b.animTimeMs * 0.01) * 4
        : Math.sin(b.animTimeMs * 0.007) * 2;

    // Rastro luminoso e afterimages durante Dash Veloz
    if (b.dashAfterimages?.length) {
      for (const ghost of b.dashAfterimages) {
        const ratio = Math.max(0, ghost.lifeMs / ghost.maxLifeMs);
        const trailColor = isStoned ? 0x4ade80 : 0x38bdf8;
        g.fillStyle(trailColor, ratio * 0.36);
        g.fillRoundedRect(
          ghost.x - 16,
          ghost.y - 68,
          32,
          68,
          8
        );
      }
    }

    // Sombra no chão
    const heightAboveGround = Math.max(0, b.groundTopY - y);
    const shadowScale = Math.max(0.35, 1 - heightAboveGround / 360);
    g.fillStyle(0x020617, 0.38 * shadowScale);
    g.fillEllipse(x, b.groundTopY - 2, 38 * shadowScale, 10 * shadowScale);

    // Aura de estado (invulnerável vs vulnerável apaixonado vs maconhado)
    if (isVuln) {
      const pulse = 1 + Math.sin(b.animTimeMs * 0.014) * 0.12;
      g.lineStyle(3, 0xf472b6, 0.85);
      g.strokeCircle(x, y - 36 + bob, 38 * pulse);
      g.fillStyle(0xf472b6, 0.14);
      g.fillCircle(x, y - 36 + bob, 36 * pulse);
    } else if (isStoned || isSmoking) {
      const pulse = 1 + Math.sin(b.animTimeMs * 0.009) * 0.1;
      g.fillStyle(0x22c55e, 0.16);
      g.fillCircle(x, y - 36 + bob, 34 * pulse);
      g.lineStyle(2, 0xa855f7, 0.55);
      g.strokeCircle(x, y - 36 + bob, 34 * pulse);
    } else if (isDashing) {
      g.fillStyle(0x38bdf8, 0.28);
      g.fillCircle(x, y - 36, 40);
    }

    // Fumaça subindo quando fumando ou maconhado
    if (isSmoking || isStoned) {
      const puffCount = isSmoking ? 6 : 2;
      for (let i = 0; i < puffCount; i += 1) {
        const phase = ((b.animTimeMs * 0.0018 + i / puffCount) % 1);
        const px = x + dir * 12 + Math.sin(phase * 6 + i) * 14;
        const py = y - 54 - phase * (isSmoking ? 74 : 42);
        const r = 6 + phase * (isSmoking ? 16 : 9);
        g.fillStyle(i % 2 === 0 ? 0x86efac : 0xd8b4fe, (1 - phase) * (isSmoking ? 0.55 : 0.28));
        g.fillCircle(px, py, r);
      }
    }

    // Pernas (porte equivalente ao Piri: ~69px de altura total)
    const legColor = flash ? 0xffffff : 0x1e293b;
    g.lineStyle(5, legColor, 1);
    const stride = isDashing ? 11 : Math.sin(b.animTimeMs * 0.01) * 3;
    g.lineBetween(x - 6, y - 24 + bob, x - 8 - stride * dir, y - 2);
    g.lineBetween(x + 6, y - 24 + bob, x + 8 + stride * dir, y - 2);

    // Tronco (moletom azul no Normal, verde/roxo no Maconhado)
    const jacketColor = flash
      ? 0xffffff
      : isStoned
        ? 0x15803d
        : 0x2563eb;
    const jacketStroke = isStoned ? 0xa855f7 : 0x0f172a;
    g.fillStyle(jacketColor, 1);
    g.lineStyle(2.5, jacketStroke, 1);
    g.fillRoundedRect(x - 13, y - 48 + bob, 26, 28, 6);
    g.strokeRoundedRect(x - 13, y - 48 + bob, 26, 28, 6);

    // Cabeça
    const headY = y - 58 + bob;
    g.fillStyle(flash ? 0xffffff : 0xfed7aa, 1);
    g.lineStyle(2, 0x0f172a, 0.9);
    g.fillCircle(x, headY, 12);
    g.strokeCircle(x, headY, 12);

    // Cabelo estilizado
    g.fillStyle(flash ? 0xffffff : 0x18181b, 1);
    g.fillRoundedRect(x - 12, headY - 13, 24, 9, 4);

    // Olhos por estado emocional
    if (isVuln) {
      // Olhos de coração (apaixonado pela Amice)
      this._drawTinyHeart(g, x - 3 + dir * 2, headY - 1, 3.2, 0xef4444);
      this._drawTinyHeart(g, x + 5 + dir * 2, headY - 1, 3.2, 0xef4444);

      // Corações flutuando ao redor da cabeça
      for (let i = 0; i < 3; i += 1) {
        const p = (b.animTimeMs * 0.002 + i * 0.33) % 1;
        this._drawTinyHeart(
          g,
          x + Math.sin(p * 6 + i * 2) * 22,
          headY - 16 - p * 34,
          4 * (1 - p * 0.3),
          0xf43f5e
        );
      }
    } else if (isSurprised) {
      // Olhos arregalados de surpresa
      g.fillStyle(0xffffff, 1);
      g.fillCircle(x + dir * 3, headY - 1, 4);
      g.fillStyle(0x0f172a, 1);
      g.fillCircle(x + dir * 3.5, headY - 1, 1.8);
    } else if (isStoned || isSmoking) {
      // Olhos vermelhos semicerrados (maconhado)
      g.fillStyle(0xef4444, 1);
      g.fillRect(x + dir * 1 - 4, headY - 2, 5, 2.5);
      g.fillRect(x + dir * 1 + 2, headY - 2, 5, 2.5);
    } else {
      // Olho normal focado
      g.fillStyle(0x0f172a, 1);
      g.fillCircle(x + dir * 4, headY - 1, 2.2);
    }

    // Acessório contextual: Lata de Tinta Roxa (Um Gosto Meio Roxo)
    if (isSpray) {
      const canX = x + dir * 16;
      const canY = y - 34 + bob;
      g.fillStyle(0x9333ea, 1);
      g.lineStyle(2, 0xf3e8ff, 1);
      g.fillRoundedRect(canX - 6, canY - 10, 12, 20, 3);
      g.strokeRoundedRect(canX - 6, canY - 10, 12, 20, 3);
      g.fillStyle(0xe2e8f0, 1);
      g.fillRect(canX - 3, canY - 14, 6, 4);
    }

    // Acessório contextual: Baseado na transição
    if (isSmoking) {
      const jx = x + dir * 11;
      const jy = headY + 4;
      g.lineStyle(3, 0xfef9c3, 1);
      g.lineBetween(jx, jy, jx + dir * 11, jy - 2);
      g.fillStyle(0xf97316, 1);
      g.fillCircle(jx + dir * 12, jy - 2, 2.6);
    }

    // Rótulo de status acima do Miguel
    if (b.statusText) {
      if (isSurprised) {
        b.statusText.setText('! AMICE !');
        b.statusText.setColor('#fde047');
        b.statusText.setPosition(x, headY - 26);
        b.statusText.setVisible(true);
      } else if (isVuln) {
        b.statusText.setText('♥ VULNERÁVEL ♥');
        b.statusText.setColor('#f472b6');
        b.statusText.setPosition(x, headY - 28);
        b.statusText.setVisible(true);
      } else if (isSmoking) {
        b.statusText.setText('PUFF... SEÇÃO 2!');
        b.statusText.setColor('#4ade80');
        b.statusText.setPosition(x, headY - 28);
        b.statusText.setVisible(true);
      } else {
        b.statusText.setVisible(false);
      }
    }
  }

  _renderAttackEffects(b) {
    const g = b.attackVisual;
    if (!g) return;
    g.clear();

    const atk = b.activeAttack;
    if (!atk) return;

    const K = MIGUEL_CONFIG.ATTACK_KEYS;

    // 1. Dash Veloz: telegraph luminoso + rajada de luz alta
    if (atk.type === K.DASH_VELOZ) {
      const color = b.state.isStoned() ? 0x4ade80 : 0x38bdf8;
      if (atk.telegraphLine) {
        const t = atk.telegraphLine;
        const pulse = 0.45 + Math.sin(b.animTimeMs * 0.04) * 0.3;
        g.lineStyle(6, color, pulse);
        g.lineBetween(t.x1, t.y1, t.x2, t.y2);
        g.lineStyle(2, 0xffffff, pulse + 0.15);
        g.lineBetween(t.x1, t.y1, t.x2, t.y2);
      }
      if (atk.activeTrailSegment) {
        const seg = atk.activeTrailSegment;
        const trailH = MIGUEL_CONFIG.ATTACKS.dash_veloz.trailHeight;
        g.lineStyle(trailH * 0.55, color, 0.24);
        g.lineBetween(seg.x1, seg.y1 - 34, seg.x2, seg.y2 - 34);
        g.lineStyle(18, 0xe0f2fe, 0.55);
        g.lineBetween(seg.x1, seg.y1 - 34, seg.x2, seg.y2 - 34);
      }
    }

    // 2. Bananinha: bananas voando em arco + alvos no chão
    if (atk.type === K.BANANINHA && atk.flyingBananas?.length) {
      for (const banana of atk.flyingBananas) {
        // Marcador de pouso no chão
        g.lineStyle(2, 0xfacc15, 0.65);
        g.strokeEllipse(banana.targetX, b.groundTopY - 3, 28, 9);

        // Banana girando no ar
        g.fillStyle(0xfacc15, 1);
        g.lineStyle(2, 0x854d0e, 1);
        g.fillEllipse(banana.x, banana.y, 18, 10);
        g.strokeEllipse(banana.x, banana.y, 18, 10);
      }
    }

    // 3. Quebrar o Vidro: linha de brilho cristalino antes de cada disparo sequencial
    if (atk.type === K.QUEBRAR_VIDRO && atk.nextShotTelegraph) {
      const tel = atk.nextShotTelegraph;
      const len = 210;
      g.lineStyle(3, 0xbae6fd, 0.78);
      g.lineBetween(
        tel.originX,
        tel.originY,
        tel.originX + Math.cos(tel.angle) * len,
        tel.originY + Math.sin(tel.angle) * len
      );
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(tel.originX, tel.originY, 7);
    }

    // 4. Um Gosto Meio Roxo: feixe contínuo de spray roxo horizontal -> vertical
    if (atk.type === K.GOSTO_ROXO) {
      if (atk.stage === 'windup' && atk.previewTip) {
        const pulse = 0.35 + Math.sin(b.animTimeMs * 0.03) * 0.25;
        g.lineStyle(10, 0xc084fc, pulse);
        g.lineBetween(b.x, b.y - 36, atk.previewTip.x, atk.previewTip.y);
      } else if (atk.stage === 'spraying' && atk.beam) {
        const beam = atk.beam;
        const w = MIGUEL_CONFIG.ATTACKS.gosto_roxo.beamWidth;

        // Halo externo do spray de tinta roxa
        g.lineStyle(w + 18, 0x7e22ce, 0.32);
        g.lineBetween(beam.x1, beam.y1, beam.x2, beam.y2);

        // Corpo principal do spray roxo
        g.lineStyle(w, 0xa855f7, 0.82);
        g.lineBetween(beam.x1, beam.y1, beam.x2, beam.y2);

        // Núcleo brilhante
        g.lineStyle(10, 0xf3e8ff, 0.92);
        g.lineBetween(beam.x1, beam.y1, beam.x2, beam.y2);

        // Splash de tinta no ponto de contato
        const splashR = 22 + Math.sin(b.animTimeMs * 0.03) * 5;
        g.fillStyle(0xa855f7, 0.65);
        g.fillCircle(beam.x2, beam.y2, splashR);
        g.fillStyle(0xe9d5ff, 0.8);
        g.fillCircle(beam.x2, beam.y2, splashR * 0.45);
      }
    }
  }

  _drawTinyHeart(g, cx, cy, r, color) {
    g.fillStyle(color, 1);
    g.fillCircle(cx - r * 0.55, cy - r * 0.2, r * 0.65);
    g.fillCircle(cx + r * 0.55, cy - r * 0.2, r * 0.65);
    g.fillTriangle(
      cx - r * 1.1,
      cy,
      cx + r * 1.1,
      cy,
      cx,
      cy + r * 1.25
    );
  }
}
