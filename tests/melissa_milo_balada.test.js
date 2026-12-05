import { describe, expect, it, vi } from 'vitest';
import { getSpecialForSlot } from '../src/data/specials.js';
import { ABILITIES } from '../src/data/abilities.js';
import { AbilityRuntime } from '../src/systems/AbilityRuntime.js';
import { CharacterSpecialRuntime } from '../src/systems/CharacterSpecialRuntime.js';

function createMockGraphics() {
  return {
    setDepth() {
      return this;
    },
    setScrollFactor() {
      return this;
    },
    fillStyle() {
      return this;
    },
    fillRect: vi.fn(),
    fillTriangle: vi.fn(),
    fillCircle: vi.fn(),
    lineStyle() {
      return this;
    },
    lineBetween: vi.fn(),
    clear: vi.fn(),
    destroy: vi.fn(),
  };
}

function createMockScene() {
  const createdGraphics = [];
  return {
    logicalWidth: 960,
    logicalHeight: 540,
    createdGraphics,
    combatSystem: { cancel: vi.fn() },
    add: {
      graphics: vi.fn(() => {
        const g = createMockGraphics();
        createdGraphics.push(g);
        return g;
      }),
      text: vi.fn(() => ({
        setOrigin() {
          return this;
        },
        setDepth() {
          return this;
        },
        destroy: vi.fn(),
        x: 0,
        y: 0,
      })),
    },
    tweens: {
      add: vi.fn(),
    },
  };
}

describe('Melissa Especial 1 — MILO HOJE (Balada)', () => {
  it('define danceDurationMs=2200 e descrição de balada sem referência a balsa', () => {
    const spec = getSpecialForSlot('melissa', 1);
    expect(spec).toBeTruthy();
    expect(spec.id).toBe('milo_hoje');
    expect(spec.danceDurationMs).toBe(2200);
    expect(spec.description.toLowerCase()).toContain('balada');
    expect(spec.description.toLowerCase()).not.toContain('balsa');
  });

  it('pausa toda a ação durante os 2200 ms, exibe luzes de balada e aplica sono/lentidão ao concluir', () => {
    const scene = createMockScene();
    const player = {
      state: { characterId: 'melissa' },
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      isDead: () => false,
      getCombatOrigin: () => ({ x: 300, y: 340 }),
      playSpecialPose: vi.fn(),
      setRotation: vi.fn(function (r) {
        this.rotation = r;
      }),
      setScale: vi.fn(function (sx, sy) {
        this.scaleX = sx;
        this.scaleY = sy;
      }),
      _endDash: vi.fn(),
      body: { setVelocity: vi.fn(), setVelocityX: vi.fn(), setVelocityY: vi.fn() },
    };
    const enemy = {
      destroyed: false,
      isDead: () => false,
      getCombatOrigin: () => ({ x: 520, y: 340 }),
      sleepyStacks: 0,
    };
    const specialMeter = {
      canSpend: () => true,
      spend: vi.fn(() => true),
    };
    const effects = {
      announce: vi.fn(),
      sparks: vi.fn(),
      ring: vi.fn(),
      floatingText: vi.fn(),
    };

    const runtime = new CharacterSpecialRuntime({
      scene,
      player,
      meter: specialMeter,
      effects,
      getTargets: () => [enemy],
    });

    const activated = runtime.tryActivateSlot(1);
    expect(activated).toBe(true);
    expect(scene.combatSystem.cancel).toHaveBeenCalledTimes(1);
    expect(player.playSpecialPose).toHaveBeenCalledWith('special', 2200);
    expect(runtime.isActionPaused()).toBe(true);
    expect(runtime.getTimeScales()).toEqual({ worldTimeScale: 0, playerTimeScale: 0 });
    expect(scene.createdGraphics.length).toBe(2); // overlay noturno + camada de luzes/globo
    expect(runtime.phaseStacks.miloSlowStacks).toBe(0);

    // Avança metade do tempo: ainda pausado e sem aplicar o sono
    runtime.update(1100);
    expect(runtime.isActionPaused()).toBe(true);
    expect(runtime.phaseStacks.miloSlowStacks).toBe(0);
    expect(scene.createdGraphics[1].fillTriangle).toHaveBeenCalled();

    // Conclui os 2200 ms: encerra pausa, restaura pose e aplica sono/lentidão
    runtime.update(1100);
    expect(runtime.isActionPaused()).toBe(false);
    expect(runtime.getTimeScales()).toEqual({ worldTimeScale: 1, playerTimeScale: 1 });
    expect(runtime.phaseStacks.miloSlowStacks).toBe(1);
    expect(enemy.sleepyStacks).toBe(1);
    expect(runtime.getEnemySlowMultiplier()).toBeCloseTo(0.9, 5);
    expect(player.rotation).toBe(0);
    expect(player.scaleX).toBe(1);
    expect(player.scaleY).toBe(1);
    expect(scene.createdGraphics[0].destroy).toHaveBeenCalled();
    expect(scene.createdGraphics[1].destroy).toHaveBeenCalled();
  });

  it('pausa a ação da arena durante o gole de Velho Barreiro (sem luzes de balada) e retoma ao virar Melissa Velha', () => {
    const scene = createMockScene();
    const player = {
      isDead: () => false,
      getCombatOrigin: () => ({ x: 300, y: 340 }),
      setAbilityState: vi.fn(),
      _endDash: vi.fn(),
      body: { setVelocity: vi.fn(), setVelocityX: vi.fn(), setVelocityY: vi.fn() },
      state: {
        ability: ABILITIES.velha_barreira,
        effectiveStats: { maxHp: 120 },
        heal: vi.fn(),
        setAbilityModifiers: vi.fn(),
      },
    };
    const effects = {
      announce: vi.fn(),
      flash: vi.fn(),
      shake: vi.fn(),
      ring: vi.fn(),
    };
    const drunkEffect = { setIntensity: vi.fn() };
    const runtime = new AbilityRuntime({
      scene,
      player,
      effects,
      drunkEffect,
      meter: { spend: vi.fn(() => true), isReady: () => true, reset: vi.fn() },
    });

    const activated = runtime.tryActivate();
    expect(activated).toBe(true);
    expect(scene.combatSystem.cancel).toHaveBeenCalledTimes(1);
    expect(runtime.isActionPaused()).toBe(true);
    expect(scene.createdGraphics.length).toBe(0); // sem luzes de balada

    // Avança doses até completar a transformação em Melissa Velha
    for (let i = 0; i < 30 && runtime.isActionPaused(); i++) {
      runtime.update(200);
    }

    expect(runtime.isActionPaused()).toBe(false);
    expect(runtime.velhaState?.phase).toBe('old_form');
    expect(player.state.heal).toHaveBeenCalledWith(120);
  });
});
