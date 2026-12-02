import { TYPOGRAPHY } from '../../constants/typography.js';

/**
 * Encapsula as coreografias e NPCs visuais temporários dos Especiais e Super da Melissa:
 * - MILO HOJE: dança + balsa atravessando a cena + onda de sono ao concluir
 * - PAULISSA: aparição do Paulo entregando caixa de upgrade raro
 * - PRIVILÉGIO WOKE: inimigo próximo entregando bebida rara em arco até a Melissa
 * - Velha Barreira: arremesso de garrafa de Velho Barreiro a cada dose
 */
export class MelissaSpecialVisuals {
  constructor(scene) {
    this.scene = scene;
    this.activeNodes = new Set();
  }

  _track(node) {
    if (node) this.activeNodes.add(node);
    return node;
  }

  _disposeNode(node) {
    if (!node) return;
    this.activeNodes.delete(node);
    node.destroy?.();
  }

  playMiloFerryAndDance({ player, effects, onComplete = null } = {}) {
    if (player?.playSpecialPose) {
      player.playSpecialPose('special', 950);
    }

    if (!this.scene?.add?.graphics || !this.scene?.tweens?.add) {
      onComplete?.();
      return;
    }

    // Notas musicais da dança da Melissa
    const pOrig = player?.getCombatOrigin?.() ?? { x: 240, y: 360 };
    if (this.scene.add?.text) {
      ['♪', '♫', '♪'].forEach((note, idx) => {
        const txt = this._track(
          this.scene.add
            .text(pOrig.x + (idx - 1) * 20, pOrig.y - 42, note, {
              fontFamily: TYPOGRAPHY.DISPLAY,
              fontSize: '18px',
              fontStyle: 'bold',
              color: idx % 2 === 0 ? '#f472b6' : '#facc15',
              stroke: '#020617',
              strokeThickness: 3,
            })
            .setOrigin(0.5)
            .setDepth(54)
        );
        this.scene.tweens.add({
          targets: txt,
          y: txt.y - 44,
          x: txt.x + (idx - 1) * 14,
          alpha: 0,
          delay: idx * 140,
          duration: 720,
          onComplete: () => this._disposeNode(txt),
        });
      });
    }

    // Balsa iluminada cruzando a tela
    const cam = this.scene.cameras?.main;
    const scrollX = cam?.scrollX ?? 0;
    const w = this.scene.logicalWidth ?? 960;
    const h = this.scene.logicalHeight ?? 540;
    const ferry = this._track(this.scene.add.graphics().setDepth(16));
    ferry.setPosition(scrollX - 180, h - 108);

    // Espuma d'água + casco + cabine iluminada
    ferry.fillStyle(0x0ea5e9, 0.4);
    ferry.fillRoundedRect?.(-110, 10, 220, 12, 6);
    ferry.fillStyle(0x78350f, 0.96);
    ferry.fillRoundedRect?.(-95, -18, 190, 32, 8);
    ferry.fillStyle(0xf8fafc, 0.96);
    ferry.fillRoundedRect?.(-62, -46, 124, 30, 6);
    ferry.fillStyle(0xec4899, 0.92);
    ferry.fillRect?.(-62, -20, 124, 4);
    ferry.fillStyle(0x38bdf8, 0.9);
    for (const wx of [-46, -12, 22]) {
      ferry.fillRect?.(wx, -39, 24, 15);
    }

    let finished = false;
    const finishOnce = () => {
      if (finished) return;
      finished = true;
      this._disposeNode(ferry);
      onComplete?.();
    };

    this.scene.tweens.add({
      targets: ferry,
      x: scrollX + w + 220,
      duration: 950,
      ease: 'Sine.InOut',
      onComplete: finishOnce,
    });
    if (this.scene.time?.delayedCall) {
      this.scene.time.delayedCall(1000, finishOnce);
    }
    effects?.sparks?.(pOrig.x, pOrig.y, 0xec4899, 14, {
      speed: [50, 150],
      lifespan: 450,
    });
  }

  playPauloGift({ player, giftName = 'Upgrade Raro', effects } = {}) {
    if (!this.scene?.add?.graphics || !this.scene?.tweens?.add) return;
    const origin = player?.getCombatOrigin?.() ?? { x: 240, y: 360 };
    const dir = player?.facing >= 0 ? 1 : -1;
    const startX = origin.x + dir * 130;
    const endX = origin.x + dir * 44;
    const baseY = origin.y + 4;

    const usePauloSprite =
      Boolean(this.scene.textures?.exists?.('sprite_paulo')) &&
      typeof this.scene.add.sprite === 'function';

    let paulo;
    if (usePauloSprite) {
      paulo = this._track(
        this.scene.add
          .sprite(startX, baseY + 22, 'sprite_paulo', 0)
          .setOrigin(0.5, 122 / 128)
          .setScale(0.58)
          .setFlipX(dir > 0)
          .setDepth(42)
      );
      if (this.scene.anims?.exists?.('sprite_paulo:walk_gift')) {
        paulo.play?.('sprite_paulo:walk_gift', true);
      }
    } else {
      paulo = this._track(this.scene.add.graphics().setDepth(42));
      paulo.setPosition(startX, baseY);

      // NPC estilizado do Paulo (cabelo preto cacheado, óculos retangulares, moletom preto + caixa presente)
      paulo.fillStyle(0x020617, 0.4);
      paulo.fillEllipse?.(0, 22, 30, 8);
      paulo.fillStyle(0x111827, 1);
      paulo.fillRoundedRect?.(-11, -10, 22, 26, 6);
      paulo.fillStyle(0x1e293b, 1);
      paulo.fillRect?.(-8, 14, 6, 10);
      paulo.fillRect?.(2, 14, 6, 10);
      // Cabeça + barba + óculos
      paulo.fillStyle(0xf5d0b5, 1);
      paulo.fillCircle?.(0, -19, 9);
      paulo.fillStyle(0x111827, 1);
      paulo.fillCircle?.(0, -25, 9);
      paulo.fillCircle?.(-5, -24, 5);
      paulo.fillCircle?.(5, -24, 5);
      paulo.fillRect?.(-4, -14, 8, 4);
      paulo.lineStyle?.(1.6, 0x38bdf8, 0.95);
      paulo.strokeRect?.(-7, -21, 6, 4);
      paulo.strokeRect?.(1, -21, 6, 4);
      // Presente brilhante na mão
      const giftX = -dir * 14;
      paulo.fillStyle(0xa855f7, 1);
      paulo.fillRoundedRect?.(giftX - 7, -6, 14, 12, 2);
      paulo.fillStyle(0xfacc15, 1);
      paulo.fillRect?.(giftX - 7, -1, 14, 2.5);
      paulo.fillRect?.(giftX - 1.5, -6, 3, 12);
    }

    const tag = this.scene.add?.text
      ? this._track(
          this.scene.add
            .text(startX, baseY - 40, 'Paulo', {
              fontFamily: TYPOGRAPHY.UI,
              fontSize: '11px',
              fontStyle: 'bold',
              color: '#e9d5ff',
              stroke: '#020617',
              strokeThickness: 3,
            })
            .setOrigin(0.5)
            .setDepth(43)
        )
      : null;

    this.scene.tweens.add({
      targets: [paulo, ...(tag ? [tag] : [])],
      x: endX,
      duration: 420,
      ease: 'Cubic.Out',
      onComplete: () => {
        if (usePauloSprite && this.scene.anims?.exists?.('sprite_paulo:present_gift')) {
          paulo.play?.('sprite_paulo:present_gift', true);
        }
        effects?.floatingText?.(
          origin.x,
          origin.y - 54,
          `Paulo: ${giftName}!`,
          { color: '#facc15', fontSize: '14px', fontStyle: 'bold' },
          { rise: 36, durationMs: 1100 }
        );
        effects?.sparks?.(origin.x, origin.y - 12, 0xa855f7, 16, {
          speed: [80, 220],
          lifespan: 420,
        });
        this.scene.tweens.add({
          targets: [paulo, ...(tag ? [tag] : [])],
          alpha: 0,
          y: '-=16',
          delay: 420,
          duration: 320,
          onComplete: () => {
            this._disposeNode(paulo);
            this._disposeNode(tag);
          },
        });
      },
    });
  }

  playWokeTribute({ player, targets = [], drinkData, effects } = {}) {
    if (!this.scene?.add?.graphics || !this.scene?.tweens?.add) return;
    const origin = player?.getCombatOrigin?.() ?? { x: 240, y: 360 };
    const living = targets.filter((t) => t && !t.destroyed && !t.isDead?.());
    let donorOrigin = null;

    if (living.length > 0) {
      let best = living[0];
      let bestDist = Infinity;
      for (const t of living) {
        const tp = t.getCombatOrigin?.();
        if (!tp) continue;
        const d = Math.hypot(tp.x - origin.x, tp.y - origin.y);
        if (d < bestDist) {
          bestDist = d;
          best = t;
        }
      }
      donorOrigin = best?.getCombatOrigin?.() ?? null;
    }

    if (!donorOrigin) {
      const side = player?.facing >= 0 ? 1 : -1;
      donorOrigin = { x: origin.x + side * 120, y: origin.y };
    }

    effects?.floatingText?.(
      donorOrigin.x,
      donorOrigin.y - 36,
      'Toma!',
      { color: '#fda4af', fontSize: '13px', fontStyle: 'bold' },
      { rise: 24, durationMs: 650 }
    );

    const orb = this._track(this.scene.add.graphics().setDepth(52));
    orb.setPosition(donorOrigin.x, donorOrigin.y - 12);
    const col = drinkData?.color ?? 0xf43f5e;
    orb.fillStyle(col, 0.35);
    orb.fillCircle?.(0, 0, 14);
    orb.fillStyle(col, 1);
    orb.fillRoundedRect?.(-5, -10, 10, 18, 3);
    orb.fillStyle(0xfef08a, 1);
    orb.fillRect?.(-3, -13, 6, 4);

    this.scene.tweens.add({
      targets: orb,
      x: origin.x,
      y: origin.y - 14,
      angle: 360,
      duration: 460,
      ease: 'Quad.Out',
      onComplete: () => {
        effects?.ring?.(origin.x, origin.y, col, {
          radius: 72,
          durationMs: 300,
          width: 4,
        });
        this._disposeNode(orb);
      },
    });
  }

  playVelhoBarreiroDose({ player, doseNumber = 1 } = {}) {
    if (!this.scene?.add?.graphics || !this.scene?.tweens?.add) return;
    const origin = player?.getCombatOrigin?.() ?? { x: 240, y: 360 };
    const bottle = this._track(this.scene.add.graphics().setDepth(52));
    bottle.setPosition(origin.x, origin.y - 24);
    bottle.fillStyle(0x92400e, 1);
    bottle.fillRoundedRect?.(-5, -9, 10, 18, 2);
    bottle.fillStyle(0xfbbf24, 1);
    bottle.fillRect?.(-4, -3, 8, 7);
    bottle.fillStyle(0xef4444, 1);
    bottle.fillRect?.(-2, -13, 4, 4);

    const dir = (doseNumber % 2 === 0 ? 1 : -1) * (player?.facing >= 0 ? -1 : 1);
    this.scene.tweens.add({
      targets: bottle,
      x: origin.x + dir * 56,
      y: origin.y - 52,
      angle: dir * 420,
      alpha: 0,
      duration: 440,
      ease: 'Cubic.Out',
      onComplete: () => this._disposeNode(bottle),
    });
  }

  clear() {
    for (const node of [...this.activeNodes]) {
      node?.destroy?.();
    }
    this.activeNodes.clear();
  }
}
