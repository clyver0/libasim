import { registerSpritesheetAnimations } from './SpriteAnimationSystem.js';

/**
 * Converte RGB (0..255) para HSL (h em [0,1], s em [0,1], l em [0,1]).
 */
export function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }
  return { h: h / 6, s, l };
}

function hueToRgb(p, q, t) {
  let tn = t;
  if (tn < 0) tn += 1;
  if (tn > 1) tn -= 1;
  if (tn < 1 / 6) return p + (q - p) * 6 * tn;
  if (tn < 1 / 2) return q;
  if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
  return p;
}

/**
 * Converte HSL (0..1) para RGB (0..255).
 */
export function hslToRgb(h, s, l) {
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hueToRgb(p, q, h + 1 / 3) * 255),
    g: Math.round(hueToRgb(p, q, h) * 255),
    b: Math.round(hueToRgb(p, q, h - 1 / 3) * 255),
  };
}

/**
 * Gera texturas cacheadas por arquétipo de inimigo girando apenas o Hue do corpo
 * (mantendo saturação e escuridão do #3d4252) e colorindo os olhos brancos (#FFFFFF)
 * com a cor viva do arquétipo.
 */
export function ensureEnemyPaletteTextures(scene, enemyTypes = []) {
  if (
    !scene?.textures ||
    typeof scene.textures.exists !== 'function' ||
    typeof scene.textures.createCanvas !== 'function'
  ) {
    return [];
  }

  const created = [];
  const toRegister = [];

  for (const enemyType of enemyTypes) {
    const sheet = enemyType?.spritesheet;
    const baseKey = sheet?.baseKey;
    const targetKey = sheet?.key;
    const eyeColor = enemyType?.visualPreset?.eyeColor ?? enemyType?.color;

    if (!baseKey || !targetKey || eyeColor == null) continue;
    if (!scene.textures.exists(baseKey)) continue;

    if (scene.textures.exists(targetKey)) {
      toRegister.push(enemyType);
      continue;
    }

    const baseTex = scene.textures.get(baseKey);
    const sourceImg = baseTex?.getSourceImage?.();
    if (!sourceImg || !sourceImg.width || !sourceImg.height) continue;

    const canvasTex = scene.textures.createCanvas(
      targetKey,
      sourceImg.width,
      sourceImg.height
    );
    const ctx = canvasTex.getContext();
    ctx.drawImage(sourceImg, 0, 0);

    const imgData = ctx.getImageData(0, 0, sourceImg.width, sourceImg.height);
    const data = imgData.data;

    const eyeR = (eyeColor >> 16) & 0xff;
    const eyeG = (eyeColor >> 8) & 0xff;
    const eyeB = eyeColor & 0xff;
    const targetHue = rgbToHsl(eyeR, eyeG, eyeB).h;

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a === 0) continue;

      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // Olhos brancos luminosos -> cor viva do arquétipo
      if (r > 230 && g > 230 && b > 230) {
        data[i] = eyeR;
        data[i + 1] = eyeG;
        data[i + 2] = eyeB;
        continue;
      }

      // Corpo -> mantém S e L originais, aplica apenas o Hue do arquétipo
      const { s, l } = rgbToHsl(r, g, b);
      if (s > 0.02) {
        const rgb = hslToRgb(targetHue, s, l);
        data[i] = rgb.r;
        data[i + 1] = rgb.g;
        data[i + 2] = rgb.b;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    canvasTex.refresh();

    const frameW = sheet.frameWidth ?? 128;
    const frameH = sheet.frameHeight ?? 128;
    const cols = Math.floor(sourceImg.width / frameW);
    const rows = Math.floor(sourceImg.height / frameH);
    let idx = 0;
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        canvasTex.add(idx, 0, col * frameW, row * frameH, frameW, frameH);
        idx += 1;
      }
    }

    created.push(targetKey);
    toRegister.push(enemyType);
  }

  if (toRegister.length > 0) {
    registerSpritesheetAnimations(scene, toRegister);
  }

  return created;
}
