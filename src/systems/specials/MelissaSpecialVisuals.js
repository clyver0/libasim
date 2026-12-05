import { TYPOGRAPHY } from '../../constants/typography.js';

/**
 * Encapsula as coreografias e NPCs visuais temporários dos Especiais e Super da Melissa:
 * - MILO HOJE: dança em clima de balada (overlay noturno, holofotes coloridos, globo espelhado e notas) + onda de sono ao concluir
 * - PAULISSA: aparição do Paulo entregando caixa de upgrade raro
 * - PRIVILÉGIO WOKE: inimigo próximo entregando bebida rara em arco até a Melissa
 * - Velha Barreira: arremesso de garrafa de Velho Barreiro a cada dose
 */
export class MelissaSpecialVisuals {
  constructor(scene) {
    this.scene = scene;
    this.activeNodes = new Set();
    this.activeBalada = null;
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

  playMiloBaladaAndDance({ player, durationMs = 2200, effects } = {}) {
    this.stopMiloBalada();

    const totalMs = Math.max(100, durationMs);
    if (player?.playSpecialPose) {
      player.playSpecialPose('special', totalMs);
    }

    const w = this.scene?.logicalWidth ?? 960;
    const h = this.scene?.logicalHeight ?? 540;
    const pOrig = player?.getCombatOrigin?.() ?? { x: 240, y: 360 };

    const baladaNodes = [];
    let lightsGfx = null;
    let overlayGfx = null;

    if (this.scene?.add?.graphics) {
      overlayGfx = this._track(this.scene.add.graphics().setDepth(14));
      overlayGfx.setScrollFactor?.(0);
      overlayGfx.fillStyle(0x0f0524, 0.56);
      overlayGfx.fillRect?.(0, 0, w, h);
      baladaNodes.push(overlayGfx);

      lightsGfx = this._track(this.scene.add.graphics().setDepth(48));
      lightsGfx.setScrollFactor?.(0);
      baladaNodes.push(lightsGfx);
    }

    const danceTarget = player?.visual ?? player?.sprite ?? player;
    const savedPlayerPose = danceTarget
      ? {
          rotation: danceTarget.rotation ?? 0,
          scaleX: danceTarget.scaleX ?? 1,
          scaleY: danceTarget.scaleY ?? 1,
        }
      : null;

    const sparkles = Array.from({ length: 18 }, (_, i) => ({
      x: ((i * 137 + 53) % Math.max(1, w - 60)) + 30,
      y: ((i * 97 + 41) % Math.max(1, h - 120)) + 40,
      phase: i * 0.85,
      color: [0xec4899, 0x22d3ee, 0xa855f7, 0xfacc15, 0xf472b6][i % 5],
      radius: 3 + (i % 3) * 1.5,
    }));

    this.activeBalada = {
      player,
      effects,
      elapsedMs: 0,
      durationMs: totalMs,
      nextNoteMs: 0,
      noteIndex: 0,
      w,
      h,
      overlayGfx,
      lightsGfx,
      nodes: baladaNodes,
      sparkles,
      savedPlayerPose,
    };

    this._renderMiloBaladaFrame(0);
    this._spawnMiloMusicNote(pOrig, 0);
    effects?.sparks?.(pOrig.x, pOrig.y, 0xec4899, 16, {
      speed: [50, 160],
      lifespan: 500,
    });
  }

  _spawnMiloMusicNote(origin, idx) {
    if (!this.scene?.add?.text || !this.scene?.tweens?.add) return;
    const notes = ['♪', '♫', '♪', '♬'];
    const colors = ['#f472b6', '#22d3ee', '#facc15', '#c084fc'];
    const offsetSlot = (idx % 3) - 1;
    const txt = this._track(
      this.scene.add
        .text(origin.x + offsetSlot * 24, origin.y - 44, notes[idx % notes.length], {
          fontFamily: TYPOGRAPHY.DISPLAY,
          fontSize: '20px',
          fontStyle: 'bold',
          color: colors[idx % colors.length],
          stroke: '#020617',
          strokeThickness: 3,
        })
        .setOrigin(0.5)
        .setDepth(54)
    );
    this.scene.tweens.add({
      targets: txt,
      y: txt.y - 52,
      x: txt.x + offsetSlot * 16,
      alpha: 0,
      duration: 680,
      onComplete: () => this._disposeNode(txt),
    });
  }

  _renderMiloBaladaFrame(elapsedMs) {
    const state = this.activeBalada;
    if (!state?.lightsGfx) return;
    const { lightsGfx, w, h, sparkles } = state;
    const t = elapsedMs * 0.001;

    lightsGfx.clear?.();

    // 4 feixes de holofotes coloridos varrendo a pista
    const beams = [
      { originX: w * 0.14, color: 0xec4899, baseAngle: 0.32, sweep: 0.48, speed: 2.6, phase: 0 },
      { originX: w * 0.38, color: 0x22d3ee, baseAngle: 0.08, sweep: 0.52, speed: 3.1, phase: 1.4 },
      { originX: w * 0.62, color: 0xa855f7, baseAngle: -0.08, sweep: 0.52, speed: 2.9, phase: 2.7 },
      { originX: w * 0.86, color: 0xfacc15, baseAngle: -0.32, sweep: 0.48, speed: 2.4, phase: 4.1 },
    ];

    const beamLength = h * 1.18;
    const halfSpread = 0.14;
    for (const beam of beams) {
      const angle = Math.PI / 2 + beam.baseAngle + Math.sin(t * beam.speed + beam.phase) * beam.sweep;
      const x1 = beam.originX + Math.cos(angle - halfSpread) * beamLength;
      const y1 = Math.sin(angle - halfSpread) * beamLength;
      const x2 = beam.originX + Math.cos(angle + halfSpread) * beamLength;
      const y2 = Math.sin(angle + halfSpread) * beamLength;

      lightsGfx.fillStyle(beam.color, 0.22);
      lightsGfx.fillTriangle?.(beam.originX, -10, x1, y1, x2, y2);
    }

    // Globo espelhado no topo central
    const ballX = w * 0.5;
    const ballY = 46;
    lightsGfx.lineStyle?.(2, 0xcbd5e1, 0.85);
    lightsGfx.lineBetween?.(ballX, 0, ballX, ballY - 22);
    lightsGfx.fillStyle(0xe2e8f0, 0.95);
    lightsGfx.fillCircle?.(ballX, ballY, 22);
    lightsGfx.fillStyle(0x94a3b8, 0.55);
    for (let row = -12; row <= 12; row += 8) {
      for (let col = -12; col <= 12; col += 8) {
        if (row * row + col * col <= 17 * 17) {
          const shift = Math.sin(t * 7 + row + col) > 0 ? 0xfef08a : 0x64748b;
          lightsGfx.fillStyle(shift, 0.78);
          lightsGfx.fillRect?.(ballX + col - 2, ballY + row - 2, 4, 4);
        }
      }
    }

    // Pontos de luz pulsantes pela arena
    for (const sp of sparkles) {
      const pulse = 0.35 + 0.65 * Math.abs(Math.sin(t * 5.2 + sp.phase));
      lightsGfx.fillStyle(sp.color, pulse * 0.75);
      lightsGfx.fillCircle?.(sp.x, sp.y, sp.radius * (0.7 + pulse * 0.6));
    }
  }

  updateMiloBalada(deltaMs) {
    const state = this.activeBalada;
    if (!state) return;

    state.elapsedMs += Math.max(0, deltaMs);
    this._renderMiloBaladaFrame(state.elapsedMs);

    // Leve balanço ritmado de dança na Melissa (no sprite real `player.visual`)
    const { player, savedPlayerPose } = state;
    const danceTarget = player?.visual ?? player?.sprite ?? player;
    if (danceTarget && savedPlayerPose) {
      const beat = state.elapsedMs * 0.015;
      if (typeof danceTarget.setRotation === 'function') {
        danceTarget.setRotation(savedPlayerPose.rotation + Math.sin(beat) * 0.08);
      } else {
        danceTarget.rotation = savedPlayerPose.rotation + Math.sin(beat) * 0.08;
      }
      if (typeof danceTarget.setScale === 'function') {
        const bounce = 1 + Math.abs(Math.sin(beat)) * 0.05;
        danceTarget.setScale(savedPlayerPose.scaleX, savedPlayerPose.scaleY * bounce);
      }
    }

    // Notas musicais periódicas durante a dança
    state.nextNoteMs -= Math.max(0, deltaMs);
    if (state.nextNoteMs <= 0) {
      state.nextNoteMs = 280;
      state.noteIndex += 1;
      const pOrig = player?.getCombatOrigin?.() ?? { x: 240, y: 360 };
      this._spawnMiloMusicNote(pOrig, state.noteIndex);
    }
  }

  stopMiloBalada() {
    const state = this.activeBalada;
    if (!state) return;
    this.activeBalada = null;

    const danceTarget = state.player?.visual ?? state.player?.sprite ?? state.player;
    if (danceTarget && state.savedPlayerPose) {
      if (typeof danceTarget.setRotation === 'function') {
        danceTarget.setRotation(state.savedPlayerPose.rotation);
      } else {
        danceTarget.rotation = state.savedPlayerPose.rotation;
      }
      if (typeof danceTarget.setScale === 'function') {
        danceTarget.setScale(state.savedPlayerPose.scaleX, state.savedPlayerPose.scaleY);
      }
    }

    for (const node of state.nodes) {
      this._disposeNode(node);
    }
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

    const melissaSprite = player?.visual;
    const melissaHeight =
      melissaSprite && Number.isFinite(melissaSprite.displayHeight) && melissaSprite.displayHeight > 0
        ? melissaSprite.displayHeight
        : 0;
    const pauloFootY =
      melissaSprite && Number.isFinite(melissaSprite.y)
        ? melissaSprite.y
        : baseY + 22;

    let paulo;
    let tagOffsetY = baseY - 40;
    if (usePauloSprite) {
      paulo = this._track(
        this.scene.add
          .sprite(startX, pauloFootY, 'sprite_paulo', 0)
          .setOrigin(0.5, 122 / 128)
          .setFlipX(dir > 0)
          .setDepth(42)
      );
      const frameH = paulo.height || 128;
      const pauloScale =
        melissaHeight > 0
          ? melissaHeight / frameH
          : Math.abs(melissaSprite?.scaleY ?? 0.9);
      paulo.setScale(pauloScale);
      tagOffsetY = pauloFootY - frameH * pauloScale - 8;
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
            .text(startX, tagOffsetY, 'Paulo', {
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
    this.stopMiloBalada();
    for (const node of [...this.activeNodes]) {
      node?.destroy?.();
    }
    this.activeNodes.clear();
  }
}
