import { describe, expect, it, vi } from 'vitest';
import { BossEncounterController } from '../src/scenes/controllers/BossEncounterController.js';

describe('BossEncounterController.handleBoss1BrenoDefeated', () => {
  it('derrota o Breno sem ReferenceError, spawna o drink de recompensa e avança para a Fase 3', () => {
    const spawnedDrinks = [];
    const banners = [];
    const scene = {
      brenoBoss: {
        getCombatOrigin: () => ({ x: 480, y: 400 }),
        destroy: vi.fn(),
      },
      brenoGirlfriend: {
        destroy: vi.fn(),
      },
      brenoArenaLeft: 0,
      runEnded: false,
      cameras: { main: { setRotation: vi.fn() } },
      trackSystem: {
        setPlatformsSuppressed: vi.fn(),
        setPhase: vi.fn(),
      },
      runManager: { markBoss1Defeated: vi.fn() },
      musicDirector: {
        endBossMusic: vi.fn(),
        setStagePhase: vi.fn(),
      },
      hud: { updateBossStatus: vi.fn() },
      parallaxBackdrop: { setStageIndex: vi.fn() },
      abilityHud: { setPhase: vi.fn() },
      shopSystem: { isOpen: () => false },
      phaseSystem: {
        currentPhaseId: 2,
        update: vi.fn(),
        getPhase: vi.fn(() => ({ id: 3, name: 'Fase 3' })),
      },
      spawnSystem: { defeatedCount: 50, totalTarget: 100, isCompleted: () => false, resume: vi.fn() },
      _spawnBurstEffect: vi.fn(),
      _spawnDrink: vi.fn((payload) => spawnedDrinks.push(payload)),
      _showBannerText: vi.fn((text) => banners.push(text)),
      _triggerPhaseOpening: vi.fn(),
    };

    const controller = new BossEncounterController(scene);
    expect(() => controller.handleBoss1BrenoDefeated()).not.toThrow();

    expect(scene.brenoBoss).toBeNull();
    expect(scene.brenoGirlfriend).toBeNull();
    expect(scene.runManager.markBoss1Defeated).toHaveBeenCalledTimes(1);
    expect(spawnedDrinks.length).toBe(1);
    expect(spawnedDrinks[0].drinkData).toBeTruthy();
    expect(banners).toContain('BRENO DERROTADO! AVANCE PARA A FASE 3!');
  });
});
