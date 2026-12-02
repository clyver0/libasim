import { describe, expect, it, vi } from 'vitest';
import { PHYSICS } from '../src/constants/physics.js';
import {
  CHARACTERS,
  CHARACTER_BASE_SPRITE_SCALE,
  CHARACTER_BODY_SCALE,
  getCharacterById,
} from '../src/data/characters.js';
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
