import { describe, expect, it, vi } from 'vitest';
import { MIGUEL_CONFIG } from '../src/constants/boss.js';
import {
  BANANA_MONSTER_DATA,
  BRENO_BOSS_DATA,
  MIGUEL_BOSS_DATA,
  calculateMiguelContactDamage,
} from '../src/data/boss.js';
import { CHARACTERS, DEFAULT_BASE_STATS } from '../src/data/characters.js';
import { MiguelBoss } from '../src/entities/MiguelBoss.js';
import { MiguelState } from '../src/entities/MiguelState.js';
import { BossEncounterController } from '../src/scenes/controllers/BossEncounterController.js';
import { CameraDirector } from '../src/scenes/controllers/CameraDirector.js';
import { MIGUEL_AI_ACTION_AMICE, MiguelAI } from '../src/systems/MiguelAI.js';
import { EnemyAI } from '../src/systems/EnemyAI.js';
import { formatBossHudLabel } from '../src/ui/hud/BossHealthBar.js';

function createMockGraphics() {
  return {
    clear: vi.fn(),
    fillStyle: vi.fn(),
    lineStyle: vi.fn(),
    fillCircle: vi.fn(),
    strokeCircle: vi.fn(),
    fillEllipse: vi.fn(),
    strokeEllipse: vi.fn(),
    fillRect: vi.fn(),
    fillRoundedRect: vi.fn(),
    strokeRoundedRect: vi.fn(),
    fillTriangle: vi.fn(),
    lineBetween: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    fillPath: vi.fn(),
    strokePath: vi.fn(),
    setDepth: vi.fn().mockReturnThis(),
    setPosition: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
  };
}

function createMockText() {
  return {
    setOrigin: vi.fn().mockReturnThis(),
    setDepth: vi.fn().mockReturnThis(),
    setVisible: vi.fn().mockReturnThis(),
    setText: vi.fn().mockReturnThis(),
    setColor: vi.fn().mockReturnThis(),
    setPosition: vi.fn().mockReturnThis(),
    destroy: vi.fn(),
  };
}

function createMockScene() {
  return {
    logicalWidth: 960,
    logicalHeight: 540,
    enemies: [],
    enemyProjectiles: [],
    fallingPlatformDebris: [],
    cameras: { main: { scrollX: 320, shake: vi.fn(), setZoom: vi.fn(), setScroll: vi.fn() } },
    add: {
      graphics: vi.fn(() => createMockGraphics()),
      text: vi.fn(() => createMockText()),
      rectangle: vi.fn(() => ({
        setScrollFactor: vi.fn().mockReturnThis(),
        setDepth: vi.fn().mockReturnThis(),
        setVisible: vi.fn().mockReturnThis(),
        setStrokeStyle: vi.fn().mockReturnThis(),
        setAlpha: vi.fn().mockReturnThis(),
        setFillStyle: vi.fn().mockReturnThis(),
        destroy: vi.fn(),
      })),
    },
    trackSystem: {
      ensureSafeGroundRange: vi.fn(),
      setPlatformsSuppressed: vi.fn(() => [{ x: 500, y: 340, width: 140, height: 18 }]),
      getActiveLayout: vi.fn(() => ({
        ground: { x: 480, y: 510, width: 1200, height: 60 },
        platforms: [],
      })),
    },
    _syncTrackColliders: vi.fn(),
    _triggerHitstop: vi.fn(),
    _showBannerText: vi.fn(),
    _getEnemyController: vi.fn(() => ({
      spawnEnemy: vi.fn((req) => ({
        id: req.id,
        state: { typeId: req.enemyType?.id },
        isDead: () => false,
        destroy: vi.fn(),
      })),
    })),
    phaseSystem: { getPhase: () => ({ id: 4 }) },
    antManager: { stopRain: vi.fn() },
    spawnSystem: { stop: vi.fn() },
    effects: { setLetterbox: vi.fn(), sparks: vi.fn(), shockwave: vi.fn() },
    time: { delayedCall: vi.fn() },
    runManager: { bossSpawned: false, markBossSpawned: vi.fn(), setBossPhase: vi.fn() },
    audio: { play: vi.fn() },
    musicDirector: { playBossMusic: vi.fn(), setBossPhase: vi.fn(), endBossMusic: vi.fn() },
    hud: { updateBossStatus: vi.fn() },
    platformVisualGraphics: createMockGraphics(),
  };
}

describe('Boss Final Miguel — Dados e Dano de Contato', () => {
  it('calcula dinamicamente 1/3 da média real de HP base dos personagens jogáveis', () => {
    const expectedAvg =
      CHARACTERS.reduce(
        (sum, c) => sum + (c.baseStats?.maxHp ?? DEFAULT_BASE_STATS.maxHp) * (c.multipliers?.maxHp ?? 1),
        0
      ) / CHARACTERS.length;
    const expectedThird = Math.round(expectedAvg / 3);

    expect(calculateMiguelContactDamage()).toBe(expectedThird);
    expect(expectedThird).toBe(38);
    expect(MIGUEL_BOSS_DATA.contactDamage).toBe(expectedThird);

    // Verifica recálculo dinâmico com roster customizado
    const customDamage = calculateMiguelContactDamage([
      { baseStats: { maxHp: 100 }, multipliers: { maxHp: 1.5 } }, // 150
      { baseStats: { maxHp: 100 }, multipliers: { maxHp: 0.9 } }, // 90
    ]);
    expect(customDamage).toBe(40); // média 120 / 3 = 40
  });

  it('usa porte equivalente ao do Piri e monstros-banana mais fracos, lentos e saltitantes', () => {
    expect(MIGUEL_BOSS_DATA.bodyWidth).toBe(MIGUEL_CONFIG.BODY_WIDTH);
    expect(MIGUEL_BOSS_DATA.bodyHeight).toBe(MIGUEL_CONFIG.BODY_HEIGHT);
    expect(MIGUEL_BOSS_DATA.baseStats.maxHp).toBe(BRENO_BOSS_DATA.baseStats.maxHp);
    expect(BANANA_MONSTER_DATA.countsAsCommonEnemy).toBe(false);
    expect(BANANA_MONSTER_DATA.isSummonedByBoss).toBe(true);
    expect(BANANA_MONSTER_DATA.baseStats.maxHp).toBeLessThan(100);
    expect(BANANA_MONSTER_DATA.baseStats.moveSpeed).toBeLessThan(130);
    expect(BANANA_MONSTER_DATA.attack.baseDamage).toBeLessThan(10);
    expect(BANANA_MONSTER_DATA.aiProfile.hopAlways).toBe(true);

    // Verifica na EnemyAI que o monstro-banana pula continuamente quando no chão
    const enemyAI = new EnemyAI();
    const bananaMock = {
      id: 'b1',
      isDead: () => false,
      isGrounded: () => true,
      isAttacking: () => false,
      isStaggered: () => false,
      getCombatOrigin: () => ({ x: 400, y: 460 }),
      getHurtbox: () => ({ x: 385, y: 400, width: 30, height: 64 }),
      aiMemory: { jumpCooldownMs: 0 },
      state: {
        attackCooldownMs: 0,
        hesitationTimerMs: 0,
        aiProfile: BANANA_MONSTER_DATA.aiProfile,
        attack: BANANA_MONSTER_DATA.attack,
        jumpVelocity: BANANA_MONSTER_DATA.baseStats.jumpVelocity,
        moveSpeed: BANANA_MONSTER_DATA.baseStats.moveSpeed,
        canAttack: () => true,
      },
      body: { x: 385, y: 400, width: 30, height: 64, blocked: {} },
      facing: -1,
    };
    const playerMock = {
      isDead: () => false,
      getCombatOrigin: () => ({ x: 180, y: 460 }),
      getHurtbox: () => ({ x: 168, y: 404, width: 24, height: 56 }),
    };
    const decision = enemyAI.decide(
      bananaMock,
      playerMock,
      { platforms: [], ground: { x: 480, y: 510, width: 1200, height: 60 } },
      [],
      16
    );
    expect(decision.jump).toBe(true);
    expect(decision.moveDir).toBe(-1);

    // No ar, continua perseguindo o jogador horizontalmente em vez de ficar pulando parado
    bananaMock.isGrounded = () => false;
    const airDecision = enemyAI.decide(
      bananaMock,
      playerMock,
      { platforms: [], ground: { x: 480, y: 510, width: 1200, height: 60 } },
      [],
      16
    );
    expect(airDecision.moveDir).toBe(-1);
    expect(airDecision.facing).toBe(-1);
  });
});

describe('MiguelState — Seções, Fases, Phase Gate e Evento da Amice', () => {
  it('permanece invulnerável fora de AMICE_LOVESTRUCK e aplica Phase Gate nas marcas de 50% e 25%', () => {
    const state = new MiguelState({ ...MIGUEL_BOSS_DATA, baseStats: { maxHp: 1000 } });
    state.step(MIGUEL_CONFIG.INTRO_DURATION_MS + 50);

    // Invulnerável em IDLE_COOLDOWN
    expect(state.isInvulnerable()).toBe(true);
    expect(state.applyDamage(200).ignored).toBe(true);
    expect(state.currentHp).toBe(1000);

    // Entra no Evento da Amice: 2s espera -> 1s surpreso -> apaixonado (vulnerável)
    state.startAmiceEvent();
    expect(state.behaviorState).toBe(MIGUEL_CONFIG.STATES.AMICE_WAIT);
    expect(state.isVulnerable()).toBe(false);

    const ev1 = state.step(MIGUEL_CONFIG.AMICE.WAIT_BEFORE_ENTER_MS);
    expect(ev1.spawnAmice).toBe(true);
    expect(state.behaviorState).toBe(MIGUEL_CONFIG.STATES.AMICE_SURPRISED);
    expect(state.isVulnerable()).toBe(false);

    const ev2 = state.step(MIGUEL_CONFIG.AMICE.SURPRISED_DURATION_MS);
    expect(ev2.enteredLovestruck).toBe(true);
    expect(state.isVulnerable()).toBe(true);
    expect(state.dealsContactDamage()).toBe(false);

    // Dano massivo na Fase 1 trava no Phase Gate de 50% (500 HP)
    const hit1 = state.applyDamage(9999);
    expect(hit1.applied).toBe(500);
    expect(hit1.phaseGateHit).toBe(true);
    expect(hit1.phaseChanged).toBe(true);
    expect(state.currentHp).toBe(500);
    expect(state.getPhase()).toBe(2);
    expect(state.isVulnerable()).toBe(false);

    // Encerra a janela pós-Phase Gate
    const evGate = state.step(MIGUEL_CONFIG.AMICE.PHASE_GATE_EXIT_DELAY_MS + 10);
    expect(evGate.phaseGateWindowEnded).toBe(true);

    // Nova janela da Amice na Fase 2: dano massivo trava no Phase Gate de 25% (250 HP)
    state.enterAmiceLovestruck();
    const hit2 = state.applyDamage(9999);
    expect(hit2.applied).toBe(250);
    expect(hit2.phaseGateHit).toBe(true);
    expect(state.currentHp).toBe(250);
    expect(state.getPhase()).toBe(3);

    // Nova janela na Fase 3: zerar HP dispara TRANSITION_SMOKE e reseta 100% para Seção 2
    state.enterAmiceLovestruck();
    const hit3 = state.applyDamage(9999);
    expect(hit3.triggeredSectionTransition).toBe(true);
    expect(hit3.dead).toBe(false);
    expect(state.behaviorState).toBe(MIGUEL_CONFIG.STATES.TRANSITION_SMOKE);

    const evSmoke = state.step(MIGUEL_CONFIG.SMOKE_TRANSITION_MS);
    expect(evSmoke.enteredSection2).toBe(true);
    expect(state.isStoned()).toBe(true);
    expect(state.section).toBe(MIGUEL_CONFIG.SECTIONS.STONED);
    expect(state.currentHp).toBe(1000);
    expect(state.getPhase()).toBe(1);

    // Na Seção 2, zerar HP na Fase 3 mata definitivamente o Miguel
    state.currentHp = 200;
    state.enterAmiceLovestruck();
    const fatalHit = state.applyDamage(500);
    expect(fatalHit.dead).toBe(true);
    expect(state.isDead()).toBe(true);
  });

  it('dispara Evento da Amice definitivamente após o 4º ataque e mantém escalonamento exato dos ataques', () => {
    const state = new MiguelState({ ...MIGUEL_BOSS_DATA, baseStats: { maxHp: 1000 } });

    // Simula 3 ataques -> não dispara Amice
    for (let i = 0; i < 3; i += 1) {
      state.startAttack(MIGUEL_CONFIG.ATTACK_KEYS.DASH_VELOZ);
      state.completeAttack();
    }
    expect(state.pendingAmiceCheck).toBe(false);

    // 4º ataque: disparo definitivo (mesmo com roll 0.99)
    state.startAttack(MIGUEL_CONFIG.ATTACK_KEYS.DASH_VELOZ);
    state.completeAttack();
    expect(state.evaluateAmiceTrigger(() => 0.99)).toBe(true);

    // Verifica escalonamento exato de todos os ataques em 100%, 50% e 25%
    const K = MIGUEL_CONFIG.ATTACK_KEYS;
    state.section = MIGUEL_CONFIG.SECTIONS.NORMAL;
    state.currentHp = 1000;
    expect(state.getAttackParams(K.BANANINHA).count).toBe(3);
    expect(state.getAttackParams(K.DASH_VELOZ).speedMultiplier).toBe(1.0);

    state.currentHp = 500;
    expect(state.getAttackParams(K.BANANINHA).count).toBe(6);
    expect(state.getAttackParams(K.DASH_VELOZ).speedMultiplier).toBe(1.25);

    state.currentHp = 250;
    expect(state.getAttackParams(K.BANANINHA).count).toBe(9);
    expect(state.getAttackParams(K.DASH_VELOZ).speedMultiplier).toBe(1.5);

    // Seção 2 (Maconhado): Quebrar o Vidro (6/8/12), Um Gosto Meio Roxo (5/10/20 + 1.0/1.25/1.5x) e Sobe-e-Volta (4/6/8)
    state.section = MIGUEL_CONFIG.SECTIONS.STONED;
    state.currentHp = 1000;
    expect(state.getAttackParams(K.QUEBRAR_VIDRO).count).toBe(6);
    expect(state.getAttackParams(K.GOSTO_ROXO).passes).toBe(5);
    expect(state.getAttackParams(K.GOSTO_ROXO).speedMultiplier).toBe(1.0);
    expect(state.getAttackParams(K.DASH_VELOZ).stonedDiveCount).toBe(4);

    state.currentHp = 500;
    expect(state.getAttackParams(K.QUEBRAR_VIDRO).count).toBe(8);
    expect(state.getAttackParams(K.GOSTO_ROXO).passes).toBe(10);
    expect(state.getAttackParams(K.GOSTO_ROXO).speedMultiplier).toBe(1.25);
    expect(state.getAttackParams(K.DASH_VELOZ).stonedDiveCount).toBe(6);

    state.currentHp = 250;
    expect(state.getAttackParams(K.QUEBRAR_VIDRO).count).toBe(12);
    expect(state.getAttackParams(K.GOSTO_ROXO).passes).toBe(20);
    expect(state.getAttackParams(K.GOSTO_ROXO).speedMultiplier).toBe(1.5);
    expect(state.getAttackParams(K.DASH_VELOZ).stonedDiveCount).toBe(8);

    // Alternância esquerda / direita de Um Gosto Meio Roxo
    expect(state.consumeNextGostoRoxoStartsLeft()).toBe(true);
    expect(state.consumeNextGostoRoxoStartsLeft()).toBe(false);
    expect(state.consumeNextGostoRoxoStartsLeft()).toBe(true);

    // Label na HUD inclui seção e fase
    expect(formatBossHudLabel(state.getSnapshot())).toContain('MACONHADO');
  });
});

describe('MiguelAI — Rotação por Seção e Limite de Bananas', () => {
  it('usa apenas Dash Veloz e Bananinha na Seção 1 e respeita o limite simultâneo de bananas', () => {
    const state = new MiguelState({ ...MIGUEL_BOSS_DATA, baseStats: { maxHp: 1000 } });
    state.step(MIGUEL_CONFIG.INTRO_DURATION_MS);
    state.step(300);
    const ai = new MiguelAI({ rng: () => 0.4 });
    const K = MIGUEL_CONFIG.ATTACK_KEYS;

    const picks = [];
    for (let i = 0; i < 3; i += 1) {
      const action = ai.chooseNextAction(state, { activeBananaCount: 0 });
      picks.push(action);
      state.startAttack(action);
      state.completeAttack();
      state.step(MIGUEL_CONFIG.IDLE_COOLDOWN_NORMAL_MS + 10);
    }

    expect(picks.every((a) => a === K.DASH_VELOZ || a === K.BANANINHA)).toBe(true);
    expect(picks).not.toContain(K.GOSTO_ROXO);
    expect(picks).not.toContain(K.QUEBRAR_VIDRO);

    // Quando o limite simultâneo de bananas (9) é atingido, nunca escolhe bananinha
    const cappedAction = ai.chooseNextAction(state, { activeBananaCount: 9 });
    expect(cappedAction).toBe(K.DASH_VELOZ);
  });

  it('rotaciona todos os 4 golpes na Seção 2 e aciona Amice definitivamente após o 4º ataque', () => {
    const state = new MiguelState({ ...MIGUEL_BOSS_DATA, baseStats: { maxHp: 1000 } });
    state.section = MIGUEL_CONFIG.SECTIONS.STONED;
    state.step(MIGUEL_CONFIG.INTRO_DURATION_MS);
    state.step(300);
    const ai = new MiguelAI({ rng: () => 0.9 });
    const K = MIGUEL_CONFIG.ATTACK_KEYS;

    const section2Picks = [];
    for (let i = 0; i < 4; i += 1) {
      const action = ai.chooseNextAction(state, { activeBananaCount: 0 });
      section2Picks.push(action);
      state.startAttack(action);
      state.completeAttack();
      state.step(MIGUEL_CONFIG.IDLE_COOLDOWN_STONED_MS + 10);
    }

    expect(new Set(section2Picks)).toEqual(
      new Set([K.DASH_VELOZ, K.BANANINHA, K.QUEBRAR_VIDRO, K.GOSTO_ROXO])
    );

    // Após o 4º ataque -> força disparo definitivo da Amice
    expect(ai.chooseNextAction(state, { activeBananaCount: 0 })).toBe(
      MIGUEL_AI_ACTION_AMICE
    );
  });
});

describe('Integração MiguelBoss, BossEncounterController e CameraDirector', () => {
  it('spawna Miguel derrubando plataformas, travando arena/câmera e executando ataques com spawn de bananas e vidros', () => {
    const scene = createMockScene();
    const controller = new BossEncounterController(scene);

    const boss = controller.spawnBoss();
    expect(boss).toBeInstanceOf(MiguelBoss);
    expect(scene.bossArenaLeft).toBe(320);
    expect(scene.trackSystem.setPlatformsSuppressed).toHaveBeenCalledWith(true);
    expect(boss.getHurtbox()).toBeNull();

    // CameraDirector trava câmera e limites na arena do Miguel
    scene.player = { facing: 1, body: { velocity: { x: 0 } } };
    scene.physics = { world: { setBounds: vi.fn() } };
    const camDirector = new CameraDirector(scene);
    const camResult = camDirector.updateFollowAndBounds({
      delta: 16,
      playerOrigin: { x: 800, y: 400 },
      camScrollXBefore: 320,
    });
    expect(camResult.nextScrollX).toBe(320);
    expect(camResult.brenoArenaLocked).toBe(true);
    expect(scene.physics.world.setBounds).toHaveBeenCalledWith(
      320,
      0,
      960,
      540,
      true,
      true,
      true,
      false
    );

    // Executa Bananinha na Fase 1 e confirma spawn de 3 monstros-banana
    const spawnedBananas = [];
    const testBoss = new MiguelBoss(scene, {
      arenaLeft: 0,
      arenaWidth: 960,
      groundTopY: 480,
      bossData: { ...MIGUEL_BOSS_DATA, baseStats: { maxHp: 1000 } },
      onSpawnBananaEnemy: (pos) => spawnedBananas.push(pos),
      onSpawnProjectile: (proj) => scene.enemyProjectiles.push(proj),
    });
    testBoss.state.step(MIGUEL_CONFIG.INTRO_DURATION_MS);
    testBoss.state.step(300);
    testBoss.update(16, MIGUEL_CONFIG.ATTACK_KEYS.BANANINHA, null, []);
    for (let i = 0; i < 120; i += 1) {
      testBoss.update(25, null, null, []);
    }
    expect(spawnedBananas.length).toBe(3);

    // Na Seção 2, Quebrar o Vidro na Fase 1 dispara 6 sequências (12 cacos no total)
    scene.enemyProjectiles = [];
    testBoss.state.section = MIGUEL_CONFIG.SECTIONS.STONED;
    testBoss.state.currentHp = 1000;
    testBoss.state.behaviorState = MIGUEL_CONFIG.STATES.IDLE_COOLDOWN;
    testBoss.state.stateTimerMs = 0;
    testBoss.update(16, MIGUEL_CONFIG.ATTACK_KEYS.QUEBRAR_VIDRO, null, []);
    for (let i = 0; i < 200; i += 1) {
      testBoss.update(25, null, null, []);
    }
    expect(scene.enemyProjectiles.length).toBe(12);

    // Verifica zigue-zague periódico do teto na Seção 2 para 4, 6 e 8 mergulhos (sem travar na borda)
    const wp6 = testBoss._buildStonedZigZagWaypoints(6);
    expect(wp6.length).toBe(12);
    expect(new Set(wp6.slice(8).map((p) => p.x)).size).toBeGreaterThan(2);

    // Verifica SHOCK sem dano ao encerrar a janela da Amice (empurra jogador para longe)
    const setVelocity = vi.fn();
    const nearPlayer = {
      destroyed: false,
      isDead: () => false,
      getCombatOrigin: () => ({ x: testBoss.x - 40, y: testBoss.y - 30 }),
      body: { setVelocity },
      onHit: vi.fn(),
    };
    testBoss._emitAmiceEndShock(nearPlayer);
    expect(setVelocity).toHaveBeenCalledWith(-440, -180);
    expect(nearPlayer.onHit).not.toHaveBeenCalled();

    // Verifica velocidade 1.5x dos dashes e pausa 2x mais rápida
    expect(MIGUEL_CONFIG.ATTACKS.dash_veloz.baseSpeed).toBe(1620);
    expect(MIGUEL_CONFIG.ATTACKS.dash_veloz.pauseBetweenSetsMs).toBe(500);
    testBoss.destroy();
  });
});
