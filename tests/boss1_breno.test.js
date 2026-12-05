import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class Scene {
      constructor(config) {
        this.sys = config;
      }
    },
    Input: {
      Keyboard: {
        KeyCodes: { ESC: 27, ENTER: 13, SPACE: 32 },
        JustDown: () => false,
      },
    },
  },
}));

import { CombatSystem } from '../src/combat/CombatSystem.js';
import { DamageCalculator } from '../src/combat/DamageCalculator.js';
import { BRENO_CONFIG } from '../src/constants/boss.js';
import { ATTACK_TYPES, BASIC_ATTACKS, COMBOS } from '../src/data/attacks.js';
import { BRENO_BOSS_DATA, calculateBrenoMaxHp } from '../src/data/boss.js';
import { BrenoBoss } from '../src/entities/BrenoBoss.js';
import { BrenoGirlfriend } from '../src/entities/BrenoGirlfriend.js';
import { BrenoState } from '../src/entities/BrenoState.js';
import { BrenoAI } from '../src/systems/BrenoAI.js';

function createMockScene() {
  const texts = [];
  return {
    texts,
    cameras: {
      main: {
        shake: vi.fn(),
        scrollX: 0,
      },
    },
    tweens: {
      add: vi.fn((cfg) => {
        cfg?.onComplete?.();
      }),
    },
    add: {
      circle: vi.fn(() => {
        const c = {
          setStrokeStyle: vi.fn(() => c),
          setDepth: vi.fn(() => c),
          destroy: vi.fn(),
        };
        return c;
      }),
      graphics: vi.fn(() => {
        const g = {
          clear: vi.fn(() => g),
          lineStyle: vi.fn(() => g),
          fillStyle: vi.fn(() => g),
          fillCircle: vi.fn(() => g),
          strokeCircle: vi.fn(() => g),
          fillEllipse: vi.fn(() => g),
          strokeEllipse: vi.fn(() => g),
          fillRect: vi.fn(() => g),
          strokeRect: vi.fn(() => g),
          fillRoundedRect: vi.fn(() => g),
          strokeRoundedRect: vi.fn(() => g),
          fillTriangle: vi.fn(() => g),
          strokeTriangle: vi.fn(() => g),
          lineBetween: vi.fn(() => g),
          setDepth: vi.fn(() => g),
          setPosition: vi.fn(() => g),
          destroy: vi.fn(),
        };
        return g;
      }),
      text: vi.fn((x, y, message) => {
        const t = {
          x,
          y,
          text: message,
          visible: true,
          setOrigin: vi.fn(() => t),
          setDepth: vi.fn(() => t),
          setPosition: vi.fn((nx, ny) => {
            t.x = nx;
            t.y = ny;
            return t;
          }),
          setText: vi.fn((msg) => {
            t.text = msg;
            return t;
          }),
          setColor: vi.fn(() => t),
          setVisible: vi.fn((v) => {
            t.visible = v;
            return t;
          }),
          destroy: vi.fn(),
        };
        texts.push(t);
        return t;
      }),
    },
  };
}

function createMockPlayer({
  x = 480,
  y = 448,
  grounded = true,
  dashing = false,
  invulnerable = false,
  hp = 120,
  characterId = 'acougue',
} = {}) {
  const player = {
    id: 'player_1',
    facing: 1,
    x,
    y,
    grounded,
    dashing,
    invulnerable,
    grabbed: false,
    knockdownMs: 0,
    hp,
    hits: [],
    state: {
      characterId,
      currentHp: hp,
      getCombatStats: () => ({ strength: BRENO_CONFIG.REFERENCE_STRENGTH }),
    },
    isDead: () => player.hp <= 0,
    isGrounded: () => player.grounded,
    isDashing: () => player.dashing,
    isInvulnerable: () => player.invulnerable || player.dashing,
    getCombatOrigin: () => ({ x: player.x, y: player.y }),
    getHurtbox: () => ({
      x: player.x - 16,
      y: player.y - 32,
      width: 32,
      height: 64,
    }),
    applyKnockdown: vi.fn((ms) => {
      player.knockdownMs = ms;
      return true;
    }),
    setGrabbed: vi.fn((flag, pos) => {
      player.grabbed = Boolean(flag);
      if (flag && pos) {
        player.x = pos.x;
        player.y = pos.y;
      }
    }),
    onHit: vi.fn((hitInfo) => {
      if (!hitInfo.bypassInvulnerability && player.isInvulnerable()) {
        return false;
      }
      player.hp = Math.max(0, player.hp - hitInfo.damage);
      player.state.currentHp = player.hp;
      player.hits.push(hitInfo);
      return true;
    }),
  };
  return player;
}

describe('Boss 1 — Breno: cálculo de HP, ritmo cinematográfico e máquina de estados', () => {
  it('calcula o HP do Breno para ~10 quedas usando apenas o combo simples Z->Z->Z e sem trava de dano por queda', () => {
    const simpleCombo = COMBOS.find((c) => c.id === 'soco_espanca_noia');
    const lightAttack = BASIC_ATTACKS[ATTACK_TYPES.LIGHT];
    const maxHp = calculateBrenoMaxHp();

    const attackerStats = { strength: BRENO_CONFIG.REFERENCE_STRENGTH };
    const lightDmg = DamageCalculator.calculateDamage({
      attack: lightAttack,
      attackerStats,
      targetStats: { damageReduction: 0 },
    });
    const finisherDmg = DamageCalculator.calculateDamage({
      attack: simpleCombo,
      attackerStats,
      targetStats: { damageReduction: 0 },
    });
    const comboDamage = lightDmg * 2 + finisherDmg;
    const comboCycleMs =
      2 * (lightAttack.activeMs + lightAttack.recoveryMs) +
      (simpleCombo.activeMs + simpleCombo.recoveryMs);
    const damagePerFall =
      comboDamage * (BRENO_CONFIG.VULNERABLE_DURATION_MS / comboCycleMs);
    const knockdownsNeeded = maxHp / damagePerFall;

    expect(maxHp).toBeGreaterThan(3000);
    expect(knockdownsNeeded).toBeGreaterThanOrEqual(9.5);
    expect(knockdownsNeeded).toBeLessThanOrEqual(10.5);
    expect(BRENO_BOSS_DATA.maxDamagePerKnockdown).toBeNull();

    // Sem trava de dano por queda
    const state = new BrenoState(BRENO_BOSS_DATA);
    state.triggerExposed();
    state.step(BRENO_CONFIG.EXPOSED_DIALOGUE_DURATION_MS);
    state.step(BRENO_CONFIG.EXPOSED_HIT_DURATION_MS);
    expect(state.isVulnerable()).toBe(true);

    const res = state.applyDamage(maxHp);
    expect(res.applied).toBe(maxHp);
    expect(state.isDead()).toBe(true);
  });

  it('respeita respiros cinematográficos (EXPOSED_DIALOGUE -> EXPOSED_HIT -> VULNERABLE 5s -> RISING -> IDLE_BG)', () => {
    const state = new BrenoState(BRENO_BOSS_DATA);
    expect(state.behaviorState).toBe(BRENO_CONFIG.STATES.IDLE_BG);
    expect(state.isInvulnerable()).toBe(true);

    // Dano ignorado no fundo
    expect(state.applyDamage(500).ignored).toBe(true);

    // Exposed inicia na etapa 1 (fala da Namorada: EXPOSED_DIALOGUE)
    state.triggerExposed({ reason: 'steal_20_reais' });
    expect(state.behaviorState).toBe(BRENO_CONFIG.STATES.EXPOSED_DIALOGUE);
    expect(state.isInvulnerable()).toBe(true);

    // Após a fala, dispara a explosão sonora direto no Breno (EXPOSED_HIT)
    const blastEvents = state.step(BRENO_CONFIG.EXPOSED_DIALOGUE_DURATION_MS);
    expect(blastEvents.some((e) => e.type === 'exposed_sonic_blast')).toBe(true);
    expect(state.behaviorState).toBe(BRENO_CONFIG.STATES.EXPOSED_HIT);

    // Após a explosão sonora, cai vulnerável por 5000ms
    state.step(BRENO_CONFIG.EXPOSED_HIT_DURATION_MS);
    expect(state.isVulnerable()).toBe(true);
    expect(state.vulnerableTimerMs).toBe(5000);

    state.step(4999);
    expect(state.isVulnerable()).toBe(true);
    state.step(1);
    expect(state.behaviorState).toBe(BRENO_CONFIG.STATES.RISING);
    state.step(BRENO_CONFIG.RISING_DURATION_MS);
    expect(state.behaviorState).toBe(BRENO_CONFIG.STATES.IDLE_BG);
  });
});

describe('Boss 1 — Breno: cena cinematográfica da Namorada (fala -> explosão sonora) no Agarrão e no Esmagar', () => {
  it('Roubar 20 Reais: trava o círculo (+0.65s), Namorada fala indignada primeiro e só depois dispara a explosão sonora EXPOSED NO FACEBOOK', () => {
    const scene = createMockScene();
    const gf = new BrenoGirlfriend(scene, {
      x: 520,
      groundTopY: 480,
      rng: () => 0.25,
    });
    const onExposed = vi.fn();
    const breno = new BrenoBoss(scene, {
      arenaLeft: 0,
      arenaWidth: 960,
      groundTopY: 480,
      bossData: BRENO_BOSS_DATA,
      girlfriend: gf,
      onExposed,
    });

    const player = createMockPlayer({ x: 520, y: 448 });
    breno.startAttack(BRENO_CONFIG.ATTACK_KEYS.STEAL_20_REAIS, player);

    // Fase 1: mira acompanha o jogador -> entra em TELEGRAPH_LOCK
    breno.update(BRENO_CONFIG.ATTACKS.steal_20_reais.aimMs, null, player);
    expect(breno.state.behaviorState).toBe(BRENO_CONFIG.STATES.TELEGRAPH_LOCK);
    expect(breno.stealTargetX).toBe(520);

    // Jogador sai durante a trava: círculo permanece travado em 520
    player.x = 200;
    breno.update(300, null, player);
    expect(breno.stealTargetX).toBe(520);

    // Mão desce em x=520 e pega a Namorada -> Etapa 1: fala indignada (sem explosão ainda!)
    breno.update(BRENO_CONFIG.ATTACKS.steal_20_reais.lockMs - 300, null, player);
    expect(onExposed).toHaveBeenCalledTimes(1);
    expect(breno.state.behaviorState).toBe(BRENO_CONFIG.STATES.EXPOSED_DIALOGUE);
    expect(scene.texts.some((t) => t.text === '-20 reais')).toBe(true);
    expect(gf.currentCheerText).toBe(BRENO_CONFIG.EXPOSED.STEAL_DIALOGUE);
    expect(gf.sonicExplosionTimerMs).toBe(0);

    // Etapa 2: após o respiro da fala, ela denuncia pro Facebook com explosão sonora direto no Breno e treme tudo!
    scene.cameras.main.shake.mockClear();
    breno.update(BRENO_CONFIG.EXPOSED_DIALOGUE_DURATION_MS, null, player);
    expect(breno.state.behaviorState).toBe(BRENO_CONFIG.STATES.EXPOSED_HIT);
    expect(gf.currentCheerText).toBe(BRENO_CONFIG.EXPOSED.TEXT);
    expect(gf.sonicExplosionTimerMs).toBeGreaterThan(0);
    expect(scene.cameras.main.shake).toHaveBeenCalled();

    // Etapa 3: após a explosão sonora, Breno cai vulnerável por 5s
    breno.update(BRENO_CONFIG.EXPOSED_HIT_DURATION_MS, null, player);
    expect(breno.isVulnerable()).toBe(true);
    const hurtbox = breno.getHurtbox();
    expect(hurtbox).not.toBeNull();

    const hits = CombatSystem.resolveHits({
      attacker: player,
      attack: COMBOS[0],
      hitboxBounds: hurtbox,
      targets: [breno],
      hitTargetIds: new Set(),
      attackInstanceId: 1,
    });
    expect(hits.length).toBe(1);
    expect(breno.state.currentHp).toBeLessThan(breno.state.maxHp);
  });

  it('Bater no Chão esmagando a Namorada também executa a fala indignada seguida da explosão sonora EXPOSED NO FACEBOOK', () => {
    const scene = createMockScene();
    const gf = new BrenoGirlfriend(scene, {
      x: 600,
      groundTopY: 480,
      rng: () => 0.4,
    });
    const onExposed = vi.fn();
    const breno = new BrenoBoss(scene, {
      arenaLeft: 0,
      arenaWidth: 960,
      groundTopY: 480,
      bossData: BRENO_BOSS_DATA,
      girlfriend: gf,
      onExposed,
    });

    const player = createMockPlayer({ x: 600, y: 448, grounded: true });
    breno.startAttack(BRENO_CONFIG.ATTACK_KEYS.GROUND_SLAM, player);
    breno.update(BRENO_CONFIG.ATTACKS.ground_slam.aimMs, null, player);

    player.x = 240;
    player.grounded = false;
    breno.update(BRENO_CONFIG.ATTACKS.ground_slam.lockMs, null, player);

    // Etapa 1: fala de indignação pelo esmagão
    expect(onExposed).toHaveBeenCalledWith(breno, { reason: 'ground_slam' });
    expect(breno.state.behaviorState).toBe(BRENO_CONFIG.STATES.EXPOSED_DIALOGUE);
    expect(gf.currentCheerText).toBe(BRENO_CONFIG.EXPOSED.SLAM_DIALOGUE);

    // Etapa 2: explosão sonora EXPOSED NO FACEBOOK
    breno.update(BRENO_CONFIG.EXPOSED_DIALOGUE_DURATION_MS, null, player);
    expect(breno.state.behaviorState).toBe(BRENO_CONFIG.STATES.EXPOSED_HIT);
    expect(gf.currentCheerText).toBe(BRENO_CONFIG.EXPOSED.TEXT);

    // Etapa 3: vulnerável por 5s
    breno.update(BRENO_CONFIG.EXPOSED_HIT_DURATION_MS, null, player);
    expect(breno.isVulnerable()).toBe(true);
  });
});

describe('Boss 1 — Breno: escape por 3 COMBOS, Bater no Chão, Fetinhos Explosivos e Cheirar Pó aos 50% de vida (constante)', () => {
  it('agarrão exige 3 COMBOS completos (1/3 cada) para escapar', () => {
    const scene = createMockScene();
    const breno = new BrenoBoss(scene, {
      arenaLeft: 0,
      arenaWidth: 960,
      groundTopY: 480,
      bossData: BRENO_BOSS_DATA,
    });
    const player = createMockPlayer({ x: 520, y: 448, hp: 100 });

    breno.startAttack(BRENO_CONFIG.ATTACK_KEYS.STEAL_20_REAIS, player);
    breno.update(BRENO_CONFIG.ATTACKS.steal_20_reais.aimMs, null, player);
    breno.update(BRENO_CONFIG.ATTACKS.steal_20_reais.lockMs, null, player);

    expect(breno.state.isGrabbingPlayer()).toBe(true);

    let t = 100;
    // Combo 1 (Z->X->C) -> 1/3
    breno.registerGrabInput(ATTACK_TYPES.LIGHT, (t += 80));
    breno.registerGrabInput(ATTACK_TYPES.HEAVY, (t += 80));
    expect(breno.registerGrabInput(ATTACK_TYPES.SPECIAL, (t += 80)).combosCompleted).toBe(1);

    // Combo 2 (Z->Z->Z) -> 2/3
    t += 1200;
    breno.registerGrabInput(ATTACK_TYPES.LIGHT, (t += 80));
    breno.registerGrabInput(ATTACK_TYPES.LIGHT, (t += 80));
    expect(breno.registerGrabInput(ATTACK_TYPES.LIGHT, (t += 80)).combosCompleted).toBe(2);

    // Combo 3 (X->X->X) -> 3/3 -> ESCAPOU
    breno.registerGrabInput(ATTACK_TYPES.HEAVY, (t += 80));
    breno.registerGrabInput(ATTACK_TYPES.HEAVY, (t += 80));
    const c3 = breno.registerGrabInput(ATTACK_TYPES.HEAVY, (t += 80));
    expect(c3.escaped).toBe(true);
    expect(breno.state.isGrabbingPlayer()).toBe(false);
  });

  it('Fetinho dispara 5 projéteis rápidos e não-teleguiados em linha uniforme cobrindo 100% da tela com explosão no impacto', () => {
    const scene = createMockScene();
    const spawned = [];
    const explosions = [];
    const breno = new BrenoBoss(scene, {
      arenaLeft: 0,
      arenaWidth: 960,
      groundTopY: 480,
      bossData: BRENO_BOSS_DATA,
      onSpawnProjectile: (p) => spawned.push(p),
      onProjectileExplode: (info) => explosions.push(info),
    });
    const player = createMockPlayer({ x: 300, y: 448 });

    breno.startAttack(BRENO_CONFIG.ATTACK_KEYS.FETINHO, player);
    breno.update(BRENO_CONFIG.ATTACKS.fetinho.telegraphMs, null, player);
    for (let i = 0; i < 4; i += 1) {
      breno.update(BRENO_CONFIG.ATTACKS.fetinho.intervalMs, null, player);
    }

    expect(spawned.length).toBe(5);
    const xs = spawned.map((p) => p.x).sort((a, b) => a - b);
    expect(xs).toEqual([96, 288, 480, 672, 864]);

    const targetProj = spawned[0];
    const blastVictim = createMockPlayer({ x: targetProj.x + 30, y: 448, hp: 100 });
    const layout = { ground: { y: 510, height: 60 } };
    for (let step = 0; step < 60 && targetProj.active; step += 1) {
      targetProj.update(20, { player: blastVictim, layout });
    }
    expect(targetProj.exploded).toBe(true);
    expect(explosions.length).toBe(1);
    expect(blastVictim.hits.length).toBe(1);
  });

  it('Cheirar Pó NÃO ocorre acima de 50% de vida, é acionado ao atingir <= 50% de vida e fica constante pelo resto da batalha', () => {
    const scene = createMockScene();
    const cheirarPoStates = [];
    const breno = new BrenoBoss(scene, {
      arenaLeft: 0,
      arenaWidth: 960,
      groundTopY: 480,
      bossData: BRENO_BOSS_DATA,
      onCheirarPoChanged: (active) => cheirarPoStates.push(active),
    });
    const ai = new BrenoAI({ rng: () => 0.99 });
    const player = createMockPlayer({ x: 480, y: 448 });

    // Acima de 50% de vida, a IA NUNCA escolhe Cheirar Pó
    breno.state.idleCooldownMs = 0;
    for (let i = 0; i < 10; i += 1) {
      const choice = ai.chooseNextAttack(breno.state);
      expect(choice).not.toBe(BRENO_CONFIG.ATTACK_KEYS.CHEIRAR_PO);
    }

    // Derruba o Breno e reduz a vida dele para <= 50%
    breno.state.triggerExposed();
    breno.update(BRENO_CONFIG.EXPOSED_DIALOGUE_DURATION_MS, null, player);
    breno.update(BRENO_CONFIG.EXPOSED_HIT_DURATION_MS, null, player);
    expect(breno.isVulnerable()).toBe(true);

    breno.state.applyDamage(Math.ceil(breno.state.maxHp * 0.52));
    expect(breno.state.shouldTriggerCheirarPo()).toBe(true);

    // Levanta e volta para o fundo -> próximo golpe da IA é obrigatoriamente CHEIRAR_PO
    breno.update(BRENO_CONFIG.VULNERABLE_DURATION_MS, null, player);
    breno.update(BRENO_CONFIG.RISING_DURATION_MS, null, player);
    breno.update(1000, null, player);

    const ragePick = ai.chooseNextAttack(breno.state);
    expect(ragePick).toBe(BRENO_CONFIG.ATTACK_KEYS.CHEIRAR_PO);

    breno.startAttack(ragePick, player);
    breno.update(BRENO_CONFIG.ATTACKS.cheirar_po.telegraphMs, null, player);
    expect(breno.state.isCheirarPoActive()).toBe(true);
    expect(cheirarPoStates).toContain(true);

    // Mesmo após 30 segundos de luta, o modo Cheirar Pó continua ativo de forma constante!
    breno.update(30000, null, player);
    expect(breno.state.isCheirarPoActive()).toBe(true);
    expect(cheirarPoStates[cheirarPoStates.length - 1]).toBe(true);
    expect(breno.state.getSnapshot().statusTag).not.toContain('50%');
  });

  it('escalona frequência por fase: 3x rajadas de Fetinhos aos 50%, 5x rajadas e duas mãos aos 25%, sem mencionar 50% ou 25% na UI', () => {
    const scene = createMockScene();
    const spawned = [];
    const breno = new BrenoBoss(scene, {
      arenaLeft: 0,
      arenaWidth: 960,
      groundTopY: 480,
      bossData: BRENO_BOSS_DATA,
      onSpawnProjectile: (p) => spawned.push(p),
    });
    const player = createMockPlayer({ x: 480, y: 448 });

    // Fase 2 (<= 50% / Cheirar Pó): 3 rajadas = 15 fetinhos e recovery menor que Fase 1
    breno.state.cheirarPoActive = true;
    breno.state.currentHp = Math.floor(breno.state.maxHp * 0.45);
    expect(breno.state.getSnapshot().statusTag).not.toContain('50%');
    expect(breno.state._getRecoveryMs(BRENO_CONFIG.ATTACK_KEYS.FETINHO)).toBeLessThan(
      BRENO_CONFIG.ATTACKS.fetinho.recoveryMs
    );

    breno.startAttack(BRENO_CONFIG.ATTACK_KEYS.FETINHO, player);
    for (let i = 0; i < 60; i += 1) {
      breno.update(100, null, player);
      if (breno.state.behaviorState === BRENO_CONFIG.STATES.IDLE_BG) break;
    }
    expect(spawned.length).toBe(15);

    // Fase 3 (<= 25%): 5 rajadas = 25 fetinhos, duas mãos e recovery ainda menor
    spawned.length = 0;
    breno.state.currentHp = Math.floor(breno.state.maxHp * 0.2);
    expect(breno.state.isDesperationPhase()).toBe(true);
    expect(breno.state.getSnapshot().statusTag).not.toContain('25%');
    expect(breno.state._getRecoveryMs(BRENO_CONFIG.ATTACK_KEYS.FETINHO)).toBeLessThan(
      BRENO_CONFIG.ATTACKS.fetinho.rageRecoveryMs
    );
    expect(breno._getDualTargetXs(480, 250).length).toBe(2);

    breno.state.idleCooldownMs = 0;
    breno.startAttack(BRENO_CONFIG.ATTACK_KEYS.FETINHO, player);
    for (let i = 0; i < 120; i += 1) {
      breno.update(100, null, player);
      if (breno.state.behaviorState === BRENO_CONFIG.STATES.IDLE_BG) break;
    }
    expect(spawned.length).toBe(25);
  });
});
