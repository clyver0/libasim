import { describe, it, expect, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
  },
}));

import { CINEMATIC_CONFIG } from '../src/constants/expansion.js';
import { ENEMY_CONFIG } from '../src/constants/enemies.js';
import { ATTACK_TYPES, BASIC_ATTACKS, COMBOS } from '../src/data/attacks.js';
import { SOUND_KEYS } from '../src/audio/SoundBank.js';
import { Enemy } from '../src/entities/Enemy.js';
import {
  MainScene,
  resolveComboImpactStep,
  resolveComboImpactProfile,
  stepCameraImpactState,
} from '../src/scenes/MainScene.js';

function createEnemyMockScene({ grounded = false } = {}) {
  const body = {
    x: 200,
    y: 260,
    width: 28,
    height: 46,
    halfWidth: 14,
    halfHeight: 23,
    velocity: { x: 0, y: 0 },
    blocked: { down: grounded, up: false, left: false, right: false },
    touching: { down: grounded, up: false, left: false, right: false },
    setVelocityX(vx) {
      this.velocity.x = vx;
    },
    setVelocityY(vy) {
      this.velocity.y = vy;
    },
    setCollideWorldBounds: vi.fn(),
    setSize(w, h) {
      this.width = w;
      this.height = h;
      this.halfWidth = w / 2;
      this.halfHeight = h / 2;
    },
  };

  const makeGraphics = () => ({
    x: 0,
    y: 0,
    alpha: 1,
    rotation: 0,
    visible: true,
    setDepth() { return this; },
    setPosition(x, y) { this.x = x; this.y = y; return this; },
    setRotation(r) { this.rotation = r; return this; },
    setAlpha(a) { this.alpha = a; return this; },
    setVisible(v) { this.visible = v; return this; },
    clear() { return this; },
    fillStyle() { return this; },
    fillRect() { return this; },
    fillRoundedRect() { return this; },
    strokeRoundedRect() { return this; },
    fillCircle() { return this; },
    fillEllipse() { return this; },
    fillTriangle() { return this; },
    lineStyle() { return this; },
    lineBetween() { return this; },
    strokeCircle() { return this; },
    strokeEllipse() { return this; },
    beginPath() { return this; },
    moveTo() { return this; },
    lineTo() { return this; },
    strokePath() { return this; },
    destroy: vi.fn(),
  });

  return {
    events: { on: vi.fn(), off: vi.fn(), emit: vi.fn() },
    add: {
      rectangle: () => ({
        x: 200,
        y: 260,
        width: 28,
        height: 46,
        body,
        setDepth() { return this; },
        destroy: vi.fn(),
      }),
      graphics: makeGraphics,
      text: () => ({
        setOrigin() { return this; },
        setDepth() { return this; },
        destroy: vi.fn(),
      }),
    },
    physics: {
      add: { existing: (obj) => obj },
    },
    tweens: { add: vi.fn() },
  };
}

describe('Feedback cinematográfico de impacto em combos (Zoom, Shake, Rotação e Áudio)', () => {
  it('escala zoom, rotação, shake e peso do som progressivamente (1º -> 2º -> Combo Final)', () => {
    const step1 = resolveComboImpactStep({ attack: BASIC_ATTACKS[ATTACK_TYPES.LIGHT] }, 1);
    const step2 = resolveComboImpactStep({ attack: BASIC_ATTACKS[ATTACK_TYPES.LIGHT] }, 2);
    const step3 = resolveComboImpactStep({ attack: COMBOS[0] }, 0);

    expect(step1).toBe(1);
    expect(step2).toBe(2);
    expect(step3).toBe(3);

    const p1 = resolveComboImpactProfile(step1, CINEMATIC_CONFIG.COMBO_IMPACT, {
      attack: BASIC_ATTACKS[ATTACK_TYPES.LIGHT],
    });
    const p2 = resolveComboImpactProfile(step2, CINEMATIC_CONFIG.COMBO_IMPACT, {
      attack: BASIC_ATTACKS[ATTACK_TYPES.LIGHT],
    });
    const p3 = resolveComboImpactProfile(step3, CINEMATIC_CONFIG.COMBO_IMPACT, {
      attack: COMBOS[0],
    });

    expect(p1.zoom).toBe(CINEMATIC_CONFIG.COMBO_IMPACT.ZOOM_BY_STEP[1]);
    expect(p2.zoom).toBe(CINEMATIC_CONFIG.COMBO_IMPACT.ZOOM_BY_STEP[2]);
    expect(p3.zoom).toBe(CINEMATIC_CONFIG.COMBO_IMPACT.ZOOM_BY_STEP[3]);
    expect(p1.zoom).toBeLessThan(p2.zoom);
    expect(p2.zoom).toBeLessThan(p3.zoom);
    expect(p3.zoom).toBeLessThanOrEqual(1.3);

    expect(p1.rotationRad).toBeLessThan(p2.rotationRad);
    expect(p2.rotationRad).toBeLessThan(p3.rotationRad);
    expect(p1.shakeIntensity).toBeLessThan(p2.shakeIntensity);
    expect(p2.shakeIntensity).toBeLessThan(p3.shakeIntensity);

    expect(p1.soundKey).toBe(SOUND_KEYS.ATTACK_LIGHT);
    expect(p2.soundKey).toBe(SOUND_KEYS.ATTACK_HEAVY);
    expect(p3.soundKey).toBe(SOUND_KEYS.COMBO_HIT);
  });

  it('interpola zoom para o alvo e retorna suavemente para 1.0x e rotação 0 após o timeout', () => {
    let state = {
      currentZoom: 1.0,
      targetZoom: CINEMATIC_CONFIG.COMBO_IMPACT.ZOOM_BY_STEP[3],
      currentRotation: 0,
      targetRotation: CINEMATIC_CONFIG.COMBO_IMPACT.ROTATION_RAD_BY_STEP[3],
      holdTimerMs: 120,
      lastStep: 3,
    };

    // Durante o hold: aproxima do zoom alvo e aplica rotação leve
    for (let i = 0; i < 6; i += 1) {
      state = stepCameraImpactState(state, 16.67);
    }
    expect(state.currentZoom).toBeGreaterThan(1.12);
    expect(Math.abs(state.currentRotation)).toBeGreaterThan(0.01);

    // Após expirar o hold: retorna suavemente para 1.0x e rotação 0
    for (let i = 0; i < 60; i += 1) {
      state = stepCameraImpactState(state, 16.67);
    }
    expect(state.currentZoom).toBe(1.0);
    expect(state.currentRotation).toBe(0);
  });
});

describe('Sequência de derrota (KO) do Enemy — arremesso, queda no solo e fade-out', () => {
  it('lança o inimigo ao zerar HP, mantém caído no solo e faz fade-out antes da limpeza', () => {
    const scene = createEnemyMockScene({ grounded: false });
    const onDefeated = vi.fn();
    const enemy = new Enemy(
      scene,
      200,
      260,
      {
        id: 'grunt',
        name: 'Grunt',
        baseStats: { maxHp: 20, strength: 8, speed: 120 },
        bodyWidth: 28,
        bodyHeight: 46,
        attack: {
          damage: 8,
          windupMs: 220,
          activeMs: 120,
          recoveryMs: 300,
          hitbox: { width: 30, height: 24, offsetX: 18, offsetY: 0 },
        },
      },
      { onDefeated }
    );

    enemy.onHit({
      damage: 50,
      knockback: 42,
      direction: 1,
      attack: COMBOS[0],
    });

    expect(enemy.isDead()).toBe(true);
    expect(onDefeated).toHaveBeenCalledTimes(1);
    expect(enemy.koPhase).toBe('airborne');
    expect(enemy.isReadyForCleanup()).toBe(false);
    expect(enemy.body.velocity.x).toBeGreaterThanOrEqual(ENEMY_CONFIG.KO.LAUNCH_VX_MIN);
    expect(enemy.body.velocity.y).toBeLessThan(0);
    expect(enemy.hpBar.visible).toBe(false);

    // No ar: gira em direção ao solo
    enemy.update(80, null, null);
    expect(enemy.koPhase).toBe('airborne');
    expect(enemy.visual.rotation).toBeGreaterThan(0);

    // Atinge o chão: entra em grounded, deita (PI / 2) e desce o sprite até encostar no solo
    enemy.body.blocked.down = true;
    enemy.body.touching.down = true;
    enemy.body.setVelocityY(0);
    enemy.update(16, null, null);
    enemy.syncVisualToBody();
    expect(enemy.koPhase).toBe('grounded');
    expect(enemy.visual.rotation).toBeCloseTo(Math.PI / 2, 3);
    expect(enemy.visual.y).toBeGreaterThan(enemy.body.y + enemy.body.halfHeight);

    // Permanece no solo desacelerando até iniciar fade-out
    const vxBefore = Math.abs(enemy.body.velocity.x);
    enemy.update(100, null, null);
    expect(Math.abs(enemy.body.velocity.x)).toBeLessThan(vxBefore);
    expect(enemy.koPhase).toBe('grounded');

    // Avança além de GROUND_STAY_MS -> inicia fading
    enemy.update(ENEMY_CONFIG.KO.GROUND_STAY_MS, null, null);
    expect(enemy.koPhase).toBe('fading');

    // Meio do fade-out: alpha intermediário
    enemy.update(ENEMY_CONFIG.KO.FADE_OUT_MS / 2, null, null);
    expect(enemy.koAlpha).toBeGreaterThan(0);
    expect(enemy.koAlpha).toBeLessThan(1);
    expect(enemy.isReadyForCleanup()).toBe(false);

    // Final do fade-out: alpha 0 e pronto para limpeza
    enemy.update(ENEMY_CONFIG.KO.FADE_OUT_MS, null, null);
    expect(enemy.koAlpha).toBe(0);
    expect(enemy.koPhase).toBe('done');
    expect(enemy.isReadyForCleanup()).toBe(true);
  });

  it('_pruneDeadEnemies mantém inimigo em KO até isReadyForCleanup() retornar true', () => {
    const enemy = {
      id: 'e1',
      destroyed: false,
      collider: {},
      isDead: () => true,
      isReadyForCleanup: vi.fn(() => false),
      destroy: vi.fn(),
    };
    const fakeScene = {
      enemies: [enemy],
      enemyGroup: { remove: vi.fn() },
      spawnSystem: { unregisterActiveEnemy: vi.fn() },
    };

    MainScene.prototype._pruneDeadEnemies.call(fakeScene);
    expect(fakeScene.enemies).toHaveLength(1);
    expect(enemy.destroy).not.toHaveBeenCalled();

    enemy.isReadyForCleanup.mockReturnValue(true);
    MainScene.prototype._pruneDeadEnemies.call(fakeScene);
    expect(fakeScene.enemies).toHaveLength(0);
    expect(enemy.destroy).toHaveBeenCalledTimes(1);
  });
});
