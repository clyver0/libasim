import { describe, expect, it, vi } from 'vitest';
import { CombatSystem } from '../src/combat/CombatSystem.js';
import { ATTACKS } from '../src/data/attacks.js';
import { getCharacterById } from '../src/data/characters.js';
import { getSpecialForSlot, getSpecialsForCharacter } from '../src/data/specials.js';
import { PlayerState } from '../src/entities/PlayerState.js';
import { PlayerRenderer } from '../src/entities/renderers/PlayerRenderer.js';
import { CharacterSpecialRuntime } from '../src/systems/CharacterSpecialRuntime.js';
import { ComboEffectRuntime } from '../src/systems/ComboEffectRuntime.js';
import { SpecialMeterSystem } from '../src/systems/SpecialMeterSystem.js';

function createMockButcherPlayer() {
  const character = getCharacterById('acougue');
  const state = new PlayerState(character);
  const body = {
    x: 200,
    y: 400,
    width: 34 * state.gameplayModifiers.bodyScale,
    height: 60 * state.gameplayModifiers.bodyScale,
    get halfWidth() {
      return this.width / 2;
    },
    get halfHeight() {
      return this.height / 2;
    },
    setVelocityX: vi.fn(),
    setVelocityY: vi.fn(),
    setAllowGravity: vi.fn(),
  };

  const player = {
    state,
    facing: 1,
    body,
    syncCalls: 0,
    isDead: () => state.isDead(),
    getCombatOrigin: () => ({
      x: body.x + body.halfWidth,
      y: body.y + body.halfHeight,
    }),
    syncBodyScale: vi.fn(() => {
      player.syncCalls += 1;
      const scale = state.gameplayModifiers.bodyScale;
      const footY = body.y + body.height;
      body.width = Math.round(34 * scale);
      body.height = Math.round(60 * scale);
      body.y = footY - body.height;
    }),
    setAbilityState: vi.fn(),
    clearAbilityState: vi.fn(),
  };

  return player;
}

describe('Açougue — Etapa 1: Gigante da USP & Base de Stats/Escala', () => {
  const giantSpec = {
    id: 'gigante_da_usp',
    slot: 3,
    costSegments: 3,
    name: 'Gigante da USP',
    color: 0xef4444,
    colorHex: '#ef4444',
    effectType: 'acougue_giant_usp',
    durationMs: 12000,
    scaleMultiplier: 4,
    moveSpeedMultiplier: 1 / 3,
    attackSpeedMultiplier: 0.5,
  };

  it('aplica exatamente 4x bodyScale, 1/3 moveSpeed e 1/2 attackSpeed sem alterar strength/dano base', () => {
    const player = createMockButcherPlayer();
    const baseStats = { ...player.state.effectiveStats };
    const baseMods = { ...player.state.gameplayModifiers };

    const runtime = new CharacterSpecialRuntime({ player });
    const activated = runtime._executeSpecial(giantSpec);

    expect(activated).toBe(true);
    expect(runtime.isButcherGiantActive()).toBe(true);
    expect(runtime.getButcherGiantScale()).toBe(4);
    expect(player.syncCalls).toBe(1);

    // Exatamente 4x tamanho (1.55 * 4 = 6.2), 1/3 moveSpeed (0.62 / 3 = 0.207), 1/2 attackSpeed (0.5)
    expect(player.state.gameplayModifiers.bodyScale).toBeCloseTo(
      baseMods.bodyScale * 4,
      2
    );
    expect(player.state.gameplayModifiers.moveSpeedMultiplier).toBeCloseTo(
      baseMods.moveSpeedMultiplier / 3,
      2
    );
    expect(player.state.gameplayModifiers.attackSpeedMultiplier).toBeCloseTo(
      baseMods.attackSpeedMultiplier * 0.5,
      2
    );

    // Não altera dano base, força nem HP máximo
    expect(player.state.effectiveStats.strength).toBe(baseStats.strength);
    expect(player.state.effectiveStats.maxHp).toBe(baseStats.maxHp);
    expect(player.state.gameplayModifiers.damageMultiplier).toBe(
      baseMods.damageMultiplier
    );
  });

  it('renova a duração ao reativar sem acumular escala e restaura stats ao expirar ou morrer', () => {
    const player = createMockButcherPlayer();
    const baseScale = player.state.gameplayModifiers.bodyScale;
    const runtime = new CharacterSpecialRuntime({ player });

    runtime._executeSpecial(giantSpec);
    runtime.update(8000);
    expect(runtime.isButcherGiantActive()).toBe(true);
    expect(runtime.activeGiant.remainingMs).toBe(4000);

    // Reativação renova duração para 12s sem empilhar 4x -> 16x
    runtime._executeSpecial(giantSpec);
    expect(runtime.activeGiant.remainingMs).toBe(12000);
    expect(player.state.gameplayModifiers.bodyScale).toBeCloseTo(
      baseScale * 4,
      2
    );

    // Expiração restaura tudo
    runtime.update(12000);
    expect(runtime.isButcherGiantActive()).toBe(false);
    expect(runtime.getButcherGiantScale()).toBe(1);
    expect(player.state.gameplayModifiers.bodyScale).toBe(baseScale);

    // Morte encerra imediatamente
    runtime._executeSpecial(giantSpec);
    expect(runtime.isButcherGiantActive()).toBe(true);
    player.state.applyDamage(9999);
    runtime.update(16);
    expect(runtime.isButcherGiantActive()).toBe(false);
    expect(player.state.gameplayModifiers.bodyScale).toBe(baseScale);
  });

  it('coexiste com abilityModifiers (Super) em canais independentes no PlayerState', () => {
    const player = createMockButcherPlayer();
    const runtime = new CharacterSpecialRuntime({ player });

    runtime._executeSpecial(giantSpec);
    player.state.setAbilityModifiers([{ multiplier: { strength: 2 } }]);

    expect(player.state.gameplayModifiers.bodyScale).toBeCloseTo(6.2, 2);
    expect(player.state.effectiveStats.strength).toBeCloseTo(26, 2);

    // Limpar abilityModifiers (fim do Super) preserva Gigante da USP
    player.state.setAbilityModifiers([]);
    expect(player.state.gameplayModifiers.bodyScale).toBeCloseTo(6.2, 2);
    expect(player.state.effectiveStats.strength).toBeCloseTo(13, 2);
  });

  it('escala hitbox melee proporcionalmente durante Gigante da USP alcançando inimigos no chão', () => {
    const player = createMockButcherPlayer();
    const runtime = new CharacterSpecialRuntime({ player });
    const combat = new CombatSystem();
    const footY = player.body.y + player.body.height;

    runtime._executeSpecial(giantSpec);

    // Inimigo comum no chão a 170px de distância horizontal (fora do alcance normal, dentro do 4x gigante)
    const groundEnemy = {
      id: 'enemy_ground_1',
      isDead: () => false,
      isInvulnerable: () => false,
      state: { effectiveStats: { maxHp: 100, strength: 10 } },
      getHurtbox: () => ({
        x: player.getCombatOrigin().x + 150,
        y: footY - 52,
        width: 34,
        height: 52,
      }),
      onHit: vi.fn(),
    };

    const started = combat.startAttack(ATTACKS.LIGHT.id, {
      attackSpeedMultiplier:
        player.state.gameplayModifiers.attackSpeedMultiplier,
    });
    expect(started).toBe(true);

    // Avança startup (2x mais lento porque attackSpeedMultiplier = 0.5)
    combat.update(ATTACKS.LIGHT.startupMs * 2 + 20, {
      attacker: player,
      targets: [groundEnemy],
    });
    combat.update(16, { attacker: player, targets: [groundEnemy] });

    expect(groundEnemy.onHit).toHaveBeenCalledTimes(1);
    expect(combat.currentHitboxBounds).not.toBeNull();
    // Base da hitbox deve alcançar a linha dos pés do Açougueiro gigante
    expect(
      combat.currentHitboxBounds.y + combat.currentHitboxBounds.height
    ).toBeGreaterThanOrEqual(footY - 2);
  });
});

describe('Açougue — Etapa 2: Magicada (arco semicircular piercing + sinergia gigante)', () => {
  const magicadaSpec = {
    id: 'magicada',
    slot: 1,
    costSegments: 1,
    name: 'Magicada',
    color: 0xf59e0b,
    colorHex: '#f59e0b',
    effectType: 'acougue_magicada',
    cardCount: 7,
    baseDamage: 24,
    knockback: 26,
    speed: 860,
    maxRange: 520,
    lifetimeMs: 650,
    baseRadius: 14,
    cardWidth: 18,
    cardHeight: 26,
    giantScaleMultiplier: 4,
  };

  const giantSpec = {
    id: 'gigante_da_usp',
    slot: 3,
    costSegments: 3,
    name: 'Gigante da USP',
    effectType: 'acougue_giant_usp',
    durationMs: 12000,
    scaleMultiplier: 4,
    moveSpeedMultiplier: 1 / 3,
    attackSpeedMultiplier: 0.5,
  };

  it('lança 7 cartas em arco semicircular superior (-180° a 0°) com piercing (1 acerto por carta por inimigo) e desaparece após maxRange', () => {
    const player = createMockButcherPlayer();
    const comboRuntime = new ComboEffectRuntime({ player });
    const runtime = new CharacterSpecialRuntime({
      player,
      comboEffectRuntime: comboRuntime,
    });

    expect(runtime._executeSpecial(magicadaSpec)).toBe(true);
    expect(comboRuntime.projectiles).toHaveLength(7);

    // Primeira carta vai para esquerda (-180°), carta central vai para cima (-90°), última vai para direita (0°)
    const first = comboRuntime.projectiles[0];
    const middle = comboRuntime.projectiles[3];
    const last = comboRuntime.projectiles[6];

    expect(first.vx).toBeLessThan(-800);
    expect(Math.abs(first.vy)).toBeLessThan(1);
    expect(Math.abs(middle.vx)).toBeLessThan(1);
    expect(middle.vy).toBeLessThan(-800);
    expect(last.vx).toBeGreaterThan(800);
    expect(Math.abs(last.vy)).toBeLessThan(1);

    // Carta da direita atravessa 2 inimigos alinhados e acerta cada um exatamente 1 vez
    const origin = player.getCombatOrigin();
    const enemy1 = {
      id: 'e1',
      isDead: () => false,
      isInvulnerable: () => false,
      state: { effectiveStats: { maxHp: 100, strength: 10 } },
      getHurtbox: () => ({ x: origin.x + 70, y: origin.y - 30, width: 34, height: 52 }),
      onHit: vi.fn(),
    };
    const enemy2 = {
      id: 'e2',
      isDead: () => false,
      isInvulnerable: () => false,
      state: { effectiveStats: { maxHp: 100, strength: 10 } },
      getHurtbox: () => ({ x: origin.x + 170, y: origin.y - 30, width: 34, height: 52 }),
      onHit: vi.fn(),
    };

    // Avança a carta da direita em passos curtos até ultrapassar os 2 inimigos e atingir maxRange
    for (let step = 0; step < 8; step += 1) {
      last.update(100, { targets: [enemy1, enemy2] });
    }

    expect(enemy1.onHit).toHaveBeenCalledTimes(1);
    expect(enemy2.onHit).toHaveBeenCalledTimes(1);
    expect(last.destroyed).toBe(true);
  });

  it('amplia hitbox e escala visual das cartas em 4x durante Gigante da USP mantendo o mesmo dano base', () => {
    const player = createMockButcherPlayer();
    const comboRuntime = new ComboEffectRuntime({ player });
    const runtime = new CharacterSpecialRuntime({
      player,
      comboEffectRuntime: comboRuntime,
    });

    // Disparo normal
    runtime._executeSpecial(magicadaSpec);
    const normalCard = comboRuntime.projectiles[0];
    const normalBounds = normalCard.getBounds();
    const normalBaseDamage = normalCard.attack.baseDamage;

    // Ativa Gigante da USP e dispara novamente
    comboRuntime.projectiles = [];
    runtime._executeSpecial(giantSpec);
    runtime._executeSpecial(magicadaSpec);
    const giantCard = comboRuntime.projectiles[0];
    const giantBounds = giantCard.getBounds();

    expect(giantCard.cardScale).toBe(4);
    expect(giantCard.radius).toBe(normalCard.radius * 4);
    expect(giantBounds.width).toBe(normalBounds.width * 4);
    expect(giantBounds.height).toBe(normalBounds.height * 4);
    expect(giantCard.attack.baseDamage).toBe(normalBaseDamage);
  });
});

describe('Açougue — Etapa 3: Marmita (pausa de ação + cura +50% gigante)', () => {
  const marmitaSpec = {
    id: 'marmita',
    slot: 2,
    costSegments: 2,
    name: 'Marmita',
    color: 0xef4444,
    colorHex: '#ef4444',
    effectType: 'acougue_marmita',
    healRatio: 0.5,
    giantHealMultiplier: 1.5,
    eatDurationMs: 1200,
  };

  const giantSpec = {
    id: 'gigante_da_usp',
    slot: 3,
    costSegments: 3,
    name: 'Gigante da USP',
    effectType: 'acougue_giant_usp',
    durationMs: 12000,
    scaleMultiplier: 4,
    moveSpeedMultiplier: 1 / 3,
    attackSpeedMultiplier: 0.5,
  };

  it('pausa a ação do mundo por 1200ms, bloqueia reativação durante a pausa e cura 50% do HP máximo ao terminar', () => {
    const player = createMockButcherPlayer();
    const maxHp = player.state.effectiveStats.maxHp; // 140
    player.state.applyDamage(120); // fica com 20 HP
    const comboRuntime = new ComboEffectRuntime({ player });
    const runtime = new CharacterSpecialRuntime({
      player,
      comboEffectRuntime: comboRuntime,
    });

    expect(runtime._executeSpecial(marmitaSpec)).toBe(true);
    expect(runtime.isActionPaused()).toBe(true);
    expect(runtime.getTimeScales()).toEqual({
      worldTimeScale: 0,
      playerTimeScale: 0,
    });

    // Não permite ativar outra marmita enquanto pausado
    expect(runtime._executeSpecial(marmitaSpec)).toBe(false);

    // Durante a animação (600ms), ainda está pausado e ainda não curou
    runtime.update(600);
    expect(runtime.isActionPaused()).toBe(true);
    expect(player.state.currentHp).toBe(20);

    // Ao completar os 1200ms, retoma a ação e aplica 50% de cura (+70 HP -> 90 HP)
    runtime.update(600);
    expect(runtime.isActionPaused()).toBe(false);
    expect(runtime.getTimeScales()).toEqual({
      worldTimeScale: 1,
      playerTimeScale: 1,
    });
    expect(player.state.currentHp).toBe(20 + Math.round(maxHp * 0.5));
  });

  it('cura +50% a mais (75% do HP máximo) quando gigante e não desconta o tempo do Gigante da USP durante a pausa', () => {
    const player = createMockButcherPlayer();
    const maxHp = player.state.effectiveStats.maxHp; // 140
    player.state.applyDamage(130); // fica com 10 HP
    const comboRuntime = new ComboEffectRuntime({ player });
    const runtime = new CharacterSpecialRuntime({
      player,
      comboEffectRuntime: comboRuntime,
    });

    runtime._executeSpecial(giantSpec);
    runtime.update(2000); // sobram 10000ms de Gigante da USP
    expect(runtime.activeGiant.remainingMs).toBe(10000);

    runtime._executeSpecial(marmitaSpec);
    runtime.update(600);
    expect(runtime.isActionPaused()).toBe(true);
    // Timer do Gigante congelado durante a pausa da Marmita
    expect(runtime.activeGiant.remainingMs).toBe(10000);

    runtime.update(600);
    expect(runtime.isActionPaused()).toBe(false);
    expect(runtime.activeGiant.remainingMs).toBe(10000);
    // Cura 75% do maxHp (50% * 1.5 = 105 HP -> 10 + 105 = 115 HP)
    expect(player.state.currentHp).toBe(10 + Math.round(maxHp * 0.75));
  });
});

describe('Açougue — Etapa 4: Catálogo, Integração e Regressão', () => {
  it('expõe Magicada (1/6), Marmita (2/6) e Gigante da USP (3/6) em CHARACTER_SPECIALS.acougue', () => {
    const specials = getSpecialsForCharacter('acougue');
    expect(specials.map((s) => s.id)).toEqual([
      'magicada',
      'marmita',
      'gigante_da_usp',
    ]);
    expect(getSpecialForSlot('acougue', 1)?.costSegments).toBe(1);
    expect(getSpecialForSlot('acougue', 2)?.costSegments).toBe(2);
    expect(getSpecialForSlot('acougue', 3)?.costSegments).toBe(3);
  });

  it('ativa os 3 slots via tryActivateSlot consumindo a barra e preserva Terça do Cantinho + efeitos legados', () => {
    const player = createMockButcherPlayer();
    const meter = new SpecialMeterSystem();
    meter.addSegments(6);
    const comboRuntime = new ComboEffectRuntime({ player });
    const runtime = new CharacterSpecialRuntime({
      player,
      meter,
      comboEffectRuntime: comboRuntime,
    });

    // Slot 3 (Gigante da USP: 3/6) -> Slot 1 (Magicada gigante: 1/6) -> Slot 2 (Marmita gigante: 2/6)
    expect(runtime.tryActivateSlot(3)).toBe(true);
    expect(runtime.isButcherGiantActive()).toBe(true);
    expect(runtime.tryActivateSlot(1)).toBe(true);
    expect(comboRuntime.projectiles).toHaveLength(7);
    expect(comboRuntime.projectiles[0].cardScale).toBe(4);
    expect(runtime.tryActivateSlot(2)).toBe(true);
    expect(runtime.isActionPaused()).toBe(true);
    expect(meter.getSegments()).toBe(0);

    // Super Terça do Cantinho intacto
    expect(getCharacterById('acougue')?.ability?.id).toBe('terca_do_cantinho');
    // Efeitos legados de combos/bebidas preservados no ComboEffectRuntime
    expect(typeof comboRuntime.triggerCobraBeam).toBe('function');
    expect(typeof comboRuntime.triggerPyrotechnics).toBe('function');
  });

  it('aplica zoom/scale 4x no sprite visual do Açougueiro em PlayerRenderer durante Gigante da USP', () => {
    const player = createMockButcherPlayer();
    const setScale = vi.fn();
    player.visual = { setScale };
    player.useSpritesheet = true;
    player.spritesheetConfig = getCharacterById('acougue').spritesheet;
    player.abilityVisualScale = 1;
    player.powerMode = false;
    player.squashScaleX = 1;
    player.squashScaleY = 1;
    player._walkScaleX = 1;
    player._walkScaleY = 1;

    const renderer = new PlayerRenderer(player);
    renderer.applyVisualScale();
    const [normalX, normalY] = setScale.mock.calls.at(-1);

    const runtime = new CharacterSpecialRuntime({ player });
    runtime._executeSpecial(getSpecialForSlot('acougue', 3));
    renderer.applyVisualScale();
    const [giantX, giantY] = setScale.mock.calls.at(-1);

    expect(giantX).toBeCloseTo(normalX * 4, 2);
    expect(giantY).toBeCloseTo(normalY * 4, 2);
  });
});
