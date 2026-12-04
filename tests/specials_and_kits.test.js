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
          SHIFT: 16,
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
import { Player } from '../src/entities/Player.js';
import { AbilityRuntime } from '../src/systems/AbilityRuntime.js';
import { CharacterSpecialRuntime } from '../src/systems/CharacterSpecialRuntime.js';
import { DrinkSystem } from '../src/systems/DrinkSystem.js';
import { GoldenEventScheduler } from '../src/systems/GoldenEventScheduler.js';
import { InputController } from '../src/systems/InputController.js';
import { SpecialMeterSystem } from '../src/systems/SpecialMeterSystem.js';
import { SummonManager, computeFormationSpawnX } from '../src/systems/SummonManager.js';
import { UpgradeSystem } from '../src/systems/UpgradeSystem.js';
import { computeCssActionStyle } from '../src/ui/CssSpriteOverlay.js';

function createMockGraphics() {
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
    setVisible: vi.fn().mockReturnThis(),
    setScrollFactor: vi.fn().mockReturnThis(),
    setAngle: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
    scale: 1,
    scaleY: 1,
  };
}

function createMockScene() {
  const keys = new Map();
  return {
    logicalWidth: 960,
    logicalHeight: 540,
    input: {
      keyboard: {
        addKey: (code) => {
          if (!keys.has(code)) {
            keys.set(code, { code, isDown: false, _justDown: false });
          }
          return keys.get(code);
        },
      },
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
      graphics: () => createMockGraphics(),
      text: () => ({
        setOrigin: vi.fn().mockReturnThis(),
        setDepth: vi.fn().mockReturnThis(),
        setPosition: vi.fn().mockReturnThis(),
        setVisible: vi.fn().mockReturnThis(),
        destroy: vi.fn(),
      }),
    },
    physics: {
      add: {
        collider: vi.fn(),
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
    events: { on: vi.fn(), off: vi.fn(), emit: vi.fn() },
    tweens: { add: vi.fn() },
    _keys: keys,
  };
}

function createTargetEnemy(id, x = 250, y = 300) {
  return {
    id,
    destroyed: false,
    hp: 200,
    hits: [],
    state: { stats: { maxHp: 200, damageReduction: 0 } },
    isDead() {
      return this.hp <= 0;
    },
    getCombatOrigin() {
      return { x, y };
    },
    getHurtbox() {
      return { x: x - 16, y: y - 28, width: 32, height: 56 };
    },
    onHit(hitInfo) {
      this.hits.push(hitInfo);
      this.hp = Math.max(0, this.hp - (hitInfo.damage ?? 1));
      return true;
    },
  };
}

describe('Reformulação do Sistema de Especiais (Seção 5 — Opção A)', () => {
  it('fills hit meter progressively up to 6/6 and unlocks slots 1/6, 2/6, 3/6 and Super 6/6', () => {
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

    meter.fill(2);
    expect(meter.getSnapshot().slotReady[2]).toBe(true);
    expect(meter.getSnapshot().slotReady[3]).toBe(false);

    meter.fill(3);
    expect(meter.getSnapshot().slotReady[3]).toBe(true);
    expect(meter.getSnapshot().slotReady.super).toBe(false);

    meter.fill(6);
    expect(meter.getSnapshot().slotReady.super).toBe(true);
    expect(meter.spendSlot(2)).toBe(true);
    expect(meter.value).toBe(4);
    expect(meter.spendSlot('super')).toBe(false);
  });

  it('detects Shift+Z/X/C chords for Specials 1/2/3 and Shift+Space for Super', () => {
    const scene = createMockScene();
    const input = new InputController(scene);
    const Z = scene._keys.get(90);
    const X = scene._keys.get(88);
    const C = scene._keys.get(67);
    const SHIFT = scene._keys.get(16);
    const SPACE = scene._keys.get(32);

    // Especial 1: Shift + Z
    Z._justDown = true;
    Z.isDown = true;
    SHIFT.isDown = true;
    let intent = input.readCombatIntent(1000);
    expect(intent.specialSlot).toBe(1);
    expect(intent.attackType).toBeNull();

    // Especial 2: Shift + X
    Z._justDown = false;
    Z.isDown = false;
    X._justDown = true;
    X.isDown = true;
    intent = input.readCombatIntent(1300);
    expect(intent.specialSlot).toBe(2);

    // Especial 3: Shift + C
    X._justDown = false;
    X.isDown = false;
    C._justDown = true;
    C.isDown = true;
    intent = input.readCombatIntent(1600);
    expect(intent.specialSlot).toBe(3);

    // Super: Shift + Espaço
    C._justDown = false;
    C.isDown = false;
    SPACE.isDown = true;
    SPACE._justDown = true;
    intent = input.readCombatIntent(2000);
    expect(intent.superTrigger).toBe(true);
    expect(intent.specialAbility).toBe(true);
    expect(intent.specialSlot).toBeNull();
  });
});

describe('Piri — Clones, Formação, Mari, Perna e O Fit se Calou (10s)', () => {
  it('follows exact formation placement: side -> opposite -> expanding left of leftmost clone', () => {
    const first = computeFormationSpawnX(200, [], { spacing: 50, facing: 1 });
    expect(first.x).toBe(250);

    const s1 = { x: 250 };
    const second = computeFormationSpawnX(200, [s1], { spacing: 50, facing: 1 });
    expect(second.x).toBe(150);

    const s2 = { x: 150 };
    const third = computeFormationSpawnX(200, [s1, s2], { spacing: 50, facing: 1 });
    expect(third.x).toBe(100);

    const s3 = { x: 100 };
    const fourth = computeFormationSpawnX(200, [s1, s2, s3], { spacing: 50, facing: 1 });
    expect(fourth.x).toBe(50);
  });

  it('spawns Piri clones (50% basic_only), Mari (100% mixed_combos), Perna (125% combos_only) and boards/explodes them in O Fit se Calou', () => {
    const scene = createMockScene();
    const piri = new Player(scene, 200, 300, getCharacterById('piri'), PHYSICS);
    const meter = new SpecialMeterSystem();
    const summons = new SummonManager({ scene });
    const specials = new CharacterSpecialRuntime({
      scene,
      player: piri,
      meter,
      summonManager: summons,
    });

    // Especial 1: 2 clones com 50% de todos os stats
    meter.fill(6);
    expect(specials.tryActivateSlot(1)).toBe(true);
    expect(summons.getActiveSummons()).toHaveLength(2);
    const clone = summons.getActiveSummons()[0];
    expect(clone.maxHp).toBe(Math.round(piri.state.effectiveStats.maxHp * 0.5));
    expect(clone.strength).toBeCloseTo(piri.state.effectiveStats.strength * 0.5, 2);
    expect(clone.combatMode).toBe('basic_only');
    expect(clone.selectNextAttack().isCombo).toBe(false);

    // Especial 2: Chamar Cipaquers (1ª ativação: Mary, 100% stats, mixed_combos)
    expect(specials.tryActivateSlot(2)).toBe(true);
    const mary = summons.getActiveSummons().find((s) => s.kind === 'mary');
    expect(mary.maxHp).toBe(piri.state.effectiveStats.maxHp);
    expect(mary.strength).toBe(piri.state.effectiveStats.strength);
    expect(mary.combatMode).toBe('mixed_combos');

    // Especial 3: Perna (125% stats, combos_only)
    expect(specials.tryActivateSlot(3)).toBe(true);
    const perna = summons.getActiveSummons().find((s) => s.kind === 'perna');
    expect(perna.maxHp).toBe(Math.round(piri.state.effectiveStats.maxHp * 1.25));
    expect(perna.strength).toBeCloseTo(piri.state.effectiveStats.strength * 1.25, 2);
    expect(perna.combatMode).toBe('combos_only');
    expect(perna.selectNextAttack().isCombo).toBe(true);

    // Super: O Fit se Calou (10s) embarca todos os 4 e explode tudo ao terminar
    const enemy = createTargetEnemy('e1', 230, 300);
    meter.fill(6);
    const ability = new AbilityRuntime({
      scene,
      player: piri,
      summonManager: summons,
      meter,
      getTargets: () => [enemy],
    });
    expect(ability.tryActivate()).toBe(true);
    expect(piri.abilityForm).toBe('car_loaded');
    expect(summons.getBoardedCount()).toBe(4);

    // Avança 10 segundos -> explosão remove todos os clones embarcados
    ability.update(10050);
    expect(ability.isActive()).toBe(false);
    expect(summons.getActiveSummons()).toHaveLength(0);
    expect(enemy.hits.length).toBeGreaterThan(0);

    piri.destroy();
  });
});

describe('Tonegi — Pisa Ligeiro (2x), O que você faria (Slow-Mo P&B), MOBIZILLA e Revolução Armada', () => {
  it('runs all 3 reformulated Specials + Revolução Armada Super cleanly', () => {
    const scene = createMockScene();
    scene.game = { canvas: { style: { filter: '' } } };
    const tonegiData = getCharacterById('tonegi');
    const butcherScale = getCharacterById('acougue').multipliers.bodyScale;
    const tonegi = new Player(scene, 200, 300, tonegiData, PHYSICS);
    expect(tonegi.state.gameplayModifiers.moveSpeedMultiplier).toBeCloseTo(
      tonegiData.multipliers.moveSpeed,
      2
    );
    expect(tonegi.state.gameplayModifiers.attackSpeedMultiplier).toBeGreaterThan(1.2);

    const meter = new SpecialMeterSystem();
    const cssOverlay = { show: vi.fn(), sync: vi.fn(), hide: vi.fn() };
    const enemy = createTargetEnemy('e1', 240, 300);
    const specials = new CharacterSpecialRuntime({
      scene,
      player: tonegi,
      meter,
      cssOverlay,
      getTargets: () => [enemy],
    });
    scene.characterSpecialRuntime = specials;

    const baseMove = tonegi.state.gameplayModifiers.moveSpeedMultiplier;
    const baseAtk = tonegi.state.gameplayModifiers.attackSpeedMultiplier;
    const baseScale = tonegi.state.gameplayModifiers.bodyScale;

    // Especial 1: Pisa Ligeiro (5s) -> formiga CSS + 2x velocidade, sem slow-mo
    meter.fill(6);
    expect(specials.tryActivateSlot(1)).toBe(true);
    expect(tonegi.abilityForm).toBe('ant_css');
    expect(cssOverlay.show).toHaveBeenCalled();
    expect(specials.getTimeScales()).toEqual({ worldTimeScale: 1, playerTimeScale: 1 });
    expect(tonegi.state.gameplayModifiers.moveSpeedMultiplier).toBeCloseTo(baseMove * 2, 2);
    specials.update(5100);
    expect(tonegi.abilityForm).toBeNull();
    expect(tonegi.state.gameplayModifiers.moveSpeedMultiplier).toBeCloseTo(baseMove, 2);

    // Especial 2: O que você faria nesta situação? (queijo CSS + slow-mo 2x menos devagar + P&B)
    expect(specials.tryActivateSlot(2)).toBe(true);
    expect(tonegi.abilityForm).toBe('cheese_css');
    const cssStyle = computeCssActionStyle({ pose: 'light', facing: 1 });
    expect(cssStyle.transform).toContain('scaleX');
    expect(cssStyle.filter).toContain('brightness');
    const scales = specials.getTimeScales();
    expect(scales.worldTimeScale).toBeCloseTo(0.2, 3);
    expect(scales.playerTimeScale).toBeCloseTo(2 / 3, 3);
    expect(scene.game.canvas.style.filter).toContain('grayscale(100%)');

    // Especial 3: MOBIZILLA (ultra dash AoE)
    expect(specials.tryActivateSlot(3)).toBe(true);
    expect(tonegi.abilityForm).toBe('mobi_dash');
    specials.update(100);
    expect(enemy.hits.length).toBeGreaterThan(0);
    specials.update(700);
    expect(tonegi.abilityForm).toBeNull();

    // Super: Revolução Armada (10s invulnerável, escala do Açougueiro, bloqueia especiais)
    meter.fill(6);
    const ability = new AbilityRuntime({
      scene,
      player: tonegi,
      meter,
    });
    scene.abilityRuntime = ability;
    expect(ability.tryActivate()).toBe(true);
    expect(tonegi.isInvulnerable()).toBe(true);
    expect(tonegi.abilityForm).toBe('revolution');
    expect(tonegi.state.gameplayModifiers.moveSpeedMultiplier).toBeCloseTo(baseMove * 1.5, 2);
    expect(tonegi.state.gameplayModifiers.attackSpeedMultiplier).toBeCloseTo(baseAtk * 1.5, 2);
    expect(tonegi.state.gameplayModifiers.bodyScale).toBeCloseTo(butcherScale, 2);
    expect(specials.tryActivateSlot(1)).toBe(false);

    ability.update(10050);
    expect(ability.isActive()).toBe(false);
    expect(tonegi.state.gameplayModifiers.moveSpeedMultiplier).toBeCloseTo(baseMove, 2);
    expect(tonegi.state.gameplayModifiers.bodyScale).toBeCloseTo(baseScale, 2);

    tonegi.destroy();
  });
});

describe('Melissa — Nova Jogável, MILO HOJE, PAULISSA, PRIVILÉGIO WOKE e Velha Barreira (30s)', () => {
  it('registers Melissa in CHARACTERS and executes all 3 Specials + Velha Barreira Super cleanly', () => {
    expect(CHARACTERS.some((c) => c.id === 'melissa')).toBe(true);

    const scene = createMockScene();
    const melissa = new Player(scene, 200, 300, getCharacterById('melissa'), PHYSICS);
    const meter = new SpecialMeterSystem();
    const upgradeSystem = new UpgradeSystem({ seed: 42 });
    const goldenScheduler = new GoldenEventScheduler({ seed: 42 });
    const drinkSystem = new DrinkSystem({ seed: 42 });
    const grantedDrinks = [];
    const specials = new CharacterSpecialRuntime({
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
    expect(specials.tryActivateSlot(1)).toBe(true);
    expect(specials.getEnemySlowMultiplier()).toBeCloseTo(0.9, 3);

    // Especial 2: PAULISSA (upgrade raro + +5% revendedor sem limite)
    expect(specials.tryActivateSlot(2)).toBe(true);
    expect(upgradeSystem.getAcquiredUpgrades().length).toBe(1);
    expect(goldenScheduler.unlimitedDealers).toBe(true);
    expect(goldenScheduler.phaseDealerChanceBonus).toBeCloseTo(0.05, 3);

    // Especial 3: PRIVILÉGIO WOKE (top-3 rare drink 50/35/15 + +5% freq/rarity)
    expect(specials.tryActivateSlot(3)).toBe(true);
    expect(grantedDrinks.length).toBe(1);
    expect(grantedDrinks[0].rarityRank).toBeGreaterThanOrEqual(5);
    expect(specials.getDrinkFrequencyMultiplier()).toBeCloseTo(1.05, 3);
    expect(specials.getDrinkRarityBonus()).toBeCloseTo(0.05, 3);

    // Verifica pesos exatos 15% mais raro / 35% 2º mais raro / 50% 3º mais raro
    expect(drinkSystem.pickTopThreeRareDrink(0.05).rarityRank).toBe(7);
    expect(drinkSystem.pickTopThreeRareDrink(0.3).rarityRank).toBe(6);
    expect(drinkSystem.pickTopThreeRareDrink(0.8).rarityRank).toBe(5);

    // Super: Velha Barreira (10 doses -> forma velha 100% cura, mais lenta, 3x força por 30s -> limpa stacks no fim)
    melissa.state.applyDamage(60);
    expect(melissa.state.currentHp).toBeLessThan(melissa.state.effectiveStats.maxHp);
    const baseStr = melissa.state.effectiveStats.strength;
    const baseMove = melissa.state.gameplayModifiers.moveSpeedMultiplier;
    let clearedStacks = false;
    meter.fill(6);
    const ability = new AbilityRuntime({
      scene,
      player: melissa,
      meter,
      onClearAllStacks: () => {
        clearedStacks = true;
        specials.clearPhaseStacks();
      },
    });

    expect(ability.tryActivate()).toBe(true);
    // Simula as 10 doses rápidas
    for (let i = 0; i < 12; i += 1) {
      ability.update(400);
    }
    expect(melissa.abilityForm).toBe('old_melissa');
    expect(melissa.state.currentHp).toBe(melissa.state.effectiveStats.maxHp);
    expect(melissa.state.effectiveStats.strength).toBeCloseTo(baseStr * 3, 1);
    expect(melissa.state.gameplayModifiers.moveSpeedMultiplier).toBeLessThan(baseMove);

    // Ao encerrar os 30s, perde todos os stacks acumulados
    ability.update(30500);
    expect(ability.isActive()).toBe(false);
    expect(clearedStacks).toBe(true);
    expect(specials.getEnemySlowMultiplier()).toBe(1);
    expect(specials.getDrinkFrequencyMultiplier()).toBe(1);

    melissa.destroy();
  });
});
