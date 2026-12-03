import { describe, expect, it, vi } from 'vitest';
import { getAbilityById } from '../src/data/abilities.js';
import {
  CameraDirector,
  resolveSpecialFocusProfile,
  stepSpecialFocusState,
} from '../src/scenes/controllers/CameraDirector.js';
import { collectActiveHudEffects } from '../src/scenes/controllers/DrinkEncounterController.js';
import { AbilityRuntime } from '../src/systems/AbilityRuntime.js';
import { CharacterSpecialRuntime } from '../src/systems/CharacterSpecialRuntime.js';
import {
  SPECIAL_METER_CONFIG,
  SpecialMeterSystem,
} from '../src/systems/SpecialMeterSystem.js';
import {
  formatDetailedActiveEffects,
  shouldShowEffectProgressBar,
} from '../src/ui/hud/HudRightColumn.js';

function createMockPlayer(characterId = 'tonegi', abilityId = 'revolucao') {
  return {
    x: 420,
    y: 360,
    facing: 1,
    abilityForm: null,
    state: {
      characterId,
      ability: getAbilityById(abilityId),
      multipliers: { bodyScale: 1 },
      setSpecialModifiers: vi.fn(),
      setAbilityModifiers: vi.fn(),
      getSnapshot: () => ({ hp: 100, maxHp: 100 }),
    },
    body: {
      setAllowGravity: vi.fn(),
      setVelocityX: vi.fn(),
      setVelocityY: vi.fn(),
      velocity: { x: 0, y: 0 },
    },
    isDead: () => false,
    getCombatOrigin: () => ({ x: 420, y: 360 }),
    playSpecialPose: vi.fn(),
    setAbilityState: vi.fn(),
    clearAbilityState: vi.fn(),
    syncBodyScale: vi.fn(),
  };
}

function createMockCameraScene(player) {
  const cam = {
    zoom: 1,
    scrollX: 120,
    scrollY: 0,
    rotation: 0,
    setZoom(z) {
      this.zoom = z;
    },
    setScroll(x, y) {
      this.scrollX = x;
      this.scrollY = y;
    },
    setRotation(r) {
      this.rotation = r;
    },
  };
  const scene = {
    logicalWidth: 960,
    logicalHeight: 540,
    runEnded: false,
    pauseMenuOpen: false,
    hitstopTimerMs: 0,
    player,
    cameras: { main: cam },
    physics: {
      world: {
        pause: vi.fn(),
        resume: vi.fn(),
        setBounds: vi.fn(),
        timeScale: 1,
      },
    },
    shopSystem: { isOpen: () => false },
  };
  scene.cameraDirector = new CameraDirector(scene);
  scene._triggerSpecialDramaticFocus = (opts) =>
    scene.cameraDirector.triggerSpecialDramaticFocus(opts);
  scene._triggerSpecialZoomOnly = (opts) =>
    scene.cameraDirector.triggerSpecialZoomOnly(opts);
  return scene;
}

describe('Issue #5 — Rebalanceamento de carga (3x)', () => {
  it('reduces basic, combo and summon gains by exactly 3x', () => {
    expect(SPECIAL_METER_CONFIG.CHARGE_DIVISOR).toBe(3);
    expect(SPECIAL_METER_CONFIG.HIT_GAIN_BASIC).toBeCloseTo(0.34 / 3, 6);
    expect(SPECIAL_METER_CONFIG.HIT_GAIN_COMBO).toBeCloseTo(0.58 / 3, 6);
    expect(SPECIAL_METER_CONFIG.HIT_GAIN_SUMMON).toBeCloseTo(0.17 / 3, 6);

    const meter = new SpecialMeterSystem();
    // Antes 3 hits básicos já fechavam 1 segmento (1.02 >= 1); agora 3 hits rendem ~0.34
    for (let i = 0; i < 3; i += 1) {
      meter.addHit();
    }
    expect(meter.value).toBeCloseTo(0.34, 5);
    expect(meter.canActivateSlot(1)).toBe(false);

    // Exige 3x mais hits (9 hits básicos) para atingir 1 segmento
    for (let i = 0; i < 6; i += 1) {
      meter.addHit();
    }
    expect(meter.value).toBeCloseTo(1.02, 5);
    expect(meter.canActivateSlot(1)).toBe(true);
  });
});

describe('Issue #5 — Pausa dramática e zoom cinematográfico no CameraDirector', () => {
  it('uses higher pause duration and zoom for Super than normal specials', () => {
    const normal = resolveSpecialFocusProfile(false);
    const superProf = resolveSpecialFocusProfile(true);

    expect(normal.pauseMs).toBe(1200);
    expect(normal.zoom).toBeCloseTo(1.45, 3);
    expect(superProf.pauseMs).toBe(2000);
    expect(superProf.zoom).toBeCloseTo(1.75, 3);
    expect(superProf.pauseMs).toBeGreaterThan(normal.pauseMs);
    expect(superProf.zoom).toBeGreaterThan(normal.zoom);
  });

  it('pauses physics, zooms onto player during freeze, invokes onComplete at end and hands off smooth return', () => {
    const player = createMockPlayer();
    const scene = createMockCameraScene(player);
    const onComplete = vi.fn();

    const started = scene.cameraDirector.triggerSpecialDramaticFocus({
      isSuper: false,
      direction: 1,
      onComplete,
    });
    expect(started).toBe(true);
    expect(scene.physics.world.pause).toHaveBeenCalledTimes(1);
    expect(scene.cameraDirector.isSpecialFreezeActive()).toBe(true);

    // Avança metade da pausa (600ms): ainda congelado, zoom aproximando, onComplete não disparou
    for (let i = 0; i < 12; i += 1) {
      expect(scene.cameraDirector.stepSpecialFreeze(50)).toBe(true);
    }
    expect(scene.cameras.main.zoom).toBeGreaterThan(1.3);
    expect(onComplete).not.toHaveBeenCalled();

    // Avança o restante (600ms): completa freeze, retoma física, dispara onComplete e transfere para _cameraImpact
    for (let i = 0; i < 12; i += 1) {
      scene.cameraDirector.stepSpecialFreeze(50);
    }
    expect(scene.cameraDirector.isSpecialFreezeActive()).toBe(false);
    expect(scene.physics.world.resume).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(scene._cameraImpact.currentZoom).toBeGreaterThan(1.4);
    expect(scene._cameraImpact.holdTimerMs).toBeGreaterThan(0);

    // Após o freeze, updateFollowAndBounds retorna suavemente à câmera padrão (1.0x)
    for (let i = 0; i < 60; i += 1) {
      scene.cameraDirector.updateFollowAndBounds({
        delta: 50,
        playerOrigin: player.getCombatOrigin(),
        camScrollXBefore: scene.cameras.main.scrollX,
      });
    }
    expect(scene.cameras.main.zoom).toBeCloseTo(1.0, 2);
  });

  it('triggers super-flash freeze before executing CharacterSpecialRuntime and AbilityRuntime', () => {
    const player = createMockPlayer('tonegi', 'revolucao');
    const scene = createMockCameraScene(player);
    const meter = new SpecialMeterSystem();
    meter.fill(6);

    const specialRuntime = new CharacterSpecialRuntime({ scene, player, meter });
    expect(specialRuntime.tryActivateSlot(1)).toBe(true);
    expect(scene.cameraDirector.isSpecialFreezeActive()).toBe(true);
    // Transformação só ativa após terminar a pausa de 1200ms
    expect(specialRuntime.activeTransform).toBeNull();
    scene.cameraDirector.stepSpecialFreeze(1200);
    expect(specialRuntime.activeTransform?.type).toBe('tonegi_pisa_ligeiro');

    // Agora testa Super (6/6) com pausa de 2000ms e zoom 1.75x
    meter.fill(6);
    const abilityRuntime = new AbilityRuntime({ scene, player, meter });
    expect(abilityRuntime.tryActivate()).toBe(true);
    expect(scene._specialFreeze?.isSuper).toBe(true);
    expect(scene._specialFreeze?.targetZoom).toBeCloseTo(1.75, 3);
    expect(abilityRuntime.isActive()).toBe(false);

    scene.cameraDirector.stepSpecialFreeze(2000);
    expect(abilityRuntime.isActive()).toBe(true);
  });

  it('keeps zoom simultaneously during MILO HOJE dance, waits 1s before Paulo in PAULISSA, and uses 1s pause + drinking zoom on Velha Barreira', () => {
    const player = createMockPlayer('melissa', 'velha_barreira');
    const scene = createMockCameraScene(player);
    const meter = new SpecialMeterSystem();
    meter.fill(6);

    const upgradeSystem = {
      grantRandomRareUpgrade: vi.fn(() => ({ id: 'u1', name: 'Óculos do Paulo' })),
    };
    const specialRuntime = new CharacterSpecialRuntime({
      scene,
      player,
      meter,
      upgradeSystem,
    });
    const playPauloGiftSpy = vi.spyOn(specialRuntime.melissaVisuals, 'playPauloGift');

    // Especial 1 (MILO HOJE): sem _specialFreeze extra, mas zoom 1.45x avança JUNTO com a pausa da dança
    expect(specialRuntime.tryActivateSlot(1)).toBe(true);
    expect(scene.cameraDirector.isSpecialFreezeActive()).toBe(false);
    expect(specialRuntime.isActionPaused()).toBe(true);
    for (let i = 0; i < 10; i += 1) {
      scene.cameraDirector.stepCameraImpactDuringPause(50);
    }
    expect(scene.cameras.main.zoom).toBeGreaterThan(1.3);

    // Conclui a pausa própria do MILO HOJE e o zoom volta ao normal
    specialRuntime.update(2500);
    scene.cameraDirector.stepCameraImpactDuringPause(2000);
    expect(specialRuntime.isActionPaused()).toBe(false);
    expect(scene._cameraImpact.holdTimerMs).toBe(0);

    // Especial 2 (PAULISSA): 1s da Melissa parada sob zoom 1.45x antes de chamar o Paulo (total 2.2s)
    expect(specialRuntime.tryActivateSlot(2)).toBe(true);
    expect(scene.cameraDirector.isSpecialFreezeActive()).toBe(true);
    expect(scene._specialFreeze?.totalMs).toBe(2200);
    expect(scene._specialFreeze?.targetZoom).toBeCloseTo(1.45, 3);

    // Antes de 1000ms: Paulo ainda não veio
    scene.cameraDirector.stepSpecialFreeze(900);
    expect(playPauloGiftSpy).not.toHaveBeenCalled();
    expect(upgradeSystem.grantRandomRareUpgrade).not.toHaveBeenCalled();

    // Ao completar 1000ms: Paulo entra e entrega o presente ainda dentro da pausa
    scene.cameraDirector.stepSpecialFreeze(150);
    expect(playPauloGiftSpy).toHaveBeenCalledTimes(1);
    expect(upgradeSystem.grantRandomRareUpgrade).toHaveBeenCalledTimes(1);
    expect(specialRuntime.phaseStacks.paulissaStacks).toBe(1);
    expect(scene.cameraDirector.isSpecialFreezeActive()).toBe(true);

    // Finaliza pausa do PAULISSA
    scene.cameraDirector.stepSpecialFreeze(1200);
    expect(scene.cameraDirector.isSpecialFreezeActive()).toBe(false);

    // Super (Velha Barreira): pausinha inicial de 1s + zoom 1.75x mantido durante fase drinking
    meter.fill(6);
    const abilityRuntime = new AbilityRuntime({ scene, player, meter });
    expect(abilityRuntime.tryActivate()).toBe(true);
    expect(scene._specialFreeze?.isSuper).toBe(true);
    expect(scene._specialFreeze?.totalMs).toBe(1000);
    expect(scene._specialFreeze?.targetZoom).toBeCloseTo(1.75, 3);
    expect(abilityRuntime.isActive()).toBe(false);

    scene.cameraDirector.stepSpecialFreeze(1000);
    expect(abilityRuntime.isActive()).toBe(true);
    expect(abilityRuntime.isActionPaused()).toBe(true);
    expect(scene._cameraImpact?.holdTimerMs).toBeGreaterThan(0);
  });

  it('stepSpecialFocusState interpolates zoom and marks completion cleanly', () => {
    const { state, completed } = stepSpecialFocusState(
      {
        remainingMs: 100,
        currentZoom: 1.0,
        targetZoom: 1.75,
        currentRotation: 0,
        targetRotation: 0.02,
        zoomInLerp: 0.2,
      },
      100
    );
    expect(completed).toBe(true);
    expect(state.remainingMs).toBe(0);
    expect(state.currentZoom).toBeGreaterThan(1.0);
  });
});

describe('Issue #5 — Integração de buffs de especiais e supers na HUD', () => {
  it('exposes temporary special buffs, Melissa phase stacks and Super buffs with special names and clears on expiry', () => {
    const player = createMockPlayer('melissa', 'velha_barreira');
    const meter = new SpecialMeterSystem();
    meter.fill(6);

    const specialRuntime = new CharacterSpecialRuntime({ player, meter });
    // Simula stacks de fase da Melissa
    specialRuntime.phaseStacks.miloSlowStacks = 2;
    specialRuntime.phaseStacks.paulissaStacks = 1;
    specialRuntime.phaseStacks.wokeStacks = 3;

    const melissaBuffs = specialRuntime.getActiveBuffs();
    expect(melissaBuffs.map((b) => b.name)).toEqual([
      'MILO HOJE',
      'PAULISSA',
      'PRIVILÉGIO WOKE',
    ]);
    expect(melissaBuffs.every((b) => b.isPhaseBuff && b.sourceType === 'special')).toBe(
      true
    );

    specialRuntime.clearPhaseStacks();
    expect(specialRuntime.getActiveBuffs()).toEqual([]);

    // Testa Super ativo na HUD e remoção ao expirar
    const abilityRuntime = new AbilityRuntime({ scene: null, player, meter });
    expect(abilityRuntime.tryActivate()).toBe(true);
    const superBuffs = abilityRuntime.getActiveBuffs();
    expect(superBuffs).toHaveLength(1);
    expect(superBuffs[0].name).toBe('Velha Barreira');
    expect(superBuffs[0].sourceType).toBe('super');

    abilityRuntime.update(31000);
    expect(abilityRuntime.getActiveBuffs()).toEqual([]);
  });

  it('merges drink buffs, special buffs and super buffs in collectActiveHudEffects and formats special names', () => {
    const fakeScene = {
      drinkEffectManager: {
        getActiveEffects: () => [
          { name: 'Corote', effectSummary: '+2 Força', remainingMs: 4000, durationMs: 8000 },
        ],
      },
      specialRuntime: {
        getActiveBuffs: () => [
          {
            name: 'Pisa Ligeiro',
            sourceType: 'special',
            effectSummary: '+100% VEL. / ATQ.',
            remainingMs: 3000,
            durationMs: 5000,
          },
        ],
      },
      abilityRuntime: {
        getActiveBuffs: () => [
          {
            name: 'Revolução Armada',
            sourceType: 'super',
            effectSummary: 'Invulnerável · +50% VEL. / ATQ.',
            remainingMs: 7000,
            durationMs: 10000,
          },
        ],
      },
    };

    const merged = collectActiveHudEffects(fakeScene);
    expect(merged).toHaveLength(3);

    const formatted = formatDetailedActiveEffects(merged);
    expect(formatted[0]).toBe('Corote\n   +2 Força');
    expect(formatted[1]).toBe('✦ Pisa Ligeiro\n   +100% VEL. / ATQ.');
    expect(formatted[2]).toBe('★ Revolução Armada\n   Invulnerável · +50% VEL. / ATQ.');

    // Buffs de fase não exibem barra de progresso; buffs temporários exibem
    expect(
      shouldShowEffectProgressBar({ name: 'MILO HOJE', isPhaseBuff: true, durationMs: 1 })
    ).toBe(false);
    expect(
      shouldShowEffectProgressBar({ name: 'Pisa Ligeiro', durationMs: 5000, remainingMs: 2500 })
    ).toBe(true);
  });
});
