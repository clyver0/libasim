import { describe, expect, it, vi } from 'vitest';
import { PHYSICS } from '../src/constants/physics.js';
import { getCharacterById } from '../src/data/characters.js';
import { getSpecialForSlot } from '../src/data/specials.js';
import { Player } from '../src/entities/Player.js';
import { CharacterSpecialRuntime } from '../src/systems/CharacterSpecialRuntime.js';
import {
  SPECIAL_METER_CONFIG,
  SpecialMeterSystem,
} from '../src/systems/SpecialMeterSystem.js';
import { SummonManager } from '../src/systems/SummonManager.js';

function createMockBody(x = 0, y = 0, w = 28, h = 56) {
  return {
    x: x - w / 2,
    y: y - h / 2,
    width: w,
    height: h,
    halfWidth: w / 2,
    halfHeight: h / 2,
    velocity: { x: 0, y: 0 },
    blocked: { down: true, left: false, right: false },
    touching: { down: true },
    setVelocityX(vx) {
      this.velocity.x = vx;
    },
    setVelocityY(vy) {
      this.velocity.y = vy;
    },
    setSize(nw, nh) {
      this.width = nw;
      this.height = nh;
      this.halfWidth = nw / 2;
      this.halfHeight = nh / 2;
    },
    setCollideWorldBounds() {},
    setAllowGravity() {},
    setDragX() {},
    setMaxVelocity() {},
  };
}

function createMockGraphics() {
  return {
    clear: vi.fn(),
    fillStyle: vi.fn(),
    fillRect: vi.fn(),
    fillRoundedRect: vi.fn(),
    fillCircle: vi.fn(),
    fillEllipse: vi.fn(),
    fillTriangle: vi.fn(),
    lineStyle: vi.fn(),
    lineBetween: vi.fn(),
    strokeCircle: vi.fn(),
    strokeRect: vi.fn(),
    strokeRoundedRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    fillPath: vi.fn(),
    strokePath: vi.fn(),
    setPosition: vi.fn(),
    setScale: vi.fn(),
    setDepth: vi.fn(),
    setVisible: vi.fn(),
    setAlpha: vi.fn(),
    destroy: vi.fn(),
  };
}

function createMockScene() {
  return {
    events: { on: vi.fn(), off: vi.fn() },
    textures: { exists: () => false },
    anims: { exists: () => false },
    add: {
      rectangle: (x, y, w, h) => ({
        x,
        y,
        body: createMockBody(x, y, w, h),
        setPosition: vi.fn(),
        destroy: vi.fn(),
      }),
      graphics: () => createMockGraphics(),
      text: () => ({
        setOrigin: vi.fn().mockReturnThis(),
        setDepth: vi.fn().mockReturnThis(),
        setPosition: vi.fn(),
        setVisible: vi.fn(),
        destroy: vi.fn(),
      }),
    },
    physics: {
      add: {
        existing: vi.fn(),
        collider: vi.fn(),
      },
    },
  };
}

describe('Issue #7 — Rebalanceamento dos clones (Piri e Paque) e Especial 2 (Chamar Cipaquers)', () => {
  it('names clones Piri and Paque with distinct green tones and 2x slower movement/attack speed', () => {
    const scene = createMockScene();
    const piri = new Player(scene, 400, 300, getCharacterById('piri'), PHYSICS);
    const meter = new SpecialMeterSystem();
    const summonManager = new SummonManager({ scene });
    const runtime = new CharacterSpecialRuntime({
      scene,
      player: piri,
      meter,
      summonManager,
    });

    meter.fill(6);
    expect(runtime.tryActivateSlot(1)).toBe(true);
    const [clone1, clone2] = summonManager.getActiveSummons();

    expect(clone1.name).toBe('Piri');
    expect(clone2.name).toBe('Paque');
    expect(clone1.color).toBe(0x10b981);
    expect(clone2.color).toBe(0x6ee7b7);
    expect(clone1.tintColor).toBe(0xa7f3d0);
    expect(clone2.tintColor).toBe(0xd1fae5);

    const expectedMoveSpeed = Math.max(
      70,
      Math.round(
        (PHYSICS.PLAYER_MOVE_SPEED *
          (piri.state.gameplayModifiers.moveSpeedMultiplier ?? 1) *
          Math.max(0.9, Math.min(1.4, 0.9 + 0.5 * 0.28))) /
          2
      )
    );
    const expectedAttackSpeed = Math.max(
      0.425,
      ((piri.state.gameplayModifiers.attackSpeedMultiplier ?? 1) *
        Math.min(1.4, 0.9 + 0.5 * 0.18)) /
        2
    );
    expect(clone1.moveSpeed).toBe(expectedMoveSpeed);
    expect(clone1.attackSpeedMultiplier).toBeCloseTo(expectedAttackSpeed, 4);
  });

  it('grants exactly 50% of player special meter gain on summon hits (basic and combo)', () => {
    const meter = new SpecialMeterSystem();
    meter.addHit({ fromSummon: true, isCombo: false });
    expect(meter.value).toBeCloseTo(SPECIAL_METER_CONFIG.HIT_GAIN_BASIC * 0.5, 5);

    meter.reset();
    meter.addHit({ fromSummon: true, isCombo: true });
    expect(meter.value).toBeCloseTo(SPECIAL_METER_CONFIG.HIT_GAIN_COMBO * 0.5, 5);
  });

  it('uses "Chamar Cipaquers" for Piri Special 2 and rotates Mary -> Roger -> Kiki -> Tonegi -> Mary', () => {
    const spec = getSpecialForSlot('piri', 2);
    expect(spec.id).toBe('chamar_cipaquers');
    expect(spec.name).toBe('Chamar Cipaquers');
    expect(spec.roster).toEqual(['mary', 'roger', 'kiki', 'tonegi']);

    const scene = createMockScene();
    const piri = new Player(scene, 400, 300, getCharacterById('piri'), PHYSICS);
    const meter = new SpecialMeterSystem();
    const summonManager = new SummonManager({ scene, maxActive: 10 });
    const runtime = new CharacterSpecialRuntime({
      scene,
      player: piri,
      meter,
      summonManager,
    });

    const expectedOrder = ['Mary', 'Roger', 'Kiki', 'Tonegi', 'Mary'];
    const expectedKinds = ['mary', 'roger', 'kiki', 'tonegi', 'mary'];

    expectedOrder.forEach((expectedName, idx) => {
      meter.fill(6);
      expect(runtime.tryActivateSlot(2)).toBe(true);
      const summoned = summonManager.getActiveSummons()[idx];
      expect(summoned.name).toBe(expectedName);
      expect(summoned.kind).toBe(expectedKinds[idx]);
      expect(summoned.maxHp).toBe(piri.state.effectiveStats.maxHp);
      expect(summoned.combatMode).toBe('mixed_combos');
    });
  });
});
