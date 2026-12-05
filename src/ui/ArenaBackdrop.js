import { SeededRandom } from '../utils/SeededRandom.js';

const STAGE_ACCENT_COLORS = [0x38bdf8, 0x10b981, 0xf59e0b, 0xd946ef];

/**
 * Perfis visuais por fase (0..3 -> Fases 1..4).
 * - Fase 2 (Vagabaile, índice 1): balada mais clara e iluminada, luzes quentes/vibrantes.
 * - Fase 4 (Madame, índice 3): ambiente bem mais escuro com luzes de balada piscando freneticamente
 *   atrás dos personagens (preservando legibilidade de player, inimigos e nomes).
 */
export const STAGE_VISUAL_PROFILES = [
  {
    id: 'liberdade',
    brightness: 0.55,
    darkOverlayAlpha: 0,
    brightWashAlpha: 0,
    clubLightAlpha: 0,
    strobeEnabled: false,
    strobeIntervalMs: 0,
    accent: 0x38bdf8,
    lightColors: [0x38bdf8, 0xfde68a],
  },
  {
    id: 'vagabaile',
    brightness: 0.88,
    darkOverlayAlpha: 0,
    brightWashAlpha: 0.24,
    clubLightAlpha: 0.24,
    strobeEnabled: false,
    strobeIntervalMs: 650,
    accent: 0x10b981,
    lightColors: [0xfde047, 0x38bdf8, 0xf472b6, 0x34d399],
  },
  {
    id: 'caos',
    brightness: 0.48,
    darkOverlayAlpha: 0.14,
    brightWashAlpha: 0,
    clubLightAlpha: 0.1,
    strobeEnabled: false,
    strobeIntervalMs: 0,
    accent: 0xf59e0b,
    lightColors: [0xf59e0b, 0xf97316],
  },
  {
    id: 'madame',
    brightness: 0.16,
    darkOverlayAlpha: 0.64,
    brightWashAlpha: 0,
    clubLightAlpha: 0.34,
    strobeEnabled: true,
    strobeIntervalMs: 90,
    accent: 0xd946ef,
    lightColors: [0xd946ef, 0xef4444, 0x38bdf8, 0xa855f7, 0xf8fafc],
  },
];

export function getStageVisualProfile(stageIndex = 0) {
  const idx =
    ((Math.floor(stageIndex) % STAGE_VISUAL_PROFILES.length) +
      STAGE_VISUAL_PROFILES.length) %
    STAGE_VISUAL_PROFILES.length;
  return STAGE_VISUAL_PROFILES[idx] ?? STAGE_VISUAL_PROFILES[0];
}

/**
 * Gerencia camadas de cenário com efeito Parallax horizontal contínuo sem depender de assets extras.
 * Combina a imagem de fundo da Fase 1 (quando disponível) com silhuetas distantes, prédios médios
 * e lanternas/postes urbanos próximos que se deslocam em velocidades proporcionais à câmera.
 */
export class ParallaxBackdrop {
  constructor(
    scene,
    {
      width = 960,
      height = 540,
      seed = 'libasim-parallax',
      photoTextureKey = null,
      photoTextureKeys = null,
    } = {}
  ) {
    this.scene = scene;
    this.width = width;
    this.height = height;
    this.spanWidth = width * 2;
    this.stageIndex = 0;
    this.photoTextureKeys = Array.isArray(photoTextureKeys)
      ? photoTextureKeys
      : photoTextureKey
        ? [photoTextureKey]
        : [];

    this.skyBase = createCyberNightBackdrop(scene, width, height, `${seed}-sky`);
    this.skyBase?.setScrollFactor?.(0);
    this.skyBase?.setDepth?.(-35);

    this.photoTile = null;
    this.photoImage = null;
    const initialPhotoKey = this._getPhotoTextureKey(this.stageIndex);
    if (
      initialPhotoKey &&
      scene?.textures?.exists?.(initialPhotoKey) &&
      typeof scene?.add?.tileSprite === 'function'
    ) {
      this.photoTile = scene.add
        .tileSprite(width / 2, height / 2, width, height, initialPhotoKey)
        .setScrollFactor(0)
        .setDepth(-32)
        .setAlpha(0.72);
      this._applyPhotoTileScale(initialPhotoKey);
    } else if (
      initialPhotoKey &&
      scene?.textures?.exists?.(initialPhotoKey) &&
      typeof scene?.add?.image === 'function'
    ) {
      this.photoImage = scene.add
        .image(width / 2, height / 2, initialPhotoKey)
        .setDisplaySize(width, height)
        .setScrollFactor(0)
        .setDepth(-32)
        .setAlpha(0.72);
    }

    this.farLayer = scene?.add?.graphics?.()?.setDepth?.(-28)?.setScrollFactor?.(0) ?? null;
    this.midLayer = scene?.add?.graphics?.()?.setDepth?.(-24)?.setScrollFactor?.(0) ?? null;
    this.nearLayer = scene?.add?.graphics?.()?.setDepth?.(-18)?.setScrollFactor?.(0) ?? null;
    this.ambienceLayer = scene?.add?.graphics?.()?.setDepth?.(-14)?.setScrollFactor?.(0) ?? null;
    this.ambienceElapsedMs = 0;
    this.strobeTick = 0;

    this._seed = seed;
    this._drawParallaxStrips();
    this._drawStageAmbience();
  }

  _drawParallaxStrips() {
    const rng = new SeededRandom(`${this._seed}-strips`);
    const h = this.height;
    const span = this.spanWidth;
    const accent =
      STAGE_ACCENT_COLORS[this.stageIndex % STAGE_ACCENT_COLORS.length] ?? 0x38bdf8;

    if (this.farLayer) {
      this.farLayer.clear();
    }

    if (this.midLayer) {
      this.midLayer.clear();
    }

    if (this.nearLayer) {
      this.nearLayer.clear();
      const postSpacing = 192;
      for (let x = 40; x < span; x += postSpacing) {
        // Poste estilizado estilo Liberdade / urbano com lanternas penduradas
        const baseY = h - 40;
        const topY = h - 178;
        this.nearLayer.lineStyle(3, 0x1e293b, 0.85);
        this.nearLayer.lineBetween(x, baseY, x, topY);
        this.nearLayer.lineBetween(x - 16, topY + 8, x + 16, topY + 8);

        // Lanternas duplas vibrantes
        for (const lx of [x - 13, x + 13]) {
          this.nearLayer.fillStyle(0xef4444, 0.22);
          this.nearLayer.fillCircle(lx, topY + 18, 11);
          this.nearLayer.fillStyle(0xfef2f2, 0.85);
          this.nearLayer.fillCircle(lx, topY + 18, 4.5);
          this.nearLayer.lineStyle(1.5, accent, 0.65);
          this.nearLayer.strokeCircle(lx, topY + 18, 6.5);
        }
      }
    }
    void rng;
  }

  _drawStageAmbience() {
    if (!this.ambienceLayer) return;
    const g = this.ambienceLayer;
    g.clear();

    const profile = getStageVisualProfile(this.stageIndex);
    const w = this.width;
    const h = this.height;

    // Fase 2 (Vagabaile): balada mais clara e iluminada, com luzes quentes e holofotes amplos
    if (profile.brightWashAlpha > 0) {
      g.fillStyle(0x38bdf8, profile.brightWashAlpha * 0.55);
      g.fillRect(0, 0, w, h);
      g.fillStyle(0xfef08a, profile.brightWashAlpha * 0.45);
      g.fillRect(0, 0, w, h * 0.65);

      const colors = profile.lightColors ?? [0xfde047, 0x38bdf8];
      const beamCount = 4;
      for (let i = 0; i < beamCount; i += 1) {
        const bx = ((i + 0.5) / beamCount) * w;
        const sway = Math.sin(this.ambienceElapsedMs * 0.002 + i * 1.4) * 38;
        const c = colors[i % colors.length];
        g.fillStyle(c, profile.clubLightAlpha * 0.55);
        g.fillEllipse?.(bx + sway, h * 0.36, 170, 290);
        g.fillStyle(0xffffff, 0.28);
        g.fillCircle(bx, 18, 12);
      }
      return;
    }

    // Fase 4 (Madame): ambiente bem mais escuro com luzes de balada piscando freneticamente
    if (profile.darkOverlayAlpha > 0) {
      g.fillStyle(0x02030a, profile.darkOverlayAlpha);
      g.fillRect(0, 0, w, h);
    }

    if (profile.strobeEnabled) {
      const colors = profile.lightColors ?? [0xd946ef, 0xef4444, 0x38bdf8];
      const tick = this.strobeTick;
      const primaryColor = colors[tick % colors.length];
      const secondaryColor = colors[(tick + 2) % colors.length];
      const flashAlpha = tick % 2 === 0 ? profile.clubLightAlpha : profile.clubLightAlpha * 0.45;

      // Feixes/holofotes diagonais piscantes atrás da ação (depth -14 preserva legibilidade)
      for (let i = 0; i < 4; i += 1) {
        const anchorX = ((i + 0.5) / 4) * w;
        const sweepX =
          anchorX + Math.sin(this.ambienceElapsedMs * 0.015 + i * 1.9 + tick) * 180;
        const beamColor = i % 2 === 0 ? primaryColor : secondaryColor;
        g.lineStyle(26, beamColor, flashAlpha * 0.65);
        g.lineBetween(anchorX, 0, sweepX, h - 32);
        g.lineStyle(8, 0xffffff, flashAlpha * 0.55);
        g.lineBetween(anchorX, 0, sweepX, h - 32);
      }

      // Flash sutil no topo da pista sem ofuscar personagens nem nomes
      g.fillStyle(primaryColor, flashAlpha * 0.28);
      g.fillRect(0, 0, w, h * 0.42);
    }
  }

  _getPhotoTextureKey(stageIndex = 0) {
    if (!this.photoTextureKeys.length) return null;
    const idx = Math.max(0, Math.min(this.photoTextureKeys.length - 1, Math.floor(stageIndex)));
    return this.photoTextureKeys[idx] ?? null;
  }

  _applyPhotoTileScale(textureKey) {
    if (!this.photoTile || !textureKey) return;
    const src = this.scene?.textures?.get?.(textureKey)?.getSourceImage?.();
    if (src?.height > 0) {
      const scale = this.height / src.height;
      this.photoTile.setTileScale?.(scale, scale);
    }
  }

  setStageIndex(stageIndex = 0) {
    if (this.stageIndex === stageIndex) return;
    this.stageIndex = stageIndex;
    const nextPhotoKey = this._getPhotoTextureKey(stageIndex);
    if (nextPhotoKey && this.scene?.textures?.exists?.(nextPhotoKey)) {
      if (this.photoTile) {
        this.photoTile.setTexture?.(nextPhotoKey);
        this._applyPhotoTileScale(nextPhotoKey);
      }
      if (this.photoImage) {
        this.photoImage.setTexture?.(nextPhotoKey);
        this.photoImage.setDisplaySize?.(this.width, this.height);
      }
    }
    this.ambienceElapsedMs = 0;
    this.strobeTick = 0;
    this._drawParallaxStrips();
    this._drawStageAmbience();
  }

  update(scrollX = 0, deltaMs = 16.67) {
    const wrap = (factor) => {
      const mod = ((scrollX * factor) % this.width + this.width) % this.width;
      return -mod;
    };
    if (this.photoTile) {
      this.photoTile.tilePositionX = scrollX * 0.16;
    }
    this.farLayer?.setPosition?.(wrap(0.18), 0);
    this.midLayer?.setPosition?.(wrap(0.36), 0);
    this.nearLayer?.setPosition?.(wrap(0.62), 0);

    const profile = getStageVisualProfile(this.stageIndex);
    if (profile.strobeEnabled || profile.brightWashAlpha > 0) {
      this.ambienceElapsedMs += Math.max(0, deltaMs);
      if (profile.strobeEnabled && profile.strobeIntervalMs > 0) {
        this.strobeTick = Math.floor(
          this.ambienceElapsedMs / profile.strobeIntervalMs
        );
      }
      this._drawStageAmbience();
    }
  }

  setVisible(visible = true) {
    const show = Boolean(visible);
    this.skyBase?.setVisible?.(show);
    this.photoTile?.setVisible?.(show);
    this.photoImage?.setVisible?.(show);
    this.farLayer?.setVisible?.(show);
    this.midLayer?.setVisible?.(show);
    this.nearLayer?.setVisible?.(show);
    this.ambienceLayer?.setVisible?.(show);
  }

  destroy() {
    this.skyBase?.destroy?.();
    this.photoTile?.destroy?.();
    this.photoImage?.destroy?.();
    this.farLayer?.destroy?.();
    this.midLayer?.destroy?.();
    this.nearLayer?.destroy?.();
    this.ambienceLayer?.destroy?.();
  }
}

/**
 * Renderiza o cenário urbano noturno estilizado no fundo de uma cena Phaser.
 * Puramente visual, sem impacto na física ou lógica.
 */
export function createCyberNightBackdrop(
  scene,
  width = 960,
  height = 540,
  seed = 'libasim-backdrop'
) {
  if (!scene?.add?.graphics) return null;

  const g = scene.add.graphics().setDepth(-20);
  const rng = new SeededRandom(seed);

  // 1. Degradê de céu noturno em faixas suaves
  const skyBands = [
    { y: 0, h: 90, color: 0x050814 },
    { y: 90, h: 95, color: 0x091024 },
    { y: 185, h: 105, color: 0x0f172a },
    { y: 290, h: 120, color: 0x162038 },
    { y: 410, h: 130, color: 0x1e293b },
  ];
  for (const band of skyBands) {
    g.fillStyle(band.color, 1);
    g.fillRect(0, band.y, width, band.h + 2);
  }

  // Brilho atmosférico sutil no horizonte
  g.fillStyle(0x38bdf8, 0.045);
  g.fillEllipse(width * 0.5, height - 60, width * 1.1, 210);
  g.fillStyle(0xa855f7, 0.04);
  g.fillEllipse(width * 0.78, 130, 360, 220);

  // 2. Lua estilizada com halo suave
  const moonX = width * 0.82;
  const moonY = 92;
  g.fillStyle(0xe0f2fe, 0.06);
  g.fillCircle(moonX, moonY, 54);
  g.fillStyle(0xbae6fd, 0.12);
  g.fillCircle(moonX, moonY, 34);
  g.fillStyle(0xf8fafc, 0.92);
  g.fillCircle(moonX, moonY, 20);
  g.fillStyle(0x091024, 0.9);
  g.fillCircle(moonX - 7, moonY - 4, 17);

  // 3. Estrelas discretas no céu superior
  for (let i = 0; i < 42; i += 1) {
    const sx = rng.range(16, width - 16);
    const sy = rng.range(14, 240);
    const radius = rng.range(0.8, 1.9);
    const alpha = rng.range(0.25, 0.75);
    g.fillStyle(i % 5 === 0 ? 0xbae6fd : 0xf8fafc, alpha);
    g.fillCircle(sx, sy, radius);
  }

  // 4. Silhueta de prédios distantes (camada 1)
  let bx = -10;
  while (bx < width + 20) {
    const bw = rng.int(48, 92);
    const bh = rng.int(110, 230);
    const by = height - 38 - bh;
    g.fillStyle(0x0b1324, 0.92);
    g.fillRect(bx, by, bw, bh + 40);
    g.lineStyle(1, 0x1e293b, 0.55);
    g.strokeRect(bx, by, bw, bh);
    bx += bw - rng.int(4, 14);
  }

  // 5. Silhueta urbana mais próxima com janelas iluminadas (camada 2)
  bx = 0;
  while (bx < width) {
    const bw = rng.int(56, 98);
    const bh = rng.int(75, 165);
    const by = height - 38 - bh;

    g.fillStyle(0x0f172a, 0.97);
    g.fillRect(bx, by, bw, bh + 40);
    g.lineStyle(1, 0x334155, 0.65);
    g.strokeRect(bx, by, bw, bh);

    // Janelas acesas quentes/frias
    for (let wy = by + 12; wy < height - 56; wy += 16) {
      for (let wx = bx + 10; wx < bx + bw - 12; wx += 14) {
        if (rng.next() < 0.34) {
          const winColor = rng.next() < 0.72 ? 0xfde68a : 0x38bdf8;
          g.fillStyle(winColor, rng.range(0.18, 0.45));
          g.fillRect(wx, wy, 6, 8);
        }
      }
    }

    bx += bw + rng.int(6, 18);
  }

  // 6. Grade de horizonte suave na base da arena
  g.fillStyle(0x020617, 0.42);
  g.fillRect(0, height - 80, width, 80);

  return g;
}

/**
 * Renderiza o chão principal e todas as plataformas suspensas com acabamento detalhado.
 */
export function renderArenaPlatforms(graphics, layout, stageIndex = 0) {
  if (!graphics || !layout) return;
  graphics.clear();

  const accent =
    STAGE_ACCENT_COLORS[stageIndex % STAGE_ACCENT_COLORS.length] ?? 0x38bdf8;

  // 1. Segmentos de chão sólido + Buracos sinalizados
  const segments =
    Array.isArray(layout.groundSegments) && layout.groundSegments.length > 0
      ? layout.groundSegments
      : layout.ground
        ? [layout.ground]
        : [];

  for (const ground of segments) {
    const gx = ground.x - ground.width / 2;
    const gy = ground.y - ground.height / 2;
    const gw = ground.width;
    const gh = ground.height;

    graphics.fillStyle(0x0b1120, 1);
    graphics.fillRect(gx, gy, gw, gh);

    graphics.fillStyle(0x1e293b, 1);
    graphics.fillRect(gx, gy, gw, 12);

    graphics.lineStyle(1, 0x0f172a, 0.85);
    for (let x = gx + 32; x < gx + gw; x += 48) {
      graphics.lineBetween(x, gy + 3, x - 8, gy + gh);
    }

    graphics.fillStyle(accent, 0.25);
    graphics.fillRect(gx, gy - 2, gw, 5);
    graphics.lineStyle(2, accent, 0.9);
    graphics.lineBetween(gx, gy + 1, gx + gw, gy + 1);
  }

  // Buracos no chão: abismo escuro + sinalização cartunesca de perigo nas bordas
  for (const hole of layout.holes ?? []) {
    const hl = hole.left;
    const hr = hole.right;
    const hw = hole.width;
    const hy = hole.topY ?? 500;
    const hh = 48;

    graphics.fillStyle(0x02040a, 0.96);
    graphics.fillRect(hl, hy, hw, hh);
    graphics.fillStyle(0xef4444, 0.16);
    graphics.fillRect(hl + 2, hy + hh - 16, Math.max(4, hw - 4), 16);

    // Bordas listradas amarelo/preto nas quinas esquerda e direita do buraco
    for (const curbX of [hl - 12, hr]) {
      graphics.fillStyle(0xfacc15, 0.95);
      graphics.fillRect(curbX, hy, 12, 10);
      graphics.lineStyle(2, 0x0f172a, 0.95);
      graphics.lineBetween(curbX + 3, hy, curbX, hy + 10);
      graphics.lineBetween(curbX + 9, hy, curbX + 6, hy + 10);
    }
    graphics.lineStyle(2, 0xf87171, 0.65);
    graphics.lineBetween(hl, hy + hh - 4, hr, hy + hh - 4);
  }

  // 2. Plataformas suspensas estilizadas por categoria (static, moving, crumbling)
  const platformsToRender = layout.allPlatforms ?? layout.platforms ?? [];
  for (const plat of platformsToRender) {
    const pType = plat.type ?? 'static';
    const shakeX = plat.shakeOffsetX ?? 0;
    const shakeY = plat.shakeOffsetY ?? 0;
    const px = plat.x - plat.width / 2 + shakeX;
    const py = plat.y - plat.height / 2 + shakeY;
    const pw = plat.width;
    const ph = plat.height;

    // Plataforma desintegrada temporariamente: silhueta fantasma tracejada
    if (pType === 'crumbling' && plat.solid === false) {
      graphics.lineStyle(1.5, 0xfb923c, 0.24);
      graphics.strokeRoundedRect?.(px, py, pw, ph, 5);
      continue;
    }

    // Trilho guia sutil para plataformas móveis
    if (pType === 'moving' && plat.amplitude > 0) {
      graphics.lineStyle(1.5, 0x38bdf8, 0.24);
      if (plat.axis === 'horizontal') {
        graphics.lineBetween(
          plat.baseX - plat.amplitude,
          plat.baseY,
          plat.baseX + plat.amplitude,
          plat.baseY
        );
      } else {
        graphics.lineBetween(
          plat.baseX,
          plat.baseY - plat.amplitude,
          plat.baseX,
          plat.baseY + plat.amplitude
        );
      }
    }

    // Sombra inferior suave
    graphics.fillStyle(0x020617, 0.45);
    graphics.fillRoundedRect(px + 2, py + 4, pw, ph, 5);

    const bodyColor =
      pType === 'crumbling'
        ? plat.state === 'shaking'
          ? 0x7c2d12
          : 0x451a03
        : pType === 'moving'
          ? 0x0f2942
          : 0x1e293b;

    const topStripeColor =
      pType === 'crumbling'
        ? plat.state === 'shaking'
          ? 0xf87171
          : 0xfb923c
        : pType === 'moving'
          ? 0xfacc15
          : accent;

    // Corpo chanfrado
    graphics.fillStyle(bodyColor, 0.98);
    graphics.fillRoundedRect(px, py, pw, ph, 5);

    graphics.fillStyle(0x0f172a, 0.88);
    graphics.fillRoundedRect(px + 2, py + ph * 0.48, pw - 4, ph * 0.46, 3);

    if (pType === 'crumbling') {
      // Rachaduras visíveis indicando desintegração ao pisar
      graphics.lineStyle(1.6, 0xfdba74, 0.85);
      for (let cx = px + 24; cx < px + pw - 20; cx += 34) {
        graphics.lineBetween(cx, py + 2, cx - 5, py + ph * 0.55);
        graphics.lineBetween(cx - 5, py + ph * 0.55, cx + 4, py + ph - 2);
      }
    } else if (pType === 'moving') {
      // Chevrons direcionais e propulsores luminosos
      graphics.lineStyle(1.6, 0xfacc15, 0.85);
      const midX = px + pw / 2;
      const midY = py + ph / 2;
      if (plat.axis === 'horizontal') {
        graphics.lineBetween(midX - 12, midY, midX - 6, midY - 4);
        graphics.lineBetween(midX - 12, midY, midX - 6, midY + 4);
        graphics.lineBetween(midX + 12, midY, midX + 6, midY - 4);
        graphics.lineBetween(midX + 12, midY, midX + 6, midY + 4);
      } else {
        graphics.lineBetween(midX, midY - 5, midX - 5, midY - 1);
        graphics.lineBetween(midX, midY - 5, midX + 5, midY - 1);
        graphics.lineBetween(midX, midY + 5, midX - 5, midY + 1);
        graphics.lineBetween(midX, midY + 5, midX + 5, midY + 1);
      }
    } else {
      // Treliça metálica padrão
      graphics.lineStyle(1, 0x334155, 0.7);
      for (let tx = px + 14; tx < px + pw - 14; tx += 22) {
        graphics.lineBetween(tx, py + 4, tx + 10, py + ph - 3);
        graphics.lineBetween(tx + 10, py + 4, tx, py + ph - 3);
      }
    }

    graphics.lineStyle(
      1.5,
      pType === 'crumbling' ? 0x9a3412 : pType === 'moving' ? 0x0284c7 : 0x475569,
      0.95
    );
    graphics.strokeRoundedRect(px, py, pw, ph, 5);

    // Friso superior iluminado por categoria
    graphics.lineStyle(2.6, topStripeColor, 0.98);
    graphics.lineBetween(px + 4, py + 1.5, px + pw - 4, py + 1.5);

    for (const emitterX of [px + 14, px + pw - 14]) {
      graphics.fillStyle(topStripeColor, 0.24);
      graphics.fillCircle(emitterX, py + ph + 2, 6);
      graphics.fillStyle(0xe0f2fe, 0.9);
      graphics.fillCircle(emitterX, py + ph, 2);
    }
  }
}

/**
 * Desenha um arco estilizado de golpe/corte energético no lugar de caixas brutas de debug.
 */
export function drawCombatSlashEffect(
  graphics,
  hitboxBounds,
  color = 0x38bdf8,
  facing = 1,
  isHeavyOrCombo = false
) {
  if (!graphics || !hitboxBounds) return;

  const dir = facing >= 0 ? 1 : -1;
  const cx = hitboxBounds.x + hitboxBounds.width / 2;
  const cy = hitboxBounds.y + hitboxBounds.height / 2;
  const rx = hitboxBounds.width * 0.48;
  const ry = hitboxBounds.height * 0.46;

  // Brilho difuso ao redor do impacto
  graphics.fillStyle(color, isHeavyOrCombo ? 0.22 : 0.14);
  graphics.fillEllipse(cx, cy, hitboxBounds.width * 1.05, hitboxBounds.height * 0.95);

  // Lâmina/arco energético principal
  const tipX = cx + dir * rx;
  const backX = cx - dir * (rx * 0.45);
  const topY = cy - ry;
  const botY = cy + ry;

  graphics.lineStyle(isHeavyOrCombo ? 6 : 4, color, 0.9);
  graphics.beginPath?.();
  if (typeof graphics.arc === 'function' && isHeavyOrCombo && hitboxBounds.width > 100) {
    // Onda circular de choque (ex.: Shockwave do Boss)
    graphics.strokeEllipse(cx, cy, hitboxBounds.width * 0.96, hitboxBounds.height * 0.7);
    graphics.lineStyle(2, 0xffffff, 0.9);
    graphics.strokeEllipse(cx, cy, hitboxBounds.width * 0.82, hitboxBounds.height * 0.5);
    return;
  }

  // Curva estilizada de corte em 3 segmentos suaves + núcleo branco brilhante
  const midX = cx + dir * (rx * 0.68);
  graphics.lineBetween(backX, topY + 3, midX, cy - ry * 0.45);
  graphics.lineBetween(midX, cy - ry * 0.45, tipX, cy);
  graphics.lineBetween(tipX, cy, midX, cy + ry * 0.45);
  graphics.lineBetween(midX, cy + ry * 0.45, backX, botY - 3);

  graphics.lineStyle(isHeavyOrCombo ? 2.5 : 1.8, 0xffffff, 0.95);
  graphics.lineBetween(cx, cy - ry * 0.35, tipX - dir * 2, cy);
  graphics.lineBetween(tipX - dir * 2, cy, cx, cy + ry * 0.35);

  // Linhas cinéticas de velocidade
  graphics.lineStyle(1.5, color, 0.75);
  graphics.lineBetween(cx - dir * rx * 0.6, cy - 5, tipX - dir * 4, cy - 5);
  graphics.lineBetween(cx - dir * rx * 0.4, cy + 6, tipX - dir * 6, cy + 6);
}
