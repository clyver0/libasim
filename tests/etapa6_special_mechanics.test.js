import { describe, expect, it, vi } from 'vitest';
import { ENEMY_CONFIG } from '../src/constants/enemies.js';
import { PHASE_CONFIG } from '../src/constants/expansion.js';
import { BASIC_ATTACKS, COMBOS } from '../src/data/attacks.js';
import { getCharacterById } from '../src/data/characters.js';
import {
  ENEMY_TYPES,
  PHASE_ENEMY_NAMES,
  TANK_VARIANTS,
  getEnemyTypeById,
  pickEnemyTypeForPhase,
} from '../src/data/enemies.js';
import { Enemy } from '../src/entities/Enemy.js';
import { EnemyProjectile } from '../src/entities/EnemyProjectile.js';
import { Player } from '../src/entities/Player.js';
import {
  ParallaxBackdrop,
  getStageVisualProfile,
} from '../src/ui/ArenaBackdrop.js';
import { SeededRandom } from '../src/utils/SeededRandom.js';

function createMockScene() {
  const makeGraphics = (x = 0, y = 0) => ({
    x,
    y,
    alpha: 1,
    rotation: 0,
    scale: 1,
    depth: 0,
    visible: true,
    clear: vi.fn(),
    lineStyle: vi.fn(),
    lineBetween: vi.fn(),
    fillStyle: vi.fn(),
    fillCircle: vi.fn(),
    strokeCircle: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fillTriangle: vi.fn(),
    strokeTriangle: vi.fn(),
    fillPoints: vi.fn(),
    strokePoints: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    closePath: vi.fn(),
    strokePath: vi.fn(),
    fillPath: vi.fn(),
    fillRoundedRect: vi.fn(),
    strokeRoundedRect: vi.fn(),
    fillEllipse: vi.fn(),
    strokeEllipse: vi.fn(),
    setPosition(nx, ny) {
      this.x = nx;
      this.y = ny;
      return this;
    },
    setScale(s) {
      this.scale = s;
      return this;
    },
    setAlpha(a) {
      this.alpha = a;
      return this;
    },
    setRotation(r) {
      this.rotation = r;
      return this;
    },
    setVisible(v) {
      this.visible = Boolean(v);
      return this;
    },
    setScrollFactor() {
      return this;
    },
    setDepth(d) {
      this.depth = d;
      return this;
    },
    destroy: vi.fn(),
  });

  const makeText = (x, y, text) => ({
    x,
    y,
    text,
    visible: true,
    depth: 0,
    setOrigin() {
      return this;
    },
    setDepth(d) {
      this.depth = d;
      return this;
    },
    setPosition(nx, ny) {
      this.x = nx;
      this.y = ny;
      return this;
    },
    setVisible(v) {
      this.visible = Boolean(v);
      return this;
    },
    destroy: vi.fn(),
  });

  return {
    add: {
      rectangle: (x, y, width, height) => ({
        x,
        y,
        width,
        height,
        body: null,
        destroy: vi.fn(),
      }),
      graphics: ({ x = 0, y = 0 } = {}) => makeGraphics(x, y),
      text: (x, y, text) => makeText(x, y, text),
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
            blocked: { down: false, up: false, left: false, right: false },
            touching: { down: false, up: false, left: false, right: false },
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
            setAllowGravity: vi.fn(),
          };
          return obj;
        },
      },
    },
    events: {
      on: vi.fn(),
      off: vi.fn(),
    },
  };
}

describe('Etapa 6 — Mecânicas Especiais (Duplo, Tank Super Armor/Arremesso, Ranged Projéteis, Nomes e Fases 2/4)', () => {
  it('1. todos os arquétipos exibem o nome sorteado da fase/variante acima do inimigo, sincronizam posição e ocultam no KO', () => {
    const scene = createMockScene();
    const rng = new SeededRandom(7);

    // Fase 1 e 2 sorteiam nomes específicos da fase e nunca o nome genérico do arquétipo
    const phase1Names = new Set();
    for (let i = 0; i < 60; i += 1) {
      const picked = pickEnemyTypeForPhase(1, [], rng);
      phase1Names.add(picked.name);
      expect(['Comum', 'Saltador']).not.toContain(picked.name);
    }
    expect(phase1Names.has('Véia cagona')).toBe(true);

    expect(phase1Names.has('Garoto loló')).toBe(true);

    const phase2RangedNames = new Set();
    for (let i = 0; i < 120; i += 1) {
      const picked = pickEnemyTypeForPhase(2, [], rng);
      if (picked.id === 'ranged') phase2RangedNames.add(picked.name);
    }
    expect([...phase2RangedNames]).toEqual([
      'Entregador geleia da pizza do @Walisson Kek',
    ]);
    expect(PHASE_ENEMY_NAMES[4].ranged).toContain('Amice Shotgirl');

    for (const enemyType of ENEMY_TYPES) {
      const enemy = new Enemy(scene, 300, 440, enemyType, {
        id: `name_${enemyType.id}`,
      });
      expect(enemy.nameLabel).not.toBeNull();
      expect(enemy.nameLabel.text).toBe(enemyType.name);
      expect(enemy.nameLabel.y).toBeLessThan(enemy.getCombatOrigin().y);

      enemy.body.x += 50;
      enemy.syncVisualToBody();
      expect(enemy.nameLabel.x).toBe(enemy.getCombatOrigin().x);

      enemy.onHit({
        damage: enemy.state.maxHp + 50,
        knockback: 20,
        direction: 1,
        attack: BASIC_ATTACKS.HEAVY,
      });
      expect(enemy.nameLabel.visible).toBe(false);

      enemy.destroy();
      expect(enemy.nameLabel.destroy).toHaveBeenCalled();
    }
  });

  it('2. Duplo renderiza 2 personagens de mãos dadas juntos até morrer com avanço sincronizado no ataque', () => {
    const scene = createMockScene();
    const player = new Player(scene, 420, 472, getCharacterById('char_a'));
    const duo = new Enemy(scene, 375, 472, getEnemyTypeById('duo'), {
      id: 'duo_1',
    });
    duo.body.blocked.down = true;
    duo.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);

    expect(duo.isDuo).toBe(true);
    expect(duo.visualPartner).not.toBeNull();
    expect(duo.state.bodyWidth).toBeGreaterThanOrEqual(48);

    // Posicionados lado a lado como entidade única e conectados pelas mãos (lineBetween)
    duo.syncVisualToBody();
    expect(duo.visualPartner.x - duo.visual.x).toBe(22);
    expect(duo.visual.lineBetween).toHaveBeenCalled();

    // Inicia ataque sincronizado: após windup, avança durante ATTACKING e acerta player
    duo.startAttack(1);
    duo.update(duo.state.attack.windupMs + 1, null, player);
    expect(duo.state.behaviorState).toBe(ENEMY_CONFIG.STATES.ATTACKING);

    const hpBefore = player.state.currentHp;
    duo.update(16, null, player);
    expect(duo.body.velocity.x).toBeGreaterThan(0);
    expect(player.state.currentHp).toBeLessThan(hpBefore);

    // Ao morrer, ambos os corpos permanecem juntos na animação de KO (rotação + fade)
    duo.onHit({
      damage: duo.state.maxHp + 100,
      knockback: 30,
      direction: -1,
      attack: BASIC_ATTACKS.HEAVY,
    });
    duo.body.blocked.down = false;
    duo.update(120, null, player);
    expect(duo.visualPartner.rotation).toBe(duo.visual.rotation);
    expect(duo.visual.rotation).not.toBe(0);
  });

  it('3. Tank usa variantes roxo/rosa/lilás pareadas com nomes, Super Armor em WINDUP/ATTACKING e arremessa o player', () => {
    const rng = new SeededRandom(123);
    const seenTankPairs = new Map();
    for (let i = 0; i < 300; i += 1) {
      const picked = pickEnemyTypeForPhase(3, [], rng);
      if (picked.id === 'tank') {
        seenTankPairs.set(picked.name, picked.color);
      }
    }
    expect(seenTankPairs.size).toBe(TANK_VARIANTS.length);
    expect(seenTankPairs.get('Camilão do Pneu')).toBe(0x9333ea);
    expect(seenTankPairs.get('Walitaverso afeminado')).toBe(0xec4899);
    expect(seenTankPairs.get('Gordona punk')).toBe(0xd8b4fe);

    const scene = createMockScene();
    const player = new Player(scene, 460, 472, getCharacterById('char_a'));
    const tank = new Enemy(scene, 405, 472, getEnemyTypeById('tank'), {
      id: 'tank_1',
    });
    tank.body.blocked.down = true;
    player.body.blocked.down = true;
    tank.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);

    // Inicia WINDUP -> Super Armor ativa
    tank.startAttack(1);
    expect(tank.state.behaviorState).toBe(ENEMY_CONFIG.STATES.WINDUP);
    expect(tank.hasActiveSuperArmor()).toBe(true);

    // Golpe leve causa dano mas NÃO interrompe o ataque nem aplica HURT
    const hpBeforeLight = tank.state.currentHp;
    tank.onHit({
      damage: 12,
      knockback: 18,
      direction: -1,
      attack: BASIC_ATTACKS.LIGHT,
    });
    expect(tank.state.currentHp).toBe(hpBeforeLight - 12);
    expect(tank.lastHitAbsorbedBySuperArmor).toBe(true);
    expect(tank.state.behaviorState).toBe(ENEMY_CONFIG.STATES.WINDUP);

    // Avança para ATTACKING -> acerta player e aplica arremesso forte (horizontal + vertical + duração longa)
    tank.update(tank.state.attack.windupMs + 1, null, player);
    expect(tank.state.behaviorState).toBe(ENEMY_CONFIG.STATES.ATTACKING);
    tank.update(16, null, player);
    expect(Math.abs(player.hurtKnockbackVx)).toBeGreaterThanOrEqual(
      ENEMY_CONFIG.TANK_THROW.LAUNCH_VX
    );
    expect(player.hurtKnockbackVy).toBeLessThan(0);
    expect(player.hurtKnockbackTimerMs).toBeGreaterThanOrEqual(
      ENEMY_CONFIG.TANK_THROW.KNOCKBACK_DURATION_MS
    );

    // Golpe pesado quebra Super Armor durante ATTACKING
    tank.onHit({
      damage: 20,
      knockback: 32,
      direction: -1,
      attack: BASIC_ATTACKS.HEAVY,
    });
    expect(tank.lastHitAbsorbedBySuperArmor).toBe(false);
    expect(tank.state.behaviorState).toBe(ENEMY_CONFIG.STATES.HURT);

    // Combo Finisher também quebra Super Armor durante WINDUP
    tank.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);
    tank.startAttack(1);
    expect(tank.hasActiveSuperArmor()).toBe(true);
    tank.onHit({
      damage: 28,
      knockback: 40,
      direction: -1,
      attack: COMBOS[0],
    });
    expect(tank.lastHitAbsorbedBySuperArmor).toBe(false);
    expect(tank.state.behaviorState).toBe(ENEMY_CONFIG.STATES.HURT);

    // Em RECOVERING, Super Armor está desligada (janela punível)
    tank.state.setBehaviorState(ENEMY_CONFIG.STATES.RECOVERING);
    expect(tank.hasActiveSuperArmor()).toBe(false);
  });

  it('4. Ranged dispara projétil telegrafado que colide com o player e se destrói ao acertar ou sair dos limites', () => {
    const scene = createMockScene();
    const player = new Player(scene, 560, 472, getCharacterById('char_a'));
    const fired = [];
    const ranged = new Enemy(scene, 360, 472, getEnemyTypeById('ranged'), {
      id: 'ranged_1',
      onFireProjectile: (spec) => fired.push(spec),
    });
    ranged.body.blocked.down = true;
    ranged.state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);

    ranged.startAttack(1);
    ranged.update(ranged.state.attack.windupMs + 1, null, player);
    expect(fired.length).toBe(1);
    expect(ranged.consumePendingProjectile()).toEqual(fired[0]);

    // Cria projétil e simula voo até atingir o player
    const proj = new EnemyProjectile(scene, fired[0]);
    const hpBefore = player.state.currentHp;
    const bounds = { left: 0, right: 1200, top: 0, bottom: 540 };
    for (let step = 0; step < 60 && proj.active; step += 1) {
      proj.update(32, { player, worldBounds: bounds });
    }
    expect(proj.hitPlayer).toBe(true);
    expect(proj.destroyed).toBe(true);
    expect(player.state.currentHp).toBeLessThan(hpBefore);

    // Projétil que sai dos limites da arena é destruído de forma limpa
    const stray = new EnemyProjectile(scene, {
      ...fired[0],
      x: 940,
      direction: 1,
      speed: 300,
    });
    const stillAlive = stray.update(200, {
      player: null,
      worldBounds: { left: 0, right: 960, top: 0, bottom: 540 },
    });
    expect(stillAlive).toBe(false);
    expect(stray.destroyed).toBe(true);
  });

  it('5. Fase 2 (Vagabaile) é clara/iluminada e Fase 4 (Madame) é bem escura com luzes piscando freneticamente', () => {
    const phase2 = PHASE_CONFIG.PHASES.find((p) => p.id === 2);
    const phase4 = PHASE_CONFIG.PHASES.find((p) => p.id === 4);
    expect(phase2.venueName).toBe('VAGABAILE');
    expect(phase4.venueName).toBe('MADAME');

    const vagabaile = getStageVisualProfile(1);
    const madame = getStageVisualProfile(3);

    expect(vagabaile.id).toBe('vagabaile');
    expect(madame.id).toBe('madame');
    expect(vagabaile.brightness).toBeGreaterThan(0.75);
    expect(vagabaile.brightWashAlpha).toBeGreaterThan(0);
    expect(vagabaile.darkOverlayAlpha).toBe(0);

    expect(madame.brightness).toBeLessThan(0.25);
    expect(madame.darkOverlayAlpha).toBeGreaterThanOrEqual(0.5);
    expect(madame.strobeEnabled).toBe(true);
    expect(madame.strobeIntervalMs).toBeLessThanOrEqual(120);

    // ParallaxBackdrop anima luzes freneticamente na Fase 4 mantendo depth atrás dos personagens
    const scene = createMockScene();
    const backdrop = new ParallaxBackdrop(scene, { width: 960, height: 540 });
    expect(backdrop.ambienceLayer.depth).toBeLessThan(0);

    backdrop.setStageIndex(3); // Fase 4 — Madame
    backdrop.update(100, 100);
    const tick1 = backdrop.strobeTick;
    backdrop.update(120, 200);
    const tick2 = backdrop.strobeTick;
    expect(tick2).toBeGreaterThan(tick1);
  });
});
