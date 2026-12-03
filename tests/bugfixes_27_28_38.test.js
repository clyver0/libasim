import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Input: { Keyboard: { KeyCodes: {} } },
    Math: { Clamp: (v, min, max) => Math.min(max, Math.max(min, v)) },
  },
}));

import { PHYSICS } from '../src/constants/physics.js';
import { SummonFighter } from '../src/entities/SummonFighter.js';
import { MainScene } from '../src/scenes/MainScene.js';
import { PhaseShopProgressionController } from '../src/scenes/controllers/PhaseShopProgressionController.js';
import { AbilityRuntime } from '../src/systems/AbilityRuntime.js';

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
    destroy: vi.fn(),
  };
}

function createMockScene(groundTopY = 500) {
  return {
    add: {
      rectangle: vi.fn((x, y, w, h) => {
        const body = {
          x: x - w / 2,
          y: y - h / 2,
          width: w,
          height: h,
          halfWidth: w / 2,
          halfHeight: h / 2,
          velocity: { x: 0, y: 0 },
          blocked: { down: false, left: false, right: false },
          touching: { down: false },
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
          setCollideWorldBounds: vi.fn(),
          setAllowGravity: vi.fn(),
          setDragX: vi.fn(),
          setMaxVelocity: vi.fn(),
        };
        return {
          x,
          y,
          body,
          setVisible: vi.fn(),
          setPosition: vi.fn(function (nx, ny) {
            this.x = nx;
            this.y = ny;
          }),
          destroy: vi.fn(),
        };
      }),
      graphics: vi.fn(() => createMockGraphics()),
      text: vi.fn(() => ({
        setOrigin: vi.fn(),
        setDepth: vi.fn(),
        setPosition: vi.fn(),
        setVisible: vi.fn(),
        destroy: vi.fn(),
      })),
    },
    physics: { add: { existing: vi.fn() } },
    trackSystem: { findSafeGroundXAfter: vi.fn(() => 360) },
    audio: { play: vi.fn() },
    effects: { pitBounce: vi.fn() },
    _groundTopY: groundTopY,
  };
}

function createMockOwner() {
  return {
    facing: 1,
    characterId: 'piri',
    isDead: () => false,
    getCombatOrigin: () => ({ x: 100, y: 460 }),
    state: {
      getStatsSnapshot: () => ({ maxHp: 100, strength: 10 }),
      getModifierSnapshot: () => ({
        moveSpeedMultiplier: 1,
        attackSpeedMultiplier: 1,
        bodyScale: 1,
      }),
    },
  };
}

describe('Bugfix #27 — Clones do Piri sofrem dano e pulam ao cair em buracos', () => {
  it('aplica dano de buraco e realiza bounce de recuperação em vez de teleportar para o dono', () => {
    const scene = createMockScene(500);
    const owner = createMockOwner();
    const clone = new SummonFighter(scene, 240, 540, {
      id: 'clone-1',
      owner,
      statRatio: 0.5,
    });
    const initialHp = clone.currentHp;

    // Posiciona o clone abaixo do limite de trigger do buraco
    clone.body.y =
      500 + PHYSICS.PIT_HAZARD.TRIGGER_DEPTH_BELOW_GROUND - clone.body.height + 4;
    clone.update(16, {
      layout: { ground: { y: 520, height: 40 } },
    });

    expect(clone.currentHp).toBe(initialHp - PHYSICS.PIT_HAZARD.DAMAGE);
    expect(clone.body.velocity.y).toBe(PHYSICS.PIT_HAZARD.BOUNCE_VELOCITY_Y);
    expect(clone.body.velocity.x).toBeGreaterThanOrEqual(
      PHYSICS.PIT_HAZARD.BOUNCE_FORWARD_VX
    );
    expect(clone.body.x).toBeGreaterThan(200); // não teleportou para owner.x (100)
    expect(scene.audio.play).toHaveBeenCalled();
    expect(scene.effects.pitBounce).toHaveBeenCalled();
  });

  it('mata o clone com motivo "pit" quando o dano de buraco zera o HP', () => {
    const scene = createMockScene(500);
    const owner = createMockOwner();
    const onDeath = vi.fn();
    const clone = new SummonFighter(scene, 240, 540, {
      id: 'clone-2',
      owner,
      statRatio: 0.5,
      onDeath,
    });
    clone.currentHp = 5;

    const result = clone.handlePitFall({ groundTopY: 500, safeLandingX: 360 });
    expect(result.fatal).toBe(true);
    expect(clone.dead).toBe(true);
    expect(clone.currentHp).toBe(0);
    expect(onDeath).toHaveBeenCalledWith(clone, 'pit');
  });
});

describe('Bugfix #38 — Limpeza de especiais e bebidas na troca de fase', () => {
  it('AbilityRuntime.endActive encerra habilidade ativa sem resetar o sistema de barra', () => {
    const system = {
      isActive: vi.fn(() => true),
      end: vi.fn(),
      reset: vi.fn(),
    };
    const runtime = new AbilityRuntime({
      scene: {},
      player: {
        getCombatOrigin: () => ({ x: 0, y: 0 }),
        state: { ability: { id: 'velha_barreira' } },
      },
      drunkEffect: { setOverrideIntensity: vi.fn() },
    });
    runtime.system = system;
    runtime.melissaVisuals = { clear: vi.fn() };

    runtime.endActive('phase_change');

    expect(system.end).toHaveBeenCalledWith('phase_change');
    expect(system.reset).not.toHaveBeenCalled();
    expect(runtime.drunkEffect.setOverrideIntensity).toHaveBeenCalledWith(null);
    expect(runtime.melissaVisuals.clear).toHaveBeenCalled();
  });

  it('PhaseShopProgressionController.handlePhaseChanged limpa especiais, timeScale, overlay e bebidas', () => {
    const scene = {
      specialRuntime: { reset: vi.fn() },
      abilityRuntime: { endActive: vi.fn(), reset: vi.fn() },
      cssOverlay: { hide: vi.fn() },
      physics: { world: { timeScale: 0.25 } },
      player: { state: { id: 'p1' } },
      drinkEffectManager: { clear: vi.fn() },
      _syncPlayerDrinkFeedback: vi.fn(),
      audio: { play: vi.fn() },
      _triggerHitstop: vi.fn(),
      effects: { phaseTransition: vi.fn() },
      trackSystem: { setPhase: vi.fn() },
      enemies: [],
      spawnSystem: { isCompleted: () => false },
      antManager: { stopRain: vi.fn() },
    };
    const controller = new PhaseShopProgressionController(scene);
    controller.handlePhaseChanged({
      from: 1,
      to: 2,
      phase: { id: 2, color: '#22c55e', antRain: false },
    });

    expect(scene.specialRuntime.reset).toHaveBeenCalledTimes(1);
    expect(scene.abilityRuntime.endActive).toHaveBeenCalledWith('phase_change');
    expect(scene.abilityRuntime.reset).not.toHaveBeenCalled();
    expect(scene.cssOverlay.hide).toHaveBeenCalledTimes(1);
    expect(scene.physics.world.timeScale).toBe(1);
    expect(scene.drinkEffectManager.clear).toHaveBeenCalledWith(scene.player.state);
    expect(scene._syncPlayerDrinkFeedback).toHaveBeenCalledTimes(1);
  });
});

describe('Bugfix #28 — Pausar animações de sprites quando o jogo está pausado', () => {
  it('pausa e retoma this.anims apenas quando o estado de pausa muda', () => {
    const fakeScene = {
      _animsPaused: false,
      anims: {
        pauseAll: vi.fn(),
        resumeAll: vi.fn(),
      },
    };

    MainScene.prototype._syncAnimationsPaused.call(fakeScene, true);
    MainScene.prototype._syncAnimationsPaused.call(fakeScene, true);
    expect(fakeScene.anims.pauseAll).toHaveBeenCalledTimes(1);
    expect(fakeScene.anims.resumeAll).not.toHaveBeenCalled();

    MainScene.prototype._syncAnimationsPaused.call(fakeScene, false);
    MainScene.prototype._syncAnimationsPaused.call(fakeScene, false);
    expect(fakeScene.anims.resumeAll).toHaveBeenCalledTimes(1);
  });
});
