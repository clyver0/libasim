import {
  AlertTriangle,
  Anchor,
  ArrowUp,
  Beer,
  Bug,
  CarFront,
  Clock,
  Clover,
  Crown,
  CupSoda,
  Flame,
  Footprints,
  Gauge,
  Gift,
  Heart,
  Magnet,
  Maximize2,
  Music,
  Play,
  Shield,
  ShieldCheck,
  Skull,
  Sparkles,
  Star,
  Sword,
  Swords,
  Trophy,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  Wine,
  Zap,
} from 'lucide';

const ICON_MAP = Object.freeze({
  AlertTriangle,
  Anchor,
  ArrowUp,
  Beer,
  Bug,
  CarFront,
  Clock,
  Clover,
  Crown,
  CupSoda,
  Flame,
  Footprints,
  Gauge,
  Gift,
  Heart,
  Magnet,
  Maximize2,
  Music,
  Play,
  Shield,
  ShieldCheck,
  Skull,
  Sparkles,
  Star,
  Sword,
  Swords,
  Trophy,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  Wine,
  Zap,
});

function parsePoints(pointsStr = '') {
  const nums = String(pointsStr)
    .trim()
    .split(/[\s,]+/)
    .map(Number)
    .filter((n) => Number.isFinite(n));
  const pts = [];
  for (let i = 0; i + 1 < nums.length; i += 2) {
    pts.push([nums[i], nums[i + 1]]);
  }
  return pts;
}

function drawRoundedRect(ctx, x, y, w, h, rx = 0, ry = rx) {
  const rX = Math.min(rx, w / 2);
  const rY = Math.min(ry, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rX, y);
  ctx.lineTo(x + w - rX, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rY);
  ctx.lineTo(x + w, y + h - rY);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rX, y + h);
  ctx.lineTo(x + rX, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rY);
  ctx.lineTo(x, y + rY);
  ctx.quadraticCurveTo(x, y, x + rX, y);
  ctx.closePath();
  ctx.stroke();
}

function drawLucideNode(ctx, tag, attrs = {}) {
  switch (tag) {
    case 'path': {
      if (attrs.d && typeof Path2D !== 'undefined') {
        const path = new Path2D(attrs.d);
        ctx.stroke(path);
      }
      break;
    }
    case 'circle': {
      const cx = Number(attrs.cx ?? 0);
      const cy = Number(attrs.cy ?? 0);
      const r = Number(attrs.r ?? 0);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'ellipse': {
      const cx = Number(attrs.cx ?? 0);
      const cy = Number(attrs.cy ?? 0);
      const rx = Number(attrs.rx ?? 0);
      const ry = Number(attrs.ry ?? 0);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'line': {
      ctx.beginPath();
      ctx.moveTo(Number(attrs.x1 ?? 0), Number(attrs.y1 ?? 0));
      ctx.lineTo(Number(attrs.x2 ?? 0), Number(attrs.y2 ?? 0));
      ctx.stroke();
      break;
    }
    case 'rect': {
      const x = Number(attrs.x ?? 0);
      const y = Number(attrs.y ?? 0);
      const w = Number(attrs.width ?? 0);
      const h = Number(attrs.height ?? 0);
      const rx = Number(attrs.rx ?? 0);
      const ry = Number(attrs.ry ?? rx);
      drawRoundedRect(ctx, x, y, w, h, rx, ry);
      break;
    }
    case 'polyline':
    case 'polygon': {
      const pts = parsePoints(attrs.points);
      if (pts.length >= 2) {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i += 1) {
          ctx.lineTo(pts[i][0], pts[i][1]);
        }
        if (tag === 'polygon') ctx.closePath();
        ctx.stroke();
      }
      break;
    }
    default:
      break;
  }
}

export function getLucideIconNodes(iconName) {
  return ICON_MAP[iconName] ?? ICON_MAP.Sparkles;
}

/**
 * Gera string SVG inline de um ícone Lucide para uso em elementos DOM (ex.: HUD com backdrop-filter).
 */
export function createIconSvgString(
  iconName,
  { color = '#f8fafc', size = 16, strokeWidth = 2.2 } = {}
) {
  const safeName = ICON_MAP[iconName] ? iconName : 'Sparkles';
  const nodes = getLucideIconNodes(safeName);
  const inner = nodes
    .map(([tag, attrs = {}]) => {
      const attrStr = Object.entries(attrs)
        .filter(([k]) => k !== 'key')
        .map(([k, v]) => `${k}="${String(v).replace(/"/g, '&quot;')}"`)
        .join(' ');
      return `<${tag} ${attrStr}/>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" style="display:block;flex-shrink:0;">${inner}</svg>`;
}

export function ensureIconTexture(
  scene,
  iconName,
  { color = '#f8fafc', size = 18, strokeWidth = 2.2 } = {}
) {
  const safeName = ICON_MAP[iconName] ? iconName : 'Sparkles';
  const safeSize = Math.max(8, Math.round(size));
  const key = `lucide_${safeName}_${String(color).replace('#', '')}_${safeSize}_${strokeWidth}`;

  if (!scene?.textures) return key;
  if (scene.textures.exists?.(key)) return key;

  const scaleFactor = 2;
  const px = safeSize * scaleFactor;

  if (typeof document === 'undefined' || !scene.textures.addCanvas) {
    return key;
  }

  const canvas = document.createElement('canvas');
  canvas.width = px;
  canvas.height = px;
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return key;

  ctx.clearRect(0, 0, px, px);
  ctx.save();
  ctx.scale(px / 24, px / 24);
  ctx.strokeStyle = color;
  ctx.lineWidth = strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const nodes = getLucideIconNodes(safeName);
  for (const [tag, attrs] of nodes) {
    drawLucideNode(ctx, tag, attrs);
  }
  ctx.restore();

  scene.textures.addCanvas(key, canvas);
  return key;
}

/**
 * Cria um objeto de imagem Phaser renderizando um ícone Lucide nítido em HiDPI.
 * Retorna `null` de forma segura caso a cena mockada em testes não exponha `add.image`.
 */
export function createIconImage(
  scene,
  x,
  y,
  iconName,
  {
    color = '#f8fafc',
    size = 18,
    strokeWidth = 2.2,
    depth = null,
    originX = 0.5,
    originY = 0.5,
    scrollFactor = null,
  } = {}
) {
  if (!scene?.add?.image) return null;
  const key = ensureIconTexture(scene, iconName, { color, size, strokeWidth });
  const img = scene.add.image(x, y, key);
  img.setDisplaySize?.(size, size);
  img.setOrigin?.(originX, originY);
  if (depth !== null) img.setDepth?.(depth);
  if (scrollFactor !== null) img.setScrollFactor?.(scrollFactor);
  return img;
}
