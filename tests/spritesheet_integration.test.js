import { describe, expect, it, vi } from 'vitest';
import { PHYSICS } from '../src/constants/physics.js';
import {
  CHARACTERS,
  EXTRA_SPRITESHEETS,
  EXTRA_SPRITESHEET_LIST,
  getCharacterById,
} from '../src/data/characters.js';
import { Player } from '../src/entities/Player.js';
import {
  STANDARD_ANIM_NAMES,
  getSpritesheetAnimKey,
  preloadSpritesheets,
  registerSpritesheetAnimations,
  resolveFighterAnimName,
} from '../src/systems/SpriteAnimationSystem.js';

function createGraphicsMock() {
  return {
    clear: vi.fn(),
    lineStyle: vi.fn(),
    fillStyle: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    lineBetween: vi.fn(),
    arc: vi.fn(),
    strokePath: vi.fn(),
    strokeCircle: vi.fn(),
    fillCircle: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fillEllipse: vi.fn(),
    strokeEllipse: vi.fn(),
    fillTriangle: vi.fn(),
    setPosition: vi.fn(),
    setScale: vi.fn(),
    setDepth: vi.fn().mockReturnThis(),
    setVisible: vi.fn().mockReturnThis(),
    setAngle: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
    scale: 1,
    scaleY: 1,
  };
}

function createSpriteMockScene({ loadedKeys = ['sprite_acougue'] } = {}) {
  const loadedSet = new Set(loadedKeys);
  const createdAnims = new Map();

  const spriteFactory = vi.fn((x, y, key, frame) => {
    const sprite = {
      x,
      y,
      key,
      frame,
      scaleX: 1,
      scaleY: 1,
      flipX: false,
      visible: true,
      originX: 0.5,
      originY: 0.5,
      depth: 0,
      tintFill: null,
      setPosition: vi.fn(function (nx, ny) {
        this.x = nx;
        this.y = ny;
        return this;
      }),
      setScale: vi.fn(function (sx, sy = sx) {
        this.scaleX = sx;
        this.scaleY = sy;
        return this;
      }),
      setOrigin: vi.fn(function (ox, oy = ox) {
        this.originX = ox;
        this.originY = oy;
        return this;
      }),
      setDepth: vi.fn(function (d) {
        this.depth = d;
        return this;
      }),
      setVisible: vi.fn(function (v) {
        this.visible = v;
        return this;
      }),
      setFlipX: vi.fn(function (f) {
        this.flipX = f;
        return this;
      }),
      setAngle: vi.fn().mockReturnThis(),
      setTint: vi.fn(function (c) {
        this.tint = c;
        return this;
      }),
      setTintFill: vi.fn(function (c) {
        this.tintFill = c;
        return this;
      }),
      clearTint: vi.fn(function () {
        this.tint = null;
        this.tintFill = null;
        return this;
      }),
      anims: {
        play: vi.fn(),
      },
      destroy: vi.fn(),
    };
    return sprite;
  });

  const scene = {
    load: {
      spritesheet: vi.fn((key) => {
        loadedSet.add(key);
      }),
    },
    textures: {
      exists: vi.fn((key) => loadedSet.has(key)),
    },
    anims: {
      exists: vi.fn((key) => createdAnims.has(key)),
      generateFrameNumbers: vi.fn((key, cfg) => ({ key, ...cfg })),
      create: vi.fn((cfg) => {
        createdAnims.set(cfg.key, cfg);
        return cfg;
      }),
    },
    add: {
      rectangle: (x, y, width, height) => ({
        x,
        y,
        width,
        height,
        destroy: vi.fn(),
        setSize(w, h) {
          this.width = w;
          this.height = h;
        },
      }),
      graphics: vi.fn(() => createGraphicsMock()),
      sprite: spriteFactory,
      image: vi.fn(() => ({
        setDepth: vi.fn().mockReturnThis(),
        setScale: vi.fn().mockReturnThis(),
        setPosition: vi.fn().mockReturnThis(),
        setFlipX: vi.fn().mockReturnThis(),
        setVisible: vi.fn().mockReturnThis(),
        destroy: vi.fn(),
      })),
    },
    physics: {
      add: {
        existing: (obj) => {
          obj.body = {
            x: obj.x - obj.width / 2,
            y: obj.y - obj.height / 2,
            width: obj.width,
            height: obj.height,
            halfWidth: obj.width / 2,
            halfHeight: obj.height / 2,
            velocity: { x: 0, y: 0 },
            blocked: { down: true, left: false, right: false, up: false },
            touching: { down: true, left: false, right: false, up: false },
            setCollideWorldBounds: vi.fn(),
            setSize(w, h) {
              this.width = w;
              this.height = h;
              this.halfWidth = w / 2;
              this.halfHeight = h / 2;
            },
            setVelocityX(vx) {
              this.velocity.x = vx;
            },
            setVelocityY(vy) {
              this.velocity.y = vy;
            },
            setGravityY: vi.fn(),
            setAllowGravity: vi.fn(),
          };
        },
      },
    },
    events: {
      on: vi.fn(),
      off: vi.fn(),
      emit: vi.fn(),
    },
    tweens: {
      add: vi.fn((cfg) => {
        cfg.onComplete?.();
        return cfg;
      }),
    },
    _createdAnims: createdAnims,
  };

  return scene;
}

describe('Spritesheet Integration (Açougueiro)', () => {
  it('preloads and registers all 9 standard animations for configured characters idempotently', () => {
    const scene = createSpriteMockScene({ loadedKeys: [] });
    const loadedCount = preloadSpritesheets(scene, CHARACTERS);
    expect(loadedCount).toBeGreaterThanOrEqual(1);
    expect(scene.load.spritesheet).toHaveBeenCalledWith(
      'sprite_acougue',
      expect.stringContaining('characters/acougue_sheet.png'),
      { frameWidth: 128, frameHeight: 128 }
    );

    const registeredFirst = registerSpritesheetAnimations(scene, CHARACTERS);
    for (const animName of STANDARD_ANIM_NAMES) {
      const key = getSpritesheetAnimKey('sprite_acougue', animName);
      expect(registeredFirst).toContain(key);
      expect(scene._createdAnims.has(key)).toBe(true);
    }

    const createCallsAfterFirst = scene.anims.create.mock.calls.length;
    registerSpritesheetAnimations(scene, CHARACTERS);
    expect(scene.anims.create.mock.calls.length).toBe(createCallsAfterFirst);
  });

  it('resolves fighter animation states cleanly across idle, walk, jump, dash, attacks, hurt and ko', () => {
    expect(resolveFighterAnimName({})).toBe('idle');
    expect(resolveFighterAnimName({ velocityX: 180, isGrounded: true })).toBe('walk');
    expect(resolveFighterAnimName({ isGrounded: false })).toBe('jump');
    expect(resolveFighterAnimName({ isDashing: true })).toBe('dash');
    expect(resolveFighterAnimName({ combatPose: 'light' })).toBe('light');
    expect(resolveFighterAnimName({ combatPose: 'combo_fast' })).toBe('light');
    expect(resolveFighterAnimName({ combatPose: 'heavy' })).toBe('heavy');
    expect(resolveFighterAnimName({ combatPose: 'combo_heavy' })).toBe('heavy');
    expect(resolveFighterAnimName({ combatPose: 'special' })).toBe('special');
    expect(resolveFighterAnimName({ combatPose: 'combo_special' })).toBe('special');
    expect(resolveFighterAnimName({ hurtActive: true, combatPose: 'light' })).toBe('hurt');
    expect(resolveFighterAnimName({ isDead: true, hurtActive: true })).toBe('ko');
  });

  it('replaces stickman with animated Sprite for all 4 playable characters with spritesheets and falls back to stickman when texture is absent', () => {
    const scene = createSpriteMockScene({
      loadedKeys: ['sprite_acougue', 'sprite_piri', 'sprite_tonegi', 'sprite_melissa'],
    });
    registerSpritesheetAnimations(scene, CHARACTERS);

    for (const id of ['acougue', 'piri', 'tonegi', 'melissa']) {
      const player = new Player(scene, 200, 300, getCharacterById(id), PHYSICS);
      expect(player.useSpritesheet).toBe(true);
      expect(player.face).toBeNull();
      expect(player.spriteUnderlay).not.toBeNull();
      player.destroy();
    }

    // Fallback limpo quando textura não está carregada
    const fallbackScene = createSpriteMockScene({ loadedKeys: [] });
    const fallbackPiri = new Player(fallbackScene, 200, 300, getCharacterById('piri'), PHYSICS);
    expect(fallbackPiri.useSpritesheet).toBe(false);
    expect(fallbackPiri.face).not.toBeNull();
    fallbackPiri.destroy();
  });

  it('preserves squash & stretch, damage flash, drink/power aura, ground shadow, and animation transitions on Sprite', () => {
    const scene = createSpriteMockScene();
    registerSpritesheetAnimations(scene, CHARACTERS);

    const player = new Player(scene, 200, 300, getCharacterById('acougue'), PHYSICS);
    const baseScaleX = player.visual.scaleX;
    const baseScaleY = player.visual.scaleY;

    // Squash & stretch
    player.setSquashStretch(1.3, 0.75);
    expect(player.visual.scaleX).toBeCloseTo(baseScaleX * 1.3, 4);
    expect(player.visual.scaleY).toBeCloseTo(baseScaleY * 0.75, 4);

    // Attack animations
    player.setCombatPose('light', 0.5);
    expect(player.visual.anims.play).toHaveBeenLastCalledWith('sprite_acougue:light', false);
    player.setCombatPose('heavy', 0.5);
    expect(player.visual.anims.play).toHaveBeenLastCalledWith('sprite_acougue:heavy', false);
    player.setCombatPose('special', 0.5);
    expect(player.visual.anims.play).toHaveBeenLastCalledWith('sprite_acougue:special', false);
    player.setCombatPose('idle', 0.5);

    // Drink aura + ground shadow rendered on underlay
    player.setDrinkAuraColor(0xef4444);
    expect(player.spriteUnderlay.fillEllipse).toHaveBeenCalled();
    expect(player.spriteUnderlay.strokeEllipse).toHaveBeenCalled();

    // Power mode (Cantinho) creates powerFx independently on top of sprite
    player.setPowerMode(true, 3);
    expect(player.powerFx).not.toBeNull();

    // Damage flash applies white tintFill and plays hurt animation
    player.onHit({ damage: 10, direction: -1, knockback: 100 });
    expect(player.visual.setTintFill).toHaveBeenCalledWith(0xffffff);
    expect(player.visual.anims.play).toHaveBeenLastCalledWith('sprite_acougue:hurt', false);

    // Clearing flash restores normal tint
    player.flashTimerMs = 0;
    player.hurtKnockbackTimerMs = 0;
    player._redrawVisual();
    expect(player.visual.clearTint).toHaveBeenCalled();

    // KO plays ko animation
    player.state.applyDamage(9999);
    player._redrawVisual();
    expect(player.visual.anims.play).toHaveBeenLastCalledWith('sprite_acougue:ko', true);

    player.destroy();
    expect(player.spriteUnderlay).toBeNull();
    expect(player.powerFx).toBeNull();
  });

  it('switches Melissa to dedicated full 7x4 old_melissa spritesheet while keeping tint, and falls back cleanly when absent', () => {
    const melissaDef = getCharacterById('melissa');
    const oldSpec = EXTRA_SPRITESHEETS.melissa_old?.spritesheet;
    expect(oldSpec).toBeDefined();
    expect(oldSpec.key).toBe('sprite_melissa_old');
    expect(oldSpec.frameWidth).toBe(melissaDef.spritesheet.frameWidth);
    expect(oldSpec.frameHeight).toBe(melissaDef.spritesheet.frameHeight);
    expect(oldSpec.baseScale).toBe(melissaDef.spritesheet.baseScale);
    expect(oldSpec.originX).toBe(melissaDef.spritesheet.originX);
    expect(oldSpec.originY).toBe(melissaDef.spritesheet.originY);
    for (const anim of STANDARD_ANIM_NAMES) {
      expect(oldSpec.animations[anim]).toBeDefined();
    }

    const scene = createSpriteMockScene({
      loadedKeys: ['sprite_melissa', 'sprite_melissa_old'],
    });
    registerSpritesheetAnimations(scene, [...CHARACTERS, ...EXTRA_SPRITESHEET_LIST]);

    const melissa = new Player(scene, 200, 300, melissaDef, PHYSICS);
    melissa.setAbilityState({ form: 'old_melissa' });
    melissa._redrawVisual();
    expect(melissa.visual.anims.play).toHaveBeenLastCalledWith('sprite_melissa_old:idle', true);
    expect(melissa.visual.setTint).toHaveBeenLastCalledWith(0xd8b4fe);

    // Attacks and hurt use dedicated old_melissa animations
    melissa.setCombatPose('light', 0.5);
    expect(melissa.visual.anims.play).toHaveBeenLastCalledWith('sprite_melissa_old:light', false);
    melissa.setCombatPose('heavy', 0.5);
    expect(melissa.visual.anims.play).toHaveBeenLastCalledWith('sprite_melissa_old:heavy', false);
    melissa.setCombatPose('special', 0.5);
    expect(melissa.visual.anims.play).toHaveBeenLastCalledWith('sprite_melissa_old:special', false);
    melissa.setCombatPose('idle', 0.5);

    // Leaving old_melissa returns smoothly to normal Melissa spritesheet
    melissa.setAbilityState({ form: null });
    melissa._redrawVisual();
    expect(melissa.visual.anims.play).toHaveBeenLastCalledWith('sprite_melissa:idle', true);
    melissa.destroy();

    // Fallback: when sprite_melissa_old is not loaded, uses legacy old_idle/old_walk frames
    const fallbackScene = createSpriteMockScene({
      loadedKeys: ['sprite_melissa'],
    });
    registerSpritesheetAnimations(fallbackScene, CHARACTERS);
    const fallbackMelissa = new Player(fallbackScene, 200, 300, melissaDef, PHYSICS);
    fallbackMelissa.setAbilityState({ form: 'old_melissa' });
    fallbackMelissa._redrawVisual();
    expect(fallbackMelissa.visual.anims.play).toHaveBeenLastCalledWith(
      'sprite_melissa:old_idle',
      true
    );
    fallbackMelissa.destroy();
  });
});
