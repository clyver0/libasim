import { SummonFighter } from '../entities/SummonFighter.js';
import { shouldCollideWithPlatform } from './PlatformCollision.js';

/**
 * Calcula a posição X de nascimento de um novo clone/invocação seguindo a regra de formação:
 * - 1º: nasce ao lado do jogador (+spacing no lado para onde olha, padrão direita).
 * - 2º: se já houver clone daquele lado, nasce no lado oposto (-spacing).
 * - 3º+: se ambos os lados estiverem ocupados, nasce ao lado do clone mais à esquerda,
 *   expandindo a formação continuamente para a esquerda.
 */
export function computeFormationSpawnX(
  ownerX,
  existingSummons = [],
  { spacing = 54, facing = 1 } = {}
) {
  const dir = facing < 0 ? -1 : 1;
  const primaryX = ownerX + dir * spacing;
  const oppositeX = ownerX - dir * spacing;
  const tolerance = spacing * 0.55;

  const activeXs = existingSummons
    .filter((s) => s && !s.destroyed && !s.isDead?.() && !s.boarded)
    .map((s) => s.getCombatOrigin?.().x ?? s.x ?? ownerX);

  const primaryOccupied = activeXs.some((x) => Math.abs(x - primaryX) <= tolerance);
  if (!primaryOccupied) {
    return { x: primaryX, offsetX: dir * spacing };
  }

  const oppositeOccupied = activeXs.some((x) => Math.abs(x - oppositeX) <= tolerance);
  if (!oppositeOccupied) {
    return { x: oppositeX, offsetX: -dir * spacing };
  }

  // Ambos os lados ocupados -> expande à esquerda do clone mais à esquerda
  const leftmostX = Math.min(ownerX - spacing, ...activeXs);
  const nextX = leftmostX - spacing;
  return { x: nextX, offsetX: nextX - ownerX };
}

/**
 * Gerencia clones e invocações persistentes (ex.: Piri e o Parque, União PiMary, Chamar Perna),
 * bem como o embarque e a explosão final no Super "O Fit se Calou".
 */
export class SummonManager {
  constructor({
    scene,
    platforms = null,
    movingPlatforms = null,
    maxActive = 10,
    onSummonHitEnemy = null,
    random = Math.random,
  } = {}) {
    this.scene = scene;
    this.platforms = platforms;
    this.movingPlatforms = movingPlatforms;
    this.maxActive = maxActive;
    this.onSummonHitEnemy = onSummonHitEnemy;
    this.random = random;

    this.summons = [];
    this.boardedSummons = [];
    this.nextId = 1;
  }

  getActiveSummons() {
    return this.summons.filter((s) => !s.destroyed && !s.isDead());
  }

  spawnSummon(owner, config = {}) {
    const active = this.getActiveSummons();
    // Teto técnico de segurança: recicla o clone mais antigo se atingir maxActive
    if (active.length >= this.maxActive) {
      const oldest = active[0];
      oldest.kill('cap_replaced');
      oldest.destroy();
      this.summons = this.summons.filter((s) => s !== oldest);
    }

    const ownerPos = owner.getCombatOrigin();
    const { x, offsetX } = computeFormationSpawnX(ownerPos.x, this.summons, {
      spacing: config.spacing ?? 54,
      facing: owner.facing ?? 1,
    });

    const summon = new SummonFighter(this.scene, x, ownerPos.y, {
      id: `summon_${this.nextId++}`,
      owner,
      kind: config.kind ?? 'piri_clone',
      name: config.name ?? 'Clone',
      statRatio: config.statRatio ?? 0.5,
      combatMode: config.combatMode ?? 'basic_only',
      color: config.color ?? owner.state?.color ?? 0x10b981,
      tintColor: config.tintColor ?? null,
      bodyScale: config.bodyScale ?? null,
      spritesheet: config.spritesheet ?? null,
      visualTypes: config.visualTypes ?? ['boxing_gloves'],
      formationOffsetX: offsetX,
    });

    if (this.platforms && this.scene?.physics?.add?.collider) {
      this.scene.physics.add.collider(
        summon.collider,
        this.platforms,
        null,
        (_summonCollider, platform) =>
          shouldCollideWithPlatform(summon, platform?.body)
      );
    }
    if (this.movingPlatforms && this.scene?.physics?.add?.collider) {
      this.scene.physics.add.collider(
        summon.collider,
        this.movingPlatforms,
        null,
        (_summonCollider, platform) =>
          shouldCollideWithPlatform(summon, platform?.body)
      );
    }

    this.summons.push(summon);
    return summon;
  }

  /** Embarca todos os clones e invocações ativos no carro do Super "O Fit se Calou". */
  boardAllIntoVehicle() {
    const active = this.getActiveSummons();
    this.boardedSummons = [...active];
    for (const summon of this.boardedSummons) {
      summon.setBoarded(true);
    }
    return this.boardedSummons.length;
  }

  getBoardedCount() {
    return this.boardedSummons.length;
  }

  /** Explode todos os clones embarcados ao final dos 10s do Super "O Fit se Calou". */
  explodeBoardedSummons() {
    const count = this.boardedSummons.length;
    for (const summon of this.boardedSummons) {
      summon.kill('super_explosion');
      summon.destroy();
    }
    const explodedSet = new Set(this.boardedSummons);
    this.summons = this.summons.filter((s) => !explodedSet.has(s) && !s.destroyed);
    this.boardedSummons = [];
    return count;
  }

  update(deltaMs, { targets = [], layout = null, cameraScrollX = null } = {}) {
    for (const summon of this.summons) {
      if (summon.destroyed || summon.isDead() || summon.boarded) continue;
      summon.update(deltaMs, {
        targets,
        layout,
        cameraScrollX,
        rng: this.random,
        onDealDamage: (target, hitInfo, source) => {
          this.onSummonHitEnemy?.(target, hitInfo, source);
        },
      });
    }

    // Limpa mortos
    const alive = [];
    for (const summon of this.summons) {
      if (summon.isDead() && !summon.boarded) {
        summon.destroy();
      } else if (!summon.destroyed) {
        alive.push(summon);
      }
    }
    this.summons = alive;
  }

  clear() {
    for (const summon of this.summons) {
      summon.destroy();
    }
    this.summons = [];
    this.boardedSummons = [];
  }
}
