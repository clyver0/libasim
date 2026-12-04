import { describe, expect, it, vi } from 'vitest';
import { SpecialMeterHud } from '../src/ui/SpecialMeterHud.js';
import { CharacterGlassCard } from '../src/ui/hud/CharacterGlassCard.js';
import { InputController } from '../src/systems/InputController.js';

vi.mock('phaser', () => ({
  default: {
    Input: {
      Keyboard: {
        KeyCodes: {
          LEFT: 37,
          RIGHT: 39,
          UP: 38,
          DOWN: 40,
          A: 65,
          D: 68,
          W: 87,
          S: 83,
          SPACE: 32,
          SHIFT: 16,
          F: 70,
          Z: 90,
          X: 88,
          C: 67,
          J: 74,
          K: 75,
          L: 76,
          E: 69,
          Q: 81,
          TAB: 9,
          G: 71,
          M: 77,
          P: 80,
          N: 78,
          ENTER: 13,
          ZERO: 48,
          NUMPAD_ZERO: 96,
          OPEN_BRACKET: 219,
          CLOSE_BRACKET: 221,
        },
        JustDown: (key) => {
          if (!key?._justDown) return false;
          key._justDown = false;
          return true;
        },
      },
    },
  },
}));

function createMockText(x, y, text, style = {}) {
  return {
    x,
    y,
    text,
    style,
    color: style.color ?? '#ffffff',
    alpha: 1,
    setOrigin() {
      return this;
    },
    setDepth() {
      return this;
    },
    setScrollFactor() {
      return this;
    },
    setColor(c) {
      this.color = c;
      return this;
    },
    setPosition(nx, ny) {
      this.x = nx;
      this.y = ny;
      return this;
    },
    setAlpha(a) {
      this.alpha = a;
      return this;
    },
    setText(t) {
      this.text = t;
      return this;
    },
    setVisible() {
      return this;
    },
    destroy() {},
  };
}

function createMockHudScene() {
  const fillCircle = vi.fn();
  const strokeCircle = vi.fn();
  const graphics = {
    clear: vi.fn(),
    fillStyle: vi.fn(),
    fillRoundedRect: vi.fn(),
    lineStyle: vi.fn(),
    lineBetween: vi.fn(),
    strokeRoundedRect: vi.fn(),
    fillCircle,
    strokeCircle,
    setDepth() {
      return this;
    },
    setScrollFactor() {
      return this;
    },
    setVisible() {
      return this;
    },
    destroy() {},
  };

  return {
    fillCircle,
    strokeCircle,
    add: {
      graphics: () => graphics,
      text: (x, y, text, style) => createMockText(x, y, text, style),
      rectangle: () => ({
        width: 0,
        setOrigin() {
          return this;
        },
        setDepth() {
          return this;
        },
        setScrollFactor() {
          return this;
        },
        setInteractive() {
          return this;
        },
        setFillStyle() {
          return this;
        },
        setVisible() {
          return this;
        },
        destroy() {},
      }),
    },
  };
}

describe('Issue #6 — SpecialMeterHud, CharacterGlassCard e atalhos Shift', () => {
  it('removes Super UI from CharacterGlassCard and compacts panel height', () => {
    const scene = createMockHudScene();
    const card = new CharacterGlassCard(scene, {
      characterName: 'Piri',
      hp: 100,
      maxHp: 100,
      strength: 12,
      drinkResistance: 8,
      moveSpeed: 220,
    });

    expect(card.panelH).toBe(96);
    expect(card.abilityBoxGfx).toBeUndefined();
    expect(card.abilityTitle).toBeUndefined();
    expect(card.abilityStatus).toBeUndefined();
    expect(card.updateAbility).toBeUndefined();
  });

  it('renders SpecialMeterHud without circles, with special names, Shift shortcuts and yellow Star Super', () => {
    const scene = createMockHudScene();
    const hud = new SpecialMeterHud(scene, {
      specials: [
        { id: 'sp1', name: 'Marmita', shortLabel: 'M' },
        { id: 'sp2', name: 'Cutelo', shortLabel: 'C' },
        { id: 'sp3', name: 'Fúria', shortLabel: 'F' },
      ],
      superDef: { id: 'sup1', name: 'Gigante da USP' },
    });

    expect(hud.nodeItems).toHaveLength(4);
    expect(hud.nodeItems.map((n) => n.name)).toEqual([
      'Marmita',
      'Cutelo',
      'Fúria',
      'Gigante da USP',
    ]);
    expect(hud.nodeItems.map((n) => n.hint)).toEqual([
      'Shift+Z',
      'Shift+X',
      'Shift+C',
      'Shift+Espaço',
    ]);

    const superNode = hud.nodeItems[3];
    expect(superNode.iconName).toBe('Star');
    expect(superNode.iconSize).toBeGreaterThan(hud.nodeItems[0].iconSize);

    // Nenhum círculo deve ser desenhado ao redor dos ícones
    expect(scene.fillCircle).not.toHaveBeenCalled();
    expect(scene.strokeCircle).not.toHaveBeenCalled();

    // Quando Super está pronto, nome/atalho ficam amarelos (#facc15)
    hud.update({
      value: 6,
      max: 6,
      slotReady: { 1: true, 2: true, 3: true, super: true },
    });
    expect(superNode.nameText.color).toBe('#facc15');
    expect(superNode.hintText.color).toBe('#facc15');
    expect(hud.nodeItems[0].nameText.color).toBe('#b8ff2c');
  });

  it('suppresses Space jump when Shift+Space triggers Super', () => {
    const keyMap = new Map();
    const scene = {
      input: {
        keyboard: {
          addKey: (code) => {
            const k = { code, isDown: false, _justDown: false };
            keyMap.set(code, k);
            return k;
          },
        },
      },
    };
    const input = new InputController(scene);
    const SHIFT = keyMap.get(16);
    const SPACE = keyMap.get(32);

    SHIFT.isDown = true;
    SPACE.isDown = true;
    SPACE._justDown = true;

    const move = input.readMovementIntent();
    expect(move.jump).toBe(false);
    expect(move.jumpJustPressed).toBe(false);
  });

  it('scales ready icon tween relative to HiDPI displaySize instead of raw 1.0 texture scale', () => {
    const tweenCalls = [];
    const scene = createMockHudScene();
    scene.textures = {
      exists: () => true,
      addCanvas: vi.fn(),
    };
    scene.tweens = {
      killTweensOf: vi.fn(),
      add: (cfg) => tweenCalls.push(cfg),
    };
    scene.add.image = (x, y, key) => ({
      x,
      y,
      width: 52,
      scaleX: 0.5,
      scaleY: 0.5,
      texture: { key },
      setDisplaySize(w) {
        this.scaleX = w / this.width;
        this.scaleY = w / this.width;
        return this;
      },
      setOrigin() {
        return this;
      },
      setDepth() {
        return this;
      },
      setScrollFactor() {
        return this;
      },
      setTexture(nextKey) {
        this.texture = { key: nextKey };
        return this;
      },
      setPosition(nx, ny) {
        this.x = nx;
        this.y = ny;
        return this;
      },
      setAlpha() {
        return this;
      },
      setVisible() {
        return this;
      },
      destroy() {},
    });

    const hud = new SpecialMeterHud(scene, {
      specials: [
        { id: 'sp1', name: 'Marmita' },
        { id: 'sp2', name: 'Cutelo' },
        { id: 'sp3', name: 'Fúria' },
      ],
      superDef: { id: 'sup1', name: 'Gigante' },
    });

    hud.update({
      value: 6,
      max: 6,
      slotReady: { 1: true, 2: true, 3: true, super: true },
    });

    expect(tweenCalls).toHaveLength(4);
    const superTween = tweenCalls[3];
    expect(superTween.scale.to).toBeCloseTo(0.5, 4);
    expect(superTween.scale.from).toBeCloseTo(0.625, 4);
  });
});
