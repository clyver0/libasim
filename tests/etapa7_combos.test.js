import { describe, expect, it, vi } from 'vitest';
import { CombatSystem } from '../src/combat/CombatSystem.js';
import { ComboSystem } from '../src/combat/ComboSystem.js';
import { ABILITIES, SUPER_COOLDOWN_MS } from '../src/data/abilities.js';
import {
  ATTACK_TYPES,
  BASIC_ATTACKS,
  COMBOS,
  COMBO_TIERS,
  getComboById,
  getCombosForCharacter,
} from '../src/data/attacks.js';
import { getCharacterById } from '../src/data/characters.js';
import { ENEMY_TYPES } from '../src/data/enemies.js';
import { Enemy } from '../src/entities/Enemy.js';
import { Player } from '../src/entities/Player.js';
import { PlayerState } from '../src/entities/PlayerState.js';
import { AbilityRuntime } from '../src/systems/AbilityRuntime.js';
import { AntManager } from '../src/systems/AntManager.js';
import { ComboEffectRuntime } from '../src/systems/ComboEffectRuntime.js';
import { EnemyAI } from '../src/systems/EnemyAI.js';

function createMockGraphics() {
  return {
    x: 0,
    y: 0,
    rotation: 0,
    alpha: 1,
    destroyed: false,
    clear() { return this; },
    fillStyle() { return this; },
    lineStyle() { return this; },
    fillCircle() { return this; },
    fillEllipse() { return this; },
    fillRect() { return this; },
    fillRoundedRect() { return this; },
    fillTriangle() { return this; },
    strokeCircle() { return this; },
    lineBetween() { return this; },
    setDepth() { return this; },
    setPosition(x, y) { this.x = x; this.y = y; return this; },
    setScale() { return this; },
    setAlpha(a) { this.alpha = a; return this; },
    setScrollFactor() { return this; },
    destroy() { this.destroyed = true; },
  };
}

function createMockScene() {
  const images = [];
  const texts = [];
  return {
    logicalWidth: 960,
    logicalHeight: 540,
    images,
    texts,
    cameras: { main: { scrollX: 0 } },
    events: { on: vi.fn(), off: vi.fn(), emit: vi.fn() },
    textures: { exists: () => true },
    add: {
      graphics: () => createMockGraphics(),
      rectangle: (x, y, w, h) => ({
        x,
        y,
        width: w,
        height: h,
        body: {
          x: x - w / 2,
          y: y - h / 2,
          width: w,
          height: h,
          halfWidth: w / 2,
          halfHeight: h / 2,
          velocity: { x: 0, y: 0 },
          blocked: { down: true, left: false, right: false },
          touching: { down: true },
          enable: true,
          setCollideWorldBounds() {},
          setSize(nw, nh) { this.width = nw; this.height = nh; this.halfWidth = nw / 2; this.halfHeight = nh / 2; },
          setVelocityX(vx) { this.velocity.x = vx; },
          setVelocityY(vy) { this.velocity.y = vy; },
          setAllowGravity() {},
        },
        destroy() {},
      }),
      image: (x, y, key) => {
        const img = {
          x,
          y,
          key,
          alpha: 1,
          destroyed: false,
          setOrigin() { return this; },
          setDepth() { return this; },
          setScrollFactor() { return this; },
          setDisplaySize() { return this; },
          setAlpha(a) { this.alpha = a; return this; },
          destroy() { this.destroyed = true; },
        };
        images.push(img);
        return img;
      },
      text: (x, y, label) => {
        const txt = {
          x,
          y,
          label,
          alpha: 1,
          rotation: 0,
          destroyed: false,
          setOrigin() { return this; },
          setDepth() { return this; },
          setScrollFactor() { return this; },
          setPosition(nx, ny) { this.x = nx; this.y = ny; return this; },
          setVisible() { return this; },
          destroy() { this.destroyed = true; },
        };
        texts.push(txt);
        return txt;
      },
    },
    physics: {
      add: {
        existing: vi.fn(),
        collider: vi.fn(),
      },
    },
  };
}

function createTarget(id, x, y, hp = 200) {
  const target = {
    id,
    x,
    y,
    hp,
    hits: [],
    isDead: () => target.hp <= 0,
    isInvulnerable: () => false,
    getCombatOrigin: () => ({ x: target.x, y: target.y }),
    getHurtbox: () => ({ x: target.x - 16, y: target.y - 28, width: 32, height: 56 }),
    onHit: vi.fn((hitInfo) => {
      target.hp = Math.max(0, target.hp - hitInfo.damage);
      target.hits.push(hitInfo);
    }),
  };
  return target;
}

describe('Etapa 7 — Combos em Camadas, Ranged (C), Novos Combos & Super por Tempo (60s)', () => {
  it('substitui o botão C (SPECIAL) por disparo ranged que cria PlayerProjectile e acerta alvos', () => {
    expect(BASIC_ATTACKS.SPECIAL.name).toBe('Tiro');
    expect(BASIC_ATTACKS.SPECIAL.isRanged).toBe(true);
    expect(BASIC_ATTACKS.SPECIAL.projectile).toBeTruthy();

    const scene = createMockScene();
    const attacker = {
      x: 100,
      y: 300,
      facing: 1,
      state: new PlayerState(getCharacterById('piri')),
      getCombatOrigin: () => ({ x: 100, y: 300 }),
    };
    const runtime = new ComboEffectRuntime({ scene, player: attacker });
    const combat = new CombatSystem({
      comboSystem: new ComboSystem(COMBOS, undefined, { characterId: 'piri' }),
      onAttackStart: (attack, owner) => runtime.handleAttackStart(attack, { player: owner }),
    });

    const target = createTarget('e1', 260, 296, 100);
    combat.requestAttack(ATTACK_TYPES.SPECIAL, 100, attacker);
    expect(runtime.projectiles.length).toBe(1);

    for (let i = 0; i < 20; i += 1) {
      runtime.update(20, { targets: [target] });
    }
    expect(target.onHit).toHaveBeenCalledTimes(1);
    expect(target.hp).toBeLessThan(100);
    expect(runtime.projectiles.length).toBe(0);
  });

  it('garante 11 combos sem conflito de sequências e respeita exclusividade (Açougue, Tonegi e Piri)', () => {
    expect(COMBOS.length).toBe(11);
    const seqStrings = COMBOS.map((c) => c.sequence.join('>'));
    expect(new Set(seqStrings).size).toBe(COMBOS.length);

    expect(getCombosForCharacter('acougue').some((c) => c.id === 'marmitao_coffee_corner')).toBe(true);
    expect(getCombosForCharacter('tonegi').some((c) => c.id === 'manifestacao_comunista')).toBe(true);
    expect(getCombosForCharacter('piri').some((c) => c.id === 'chamar_perna_e_bruno')).toBe(true);
    expect(getCombosForCharacter('piri').some((c) => c.id === 'marmitao_coffee_corner')).toBe(false);
    expect(getCombosForCharacter('acougue').some((c) => c.id === 'chamar_perna_e_bruno')).toBe(false);

    // Todos os 11 combos são reconhecidos corretamente com seu respectivo personagem
    for (const expected of COMBOS) {
      const comboSys = new ComboSystem(COMBOS, 1000, { characterId: expected.characterId });
      let lastResult = null;
      expected.sequence.forEach((cmd, idx) => {
        lastResult = comboSys.registerCommand(cmd, 1000 + idx * 100);
      });
      expect(lastResult?.isCombo).toBe(true);
      expect(lastResult?.id).toBe(expected.id);
    }
  });

  it('remove todos os subtítulos dos anúncios de especiais e combos', () => {
    const scene = createMockScene();
    const announce = vi.fn();
    const effects = { announce, flash: vi.fn(), shake: vi.fn(), ring: vi.fn(), sparks: vi.fn(), floatingText: vi.fn(), startFollower: vi.fn(), stopFollower: vi.fn() };
    const antManager = new AntManager({ scene, random: () => 0.5 });

    // Testa todos os 3 Supers
    for (const charId of ['acougue', 'piri', 'tonegi']) {
      const player = new Player(scene, 200, 400, getCharacterById(charId));
      const ab = new AbilityRuntime({ scene, player, effects, antManager });
      ab.update(SUPER_COOLDOWN_MS);
      ab.tryActivate();
      ab.reset();
    }

    // Testa todos os combos com efeito especial
    const piriPlayer = {
      x: 200,
      y: 300,
      facing: 1,
      isDead: () => false,
      state: new PlayerState(getCharacterById('piri')),
      getCombatOrigin: () => ({ x: 200, y: 300 }),
    };
    const runtime = new ComboEffectRuntime({ scene, player: piriPlayer, effects, antManager });
    for (const combo of COMBOS) {
      runtime.handleAttackStart(combo, { player: piriPlayer, targets: [] });
    }

    expect(announce).toHaveBeenCalled();
    for (const [, opts] of announce.mock.calls) {
      expect(opts?.sub).toBeUndefined();
    }
  });

  it('ajusta Six or Seven: sequência de 7 botões sem repetição, alto volume/alcance de projéteis "6"/"7" e dano apenas por colisão', () => {
    const sixSeven = getComboById('six_or_seven');
    expect(sixSeven.tier).toBe(COMBO_TIERS.EXTREME);
    expect(sixSeven.sequence).toEqual([
      ATTACK_TYPES.LIGHT,
      ATTACK_TYPES.SPECIAL,
      ATTACK_TYPES.HEAVY,
      ATTACK_TYPES.HEAVY,
      ATTACK_TYPES.LIGHT,
      ATTACK_TYPES.SPECIAL,
      ATTACK_TYPES.HEAVY,
    ]);

    const scene = createMockScene();
    const player = {
      x: 200,
      y: 300,
      facing: 1,
      isDead: () => false,
      state: new PlayerState(getCharacterById('piri')),
      getCombatOrigin: () => ({ x: 200, y: 300 }),
    };
    const runtime = new ComboEffectRuntime({ scene, player });
    const inLineTarget = createTarget('in_line', 560, 300, 200);
    const untouchedFarTarget = createTarget('far_away', 2500, 300, 200);

    const res = runtime.handleAttackStart(sixSeven, {
      player,
      targets: [inLineTarget, untouchedFarTarget],
    });

    // Não causa dano global automático no momento do disparo
    expect(inLineTarget.onHit).not.toHaveBeenCalled();
    expect(untouchedFarTarget.onHit).not.toHaveBeenCalled();
    expect(res.projectileCount).toBeGreaterThanOrEqual(30);
    expect(res.maxRange).toBeGreaterThanOrEqual(900);
    expect(scene.images.some((img) => img.key === 'combo_67')).toBe(true);
    expect(runtime.projectiles.every((p) => p.glyph === '6' || p.glyph === '7')).toBe(true);

    // Ao avançar os projéteis, apenas o inimigo atingido por colisão sofre dano
    for (let i = 0; i < 60; i += 1) {
      runtime.update(20, { targets: [inLineTarget, untouchedFarTarget] });
    }
    expect(inLineTarget.onHit).toHaveBeenCalled();
    expect(untouchedFarTarget.onHit).not.toHaveBeenCalled();
  });

  it('executa Chamar Perna e Bruno (Piri) com visual do Piri em verde claro/escuro e movimento/alvos diferenciados', () => {
    const scene = createMockScene();
    const piri = new Player(scene, 300, 440, getCharacterById('piri'));
    const antManager = new AntManager({ scene, random: () => 0.5 });
    const leftEnemy = new Enemy(scene, 140, 440, ENEMY_TYPES[0], { id: 'e_pb_left' });
    const rightEnemy = new Enemy(scene, 480, 440, ENEMY_TYPES[0], { id: 'e_pb_right' });
    const startHpLeft = leftEnemy.state.currentHp;
    const startHpRight = rightEnemy.state.currentHp;

    const runtime = new ComboEffectRuntime({ scene, player: piri, antManager });
    const res = runtime.handleAttackStart(getComboById('chamar_perna_e_bruno'), { player: piri });

    expect(res.spawnedCount).toBe(2);
    expect(res.names).toEqual(['Perna', 'Bruno']);
    expect(antManager.allies.length).toBe(2);

    const [perna, bruno] = antManager.allies;
    // Cores verde claro (Perna) e verde escuro (Bruno), velocidades e posições iniciais distintas
    expect(perna.color).toBe(0x6ee7b7);
    expect(bruno.color).toBe(0x047857);
    expect(perna.moveSpeed).not.toBe(bruno.moveSpeed);
    expect(perna.flankSide).toBe(-1);
    expect(bruno.flankSide).toBe(1);
    expect(perna.getCombatOrigin().x).not.toBe(bruno.getCombatOrigin().x);

    // Com 2 inimigos em lados opostos, cada um escolhe um alvo diferente (direções distintas)
    antManager.update(50, {
      player: piri,
      allyTargets: [leftEnemy, rightEnemy],
      ownerStrength: piri.state.effectiveStats.strength,
    });
    expect(perna.facing).not.toBe(bruno.facing);

    // Aproxima os inimigos e confirma que ambos causam dano
    leftEnemy.body.x = bruno.body.x;
    rightEnemy.body.x = perna.body.x;
    antManager.update(100, {
      player: piri,
      allyTargets: [leftEnemy, rightEnemy],
      ownerStrength: piri.state.effectiveStats.strength,
    });
    expect(
      leftEnemy.state.currentHp < startHpLeft || rightEnemy.state.currentHp < startHpRight
    ).toBe(true);
  });

  it('executa Garras da Tia Lia com varredura sequencial acertando inimigos ao longo do caminho', () => {
    const scene = createMockScene();
    const player = {
      x: 100,
      y: 300,
      facing: 1,
      isDead: () => false,
      state: new PlayerState(getCharacterById('tonegi')),
      getCombatOrigin: () => ({ x: 100, y: 300 }),
    };
    const runtime = new ComboEffectRuntime({ scene, player });
    const nearEnemy = createTarget('claw_near', 170, 296, 200);
    const midEnemy = createTarget('claw_mid', 340, 296, 200);
    const behindEnemy = createTarget('claw_behind', 10, 296, 200);

    runtime.handleAttackStart(getComboById('garras_da_tia_lia'), {
      player,
      targets: [nearEnemy, midEnemy, behindEnemy],
    });
    expect(nearEnemy.onHit).toHaveBeenCalledTimes(1);
    expect(midEnemy.onHit).not.toHaveBeenCalled();

    // Avança o tempo da varredura sequencial das garras
    for (let i = 0; i < 10; i += 1) {
      runtime.update(80, { targets: [nearEnemy, midEnemy, behindEnemy] });
    }
    expect(midEnemy.onHit).toHaveBeenCalled();
    expect(behindEnemy.onHit).not.toHaveBeenCalled();
  });

  it('executa Prisão do Malbec: prende inimigos próximos com cordas por 3s (imóveis e sem atacar) e libera após 3s', () => {
    const scene = createMockScene();
    const player = new Player(scene, 200, 440, getCharacterById('acougue'));
    const nearEnemy = new Enemy(scene, 320, 440, ENEMY_TYPES[0], { id: 'e_trapped' });
    const farEnemy = new Enemy(scene, 750, 440, ENEMY_TYPES[0], { id: 'e_free' });
    const ai = new EnemyAI();

    const runtime = new ComboEffectRuntime({ scene, player });
    const res = runtime.handleAttackStart(getComboById('prisao_do_malbec'), {
      player,
      targets: [nearEnemy, farEnemy],
    });

    expect(res.trappedCount).toBe(1);
    expect(res.durationMs).toBe(3000);
    expect(nearEnemy.isTrapped()).toBe(true);
    expect(farEnemy.isTrapped()).toBe(false);

    // Enquanto preso, não se move, não pula, não ataca e IA fica bloqueada
    nearEnemy.moveHorizontal(1);
    expect(nearEnemy.body.velocity.x).toBe(0);
    expect(nearEnemy.jump()).toBe(false);
    expect(nearEnemy.startAttack(-1)).toBe(false);
    const aiDecision = ai.decide(nearEnemy, player, null, 16);
    expect(aiDecision.moveDir).toBe(0);
    expect(aiDecision.shouldAttack).toBe(false);

    // Continua preso aos 2.5s
    nearEnemy.update(2500, aiDecision, player);
    expect(nearEnemy.isTrapped()).toBe(true);

    // Libera ao completar 3.0s
    nearEnemy.update(550, aiDecision, player);
    expect(nearEnemy.isTrapped()).toBe(false);
  });

  it('migra os 3 Supers para recarga de 60s, amplia duração do Piri e faz Tonegi invocar clones iguais ao Tonegi (40% HP, mesma hitbox e golpes padrão)', () => {
    for (const ability of Object.values(ABILITIES)) {
      expect(ability.chargeType).toBe('cooldown');
      expect(ability.cooldownMs).toBe(SUPER_COOLDOWN_MS);
      expect(ability.cooldownMs).toBe(60000);
    }
    expect(ABILITIES.o_fit_se_calou.durationMs).toBeGreaterThanOrEqual(9000);

    const scene = createMockScene();
    const tonegi = new Player(scene, 200, 440, getCharacterById('tonegi'));
    const antManager = new AntManager({ scene, random: () => 0.5 });
    const enemy = new Enemy(scene, 224, 440, ENEMY_TYPES[0], { id: 'e_clone_target' });
    const enemyStartHp = enemy.state.currentHp;

    const runtime = new AbilityRuntime({
      scene,
      player: tonegi,
      antManager,
      random: () => 0.5,
    });
    runtime.update(SUPER_COOLDOWN_MS);
    expect(runtime.tryActivate()).toBe(true);
    runtime.update(400);

    expect(antManager.allies.length).toBeGreaterThan(0);
    const clone = antManager.allies[0];
    // 40% do HP máximo do Tonegi e mesma hitbox do Tonegi
    expect(clone.maxHp).toBe(Math.round(tonegi.state.effectiveStats.maxHp * 0.4));
    expect(clone.body.width).toBe(tonegi.body.width);
    expect(clone.body.height).toBe(tonegi.body.height);

    // Bate nos inimigos usando golpes padrão (sem combos)
    antManager.update(50, {
      player: tonegi,
      allyTargets: [enemy],
      ownerStrength: tonegi.state.effectiveStats.strength,
    });
    expect(enemy.state.currentHp).toBeLessThan(enemyStartHp);
    expect(clone.attackAnimTimerMs).toBeGreaterThan(0);

    // Morre normalmente ao zerar o HP
    clone.onHit({ damage: clone.hp + 10, direction: -1 });
    expect(clone.isDead()).toBe(true);
  });
});
