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

describe('Etapa 7 — Combos em Camadas, Ranged (C) & Super por Tempo (60s)', () => {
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

    // Avança o projétil até acertar o alvo à distância
    for (let i = 0; i < 20; i += 1) {
      runtime.update(20, { targets: [target] });
    }
    expect(target.onHit).toHaveBeenCalledTimes(1);
    expect(target.hp).toBeLessThan(100);
    expect(runtime.projectiles.length).toBe(0);
  });

  it('reconhece todos os 8 combos, respeita exclusividade por personagem e mantém prefixo para Six or Seven', () => {
    expect(COMBOS.length).toBe(8);
    expect(getCombosForCharacter('acougue').some((c) => c.id === 'marmitao_coffee_corner')).toBe(true);
    expect(getCombosForCharacter('acougue').some((c) => c.id === 'manifestacao_comunista')).toBe(false);
    expect(getCombosForCharacter('tonegi').some((c) => c.id === 'manifestacao_comunista')).toBe(true);
    expect(getCombosForCharacter('tonegi').some((c) => c.id === 'marmitao_coffee_corner')).toBe(false);
    expect(getCombosForCharacter('piri').some((c) => c.characterId !== null)).toBe(false);

    // Z -> X -> C dispara Explosão Anti Passarinho E mantém prefixo aberto para Six or Seven
    const combo = new ComboSystem(COMBOS, 1000, { characterId: 'piri' });
    expect(combo.registerCommand(ATTACK_TYPES.LIGHT, 100).isCombo).toBe(false);
    expect(combo.registerCommand(ATTACK_TYPES.HEAVY, 200).isCombo).toBe(false);
    const step3 = combo.registerCommand(ATTACK_TYPES.SPECIAL, 300);
    expect(step3.id).toBe('explosao_anti_passarinho');
    expect(combo.getCurrentSequence().length).toBe(3);

    expect(combo.registerCommand(ATTACK_TYPES.LIGHT, 400).isCombo).toBe(false);
    expect(combo.registerCommand(ATTACK_TYPES.HEAVY, 500).isCombo).toBe(false);
    expect(combo.registerCommand(ATTACK_TYPES.SPECIAL, 600).isCombo).toBe(false);
    const step7 = combo.registerCommand(ATTACK_TYPES.LIGHT, 700);
    expect(step7.id).toBe('six_or_seven');
    expect(step7.tier).toBe(COMBO_TIERS.EXTREME);
    expect(combo.getCurrentSequence()).toEqual([]);

    // Exclusivo Açougue (Marmitão) bloqueado no Tonegi e permitido no Açougue
    const seqMarmitao = getComboById('marmitao_coffee_corner').sequence;
    const tonegiCombo = new ComboSystem(COMBOS, 1000, { characterId: 'tonegi' });
    let tonegiResult = null;
    seqMarmitao.forEach((cmd, idx) => {
      tonegiResult = tonegiCombo.registerCommand(cmd, 1000 + idx * 100);
    });
    expect(tonegiResult.isCombo).toBe(false);

    const acougueCombo = new ComboSystem(COMBOS, 1000, { characterId: 'acougue' });
    let acougueResult = null;
    seqMarmitao.forEach((cmd, idx) => {
      acougueResult = acougueCombo.registerCommand(cmd, 1000 + idx * 100);
    });
    expect(acougueResult.id).toBe('marmitao_coffee_corner');
  });

  it('executa Explosão Anti Passarinho (AoE explosivo), Gorfo Secreto da Cobra (3s), Pirotecnia, Marmitão (50% cura), Manifestação Comunista e Six or Seven', () => {
    const scene = createMockScene();
    const acouguePlayer = {
      x: 200,
      y: 300,
      facing: 1,
      isDead: () => false,
      state: new PlayerState(getCharacterById('acougue')),
      getCombatOrigin: () => ({ x: 200, y: 300 }),
    };
    const antManager = new AntManager({ scene, random: () => 0.5 });
    const runtime = new ComboEffectRuntime({
      scene,
      player: acouguePlayer,
      antManager,
      random: () => 0.5,
    });

    // 1. Explosão Anti Passarinho atinge múltiplos inimigos na área de explosão
    const t1 = createTarget('t1', 310, 300, 200);
    const t2 = createTarget('t2', 350, 300, 200);
    runtime.handleAttackStart(getComboById('explosao_anti_passarinho'), {
      player: acouguePlayer,
      targets: [t1, t2],
    });
    for (let i = 0; i < 15; i += 1) {
      runtime.update(20, { targets: [t1, t2] });
    }
    expect(t1.onHit).toHaveBeenCalled();
    expect(t2.onHit).toHaveBeenCalled();

    // 2. GORFO SECRETO DA COBRA (dura 3s e causa dano contínuo no laser reto)
    const beamTarget = createTarget('beam_e', 520, 290, 300);
    runtime.triggerCobraBeam(null, acouguePlayer);
    expect(runtime.isCobraBeamActive()).toBe(true);
    runtime.update(200, { targets: [beamTarget] });
    runtime.update(200, { targets: [beamTarget] });
    expect(beamTarget.onHit.mock.calls.length).toBeGreaterThanOrEqual(2);
    runtime.update(2700, { targets: [beamTarget] });
    expect(runtime.isCobraBeamActive()).toBe(false);

    // 3. PIROTECNIA (AoE ao redor)
    const nearTarget = createTarget('near', 280, 300, 200);
    const farTarget = createTarget('far', 800, 300, 200);
    const pyro = runtime.handleAttackStart(getComboById('pirotecnia'), {
      player: acouguePlayer,
      targets: [nearTarget, farTarget],
    });
    expect(pyro.hitCount).toBe(1);
    expect(nearTarget.onHit).toHaveBeenCalledTimes(1);
    expect(farTarget.onHit).not.toHaveBeenCalled();

    // 4. MARMITÃO NO COFFEE CORNER COM KETCHUP (cura 50% do maxHp)
    const maxHp = acouguePlayer.state.effectiveStats.maxHp;
    acouguePlayer.state.applyDamage(Math.round(maxHp * 0.7));
    const hpBefore = acouguePlayer.state.currentHp;
    const healRes = runtime.handleAttackStart(getComboById('marmitao_coffee_corner'), {
      player: acouguePlayer,
    });
    expect(healRes.healed).toBe(Math.round(maxHp * 0.5));
    expect(acouguePlayer.state.currentHp).toBe(hpBefore + healRes.healed);

    // 5. MANIFESTAÇÃO COMUNISTA (invoca comunistas vermelhos)
    const rallyRes = runtime.handleAttackStart(getComboById('manifestacao_comunista'), {
      player: acouguePlayer,
    });
    expect(rallyRes.spawnedCount).toBe(getComboById('manifestacao_comunista').summons.count);
    expect(antManager.allies.every((a) => a.variant === 'communist')).toBe(true);

    // 6. Six or Seven (foto transparente combo_67 + atinge todos os inimigos)
    const all1 = createTarget('all1', 100, 300, 200);
    const all2 = createTarget('all2', 780, 200, 200);
    const sixSeven = runtime.handleAttackStart(getComboById('six_or_seven'), {
      player: acouguePlayer,
      targets: [all1, all2],
    });
    expect(sixSeven.hitCount).toBe(2);
    expect(all1.onHit).toHaveBeenCalledTimes(1);
    expect(all2.onHit).toHaveBeenCalledTimes(1);
    expect(scene.images.some((img) => img.key === 'combo_67')).toBe(true);
    expect(scene.texts.some((t) => t.label === '6' || t.label === '7')).toBe(true);
  });

  it('migra os 3 Supers para recarga de 60s, amplia duração do Piri e faz Tonegi invocar mini-tonegis', () => {
    for (const ability of Object.values(ABILITIES)) {
      expect(ability.chargeType).toBe('cooldown');
      expect(ability.cooldownMs).toBe(SUPER_COOLDOWN_MS);
      expect(ability.cooldownMs).toBe(60000);
    }

    // Piri tem duração ampliada (>= 9000ms)
    expect(ABILITIES.o_fit_se_calou.durationMs).toBeGreaterThanOrEqual(9000);

    // Tonegi recarrega por 60s e invoca mini-tonegis que perseguem e atacam inimigos
    const scene = createMockScene();
    const player = new Player(scene, 200, 440, getCharacterById('tonegi'));
    const antManager = new AntManager({ scene, random: () => 0.5 });
    const enemy = new Enemy(scene, 215, 440, ENEMY_TYPES[0], { id: 'e_mini' });
    const startHp = enemy.state.currentHp;

    const runtime = new AbilityRuntime({
      scene,
      player,
      antManager,
      random: () => 0.5,
    });

    expect(runtime.tryActivate()).toBe(false);
    runtime.update(59000);
    expect(runtime.system.isReady()).toBe(false);
    runtime.update(1000);
    expect(runtime.system.isReady()).toBe(true);
    expect(runtime.tryActivate()).toBe(true);

    for (let i = 0; i < 8; i += 1) {
      runtime.update(200);
      antManager.update(200, {
        player,
        allyTargets: [enemy],
        ownerStrength: player.state.effectiveStats.strength,
      });
    }
    expect(antManager.allies.length).toBeGreaterThan(0);
    expect(antManager.allies.every((a) => a.variant === 'mini_tonegi')).toBe(true);
    expect(enemy.state.currentHp).toBeLessThan(startHp);
  });
});
