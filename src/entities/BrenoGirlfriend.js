import { BRENO_CONFIG } from '../constants/boss.js';
import { TYPOGRAPHY } from '../constants/typography.js';

/**
 * NPC "Namorada do Breno" — fica dentro da arena torcendo pelo Breno.
 * É completamente invulnerável (não recebe dano do jogador nem dos ataques normais do Breno).
 * Quando atingida por "Roubar 20 Reais" OU esmagada por "Bater no Chão":
 * 1) Primeiro reage indignada com uma fala ("ME ROUBOU 20 REAIS?! AGORA CHEGA!" / "VOCÊ ME ESMAGOU, BRENO?! AGORA CHEGA!")
 * 2) Só depois denuncia com "EXPOSED NO FACEBOOK!", gerando uma explosão sonora colossal diretamente na cara do Breno.
 */
export class BrenoGirlfriend {
  constructor(
    scene,
    {
      x = 480,
      groundTopY = 480,
      rng = Math.random,
      config = BRENO_CONFIG.GIRLFRIEND,
    } = {}
  ) {
    this.scene = scene;
    this.rng = rng;
    this.config = config;

    this.id = 'npc_namorada_do_breno';
    this.name = config.NAME;
    this.x = x;
    this.groundTopY = groundTopY;
    this.bodyWidth = config.BODY_WIDTH;
    this.bodyHeight = config.BODY_HEIGHT;
    this.grabWidth = config.GRAB_WIDTH;
    this.grabHeight = config.GRAB_HEIGHT;

    this.animTimeMs = 0;
    this.destroyed = false;

    // Controle dos balões de torcida aleatórios
    this.cheerLines = config.CHEER_LINES;
    this.currentCheerText = '';
    this.cheerVisibleTimerMs = 0;
    this.nextCheerCooldownMs = this._rollCheerInterval();

    // Cena cinematográfica em etapas do EXPOSED NO FACEBOOK
    this.inExposedDialogue = false;
    this.hurtBeatTimerMs = 0;
    this.pendingDialogueLine = null;
    this.sonicExplosionTimerMs = 0;
    this.sonicExplosionDurationMs =
      BRENO_CONFIG.EXPOSED.SONIC_EXPLOSION_DURATION_MS ?? 1200;
    this.exposedTarget = null;
    this.lastExposedReason = null;

    this.visual = scene?.add?.graphics?.({ x, y: groundTopY }) ?? null;
    this.visual?.setDepth?.(14);

    this.beamVisual = scene?.add?.graphics?.() ?? null;
    this.beamVisual?.setDepth?.(48);

    this.nameLabel = scene?.add
      ?.text?.(x, groundTopY - this.bodyHeight - 16, this.name, {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#f9a8d4',
        stroke: '#090d16',
        strokeThickness: 4,
      })
      ?.setOrigin?.(0.5)
      ?.setDepth?.(34) ?? null;

    this.bubbleBg = scene?.add?.graphics?.() ?? null;
    this.bubbleBg?.setDepth?.(35);

    this.bubbleText = scene?.add
      ?.text?.(x, groundTopY - this.bodyHeight - 44, '', {
        fontFamily: TYPOGRAPHY.UI,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#0f172a',
      })
      ?.setOrigin?.(0.5)
      ?.setDepth?.(36)
      ?.setVisible?.(false) ?? null;

    this._redrawVisual();
  }

  isDead() {
    return false;
  }

  /** Totalmente invulnerável a ataques do jogador e golpes normais do Breno. */
  isInvulnerable() {
    return true;
  }

  onHit() {
    return false;
  }

  getCombatOrigin() {
    return {
      x: this.x,
      y: this.groundTopY - this.bodyHeight / 2,
    };
  }

  /** Área usada pelos golpes do Breno (Roubar 20 Reais e Bater no Chão) para detectar a Namorada. */
  getGrabBox() {
    return {
      x: this.x - this.grabWidth / 2,
      y: this.groundTopY - this.grabHeight,
      width: this.grabWidth,
      height: this.grabHeight,
    };
  }

  _rollCheerInterval() {
    const min = this.config.CHEER_INTERVAL_MIN_MS;
    const max = this.config.CHEER_INTERVAL_MAX_MS;
    return min + Math.round(this.rng() * (max - min));
  }

  showCheerBubble(forcedLine = null, durationMs = this.config.BUBBLE_DURATION_MS) {
    const lines = this.cheerLines;
    const line =
      forcedLine ??
      lines[Math.floor(this.rng() * lines.length) % lines.length];
    this.currentCheerText = line;
    this.cheerVisibleTimerMs = durationMs;
    this.nextCheerCooldownMs = this._rollCheerInterval();
    this._redrawBubble();
    return line;
  }

  /**
   * Reposiciona a Namorada em outro ponto aleatório da arena após cada queda/ciclo.
   */
  repositionRandomly(minX, maxX, rng = this.rng) {
    const safeMin = Math.min(minX, maxX);
    const safeMax = Math.max(minX, maxX);
    const span = safeMax - safeMin;
    if (span <= 10) {
      this.x = Math.round((safeMin + safeMax) / 2);
    } else {
      let candidate = safeMin + rng() * span;
      if (Math.abs(candidate - this.x) < span * 0.25) {
        candidate =
          this.x > (safeMin + safeMax) / 2
            ? safeMin + rng() * (span * 0.38)
            : safeMax - rng() * (span * 0.38);
      }
      this.x = Math.round(candidate);
    }
    this._syncPositions();
    return this.x;
  }

  /**
   * Etapa 1 (Cinematográfica): primeiro mostra a Namorada sendo machucada (tempo de respiro
   * para o jogador entender que Breno bateu/agarrou nela), e só depois ela fala indignada.
   */
  startExposedDialogue(targetX, targetY, { reason = 'steal_20_reais' } = {}) {
    this.lastExposedReason = reason;
    this.exposedTarget = { x: targetX, y: targetY };
    this.inExposedDialogue = true;
    this.sonicExplosionTimerMs = 0;

    const isSlam = reason === 'ground_slam';
    const callout = isSlam
      ? BRENO_CONFIG.EXPOSED.SLAM_TEXT
      : BRENO_CONFIG.EXPOSED.STEAL_TEXT;
    const dialogue = isSlam
      ? BRENO_CONFIG.EXPOSED.SLAM_DIALOGUE
      : BRENO_CONFIG.EXPOSED.STEAL_DIALOGUE;
    const color = isSlam ? '#f472b6' : '#4ade80';

    // Tempo inicial apenas machucada antes de abrir o balão de fala indignada
    this.hurtBeatTimerMs = BRENO_CONFIG.EXPOSED_HURT_BEAT_MS ?? 1000;
    this.pendingDialogueLine = dialogue;
    this.cheerVisibleTimerMs = 0;
    this.currentCheerText = '';
    this._redrawBubble();

    this._spawnFloatingText(
      this.x,
      this.groundTopY - this.bodyHeight - 32,
      callout,
      color
    );
    this._redrawVisual();
    this._redrawSonicExplosion();
    return dialogue;
  }

  /**
   * Etapa 2 (Cinematográfica): após terminar a fala, ela denuncia no Facebook
   * e dispara uma explosão sonora colossal diretamente na cara do Breno.
   */
  triggerSonicExplosionOnBreno(
    targetX = this.exposedTarget?.x ?? this.x,
    targetY = this.exposedTarget?.y ?? 190
  ) {
    this.inExposedDialogue = false;
    this.exposedTarget = { x: targetX, y: targetY };
    this.sonicExplosionTimerMs = this.sonicExplosionDurationMs;
    this.showCheerBubble(
      BRENO_CONFIG.EXPOSED.TEXT,
      this.sonicExplosionDurationMs + 600
    );
    this._redrawVisual();
    this._redrawSonicExplosion();
  }

  /** Compatibilidade para chamadas diretas. */
  triggerExposedReaction(targetX, targetY, { reason = 'steal_20_reais' } = {}) {
    return this.startExposedDialogue(targetX, targetY, { reason });
  }

  triggerStolenAndExposed(targetX, targetY) {
    return this.startExposedDialogue(targetX, targetY, {
      reason: 'steal_20_reais',
    });
  }

  _spawnFloatingText(x, y, message, color = '#4ade80') {
    if (!this.scene?.add?.text) return;
    const txt = this.scene.add
      .text(x, y, message, {
        fontFamily: TYPOGRAPHY.DISPLAY,
        fontSize: '20px',
        fontStyle: 'bold',
        color,
        stroke: '#090d16',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(64);

    if (this.scene.tweens?.add) {
      this.scene.tweens.add({
        targets: txt,
        y: txt.y - 48,
        alpha: 0,
        duration: 1150,
        onComplete: () => txt.destroy(),
      });
    } else {
      txt.destroy();
    }
  }

  _syncPositions() {
    this.visual?.setPosition?.(this.x, this.groundTopY);
    this.nameLabel?.setPosition?.(this.x, this.groundTopY - this.bodyHeight - 16);
    this._redrawBubble();
  }

  _redrawVisual() {
    if (!this.visual || this.destroyed) return;
    const g = this.visual;
    g.clear();

    const hurt = this.hurtBeatTimerMs > 0;
    const shakeX = hurt ? Math.sin(this.animTimeMs * 0.08) * 6 : 0;
    const bob = hurt ? 6 : Math.sin(this.animTimeMs * 0.007) * 2.5;
    const armWave = hurt ? -10 : Math.sin(this.animTimeMs * 0.013) * 6;
    const angry = this.inExposedDialogue && !hurt;
    const shouting = this.sonicExplosionTimerMs > 0;
    const ringPulse = 1 + Math.sin(this.animTimeMs * 0.006) * 0.1;

    // Aro no chão para destaque instantâneo na arena
    g.lineStyle(2, shouting ? 0x60a5fa : hurt || angry ? 0xef4444 : 0xf472b6, 0.65);
    g.strokeEllipse(shakeX, -1, 46 * ringPulse, 13 * ringPulse);
    g.fillStyle(0x020617, 0.4);
    g.fillEllipse(shakeX, 0, 36, 10);

    // Pernas
    g.lineStyle(3.5, 0xfdf2f8, 1);
    g.lineBetween(shakeX - 5, -18, shakeX - 7, -2);
    g.lineBetween(shakeX + 5, -18, shakeX + 7, -2);

    // Vestido
    g.fillStyle(shouting ? 0x2563eb : hurt ? 0xfca5a5 : angry ? 0xdc2626 : 0xec4899, 1);
    g.fillTriangle(shakeX, -40 + bob, shakeX - 13, -16 + bob, shakeX + 13, -16 + bob);
    g.lineStyle(2, 0x831843, 1);
    g.strokeTriangle(shakeX, -40 + bob, shakeX - 13, -16 + bob, shakeX + 13, -16 + bob);

    // Braços
    g.lineStyle(3.2, 0xfce7f3, 1);
    g.lineBetween(shakeX - 7, -34 + bob, shakeX - 17, -46 + bob - armWave);
    g.lineBetween(shakeX + 7, -34 + bob, shakeX + 17, -46 + bob + armWave);

    // Cabeça e cabelo longo
    g.fillStyle(0x4a044e, 1);
    g.fillCircle(shakeX, -48 + bob, 11);
    g.fillRect(shakeX - 10, -48 + bob, 20, 11);
    g.fillStyle(0xfde68a, 1);
    g.fillCircle(shakeX, -47 + bob, 8);

    // Olhos / boca (X quando machucada!)
    if (hurt) {
      g.lineStyle(1.8, 0x0f172a, 1);
      g.lineBetween(shakeX - 5, -50 + bob, shakeX - 1, -46 + bob);
      g.lineBetween(shakeX - 1, -50 + bob, shakeX - 5, -46 + bob);
      g.lineBetween(shakeX + 1, -50 + bob, shakeX + 5, -46 + bob);
      g.lineBetween(shakeX + 5, -50 + bob, shakeX + 1, -46 + bob);
    } else {
      g.fillStyle(0x0f172a, 1);
      g.fillCircle(shakeX - 3, -48 + bob, 1.3);
      g.fillCircle(shakeX + 3, -48 + bob, 1.3);
    }
    if (shouting || angry || hurt) {
      g.fillStyle(0xef4444, 1);
      g.fillCircle(shakeX, -43 + bob, 3.2);
    }

    // Celular brilhando azul Facebook quando denuncia
    if (shouting || angry) {
      g.fillStyle(0x1d4ed8, 1);
      g.fillRect(shakeX + 13, -54 + bob, 8, 13);
      g.fillStyle(0x93c5fd, 1);
      g.fillRect(shakeX + 14, -52 + bob, 6, 9);
    }
  }

  _redrawBubble() {
    if (!this.bubbleBg || !this.bubbleText || this.destroyed) return;
    this.bubbleBg.clear();
    if (this.cheerVisibleTimerMs <= 0 || !this.currentCheerText) {
      this.bubbleText.setVisible?.(false);
      return;
    }

    const bx = this.x;
    const by = this.groundTopY - this.bodyHeight - 48;
    const isExposed = this.currentCheerText === BRENO_CONFIG.EXPOSED.TEXT;
    const isAngryDialogue =
      this.inExposedDialogue ||
      this.currentCheerText === BRENO_CONFIG.EXPOSED.STEAL_DIALOGUE ||
      this.currentCheerText === BRENO_CONFIG.EXPOSED.SLAM_DIALOGUE;

    const padX = 12;
    const textW = Math.max(92, this.currentCheerText.length * 7.4 + padX * 2);
    const boxH = 28;
    const fillColor = isExposed
      ? 0x1d4ed8
      : isAngryDialogue
        ? 0x991b1b
        : 0xf8fafc;
    const strokeColor = isExposed
      ? 0x60a5fa
      : isAngryDialogue
        ? 0xfca5a5
        : 0xec4899;

    this.bubbleBg.fillStyle(fillColor, 0.96);
    this.bubbleBg.fillRoundedRect?.(
      bx - textW / 2,
      by - boxH / 2,
      textW,
      boxH,
      8
    );
    this.bubbleBg.lineStyle(2.5, strokeColor, 1);
    this.bubbleBg.strokeRoundedRect?.(
      bx - textW / 2,
      by - boxH / 2,
      textW,
      boxH,
      8
    );
    this.bubbleBg.fillStyle(fillColor, 0.96);
    this.bubbleBg.fillTriangle?.(
      bx - 5,
      by + boxH / 2,
      bx + 5,
      by + boxH / 2,
      bx,
      by + boxH / 2 + 7
    );

    this.bubbleText.setText?.(this.currentCheerText);
    this.bubbleText.setColor?.(
      isExposed || isAngryDialogue ? '#ffffff' : '#0f172a'
    );
    this.bubbleText.setPosition?.(bx, by);
    this.bubbleText.setVisible?.(true);
  }

  /**
   * Desenha uma explosão sonora colossal diretamente na cara/busto do Breno (sem linha de raio).
   */
  _redrawSonicExplosion() {
    if (!this.beamVisual || this.destroyed) return;
    this.beamVisual.clear();
    if (this.sonicExplosionTimerMs <= 0 || !this.exposedTarget) return;

    const progress =
      1 - this.sonicExplosionTimerMs / this.sonicExplosionDurationMs;
    const cx = this.exposedTarget.x;
    const cy = this.exposedTarget.y;
    const fade = Math.max(0, 1 - progress * 0.75);

    // Clarão central da explosão sonora direto no rosto do Breno
    const coreRadius = 60 + Math.sin(progress * Math.PI) * 110;
    this.beamVisual.fillStyle(0x1d4ed8, 0.35 * fade);
    this.beamVisual.fillCircle(cx, cy, coreRadius * 1.45);
    this.beamVisual.fillStyle(0x60a5fa, 0.55 * fade);
    this.beamVisual.fillCircle(cx, cy, coreRadius);
    this.beamVisual.fillStyle(0xffffff, 0.75 * fade);
    this.beamVisual.fillCircle(cx, cy, coreRadius * 0.48);

    // Múltiplas ondas de choque sonoras concêntricas se expandindo pelo busto inteiro
    for (let i = 0; i < 4; i += 1) {
      const waveT = (progress * 1.6 + i * 0.25) % 1;
      const r = 36 + waveT * 290;
      const alpha = (1 - waveT) * 0.95;
      this.beamVisual.lineStyle(9 * (1 - waveT * 0.5), 0x3b82f6, alpha);
      this.beamVisual.strokeCircle(cx, cy, r);
      this.beamVisual.lineStyle(4 * (1 - waveT * 0.5), 0xffffff, alpha);
      this.beamVisual.strokeCircle(cx, cy, r * 0.92);
    }
  }

  update(deltaMs = 16.67) {
    if (this.destroyed) return;
    this.animTimeMs += deltaMs;

    if (this.hurtBeatTimerMs > 0) {
      this.hurtBeatTimerMs = Math.max(0, this.hurtBeatTimerMs - deltaMs);
      if (this.hurtBeatTimerMs === 0 && this.pendingDialogueLine) {
        const line = this.pendingDialogueLine;
        this.pendingDialogueLine = null;
        this.showCheerBubble(
          line,
          (BRENO_CONFIG.EXPOSED_DIALOGUE_DURATION_MS ?? 2600)
        );
      }
    }

    if (this.sonicExplosionTimerMs > 0) {
      this.sonicExplosionTimerMs = Math.max(
        0,
        this.sonicExplosionTimerMs - deltaMs
      );
      this._redrawSonicExplosion();
    }

    if (this.cheerVisibleTimerMs > 0) {
      this.cheerVisibleTimerMs = Math.max(0, this.cheerVisibleTimerMs - deltaMs);
      if (this.cheerVisibleTimerMs === 0) {
        this.currentCheerText = '';
        this._redrawBubble();
      }
    } else if (!this.inExposedDialogue) {
      this.nextCheerCooldownMs -= deltaMs;
      if (this.nextCheerCooldownMs <= 0) {
        this.showCheerBubble();
      }
    }

    this._redrawVisual();
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.visual?.destroy?.();
    this.beamVisual?.destroy?.();
    this.nameLabel?.destroy?.();
    this.bubbleBg?.destroy?.();
    this.bubbleText?.destroy?.();
  }
}
