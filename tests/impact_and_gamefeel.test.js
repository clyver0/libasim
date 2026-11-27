import { describe, it, expect, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
  },
}));

import { CINEMATIC_CONFIG } from '../src/constants/expansion.js';
import { ENEMY_CONFIG } from '../src/constants/enemies.js';
import { HORIZONTAL_TRACK_CONFIG } from '../src/constants/platforms.js';
import { DRINKS, getDrinkById } from '../src/data/drinks.js';
import { ATTACK_TYPES, BASIC_ATTACKS, COMBOS } from '../src/data/attacks.js';
import { Enemy } from '../src/entities/Enemy.js';
import { Player, stepSquashStretch } from '../src/entities/Player.js';
import {
  MainScene,
  resolveHitstopDuration,
  computeDynamicLookahead,
} from '../src/scenes/MainScene.js';

function createMockScene({ grounded = true } = {}) {
  const events = {
    handlers: new Map(),
    on: vi.fn((name, fn) => events.handlers.set(name, fn)),
    off: vi.fn(),
    emit: vi.fn(),
  };
  const makeBody = () => ({
    x: 100,
    y: 200,
    width: 28,
    height: 48,
    halfWidth: 14,
    halfHeight: 24,
    velocity: { x: 0, y: 0 },
    blocked: { down: grounded, up: false, left: false, right: false },
    touching: { down: grounded, up: false, left: false, right: false },
    setVelocityX(vx) {
      this.velocity.x = vx;
    },
    setVelocityY(vy) {
      this.velocity.y = vy;
    },
    setGravityY: vi.fn(),
    setAllowGravity: vi.fn(),
    setCollideWorldBounds: vi.fn(),
    setSize(w, h) {
      this.width = w;
      this.height = h;
      this.halfWidth = w / 2;
      this.halfHeight = h / 2;
    },
  });

  const makeGraphics = () => ({
    x: 0,
    y: 0,
    scaleX: 1,
    scaleY: 1,
    setDepth() { return this; },
    setPosition(x, y) { this.x = x; this.y = y; return this; },
    setScale(sx, sy = sx) { this.scaleX = sx; this.scaleY = sy; return this; },
    setVisible() { return this; },
    setRotation() { return this; },
    clear() { return this; },
    fillStyle() { return this; },
    fillRect() { return this; },
    fillCircle() { return this; },
    fillEllipse() { return this; },
    fillTriangle() { return this; },
    lineStyle() { return this; },
    lineBetween() { return this; },
    fillRoundedRect() { return this; },
    strokeRoundedRect() { return this; },
    strokeCircle() { return this; },
    strokeEllipse() { return this; },
    beginPath() { return this; },
    moveTo() { return this; },
    lineTo() { return this; },
    strokePath() { return this; },
    destroy: vi.fn(),
  });

  const scene = {
    events,
    add: {
      rectangle: () => ({
        x: 100,
        y: 200,
        width: 28,
        height: 48,
        body: makeBody(),
        setDepth() { return this; },
        setSize(w, h) { this.width = w; this.height = h; return this; },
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
      world: { resume: vi.fn(), pause: vi.fn() },
    },
    textures: { exists: () => false },
    tweens: { add: vi.fn() },
  };
  return scene;
}

describe('Etapa 5 — Hitstop escalonado, buffer, launcher, juggle e atrito', () => {
  it('escala hitstop por categoria de golpe (LIGHT < HEAVY < SPECIAL < COMBO)', () => {
    const light = resolveHitstopDuration({ attack: BASIC_ATTACKS[ATTACK_TYPES.LIGHT] });
    const heavy = resolveHitstopDuration({ attack: BASIC_ATTACKS[ATTACK_TYPES.HEAVY] });
    const special = resolveHitstopDuration({ attack: BASIC_ATTACKS[ATTACK_TYPES.SPECIAL] });
    const combo = resolveHitstopDuration({ attack: COMBOS[0] });

    expect(light).toBe(CINEMATIC_CONFIG.HITSTOP_BY_CATEGORY.LIGHT);
    expect(heavy).toBe(CINEMATIC_CONFIG.HITSTOP_BY_CATEGORY.HEAVY);
    expect(special).toBe(CINEMATIC_CONFIG.HITSTOP_BY_CATEGORY.SPECIAL);
    expect(combo).toBe(CINEMATIC_CONFIG.HITSTOP_BY_CATEGORY.COMBO);
    expect(light).toBeLessThan(heavy);
    expect(heavy).toBeLessThan(special);
    expect(special).toBeLessThan(combo);
  });

  it('enfileira inputs durante hitstop sem perdê-los ao encerrar a pausa', () => {
    const fakeScene = {
      secretModeModalOpen: false,
      hitstopTimerMs: 40,
      shopSystem: { isOpen: () => false },
      physics: { world: { resume: vi.fn() } },
      _hitstopBufferedIntent: { jump: false, dash: false, down: false, attackType: null },
      inputController: {
        readMovementIntent: () => ({ jumpJustPressed: true, jump: true, dash: true, down: false }),
        readCombatIntent: () => ({ attackType: ATTACK_TYPES.HEAVY }),
      },
    };

    MainScene.prototype.update.call(fakeScene, 1000, 20);
    expect(fakeScene.hitstopTimerMs).toBe(20);
    expect(fakeScene._hitstopBufferedIntent).toEqual({
      jump: true,
      dash: true,
      down: false,
      attackType: ATTACK_TYPES.HEAVY,
    });

    MainScene.prototype.update.call(fakeScene, 1020, 25);
    expect(fakeScene.hitstopTimerMs).toBe(0);
    expect(fakeScene.physics.world.resume).toHaveBeenCalledTimes(1);
  });

  it('aplica launcher, hitstun por golpe, air juggle e atrito no estado HURT do Enemy', () => {
    const scene = createMockScene({ grounded: true });
    const enemy = new Enemy(scene, 200, 300, {
      id: 'grunt',
      name: 'Grunt',
      baseStats: { maxHp: 100, strength: 8, speed: 120 },
      bodyWidth: 28,
      bodyHeight: 46,
      attack: { damage: 8, windupMs: 220, activeMs: 120, recoveryMs: 300, hitbox: { width: 30, height: 24, offsetX: 18, offsetY: 0 } },
    });

    const heavy = BASIC_ATTACKS[ATTACK_TYPES.HEAVY];
    enemy.onHit({ damage: 18, knockback: 32, direction: 1, attack: heavy });

    expect(enemy.hurtTimerMs).toBe(heavy.hitstunMs);
    expect(enemy.body.velocity.y).toBe(heavy.knockbackY);
    expect(enemy.hitShakeTimerMs).toBe(ENEMY_CONFIG.HIT_SHAKE_DURATION_MS);

    const vxInitial = enemy.body.velocity.x;
    enemy.update(50, null, null);
    expect(Math.abs(enemy.body.velocity.x)).toBeLessThan(Math.abs(vxInitial));

    // Inimigo no ar recebendo golpe leve (knockbackY = 0) recebe lift de air juggle
    enemy.body.blocked.down = false;
    enemy.body.touching.down = false;
    enemy.body.setVelocityY(140);
    enemy.onHit({ damage: 10, knockback: 18, direction: 1, attack: BASIC_ATTACKS[ATTACK_TYPES.LIGHT] });
    expect(enemy.body.velocity.y).toBe(ENEMY_CONFIG.AIR_JUGGLE_LIFT_VY);
  });
});

describe('Etapa 6 — Squash & Stretch, Poeira e Lookahead Dinâmico', () => {
  it('converge squash & stretch exponencialmente para (1, 1)', () => {
    let state = { scaleX: 1.32, scaleY: 0.74 };
    for (let i = 0; i < 30; i += 1) {
      state = stepSquashStretch(state.scaleX, state.scaleY, 16.67);
    }
    expect(state.scaleX).toBeCloseTo(1, 2);
    expect(state.scaleY).toBeCloseTo(1, 2);
  });

  it('aplica squash/stretch no Player sem alterar hitbox física e emite poeira', () => {
    const scene = createMockScene({ grounded: true });
    const player = new Player(scene, 100, 200, {
      id: 'leo',
      name: 'Leo',
      color: 0x38bdf8,
      baseStats: { maxHp: 100, strength: 10, defense: 5, speed: 10 },
    });

    const initialW = player.body.width;
    const initialH = player.body.height;

    player.jump();
    expect(player.squashScaleX).toBeLessThan(1);
    expect(player.squashScaleY).toBeGreaterThan(1);
    expect(player.body.width).toBe(initialW);
    expect(player.body.height).toBe(initialH);
    expect(scene.events.emit).toHaveBeenCalledWith(
      'player:dust',
      expect.objectContaining({ type: 'takeoff' })
    );

    // Simula aterrissagem
    player._wasGrounded = false;
    player.update({ horizontal: 0, jump: false, down: false, dash: false }, 16.67);
    expect(scene.events.emit).toHaveBeenCalledWith(
      'player:dust',
      expect.objectContaining({ type: 'land' })
    );
  });

  it('calcula lookahead dinâmico suavizado e limitado por CAMERA_LOOKAHEAD_MAX_X', () => {
    const nextRight = computeDynamicLookahead(0, 1, 350, 16.67);
    expect(nextRight).toBeGreaterThan(0);
    expect(nextRight).toBeLessThanOrEqual(HORIZONTAL_TRACK_CONFIG.CAMERA_LOOKAHEAD_MAX_X);

    let lookahead = 0;
    for (let i = 0; i < 80; i += 1) {
      lookahead = computeDynamicLookahead(lookahead, 1, 1000, 16.67);
    }
    expect(lookahead).toBeCloseTo(HORIZONTAL_TRACK_CONFIG.CAMERA_LOOKAHEAD_MAX_X, 1);

    const turningLeft = computeDynamicLookahead(lookahead, -1, -300, 16.67);
    expect(turningLeft).toBeLessThan(lookahead);
  });
});

describe('Catálogo de Bebidas — Caseirinha da Casa', () => {
  it('remove Chevette, usa images.jpg na Caseirinha da Casa e mantém curva estritamente decrescente de raridade', () => {
    expect(getDrinkById('chevette')).toBeNull();
    const caseirinha = getDrinkById('caseirinha_da_casa');
    expect(caseirinha).not.toBeNull();
    expect(caseirinha.spriteFile).toBe('images.jpg');
    expect(caseirinha.isSpecial).toBe(true);
    expect(caseirinha.rarityRank).toBe(DRINKS.length);

    for (let i = 1; i < DRINKS.length; i += 1) {
      expect(DRINKS[i].rarityRank).toBe(DRINKS[i - 1].rarityRank + 1);
      expect(DRINKS[i].rarityWeight).toBeLessThan(DRINKS[i - 1].rarityWeight);
    }
  });
});
