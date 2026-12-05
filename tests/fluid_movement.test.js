import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Input: {
      Keyboard: {
        KeyCodes: {
          LEFT: 37,
          RIGHT: 39,
          UP: 38,
          DOWN: 40,
          A: 65,
          D: 68,
          W: 87,
          S: 83,
          SPACE: 32,
          SHIFT: 16,
          ENTER: 13,
          P: 80,
          J: 74,
          K: 75,
          L: 76,
          Z: 90,
          X: 88,
          C: 67,
          TAB: 9,
          G: 71,
          M: 77,
          E: 69,
          Q: 81,
          N: 78,
          OPEN_BRACKET: 219,
          CLOSE_BRACKET: 221,
        },
        JustDown: (key) => Boolean(key?._justDown),
      },
    },
  },
}));

import { PHYSICS } from '../src/constants/physics.js';
import { getCharacterById } from '../src/data/characters.js';
import { Player } from '../src/entities/Player.js';
import { InputController } from '../src/systems/InputController.js';
import {
  configureOneWayPlatform,
  isOneWayPlatform,
  shouldCollideWithPlatform,
} from '../src/systems/PlatformCollision.js';

function createMockScene() {
  return {
    add: {
      rectangle: (x, y, width, height) => ({
        x,
        y,
        width,
        height,
        destroy: vi.fn(),
        setSize(w, h) {
          this.width = w;
          this.height = h;
        },
      }),
      graphics: () => ({
        clear: vi.fn(),
        lineStyle: vi.fn(),
        fillStyle: vi.fn(),
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        lineBetween: vi.fn(),
        arc: vi.fn(),
        strokePath: vi.fn(),
        strokeCircle: vi.fn(),
        fillCircle: vi.fn(),
        fillRect: vi.fn(),
        strokeRect: vi.fn(),
        fillRoundedRect: vi.fn(),
        strokeRoundedRect: vi.fn(),
        fillEllipse: vi.fn(),
        strokeEllipse: vi.fn(),
        fillTriangle: vi.fn(),
        setPosition: vi.fn(),
        setScale: vi.fn(),
        setDepth: vi.fn().mockReturnThis(),
        setVisible: vi.fn().mockReturnThis(),
        destroy: vi.fn(),
        scale: 1,
        scaleY: 1,
      }),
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
            gravity: { x: 0, y: 0 },
            blocked: { down: true, up: false, left: false, right: false },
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
            setGravityY(gy) {
              this.gravity.y = gy;
            },
            setAllowGravity: vi.fn(),
          };
        },
      },
    },
    events: (() => {
      const listeners = new Map();
      return {
        on: vi.fn((event, fn) => {
          if (!listeners.has(event)) listeners.set(event, []);
          listeners.get(event).push(fn);
        }),
        off: vi.fn(),
        emit: vi.fn((event, payload) => {
          for (const fn of listeners.get(event) ?? []) fn(payload);
        }),
      };
    })(),
  };
}

describe('Etapa 1 — Movimentação e Pulo Fluidos (Celeste / The Messenger)', () => {
  it('acelera e desacelera suavemente no chão e no ar, preservando abilityMoveSpeed e hurtKnockback', () => {
    const scene = createMockScene();
    const piri = getCharacterById('piri');
    const player = new Player(scene, 200, 400, piri);
    const targetSpeed = PHYSICS.PLAYER_MOVE_SPEED * piri.multipliers.moveSpeed;

    // 1 frame de aceleração no chão: sobe parcialmente (não troca binária)
    player.update({ horizontal: 1, jumpJustPressed: false, jumpHeld: false }, 16.67);
    expect(player.body.velocity.x).toBeGreaterThan(0);
    expect(player.body.velocity.x).toBeLessThan(targetSpeed);

    // Após ~150ms no chão, atinge a velocidade máxima
    for (let i = 0; i < 10; i += 1) {
      player.update({ horizontal: 1, jumpJustPressed: false, jumpHeld: false }, 16.67);
    }
    expect(player.body.velocity.x).toBeCloseTo(targetSpeed, 2);

    // No ar, desacelera mais suavemente que no chão
    player.body.blocked.down = false;
    player.update({ horizontal: 0, jumpJustPressed: false, jumpHeld: false }, 16.67);
    const airDecelStep = targetSpeed - player.body.velocity.x;

    player.body.blocked.down = true;
    player.body.setVelocityX(targetSpeed);
    player.update({ horizontal: 0, jumpJustPressed: false, jumpHeld: false }, 16.67);
    const groundDecelStep = targetSpeed - player.body.velocity.x;
    expect(groundDecelStep).toBeGreaterThan(airDecelStep);

    // Preserva abilityMoveSpeed
    player.setAbilityState({ moveSpeed: 480 });
    for (let i = 0; i < 20; i += 1) {
      player.update({ horizontal: 1, jumpJustPressed: false, jumpHeld: false }, 16.67);
    }
    expect(player.body.velocity.x).toBeCloseTo(480, 2);
    player.clearAbilityState();

    // Preserva hurtKnockback
    player.onHit({ damage: 5, knockback: 10, direction: -1 });
    const kbVx = player.hurtKnockbackVx;
    player.update({ horizontal: 1, jumpJustPressed: false, jumpHeld: false }, 16.67);
    expect(player.body.velocity.x).toBe(kbVx);
  });

  it('permite pular durante o Coyote Time (~100ms após sair do chão) e bloqueia após expirar', () => {
    const scene = createMockScene();
    const player = new Player(scene, 200, 400, getCharacterById('piri'));

    // Está no chão: recarrega coyote timer
    player.body.blocked.down = true;
    player.update({ horizontal: 0, jumpJustPressed: false, jumpHeld: false }, 16.67);

    // Sai do chão por 60ms (< 100ms) e aperta pulo -> deve pular
    player.body.blocked.down = false;
    player.update({ horizontal: 0, jumpJustPressed: false, jumpHeld: false }, 60);
    player.update({ horizontal: 0, jumpJustPressed: true, jumpHeld: true }, 16.67);
    expect(player.body.velocity.y).toBeLessThan(0);

    // Permite 1 pulo duplo no ar, mas bloqueia o terceiro pulo no ar
    player.body.setVelocityY(0);
    expect(player.jump()).toBe(true);
    expect(player.body.velocity.y).toBeLessThan(0);
    player.body.setVelocityY(0);
    expect(player.jump()).toBe(false);

    // Recarrega no chão e sai por 120ms (> 100ms) -> consome pulo duplo (não é mais coyote)
    player.body.blocked.down = true;
    player.update({ horizontal: 0, jumpJustPressed: false, jumpHeld: false }, 16.67);
    player.body.blocked.down = false;
    player.update({ horizontal: 0, jumpJustPressed: false, jumpHeld: false }, 120);
    player.update({ horizontal: 0, jumpJustPressed: true, jumpHeld: true }, 16.67);
    expect(player.body.velocity.y).toBeLessThan(0);
    expect(player.airJumpsRemaining).toBe(0);
    expect(player.jump()).toBe(false);
  });

  it('executa pulo automaticamente ao aterrissar dentro da janela de Jump Buffer (~120ms)', () => {
    const scene = createMockScene();
    const player = new Player(scene, 200, 400, getCharacterById('piri'));

    // No ar (sem coyote e sem pulo duplo restante)
    player.body.blocked.down = false;
    player.coyoteTimerMs = 0;
    player.airJumpsRemaining = 0;

    // Aperta pulo 80ms antes de tocar o chão
    player.update({ horizontal: 0, jumpJustPressed: true, jumpHeld: true }, 16.67);
    expect(player.body.velocity.y).toBe(0);

    player.update({ horizontal: 0, jumpJustPressed: false, jumpHeld: true }, 60);
    expect(player.body.velocity.y).toBe(0);

    // Aterrissa dentro dos 120ms -> pulo dispara automaticamente
    player.body.blocked.down = true;
    player.update({ horizontal: 0, jumpJustPressed: false, jumpHeld: true }, 16.67);
    expect(player.body.velocity.y).toBeLessThan(0);
  });

  it('diferencia jumpJustPressed e jumpHeld no InputController e aplica jump-cut ao soltar na subida', () => {
    const keyMap = new Map();
    const mockKeyboardScene = {
      input: {
        keyboard: {
          addKey: (code) => {
            const k = { code, isDown: false, _justDown: false };
            keyMap.set(code, k);
            return k;
          },
        },
      },
    };
    const input = new InputController(mockKeyboardScene);

    // Pressionado neste frame
    keyMap.get(32).isDown = true;
    keyMap.get(32)._justDown = true;
    expect(input.readMovementIntent()).toMatchObject({
      jump: true,
      jumpJustPressed: true,
      jumpHeld: true,
    });

    // Mantido pressionado no frame seguinte
    keyMap.get(32)._justDown = false;
    expect(input.readMovementIntent()).toMatchObject({
      jump: true,
      jumpJustPressed: false,
      jumpHeld: true,
    });

    // Jump-cut no Player ao soltar durante a subida (vy < 0)
    const scene = createMockScene();
    const player = new Player(scene, 200, 400, getCharacterById('piri'));
    player.body.blocked.down = true;
    player.update({ horizontal: 0, jumpJustPressed: true, jumpHeld: true }, 16.67);
    const initialVy = player.body.velocity.y;
    expect(initialVy).toBeLessThan(0);

    // Solta o botão no ar enquanto sobe
    player.body.blocked.down = false;
    player.update({ horizontal: 0, jumpJustPressed: false, jumpHeld: false }, 16.67);
    expect(player.body.velocity.y).toBeCloseTo(
      initialVy * PHYSICS.JUMP.CUT_MULTIPLIER,
      2
    );
  });

  it('aplica gravidade assimétrica (ápice reduzido, queda aumentada e fast fall)', () => {
    const scene = createMockScene();
    const player = new Player(scene, 200, 400, getCharacterById('piri'));
    player.body.blocked.down = false;

    // Subida forte: gravidade padrão (multiplicador 1)
    player.body.setVelocityY(-350);
    player.update({ horizontal: 0, down: false }, 16.67);
    expect(player.currentGravityMultiplier).toBe(1);
    expect(player.body.gravity.y).toBe(0);

    // Perto do ápice (|vy| < threshold): gravidade reduzida
    player.body.setVelocityY(-30);
    player.update({ horizontal: 0, down: false }, 16.67);
    expect(player.currentGravityMultiplier).toBe(
      PHYSICS.JUMP.APEX_GRAVITY_MULTIPLIER
    );
    expect(player.body.gravity.y).toBeLessThan(0);

    // Queda (vy > 0): gravidade aumentada
    player.body.setVelocityY(220);
    player.update({ horizontal: 0, down: false }, 16.67);
    expect(player.currentGravityMultiplier).toBe(
      PHYSICS.JUMP.FALL_GRAVITY_MULTIPLIER
    );
    expect(player.body.gravity.y).toBeGreaterThan(0);

    // Fast fall (segurando para baixo na queda): gravidade ainda maior
    player.body.setVelocityY(220);
    player.update({ horizontal: 0, down: true }, 16.67);
    expect(player.currentGravityMultiplier).toBe(
      PHYSICS.JUMP.FAST_FALL_GRAVITY_MULTIPLIER
    );
    expect(player.body.gravity.y).toBeGreaterThan(
      PHYSICS.GRAVITY_Y * (PHYSICS.JUMP.FALL_GRAVITY_MULTIPLIER - 1)
    );
  });

  it('permite drop-through em plataformas one-way ao comandar para baixo + pulo sem atravessar chão sólido', () => {
    const scene = createMockScene();
    const player = new Player(scene, 200, 400, getCharacterById('piri'));

    const oneWayBody = {
      checkCollision: { up: true, down: true, left: true, right: true },
    };
    configureOneWayPlatform(oneWayBody);
    const solidGroundBody = {
      checkCollision: { up: true, down: true, left: true, right: true },
    };

    expect(isOneWayPlatform(oneWayBody)).toBe(true);
    expect(isOneWayPlatform(solidGroundBody)).toBe(false);
    expect(shouldCollideWithPlatform(player, oneWayBody)).toBe(true);
    expect(shouldCollideWithPlatform(player, solidGroundBody)).toBe(true);

    // Comanda para baixo + pulo no chão -> ativa drop-through em vez de pular para cima
    player.body.blocked.down = true;
    player.update(
      { horizontal: 0, down: true, jumpJustPressed: true, jumpHeld: true },
      16.67
    );
    expect(player.isDroppingThrough()).toBe(true);
    expect(player.body.velocity.y).toBeGreaterThanOrEqual(0);
    expect(shouldCollideWithPlatform(player, oneWayBody)).toBe(false);
    expect(shouldCollideWithPlatform(player, solidGroundBody)).toBe(true);

    // Após a duração do drop-through, volta a colidir com plataformas one-way
    player.update({ horizontal: 0, down: false }, PHYSICS.JUMP.DROP_THROUGH_DURATION_MS + 20);
    expect(player.isDroppingThrough()).toBe(false);
    expect(shouldCollideWithPlatform(player, oneWayBody)).toBe(true);
  });

  it('suporta dash tático com cooldown, air-dash único com suspensão de gravidade, resetAirDash, dash-jump e afterimages', () => {
    const scene = createMockScene();
    const afterimages = [];
    scene.events.on('player:dash-afterimage', (info) => afterimages.push(info));
    const player = new Player(scene, 200, 400, getCharacterById('piri'));

    // Dash no chão emite afterimages e entra em cooldown
    player.body.blocked.down = true;
    expect(player.startDash(1)).toBe(true);
    expect(player.isDashing()).toBe(true);
    expect(afterimages.length).toBeGreaterThanOrEqual(1);

    // Dash-Jump: pular durante o dash no chão encerra o dash e aplica impulso horizontal extra
    const expectedBoost = player.dashSpeed * PHYSICS.DASH.DASH_JUMP_BOOST_X;
    expect(player.jump()).toBe(true);
    expect(player.isDashing()).toBe(false);
    expect(player.body.velocity.y).toBeLessThan(0);
    expect(player.body.velocity.x).toBeCloseTo(expectedBoost, 2);

    // Durante cooldown (~320ms), não pode dar outro dash
    player.body.blocked.down = false;
    expect(player.canDash()).toBe(false);
    player.update({ horizontal: 1 }, PHYSICS.DASH.COOLDOWN_MS + 10);

    // Air-dash único: suspende gravidade (vy = 0)
    player.body.setVelocityY(180);
    expect(player.startDash(1)).toBe(true);
    expect(player.isAirDash).toBe(true);
    expect(player.body.setAllowGravity).toHaveBeenCalledWith(false);
    expect(player.body.velocity.y).toBe(0);

    // Ao terminar o air-dash, restaura gravidade e bloqueia segundo air-dash
    player.update({ horizontal: 0 }, PHYSICS.DASH.DURATION_MS + 10);
    player.update({ horizontal: 0 }, PHYSICS.DASH.COOLDOWN_MS + 10);
    expect(player.isAirDash).toBe(false);
    expect(player.body.setAllowGravity).toHaveBeenLastCalledWith(true);
    expect(player.canDash()).toBe(false);

    // resetAirDash() libera novo air-dash (para combate aéreo)
    player.resetAirDash();
    expect(player.canDash()).toBe(true);
  });
});
