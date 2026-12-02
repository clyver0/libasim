/**
 * Formas visuais temporárias das habilidades especiais (carro do Piri e formiga do Tonegi).
 * Desenhadas em Graphics relativo ao centro do corpo do jogador (mesmo referencial do stick figure).
 */

/** Carro grande estilizado (Honda Fit): versão vazio ou lotado de pessoas dentro. */
export function drawCar(
  graphics,
  {
    color = 0x22c55e,
    facing = 1,
    timeMs = 0,
    footOffset = 28,
    passengersCount = 0,
    overheat = false,
  } = {}
) {
  if (!graphics) return;
  graphics.clear();
  const d = facing >= 0 ? 1 : -1;
  const wheelSpin = timeMs * 0.04;
  const bottom = footOffset;
  const loaded = passengersCount > 0;
  const bounce = loaded ? Math.sin(timeMs * 0.03) * 2.2 : 0;
  const bodyColor =
    overheat && Math.floor(timeMs / 90) % 2 === 0 ? 0xf97316 : color;

  // Linhas de velocidade atrás do carro
  graphics.lineStyle(2, 0xffffff, 0.55);
  for (let i = 0; i < 4; i += 1) {
    const off = ((timeMs * 0.9 + i * 23) % 46);
    const y = bottom - 8 - i * 7;
    graphics.lineBetween(-d * (42 + off), y, -d * (60 + off), y);
  }

  // Sombra
  graphics.fillStyle(0x020617, 0.42);
  graphics.fillEllipse(0, bottom + 1, 88, 8);

  // Carroceria grande (Honda Fit)
  graphics.fillStyle(0x052e16, 1);
  graphics.fillRoundedRect(-42, bottom - 26 + bounce, 84, 21, 7);
  graphics.fillStyle(bodyColor, 1);
  graphics.fillRoundedRect(-40, bottom - 25 + bounce, 80, 17, 6);
  // Cabine e janelas amplas
  graphics.fillStyle(bodyColor, 1);
  graphics.fillRoundedRect(-26, bottom - 42 + bounce, 52, 18, 6);
  graphics.fillStyle(loaded ? 0xe0f2fe : 0x334155, 0.95);
  graphics.fillRoundedRect(-22, bottom - 39 + bounce, 44, 12, 4);

  // Versão com pessoas dentro (silhuetas genéricas nas janelas)
  if (loaded) {
    const heads = Math.min(4, Math.max(2, passengersCount + 1));
    for (let i = 0; i < heads; i += 1) {
      const hx = -14 + i * (28 / Math.max(1, heads - 1));
      graphics.fillStyle(0x0f172a, 0.95);
      graphics.fillCircle(hx, bottom - 33 + bounce, 4.2);
      graphics.fillStyle(0xf8fafc, 0.75);
      graphics.fillCircle(hx + d * 1.4, bottom - 34 + bounce, 1.1);
    }
  }

  // Faixa e detalhes
  graphics.fillStyle(0xffffff, 0.65);
  graphics.fillRect(-36, bottom - 16 + bounce, 72, 2);
  // Farol e lanterna
  graphics.fillStyle(0xfef08a, 1);
  graphics.fillCircle(d * 38, bottom - 17 + bounce, 3.6);
  graphics.fillStyle(0xef4444, 1);
  graphics.fillCircle(-d * 38, bottom - 17 + bounce, 2.8);
  graphics.fillStyle(0xfef08a, 0.25);
  graphics.fillTriangle(d * 40, bottom - 20 + bounce, d * 82, bottom - 30, d * 82, bottom - 6);

  // Rodas com raios girando
  for (const wx of [-24, 24]) {
    graphics.fillStyle(0x0f172a, 1);
    graphics.fillCircle(wx, bottom - 5, 8.5);
    graphics.fillStyle(0xcbd5e1, 1);
    graphics.fillCircle(wx, bottom - 5, 4);
    graphics.lineStyle(1.5, 0x0f172a, 1);
    graphics.lineBetween(
      wx + Math.cos(wheelSpin) * 3.6,
      bottom - 5 + Math.sin(wheelSpin) * 3.6,
      wx - Math.cos(wheelSpin) * 3.6,
      bottom - 5 - Math.sin(wheelSpin) * 3.6
    );
  }
}

/** Fiat Mobi cinza em ultra dash com rastro luminoso ampliado (MOBIZILLA do Tonegi). */
export function drawFiatMobi(
  graphics,
  { facing = 1, timeMs = 0, footOffset = 28 } = {}
) {
  if (!graphics) return;
  graphics.clear();
  const d = facing >= 0 ? 1 : -1;
  const wheelSpin = timeMs * 0.08;
  const bottom = footOffset;

  // Rastro luminoso de ultra velocidade
  graphics.fillStyle(0x38bdf8, 0.26);
  graphics.fillTriangle(
    -d * 24, bottom - 36,
    -d * 135, bottom - 44,
    -d * 135, bottom - 4
  );
  graphics.lineStyle(3, 0xe0f2fe, 0.85);
  for (let i = 0; i < 5; i += 1) {
    const off = (timeMs * 1.4 + i * 27) % 64;
    const y = bottom - 7 - i * 7;
    graphics.lineBetween(-d * (28 + off), y, -d * (78 + off), y);
  }

  // Sombra
  graphics.fillStyle(0x020617, 0.4);
  graphics.fillEllipse(0, bottom + 1, 68, 7);

  // Carroceria compacta Fiat Mobi CINZA
  graphics.fillStyle(0x334155, 1);
  graphics.fillRoundedRect(-30, bottom - 23, 60, 18, 6);
  graphics.fillStyle(0x94a3b8, 1);
  graphics.fillRoundedRect(-28, bottom - 22, 56, 15, 5);
  // Cabine compacta + Tonegi dirigindo
  graphics.fillStyle(0x94a3b8, 1);
  graphics.fillRoundedRect(-17, bottom - 35, 34, 15, 5);
  graphics.fillStyle(0xbae6fd, 0.92);
  graphics.fillRoundedRect(-14, bottom - 33, 28, 10, 3);
  // Cabeça do Tonegi (cabelo preto + bigode + camisa vermelha)
  graphics.fillStyle(0xdc2626, 1);
  graphics.fillRect(-4, bottom - 26, 8, 4);
  graphics.fillStyle(0xf5d0b5, 1);
  graphics.fillCircle(0, bottom - 29, 3.6);
  graphics.fillStyle(0x0f172a, 1);
  graphics.fillCircle(0, bottom - 31.5, 3.4);

  // Farol forte
  graphics.fillStyle(0xfef08a, 1);
  graphics.fillCircle(d * 28, bottom - 15, 3.4);
  graphics.fillStyle(0xef4444, 1);
  graphics.fillCircle(-d * 28, bottom - 15, 2.4);

  // Rodas girando rápido
  for (const wx of [-17, 17]) {
    graphics.fillStyle(0x0f172a, 1);
    graphics.fillCircle(wx, bottom - 4, 7);
    graphics.fillStyle(0xe2e8f0, 1);
    graphics.fillCircle(wx, bottom - 4, 3.2);
    graphics.lineStyle(1.4, 0x0f172a, 1);
    graphics.lineBetween(
      wx + Math.cos(wheelSpin) * 3,
      bottom - 4 + Math.sin(wheelSpin) * 3,
      wx - Math.cos(wheelSpin) * 3,
      bottom - 4 - Math.sin(wheelSpin) * 3
    );
  }
}

/** Formiga gigante estilizada usada como forma do Tonegi (será reduzida pela escala visual). */
export function drawAntForm(
  graphics,
  { color = 0xfbbf24, facing = 1, timeMs = 0, footOffset = 28 } = {}
) {
  if (!graphics) return;
  graphics.clear();
  const d = facing >= 0 ? 1 : -1;
  const t = timeMs * 0.045;
  const bottom = footOffset;
  const cy = bottom - 12;

  // Aura laranja pulsante (identidade distinta do carro verde)
  graphics.fillStyle(color, 0.16 + Math.sin(timeMs * 0.012) * 0.05);
  graphics.fillEllipse(0, cy, 74, 44);

  graphics.fillStyle(0x020617, 0.35);
  graphics.fillEllipse(0, bottom + 1, 52, 6);

  // Patas
  graphics.lineStyle(3, 0x1f2937, 1);
  for (let i = 0; i < 3; i += 1) {
    const baseX = d * (-8 + i * 9);
    const swing = Math.sin(t + i * 2.1) * 8;
    graphics.lineBetween(baseX, cy + 2, baseX + swing, bottom);
    graphics.lineBetween(baseX, cy + 2, baseX - swing, bottom);
  }

  // Corpo
  graphics.fillStyle(0x1f2937, 1);
  graphics.fillCircle(-d * 17, cy, 11);
  graphics.fillCircle(0, cy - 1, 8);
  graphics.fillCircle(d * 14, cy - 3, 7);
  graphics.fillStyle(color, 1);
  graphics.fillCircle(-d * 17, cy, 8);
  graphics.fillCircle(0, cy - 1, 5.5);
  graphics.fillCircle(d * 14, cy - 3, 4.8);
  graphics.fillStyle(0xffffff, 0.45);
  graphics.fillCircle(-d * 20, cy - 4, 2.5);
  // Olho + mandíbulas
  graphics.fillStyle(0xffffff, 1);
  graphics.fillCircle(d * 16, cy - 5, 2.2);
  graphics.fillStyle(0x020617, 1);
  graphics.fillCircle(d * 16.6, cy - 5, 1);
  graphics.lineStyle(2, 0x1f2937, 1);
  graphics.lineBetween(d * 20, cy - 1, d * 25, cy + 2);
  // Antenas
  const wig = Math.sin(t * 0.8) * 3;
  graphics.lineBetween(d * 17, cy - 9, d * 25, cy - 18 + wig);
  graphics.lineBetween(d * 13, cy - 9, d * 19, cy - 20 - wig);
}
