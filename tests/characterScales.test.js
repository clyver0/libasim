import { describe, expect, it, vi } from 'vitest';
import { PHYSICS } from '../src/constants/physics.js';
import { PLATFORM_CONFIG } from '../src/constants/platforms.js';
import {
  CHARACTERS,
  CHARACTER_BASE_SPRITE_SCALE,
  CHARACTER_BODY_SCALE,
  getCharacterById,
} from '../src/data/characters.js';
import { ENEMY_BODY_SCALE, ENEMY_TYPES } from '../src/data/enemies.js';
import { PlayerDamageHazardComponent } from '../src/entities/components/PlayerDamageHazardComponent.js';
import { PlayerRenderer } from '../src/entities/renderers/PlayerRenderer.js';

describe('Character scale standardization (#4)', () => {
  const acougue = getCharacterById('acougue');
  const piri = getCharacterById('piri');
  const melissa = getCharacterById('melissa');
  const tonegi = getCharacterById('tonegi');

  it('uses Açougue as reference bodyScale (1.55) and unifies playable spritesheet baseScale (0.62)', () => {
    expect(acougue.multipliers.bodyScale).toBe(CHARACTER_BODY_SCALE.REFERENCE);
    expect(acougue.multipliers.bodyScale).toBe(1.55);

    for (const char of CHARACTERS) {
      expect(char.spritesheet.baseScale).toBe(CHARACTER_BASE_SPRITE_SCALE);
    }
  });

  it('sets Piri and Melissa to exactly 4/5 (80%) of Açougue in both bodyScale and visual scale', () => {
    const refBody = acougue.multipliers.bodyScale;
    const refVisual = refBody * acougue.spritesheet.baseScale;

    for (const char of [piri, melissa]) {
      expect(char.multipliers.bodyScale / refBody).toBeCloseTo(4 / 5, 10);
      const visual = char.multipliers.bodyScale * char.spritesheet.baseScale;
      expect(visual / refVisual).toBeCloseTo(4 / 5, 10);
    }
  });

  it('sets Tonegi to exactly 3/5 (60%) of Açougue in both bodyScale and visual scale', () => {
    const refBody = acougue.multipliers.bodyScale;
    const refVisual = refBody * acougue.spritesheet.baseScale;

    expect(tonegi.multipliers.bodyScale / refBody).toBeCloseTo(3 / 5, 10);
    const visual = tonegi.multipliers.bodyScale * tonegi.spritesheet.baseScale;
    expect(visual / refVisual).toBeCloseTo(3 / 5, 10);
  });

  it('syncBodyScale scales physics body proportionally and preserves footBottomY for all characters', () => {
    const groundY = 500;

    for (const char of CHARACTERS) {
      const body = {
        x: 100,
        y: groundY - PHYSICS.PLAYER_BODY_HEIGHT,
        width: PHYSICS.PLAYER_BODY_WIDTH,
        height: PHYSICS.PLAYER_BODY_HEIGHT,
        setSize(w, h) {
          this.width = w;
          this.height = h;
        },
      };
      const collider = { width: body.width, height: body.height, setSize: vi.fn() };
      const player = {
        body,
        collider,
        currentBodyScale: 1,
        physicsConfig: PHYSICS,
        state: {
          gameplayModifiers: { bodyScale: char.multipliers.bodyScale },
        },
        _applyVisualScale: vi.fn(),
        syncVisualToBody: vi.fn(),
      };

      const component = new PlayerDamageHazardComponent(player);
      component.syncBodyScale();

      const expectedW = Math.round(PHYSICS.PLAYER_BODY_WIDTH * char.multipliers.bodyScale);
      const expectedH = Math.round(PHYSICS.PLAYER_BODY_HEIGHT * char.multipliers.bodyScale);

      expect(body.width).toBe(expectedW);
      expect(body.height).toBe(expectedH);
      expect(body.y + body.height).toBe(groundY);
      expect(player.currentBodyScale).toBe(char.multipliers.bodyScale);
      expect(player._applyVisualScale).toHaveBeenCalledTimes(1);
      expect(player.syncVisualToBody).toHaveBeenCalledTimes(1);
    }
  });

  it('syncBodyScale repositions collider.y and body.prev.y when growing so player does not fall through platforms', () => {
    const platformTopY = 400;
    const initialHeight = PHYSICS.PLAYER_BODY_HEIGHT;
    const initialBodyY = platformTopY - initialHeight;
    const body = {
      x: 200,
      y: initialBodyY,
      prev: { x: 200, y: initialBodyY },
      width: PHYSICS.PLAYER_BODY_WIDTH,
      height: initialHeight,
      setSize(w, h) {
        this.width = w;
        this.height = h;
      },
    };
    const collider = {
      x: 200 + PHYSICS.PLAYER_BODY_WIDTH / 2,
      y: platformTopY - initialHeight / 2,
      originY: 0.5,
      width: PHYSICS.PLAYER_BODY_WIDTH,
      height: initialHeight,
      setSize(w, h) {
        this.width = w;
        this.height = h;
      },
    };
    const player = {
      body,
      collider,
      currentBodyScale: 1,
      physicsConfig: PHYSICS,
      state: {
        gameplayModifiers: { bodyScale: 4 },
      },
      _applyVisualScale: vi.fn(),
      syncVisualToBody: vi.fn(),
    };

    const component = new PlayerDamageHazardComponent(player);
    component.syncBodyScale();

    const expectedH = Math.round(PHYSICS.PLAYER_BODY_HEIGHT * 4);
    expect(body.height).toBe(expectedH);
    expect(body.y + body.height).toBe(platformTopY);
    expect(body.prev.y + body.height).toBe(platformTopY);
    expect(collider.y + collider.height * collider.originY).toBe(platformTopY);
  });

  it('PlayerRenderer.applyVisualScale renders exact 1 : 4/5 : 3/5 visual ratios', () => {
    const renderedScales = {};

    for (const char of CHARACTERS) {
      const setScale = vi.fn();
      const player = {
        useSpritesheet: true,
        spritesheetConfig: char.spritesheet,
        state: { multipliers: char.multipliers },
        upgradeAppearance: { scale: 1 },
        abilityVisualScale: 1,
        powerMode: false,
        squashScaleX: 1,
        squashScaleY: 1,
        _walkScaleX: 1,
        _walkScaleY: 1,
        visual: { setScale },
      };

      const renderer = new PlayerRenderer(player);
      renderer.applyVisualScale();

      expect(setScale).toHaveBeenCalledTimes(1);
      const [sx, sy] = setScale.mock.calls[0];
      expect(sx).toBeCloseTo(sy, 10);
      renderedScales[char.id] = sx;
    }

    expect(renderedScales.piri / renderedScales.acougue).toBeCloseTo(4 / 5, 10);
    expect(renderedScales.melissa / renderedScales.acougue).toBeCloseTo(4 / 5, 10);
    expect(renderedScales.tonegi / renderedScales.acougue).toBeCloseTo(3 / 5, 10);
  });
});

describe('Enemy scale and platform vertical gap (#37)', () => {
  it('scales common enemies using CHARACTER_BODY_SCALE.STANDARD (1.24) and aligns sprite baseScale', () => {
    expect(ENEMY_BODY_SCALE).toBe(CHARACTER_BODY_SCALE.STANDARD);

    const common = ENEMY_TYPES.find((e) => e.id === 'common');
    expect(common.bodyWidth).toBe(Math.round(24 * ENEMY_BODY_SCALE));
    expect(common.bodyHeight).toBe(Math.round(56 * ENEMY_BODY_SCALE));
    expect(common.spritesheet.baseScale).toBeCloseTo(
      CHARACTER_BASE_SPRITE_SCALE * ENEMY_BODY_SCALE,
      10
    );
    expect(common.aiProfile.preferredRange).toBe(Math.round(44 * ENEMY_BODY_SCALE));
    expect(common.attack.rangeX).toBe(Math.round(44 * ENEMY_BODY_SCALE));
    expect(common.attack.hitbox.width).toBe(Math.round(34 * ENEMY_BODY_SCALE));
    expect(common.attack.hitbox.offsetX).toBe(Math.round(22 * ENEMY_BODY_SCALE));

    for (const enemy of ENEMY_TYPES) {
      expect(enemy.spritesheet.baseScale).toBeCloseTo(
        CHARACTER_BASE_SPRITE_SCALE * ENEMY_BODY_SCALE,
        10
      );
    }
  });

  it('increases PLATFORM_CONFIG.MIN_VERTICAL_GAP for the new character/enemy heights while staying jump-reachable', () => {
    const singleJumpMax =
      (PHYSICS.PLAYER_JUMP_VELOCITY * PHYSICS.PLAYER_JUMP_VELOCITY) /
      (2 * PHYSICS.GRAVITY_Y);
    const safeSingleJump = singleJumpMax * PLATFORM_CONFIG.JUMP_HEIGHT_SAFETY;

    expect(PLATFORM_CONFIG.MIN_VERTICAL_GAP).toBe(
      Math.round(PHYSICS.PLAYER_BODY_HEIGHT * 1.24) + 16
    );
    expect(PLATFORM_CONFIG.MIN_VERTICAL_GAP).toBeLessThan(safeSingleJump);
  });
});
