import { describe, expect, it, vi } from 'vitest';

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
          F: 70,
          ZERO: 48,
          NUMPAD_ZERO: 96,
          ENTER: 13,
          P: 80,
          J: 74,
          K: 75,
          L: 76,
          Z: 90,
          X: 88,
          C: 67,
          TAB: 9,
          G: 71,
          M: 77,
          E: 69,
          Q: 81,
          N: 78,
          OPEN_BRACKET: 219,
          CLOSE_BRACKET: 221,
        },
        JustDown: (key) => Boolean(key?._justDown),
      },
    },
  },
}));

import { PHYSICS } from '../src/constants/physics.js';
import { CHARACTERS, getCharacterById } from '../src/data/characters.js';
import { getSpecialsForCharacter } from '../src/data/specials.js';
import { Player } from '../src/entities/Player.js';
import { AbilityRuntime } from '../src/systems/AbilityRuntime.js';
import { CharacterSpecialRuntime } from '../src/systems/CharacterSpecialRuntime.js';
import { DrinkSystem } from '../src/systems/DrinkSystem.js';
import { GoldenEventScheduler } from '../src/systems/GoldenEventScheduler.js';
import { InputController } from '../src/systems/InputController.js';
import { SpecialMeterSystem } from '../src/systems/SpecialMeterSystem.js';
import {
  preloadSpritesheets,
  registerSpritesheetAnimations,
} from '../src/systems/SpriteAnimationSystem.js';
import { StatCalculator } from '../src/systems/StatCalculator.js';
import {
  SummonManager,
  computeFormationSpawnX,
} from '../src/systems/SummonManager.js';
import { UpgradeSystem } from '../src/systems/UpgradeSystem.js';
import { computeCssActionStyle } from '../src/ui/CssSpriteOverlay.js';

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
    fillRoundedRect: vi.fn(),
    strokeRoundedRect: vi.fn(),
    fillEllipse: vi.fn(),
    strokeEllipse: vi.fn(),
    fillTriangle: vi.fn(),
    setPosition: vi.fn(),
    setScale: vi.fn(),
    setDepth: vi.fn().mockReturnThis(),
    setScrollFactor: vi.fn().mockReturnThis(),
    setVisible: vi.fn().mockReturnThis(),
    setAngle: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
    scale: 1,
    scaleY: 1,
  };
}

function createMockScene({
  loadedKeys = ['sprite_acougue', 'sprite_piri', 'sprite_tonegi', 'sprite_melissa'],
} = {}) {
  const loaded = new Set(loadedKeys);
  const anims = new Map();
  return {
    logicalWidth: 960,
    logicalHeight: 540,
    cameras: { main: { scrollX: 0, scrollY: 0, zoom: 1 } },
    load: {
      spritesheet: vi.fn((key) => loaded.add(key)),
    },
    textures: {
      exists: vi.fn((key) => loaded.has(key)),
    },
    anims: {
      exists: vi.fn((key) => anims.has(key)),
      generateFrameNumbers: vi.fn((key, cfg) => ({ key, ...cfg })),
      create: vi.fn((cfg) => {
        anims.set(cfg.key, cfg);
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
      sprite: vi.fn((x, y, key, frame) => ({
        x,
        y,
        key,
        frame,
        scaleX: 1,
        scaleY: 1,
        visible: true,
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
        setOrigin: vi.fn().mockReturnThis(),
        setDepth: vi.fn().mockReturnThis(),
        setAlpha: vi.fn().mockReturnThis(),
        setVisible: vi.fn(function (v) {
          this.visible = v;
          return this;
        }),
        setFlipX: vi.fn().mockReturnThis(),
        setTint: vi.fn().mockReturnThis(),
        setTintFill: vi.fn().mockReturnThis(),
        clearTint: vi.fn().mockReturnThis(),
        anims: { play: vi.fn() },
        destroy: vi.fn(),
      })),
      text: vi.fn(() => ({
        setOrigin: vi.fn().mockReturnThis(),
        setDepth: vi.fn().mockReturnThis(),
        setPosition: vi.fn().mockReturnThis(),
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
        collider: vi.fn(),
      },
    },
    events: { on: vi.fn(), off: vi.fn(), emit: vi.fn() },
    _anims: anims,
  };
}

describe('Seção 5 — Medidor Vertical de Hits, Comandos por Acorde e 4 Personagens', () => {
  it('enforces Option A costs (1/6, 2/6, 3/6, Super 6/6) and accumulates hits', () => {
    const meter = new SpecialMeterSystem();
    expect(meter.getSnapshot().slotReady).toEqual({
      1: false,
      2: false,
      3: false,
      super: false,
    });

    meter.fill(1);
    expect(meter.getSnapshot().slotReady).toEqual({
      1: true,
      2: false,
      3: false,
      super: false,
    });

    meter.fill(3);
    expect(meter.getSnapshot().slotReady).toEqual({
      1: true,
      2: true,
      3: true,
      super: false,
    });

    meter.fill(6);
    expect(meter.getSnapshot().slotReady.super).toBe(true);
    expect(meter.spendSlot(2)).toBe(true);
    expect(meter.value).toBeCloseTo(4, 4);
  });

  it('detects Attack+Dash chords for Specials 1-3 and 3-Attack chord for Super', () => {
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
    const Z = keyMap.get(90);
    const X = keyMap.get(88);
    const C = keyMap.get(67);
    const F = keyMap.get(70);

    // Especial 2: X + F
    X.isDown = true;
    X._justDown = true;
    F.isDown = true;
    F._justDown = true;
    let intent = input.readCombatIntent(1000);
    expect(intent.specialSlot).toBe(2);
    expect(intent.attackType).toBeNull();

    // Super: Z + X + C simultâneos
    F.isDown = false;
    F._justDown = false;
    Z.isDown = true;
    Z._justDown = true;
    X.isDown = true;
    X._justDown = true;
    C.isDown = true;
    C._justDown = true;
    intent = input.readCombatIntent(1200);
    expect(intent.superTrigger).toBe(true);
    expect(intent.specialAbility).toBe(true);
    expect(intent.attackType).toBeNull();
  });

  it('registers Melissa as 4th playable character and loads all 4 character spritesheets', () => {
    expect(CHARACTERS.map((c) => c.id)).toEqual(['acougue', 'piri', 'tonegi', 'melissa']);
    for (const c of CHARACTERS) {
      expect(getSpecialsForCharacter(c.id)).toHaveLength(3);
    }

    const scene = createMockScene({ loadedKeys: [] });
    expect(preloadSpritesheets(scene, CHARACTERS)).toBe(4);
    const registered = registerSpritesheetAnimations(scene, CHARACTERS);
    expect(registered).toContain('sprite_melissa:idle');
    expect(registered).toContain('sprite_piri:walk');
    expect(registered).toContain('sprite_tonegi:revolution_attack');
  });
});

describe('Piri — Clones, Formação, Mari, Perna e Super O Fit se Calou', () => {
  it('spawns 2 clones (50% stats, basic_only), Mari (100%, mixed_combos), Perna (125%, combos_only) and expands formation left', () => {
    const scene = createMockScene();
    registerSpritesheetAnimations(scene, CHARACTERS);
    const piri = new Player(scene, 400, 300, getCharacterById('piri'), PHYSICS);
    const meter = new SpecialMeterSystem();
    const summonManager = new SummonManager({ scene });
    const specialRuntime = new CharacterSpecialRuntime({
      scene,
      player: piri,
      meter,
      summonManager,
    });

    // Especial 1: Piri e o Parque -> 2 clones com 50% dos stats
    meter.fill(6);
    expect(specialRuntime.tryActivateSlot(1)).toBe(true);
    expect(summonManager.getActiveSummons()).toHaveLength(2);
    const [clone1, clone2] = summonManager.getActiveSummons();
    expect(clone1.maxHp).toBe(Math.round(piri.state.effectiveStats.maxHp * 0.5));
    expect(clone1.strength).toBeCloseTo(piri.state.effectiveStats.strength * 0.5, 2);
    expect(clone1.combatMode).toBe('basic_only');
    expect(clone1.selectNextAttack().isCombo).toBe(false);

    // Formação: clone1 nasce à direita (+54), clone2 no lado oposto (-54), 3º nasce à esquerda do clone mais à esquerda
    expect(clone1.getCombatOrigin().x).toBeGreaterThan(400);
    expect(clone2.getCombatOrigin().x).toBeLessThan(400);
    const nextPos = computeFormationSpawnX(400, [clone1, clone2], { spacing: 54, facing: 1 });
    expect(nextPos.x).toBeLessThan(clone2.getCombatOrigin().x);

    // Especial 2: Chamar Cipaquers (1ª ativação: Mary) -> 100% dos stats
    expect(specialRuntime.tryActivateSlot(2)).toBe(true);
    const mary = summonManager.getActiveSummons().find((s) => s.kind === 'mary');
    expect(mary).toBeDefined();
    expect(mary.maxHp).toBe(piri.state.effectiveStats.maxHp);
    expect(mary.combatMode).toBe('mixed_combos');

    // Especial 3: Chamar Perna -> 125% dos stats, só combos
    expect(specialRuntime.tryActivateSlot(3)).toBe(true);
    const perna = summonManager.getActiveSummons().find((s) => s.kind === 'perna');
    expect(perna).toBeDefined();
    expect(perna.maxHp).toBe(Math.round(piri.state.effectiveStats.maxHp * 1.25));
    expect(perna.combatMode).toBe('combos_only');
    expect(perna.selectNextAttack().isCombo).toBe(true);

    // Super: O Fit se Calou (10s) -> embarca todos e explode tudo ao final
    meter.fill(6);
    const abilityRuntime = new AbilityRuntime({
      scene,
      player: piri,
      meter,
      summonManager,
    });
    expect(abilityRuntime.tryActivate()).toBe(true);
    expect(summonManager.getBoardedCount()).toBe(4);
    expect(piri.abilityForm).toBe('car_loaded');

    abilityRuntime.update(10050);
    expect(abilityRuntime.isActive()).toBe(false);
    expect(summonManager.getActiveSummons()).toHaveLength(0);
    expect(summonManager.getBoardedCount()).toBe(0);
  });
});

describe('Tonegi — Pisa Ligeiro (2x), O que você faria (Slow-Mo P&B), MOBIZILLA e Revolução Armada', () => {
  it('increases Tonegi base attackSpeed while keeping moveSpeed at base multiplier', () => {
    const tonegiData = getCharacterById('tonegi');
    const mods = StatCalculator.calculateGameplayModifiers({
      characterMultipliers: tonegiData.multipliers,
    });
    expect(mods.moveSpeedMultiplier).toBeCloseTo(tonegiData.multipliers.moveSpeed, 2);
    expect(mods.attackSpeedMultiplier).toBeGreaterThan(1.2);
  });

  it('activates Pisa Ligeiro (Slot 1: ant + 2x speed buff, 5s, no slow-mo), Queijo Slow-Mo B&W (Slot 2: 0.2 / 2/3 + trail), MOBIZILLA and Revolução Armada (Butcher scale + special block)', () => {
    const scene = createMockScene();
    scene.game = { canvas: { style: { filter: '' } } };
    registerSpritesheetAnimations(scene, CHARACTERS);
    const tonegi = new Player(scene, 200, 300, getCharacterById('tonegi'), PHYSICS);
    const meter = new SpecialMeterSystem();
    const cssOverlay = { show: vi.fn(), sync: vi.fn(), hide: vi.fn() };
    const effects = {
      announce: vi.fn(),
      sparks: vi.fn(),
      flash: vi.fn(),
      ring: vi.fn(),
      shockwave: vi.fn(),
      streaks: vi.fn(),
      dashAfterimage: vi.fn(),
    };
    const dummyEnemy = {
      id: 'e1',
      destroyed: false,
      isDead: () => false,
      getCombatOrigin: () => ({ x: 250, y: 300 }),
      state: { stats: { damageReduction: 0 } },
      onHit: vi.fn(),
    };
    const specialRuntime = new CharacterSpecialRuntime({
      scene,
      player: tonegi,
      meter,
      effects,
      cssOverlay,
      getTargets: () => [dummyEnemy],
    });
    scene.characterSpecialRuntime = specialRuntime;

    const baseMove = tonegi.state.gameplayModifiers.moveSpeedMultiplier;
    const baseAtk = tonegi.state.gameplayModifiers.attackSpeedMultiplier;
    const baseScale = tonegi.state.gameplayModifiers.bodyScale;
    const butcherScale = getCharacterById('acougue').multipliers.bodyScale;

    // Especial 1: Pisa Ligeiro (5s) -> formiga CSS + 2x velocidade (sem slow-mo) + buff na HUD
    meter.fill(6);
    expect(specialRuntime.tryActivateSlot(1)).toBe(true);
    expect(tonegi.abilityForm).toBe('ant_css');
    expect(cssOverlay.show).toHaveBeenCalled();
    expect(specialRuntime.getTimeScales()).toEqual({ worldTimeScale: 1, playerTimeScale: 1 });
    expect(tonegi.state.gameplayModifiers.moveSpeedMultiplier).toBeCloseTo(baseMove * 2, 2);
    expect(tonegi.state.gameplayModifiers.attackSpeedMultiplier).toBeGreaterThan(baseAtk);
    expect(specialRuntime.getActiveBuffs()).toHaveLength(1);
    expect(specialRuntime.getActiveBuffs()[0].name).toBe('Pisa Ligeiro');
    specialRuntime.update(5100);
    expect(cssOverlay.hide).toHaveBeenCalled();
    expect(tonegi.state.gameplayModifiers.moveSpeedMultiplier).toBeCloseTo(baseMove, 2);
    expect(specialRuntime.getActiveBuffs()).toHaveLength(0);

    // Especial 2: O que você faria nesta situação? -> queijo CSS + slow-mo 2x menos devagar + filtro P&B + rastro visual
    expect(specialRuntime.tryActivateSlot(2)).toBe(true);
    expect(tonegi.abilityForm).toBe('cheese_css');
    const cssAtk = computeCssActionStyle({ pose: 'light', facing: 1 });
    expect(cssAtk.transform).toContain('scaleX');
    expect(cssAtk.filter).toContain('brightness');
    const scales = specialRuntime.getTimeScales();
    expect(scales.worldTimeScale).toBeCloseTo(0.2, 3);
    expect(scales.playerTimeScale).toBeCloseTo(2 / 3, 3);
    expect(scene.game.canvas.style.filter).toContain('grayscale(100%)');
    tonegi.body.velocity.x = 180;
    specialRuntime.update(50);
    expect(effects.dashAfterimage).toHaveBeenCalled();

    // Especial 3: MOBIZILLA -> encerra queijo/filtro P&B e dispara ultra dash linear AoE
    expect(specialRuntime.tryActivateSlot(3)).toBe(true);
    expect(scene.game.canvas.style.filter).toBe('');
    expect(tonegi.abilityForm).toBe('mobi_dash');
    specialRuntime.update(40);
    expect(dummyEnemy.onHit).toHaveBeenCalled();

    // Super: Revolução Armada (escala do Açougueiro, cancela especiais ativos e bloqueia slots 1/2/3)
    meter.fill(6);
    const abilityRuntime = new AbilityRuntime({
      scene,
      player: tonegi,
      meter,
    });
    scene.abilityRuntime = abilityRuntime;
    expect(abilityRuntime.definition.name).toBe('Revolução Armada');
    expect(abilityRuntime.tryActivate()).toBe(true);
    expect(tonegi.isInvulnerable()).toBe(true);
    expect(tonegi.abilityForm).toBe('revolution');
    expect(tonegi.state.gameplayModifiers.moveSpeedMultiplier).toBeCloseTo(baseMove * 1.5, 2);
    expect(tonegi.state.gameplayModifiers.attackSpeedMultiplier).toBeCloseTo(baseAtk * 1.5, 2);
    expect(tonegi.state.gameplayModifiers.bodyScale).toBeCloseTo(butcherScale, 2);

    // Bloqueio de especiais durante Revolução Armada (sem gastar barra)
    meter.fill(6);
    const meterBefore = meter.value;
    expect(specialRuntime.tryActivateSlot(1)).toBe(false);
    expect(specialRuntime.tryActivateSlot(2)).toBe(false);
    expect(specialRuntime.tryActivateSlot(3)).toBe(false);
    expect(meter.value).toBe(meterBefore);

    abilityRuntime.update(10100);
    expect(abilityRuntime.isActive()).toBe(false);
    expect(tonegi.abilityForm).toBeNull();
    expect(tonegi.state.gameplayModifiers.bodyScale).toBeCloseTo(baseScale, 2);
  });
});

describe('Melissa — MILO HOJE, PAULISSA, PRIVILÉGIO WOKE e Super Velha Barreira', () => {
  it('stacks Milo slow (-10%), Paulissa rare upgrade + unlimited dealer (+5%), Woke top-3 rare drinks (+5%) and clears stacks after Velha Barreira (30s)', () => {
    const scene = createMockScene();
    registerSpritesheetAnimations(scene, CHARACTERS);
    const melissa = new Player(scene, 200, 300, getCharacterById('melissa'), PHYSICS);
    const meter = new SpecialMeterSystem();
    const upgradeSystem = new UpgradeSystem({ seed: 42 });
    const goldenScheduler = new GoldenEventScheduler({ seed: 42 });
    const drinkSystem = new DrinkSystem({ seed: 42 });
    const grantedDrinks = [];
    const drunkEffect = { setIntensity: vi.fn() };

    const specialRuntime = new CharacterSpecialRuntime({
      scene,
      player: melissa,
      meter,
      upgradeSystem,
      goldenScheduler,
      drinkSystem,
      onGrantDrink: (d) => grantedDrinks.push(d),
    });

    // Especial 1: MILO HOJE (stackable -10% slow)
    meter.fill(6);
    expect(specialRuntime.tryActivateSlot(1)).toBe(true);
    expect(specialRuntime.getEnemySlowMultiplier()).toBeCloseTo(0.9, 3);
    expect(specialRuntime.tryActivateSlot(1)).toBe(true);
    expect(specialRuntime.getEnemySlowMultiplier()).toBeCloseTo(0.81, 3);

    // Especial 2: PAULISSA -> concede upgrade raro + +5% revendedor sem limite
    expect(specialRuntime.tryActivateSlot(2)).toBe(true);
    expect(upgradeSystem.getAcquiredUpgrades().length).toBe(1);
    expect(goldenScheduler.unlimitedDealers).toBe(true);
    expect(goldenScheduler.phaseDealerChanceBonus).toBeCloseTo(0.05, 3);

    // Especial 3: PRIVILÉGIO WOKE -> top 3 bebidas mais raras (50%/35%/15%) + +5% freq/raridade
    meter.fill(6);
    expect(specialRuntime.tryActivateSlot(3)).toBe(true);
    expect(grantedDrinks).toHaveLength(1);
    expect(grantedDrinks[0].rarityRank).toBeGreaterThanOrEqual(5);
    expect(specialRuntime.getDrinkFrequencyMultiplier()).toBeCloseTo(1.05, 3);
    expect(specialRuntime.getDrinkRarityBonus()).toBeCloseTo(0.05, 3);

    // Verifica distribuição exata 15% / 35% / 50% de pickTopThreeRareDrink
    expect(drinkSystem.pickTopThreeRareDrink(0.05).rarityRank).toBe(7);
    expect(drinkSystem.pickTopThreeRareDrink(0.25).rarityRank).toBe(6);
    expect(drinkSystem.pickTopThreeRareDrink(0.75).rarityRank).toBe(5);

    // Super: Velha Barreira -> 10 doses dobrando efeito -> 100% curada, mais lenta, 3x mais forte por 30s -> limpa stacks no final
    melissa.state.applyDamage(60);
    expect(melissa.state.currentHp).toBeLessThan(melissa.state.effectiveStats.maxHp);
    const baseStr = melissa.state.effectiveStats.strength;
    const baseMove = melissa.state.gameplayModifiers.moveSpeedMultiplier;

    meter.fill(6);
    let stacksCleared = false;
    const abilityRuntime = new AbilityRuntime({
      scene,
      player: melissa,
      meter,
      drunkEffect,
      onClearAllStacks: () => {
        stacksCleared = true;
        specialRuntime.clearPhaseStacks();
      },
    });
    expect(abilityRuntime.tryActivate()).toBe(true);
    // Avança doses até completar as 10 doses
    for (let i = 0; i < 20; i += 1) {
      abilityRuntime.update(200);
    }
    expect(melissa.abilityForm).toBe('old_melissa');
    expect(melissa.state.currentHp).toBe(melissa.state.effectiveStats.maxHp);
    expect(melissa.state.effectiveStats.strength).toBeCloseTo(baseStr * 3, 1);
    expect(melissa.state.gameplayModifiers.moveSpeedMultiplier).toBeLessThan(baseMove);
    expect(drunkEffect.setIntensity).toHaveBeenCalled();

    // Encerra os 30s -> perde todos os stacks acumulados
    abilityRuntime.update(30000);
    expect(abilityRuntime.isActive()).toBe(false);
    expect(stacksCleared).toBe(true);
    expect(specialRuntime.getEnemySlowMultiplier()).toBe(1);
    expect(specialRuntime.getDrinkFrequencyMultiplier()).toBe(1);
    expect(goldenScheduler.unlimitedDealers).toBe(false);
  });
});
