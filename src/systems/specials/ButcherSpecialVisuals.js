/**
 * Encapsula os visuais e coreografias dos Especiais do Açougueiro:
 * - Marmita (Especial 2): tenta reproduzir a animação de spritesheet (`eat_marmita`)
 *   quando disponível (issue #23) e oferece fallback procedural estilizado de marmita
 *   com ketchup e movimento de mastigação escalado por `giantScale`.
 */
export class ButcherSpecialVisuals {
  constructor(scene = null) {
    this.scene = scene;
    this.activeEat = null;
  }

  _hasMarmitaSpriteAnimation(player) {
    const anims = this.scene?.anims;
    if (!anims || typeof anims.exists !== 'function') return null;
    const sheetKey = player?.spritesheetConfig?.key ?? 'sprite_acougue';
    const candidates = [`${sheetKey}_eat_marmita`, 'acougue_eat_marmita', 'eat_marmita'];
    for (const key of candidates) {
      if (anims.exists(key)) return key;
    }
    return null;
  }

  playMarmitaEatAnimation({
    player = null,
    durationMs = 1200,
    giantScale = 1,
    effects = null,
  } = {}) {
    this.stop();

    const origin = player?.getCombatOrigin?.() ?? { x: 240, y: 360 };
    const spriteAnimKey = this._hasMarmitaSpriteAnimation(player);
    let usingSpriteAnim = false;

    if (spriteAnimKey && player?.sprite?.anims?.play) {
      player.sprite.anims.play(spriteAnimKey, true);
      usingSpriteAnim = true;
    } else {
      player?.playSpecialPose?.('special', durationMs);
    }

    effects?.announce?.(
      giantScale > 1 ? 'MARMITÃO GIGANTE!' : 'HORA DA MARMITA!',
      {
        color: '#f87171',
        size: giantScale > 1 ? 42 : 34,
        holdMs: Math.min(durationMs, 950),
      }
    );

    let graphics = null;
    if (!usingSpriteAnim && this.scene?.add?.graphics) {
      graphics = this.scene.add.graphics().setDepth(62);
    }

    this.activeEat = {
      player,
      durationMs: Math.max(100, durationMs),
      elapsedMs: 0,
      giantScale: Math.max(1, giantScale),
      effects,
      graphics,
      ketchupTimerMs: 0,
      usingSpriteAnim,
      lastOrigin: origin,
    };

    this._redrawProceduralMarmita();
  }

  _redrawProceduralMarmita() {
    const eat = this.activeEat;
    if (!eat || !eat.graphics) return;

    const g = eat.graphics;
    g.clear();

    const origin = eat.player?.getCombatOrigin?.() ?? eat.lastOrigin;
    eat.lastOrigin = origin;
    const dir = eat.player?.facing < 0 ? -1 : 1;
    const progress = Math.min(1, eat.elapsedMs / eat.durationMs);
    const scale = Math.max(1, eat.giantScale * 0.72);

    // Movimento rítmico de levar a marmita à boca e mastigar
    const chewBob = Math.sin(eat.elapsedMs * 0.024) * 5 * scale;
    const x = origin.x + dir * 24 * scale;
    const y = origin.y - 10 * scale + chewBob;

    const w = 34 * scale;
    const h = 18 * scale;
    const halfW = w / 2;
    const halfH = h / 2;

    g.setPosition?.(x, y);

    // Sombra/contorno da bandeja de alumínio
    g.fillStyle(0x334155, 0.95);
    g.fillRoundedRect?.(-halfW - 2, -halfH - 2, w + 4, h + 4, 4 * scale);

    // Corpo da marmita de alumínio
    g.fillStyle(0xe2e8f0, 0.98);
    g.fillRoundedRect?.(-halfW, -halfH, w, h, 3 * scale);

    // Comida (arroz + carne) e bastante ketchup por cima
    g.fillStyle(0xfef3c7, 0.96);
    g.fillRoundedRect?.(-halfW + 3 * scale, -halfH + 2 * scale, w * 0.45, h * 0.55, 2 * scale);
    g.fillStyle(0x7c2d12, 0.96);
    g.fillRoundedRect?.(0, -halfH + 2 * scale, w * 0.44, h * 0.55, 2 * scale);
    g.fillStyle(0xdc2626, 0.98);
    g.fillRoundedRect?.(-halfW + 4 * scale, -halfH + 3 * scale, w - 8 * scale, h * 0.28, 2 * scale);

    // Tampa abrindo nos primeiros 30% da animação
    const lidLift = Math.min(1, progress / 0.3);
    const lidY = -halfH - 4 * scale - lidLift * 14 * scale;
    const lidAlpha = Math.max(0, 1 - Math.max(0, (progress - 0.25) / 0.25));
    if (lidAlpha > 0.02) {
      g.fillStyle(0xcbd5e1, lidAlpha);
      g.fillRoundedRect?.(-halfW, lidY, w, 4 * scale, 2 * scale);
    }
  }

  update(deltaMs) {
    const eat = this.activeEat;
    if (!eat) return;

    eat.elapsedMs += Math.max(0, deltaMs);
    eat.ketchupTimerMs += Math.max(0, deltaMs);

    this._redrawProceduralMarmita();

    if (eat.ketchupTimerMs >= 240) {
      eat.ketchupTimerMs = 0;
      const origin = eat.player?.getCombatOrigin?.() ?? eat.lastOrigin;
      const dir = eat.player?.facing < 0 ? -1 : 1;
      eat.effects?.sparks?.(
        origin.x + dir * 20 * eat.giantScale * 0.72,
        origin.y - 16 * eat.giantScale * 0.72,
        0xef4444,
        6,
        {
          speed: [35, 110],
          lifespan: 260,
          scale: eat.giantScale > 1 ? 1.2 : 0.85,
        }
      );
    }

    if (eat.elapsedMs >= eat.durationMs) {
      this.stop();
    }
  }

  stop() {
    if (!this.activeEat) return;
    this.activeEat.graphics?.destroy?.();
    this.activeEat = null;
  }

  clear() {
    this.stop();
  }
}
