import { ENEMY_CONFIG } from '../constants/enemies.js';
import { GAMEPLAY } from '../constants/gameplay.js';
import { PHYSICS } from '../constants/physics.js';
import { PLATFORM_CONFIG } from '../constants/platforms.js';
import { getEntityOrigin } from '../utils/entityBounds.js';
import {
  computeTakeoffPoint,
  findNextReachableStep,
  findReferenceSurface,
  getLayoutWorldBounds,
  hasHoleAtX,
  hasHoleBetween,
  isDirectionBlocked,
  planPlatformNavigation,
  resolveHorizontalHysteresis,
} from './PlatformNavigation.js';

export { computeTakeoffPoint, findNextReachableStep, findReferenceSurface };

/**
 * Resolve o limite de tokens de ataque simultâneos conforme a fase atual (1..4).
 */
export function resolveMaxAttackTokensForPhase(
  phaseId = 1,
  aiConfig = ENEMY_CONFIG.AI
) {
  const byPhase = aiConfig?.MAX_ATTACK_TOKENS_BY_PHASE;
  if (byPhase && typeof byPhase === 'object') {
    const clampedPhase = Math.max(1, Math.min(4, Math.floor(phaseId || 1)));
    const phaseTokens = byPhase[clampedPhase];
    if (typeof phaseTokens === 'number' && phaseTokens > 0) {
      return phaseTokens;
    }
  }
  return aiConfig?.MAX_ATTACK_TOKENS ?? 2;
}

/**
 * Distribui tokens de ataque entre os inimigos vivos (máx. `maxTokens` em agressão direta simultânea).
 * Inimigos já comprometidos em WINDUP/ATTACKING/RECOVERING mantêm prioridade no token;
 * vagas restantes vão para os mais próximos do jogador. Os demais entram em FLANKING.
 */
export function resolveAttackTokens(
  activeEnemies = [],
  playerOrigin = { x: 0, y: 0 },
  maxTokens = ENEMY_CONFIG.AI.MAX_ATTACK_TOKENS
) {
  const living = [];
  const seenIds = new Set();

  for (const item of activeEnemies) {
    if (!item || item.isDead?.() || seenIds.has(item.id)) continue;
    seenIds.add(item.id);
    living.push(item);
  }

  const tokenIds = new Set();
  const committed = [];
  const candidates = [];

  for (const item of living) {
    const behavior = item.state?.behaviorState;
    if (
      behavior === ENEMY_CONFIG.STATES.WINDUP ||
      behavior === ENEMY_CONFIG.STATES.ATTACKING ||
      behavior === ENEMY_CONFIG.STATES.RECOVERING
    ) {
      committed.push(item);
    } else if (behavior !== ENEMY_CONFIG.STATES.HURT) {
      candidates.push(item);
    }
  }

  committed.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  for (const item of committed) {
    if (tokenIds.size < maxTokens) {
      tokenIds.add(item.id);
    }
  }

  const distScore = (item) => {
    const origin = getEntityOrigin(item);
    const dx = origin.x - playerOrigin.x;
    const dy = (origin.y - playerOrigin.y) * 1.5;
    return Math.hypot(dx, dy);
  };

  candidates.sort((a, b) => {
    const diff = distScore(a) - distScore(b);
    if (Math.abs(diff) > 0.001) return diff;
    return String(a.id).localeCompare(String(b.id));
  });

  for (const item of candidates) {
    if (tokenIds.size >= maxTokens) break;
    tokenIds.add(item.id);
  }

  const flankers = candidates.filter((item) => !tokenIds.has(item.id));
  return { tokenIds, flankers };
}

/**
 * Atribui lado esquerdo (-1) ou direito (+1) do jogador para inimigos em FLANKING,
 * equilibrando o cerco pelos dois lados.
 */
export function assignFlankSide(enemy, flankers, playerOrigin) {
  const enemyOrigin = getEntityOrigin(enemy);

  if (!Array.isArray(flankers) || flankers.length <= 1) {
    return enemyOrigin.x <= playerOrigin.x ? -1 : 1;
  }

  const sorted = [...flankers].sort((a, b) => {
    const ax = getEntityOrigin(a).x;
    const bx = getEntityOrigin(b).x;
    if (Math.abs(ax - bx) > 0.001) return ax - bx;
    return String(a.id).localeCompare(String(b.id));
  });

  const index = sorted.findIndex((item) => item.id === enemy.id);
  if (index < 0) {
    return enemyOrigin.x <= playerOrigin.x ? -1 : 1;
  }

  const half = Math.ceil(sorted.length / 2);
  return index < half ? -1 : 1;
}

/**
 * Sistema de IA coordenada e determinística para perseguição, tokens de ataque,
 * cercamento (FLANKING), perfis por arquétipo e navegação entre plataformas.
 * Não manipula a posição vertical diretamente: apenas emite intenções
 * (`moveDir`, `jump`, `dropThrough`, `shouldAttack`).
 */
export class EnemyAI {
  constructor({
    physics = PHYSICS,
    platformConfig = PLATFORM_CONFIG,
    aiConfig = ENEMY_CONFIG.AI,
    screenWidth = GAMEPLAY.SCREEN_WIDTH,
  } = {}) {
    this.physics = physics;
    this.platformConfig = platformConfig;
    this.aiConfig = aiConfig;
    this.screenWidth = screenWidth;
  }

  _getProfile(enemy) {
    const profile = enemy.state?.aiProfile;
    if (profile) return profile;
    return {
      preferredRange: enemy.state?.attack?.rangeX ?? 44,
      hesitationMs: this.aiConfig.HESITATION_DEFAULT_MS ?? 180,
      superArmor: false,
      canJumpPlatforms: true,
      attackStyle: 'melee',
    };
  }

  _selectTarget(enemy, player, summons, enemyOrigin, memory) {
    let targetFighter = player;
    let targetOrigin = player.getCombatOrigin();
    let bestTargetDist = Math.hypot(
      targetOrigin.x - enemyOrigin.x,
      (targetOrigin.y - enemyOrigin.y) * 1.4
    );

    const activeSummons = Array.isArray(summons)
      ? summons.filter(
          (s) => s && !s.destroyed && !s.isDead?.() && !s.boarded && s.getCombatOrigin
        )
      : [];

    // Mantém alvo travado por curta janela (histerese) para evitar ping-pong entre player e clone
    if (
      memory.lockedTargetId &&
      (memory.targetLockTimerMs ?? 0) > 0 &&
      activeSummons.length > 0
    ) {
      if (memory.lockedTargetId === 'player') {
        return { targetFighter: player, playerOrigin: targetOrigin };
      }
      const lockedSummon = activeSummons.find((s) => s.id === memory.lockedTargetId);
      if (lockedSummon) {
        const so = lockedSummon.getCombatOrigin();
        const d = Math.hypot(so.x - enemyOrigin.x, (so.y - enemyOrigin.y) * 1.4);
        if (d <= 260) {
          return { targetFighter: lockedSummon, playerOrigin: so };
        }
      }
    }

    for (const summon of activeSummons) {
      const so = summon.getCombatOrigin();
      const d = Math.hypot(so.x - enemyOrigin.x, (so.y - enemyOrigin.y) * 1.4);
      if (d <= 210 && d < bestTargetDist * 0.92) {
        bestTargetDist = d;
        targetFighter = summon;
        targetOrigin = so;
      }
    }

    const nextTargetId = targetFighter === player ? 'player' : targetFighter.id;
    if (nextTargetId !== memory.lockedTargetId) {
      memory.lockedTargetId = nextTargetId;
      memory.targetLockTimerMs = this.aiConfig.TARGET_LOCK_MS ?? 450;
    }

    return { targetFighter, playerOrigin: targetOrigin };
  }

  decide(
    enemy,
    player,
    layout,
    activeEnemies = [],
    deltaMs = 16.67,
    summons = [],
    phaseId = 1
  ) {
    const result = {
      moveDir: 0,
      jump: false,
      dropThrough: false,
      shouldAttack: false,
      fireProjectile: false,
      aerialLeap: false,
      role: 'attacker',
      facing: enemy.facing ?? 1,
    };

    if (!enemy || !player || enemy.isDead() || enemy.isTrapped?.() || player.isDead?.()) {
      return result;
    }

    const state = enemy.state;
    const behavior = state.behaviorState;
    if (
      behavior === ENEMY_CONFIG.STATES.WINDUP ||
      behavior === ENEMY_CONFIG.STATES.ATTACKING ||
      behavior === ENEMY_CONFIG.STATES.RECOVERING ||
      behavior === ENEMY_CONFIG.STATES.HURT ||
      behavior === ENEMY_CONFIG.STATES.DEAD
    ) {
      return result;
    }

    const enemyBox = enemy.getHurtbox();
    const enemyOrigin = enemy.getCombatOrigin();
    const memory = enemy.aiMemory;

    // Atualiza timers de IA do inimigo (sem criar objetos)
    if (memory.jumpCooldownMs > 0) {
      memory.jumpCooldownMs = Math.max(0, memory.jumpCooldownMs - deltaMs);
    }
    if (memory.leapCooldownMs > 0) {
      memory.leapCooldownMs = Math.max(0, memory.leapCooldownMs - deltaMs);
    }
    if (memory.decisionTimerMs > 0) {
      memory.decisionTimerMs = Math.max(0, memory.decisionTimerMs - deltaMs);
    }
    if (memory.hesitationTimerMs > 0) {
      memory.hesitationTimerMs = Math.max(0, memory.hesitationTimerMs - deltaMs);
    }
    if ((memory.facingLockTimerMs ?? 0) > 0) {
      memory.facingLockTimerMs = Math.max(0, memory.facingLockTimerMs - deltaMs);
    }
    if ((memory.flankSwitchCooldownMs ?? 0) > 0) {
      memory.flankSwitchCooldownMs = Math.max(
        0,
        memory.flankSwitchCooldownMs - deltaMs
      );
    }
    if ((memory.targetLockTimerMs ?? 0) > 0) {
      memory.targetLockTimerMs = Math.max(0, memory.targetLockTimerMs - deltaMs);
    }
    if ((memory.dropCooldownMs ?? 0) > 0) {
      memory.dropCooldownMs = Math.max(0, memory.dropCooldownMs - deltaMs);
    }

    const { targetFighter, playerOrigin } = this._selectTarget(
      enemy,
      player,
      summons,
      enemyOrigin,
      memory
    );
    const playerBox = targetFighter.getHurtbox();

    const dx = playerOrigin.x - enemyOrigin.x;
    const dy = playerOrigin.y - enemyOrigin.y;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);
    const rawFacingToPlayer = dx >= 0 ? 1 : -1;
    const facingDeadzone = this.aiConfig.FACING_DEADZONE ?? 16;
    const stableFacing =
      absDx >= facingDeadzone ? rawFacingToPlayer : enemy.facing || rawFacingToPlayer;
    result.facing = stableFacing;

    const worldBounds = getLayoutWorldBounds(layout, this.screenWidth);
    const holes = layout?.holes ?? [];

    const profile = this._getProfile(enemy);
    const canJumpPlatforms = profile.canJumpPlatforms !== false;
    const attackStyle = profile.attackStyle ?? 'melee';
    const attack = state.attack;

    // Sistema de Tokens de Ataque (escalonado por fase: 2 / 3 / 3 / 4)
    const pool = Array.isArray(activeEnemies) && activeEnemies.length > 0
      ? activeEnemies.some((e) => e?.id === enemy.id)
        ? activeEnemies
        : [...activeEnemies, enemy]
      : [enemy];
    const maxTokens = resolveMaxAttackTokensForPhase(phaseId, this.aiConfig);
    const { tokenIds, flankers } = resolveAttackTokens(
      pool,
      playerOrigin,
      maxTokens
    );
    const hasAttackToken = tokenIds.has(enemy.id);

    if (hasAttackToken) {
      if (memory.role === 'flanking') {
        memory.hesitationTimerMs =
          profile.hesitationMs ?? this.aiConfig.HESITATION_DEFAULT_MS ?? 180;
      }
      memory.role = 'attacker';
      result.role = 'attacker';
      if (behavior === ENEMY_CONFIG.STATES.FLANKING && enemy.isGrounded()) {
        state.setBehaviorState(ENEMY_CONFIG.STATES.CHASING);
      }
    } else {
      memory.role = 'flanking';
      result.role = 'flanking';
      if (behavior === ENEMY_CONFIG.STATES.CHASING && enemy.isGrounded()) {
        state.setBehaviorState(ENEMY_CONFIG.STATES.FLANKING);
      }
    }

    // ---- Inimigo intimidado evita se aproximar do jogador (para se encurralado) ----
    if (enemy.avoidsPlayer && absDx < 220) {
      const retreatDir = -rawFacingToPlayer;
      const blocked = isDirectionBlocked({
        x: enemyOrigin.x,
        dir: retreatDir,
        body: enemy.body,
        worldBounds,
        holes,
        bodyWidth: enemyBox.width,
      });
      memory.role = 'retreating';
      result.role = 'retreating';
      result.moveDir = blocked ? 0 : retreatDir;
      result.facing = stableFacing;
      return result;
    }

    // ---- Perfil RANGED: mantém distância preferencial, recua se seguro ou atira se encurralado ----
    if (attackStyle === 'ranged') {
      const retreatRange =
        profile.retreatRange ?? this.aiConfig.RANGED_RETREAT_RANGE ?? 130;
      const preferredRange =
        profile.preferredRange ?? this.aiConfig.RANGED_PREFERRED_RANGE ?? 230;
      const maxRange = profile.rangedConfig?.maxRange ?? attack.rangeX ?? 340;
      const verticalAlign = absDy <= Math.max(64, (attack.rangeY ?? 48) * 1.4);

      if (absDx < retreatRange && verticalAlign) {
        const retreatDir = -rawFacingToPlayer;
        const cornered = isDirectionBlocked({
          x: enemyOrigin.x,
          dir: retreatDir,
          body: enemy.body,
          worldBounds,
          holes,
          bodyWidth: enemyBox.width,
        });

        if (!cornered) {
          memory.role = 'retreating';
          result.role = 'retreating';
          result.moveDir = retreatDir;
          result.facing = rawFacingToPlayer;
          return result;
        }

        // Encurralado no canto/beira de buraco: para de raspar a parede e atira se possível
        if (
          hasAttackToken &&
          enemy.isGrounded() &&
          enemy.attackCooldownMs <= 0 &&
          (memory.hesitationTimerMs ?? 0) <= 0
        ) {
          result.shouldAttack = true;
          result.fireProjectile = true;
          result.moveDir = 0;
          result.facing = rawFacingToPlayer;
          return result;
        }

        result.moveDir = 0;
        result.facing = rawFacingToPlayer;
        return result;
      }

      if (
        hasAttackToken &&
        enemy.isGrounded() &&
        enemy.attackCooldownMs <= 0 &&
        (memory.hesitationTimerMs ?? 0) <= 0 &&
        absDx >= retreatRange &&
        absDx <= maxRange &&
        verticalAlign
      ) {
        result.shouldAttack = true;
        result.fireProjectile = true;
        result.moveDir = 0;
        result.facing = rawFacingToPlayer;
        return result;
      }

      if (absDx >= retreatRange && absDx <= preferredRange + 24 && verticalAlign) {
        result.moveDir = 0;
        result.facing = stableFacing;
        return result;
      }
    }

    // ---- Verifica ataque corpo a corpo (com token e hesitação zerada) ----
    if (
      hasAttackToken &&
      attackStyle !== 'ranged' &&
      enemy.attackCooldownMs <= 0 &&
      (memory.hesitationTimerMs ?? 0) <= 0 &&
      absDx <= attack.rangeX &&
      absDy <= attack.rangeY &&
      (enemy.isGrounded() || attackStyle === 'aerial_leap')
    ) {
      result.shouldAttack = true;
      result.moveDir = 0;
      result.facing = rawFacingToPlayer;
      return result;
    }

    // ---- Modo FLANKING / CIRCLING com respeito a cantos, buracos e histerese ----
    // Se há buraco entre o inimigo e o alvo, delega ao planejador de plataformas para atravessar.
    if (
      !hasAttackToken &&
      enemy.isGrounded() &&
      absDy <= 64 &&
      !hasHoleBetween(enemyOrigin.x, playerOrigin.x, holes)
    ) {
      const assignedSide = assignFlankSide(enemy, flankers, playerOrigin);
      const targetDist = this.aiConfig.FLANK_TARGET_DISTANCE ?? 130;
      const minDist = this.aiConfig.FLANK_DISTANCE_MIN ?? 95;
      const tolerance = this.aiConfig.FLANK_REPOSITION_TOLERANCE ?? 20;

      let flankSide = memory.flankSide || assignedSide;
      if (
        assignedSide !== flankSide &&
        (memory.flankSwitchCooldownMs ?? 0) <= 0
      ) {
        flankSide = assignedSide;
        memory.flankSwitchCooldownMs =
          this.aiConfig.FLANK_SWITCH_COOLDOWN_MS ?? 450;
      }

      const isSideSafe = (side) => {
        const candidateX = playerOrigin.x + side * targetDist;
        const margin = enemyBox.width / 2 + 16;
        if (
          candidateX <= worldBounds.left + margin ||
          candidateX >= worldBounds.right - margin
        ) {
          return false;
        }
        return !hasHoleAtX(candidateX, holes, 12);
      };

      if (!isSideSafe(flankSide)) {
        const oppositeSide = -flankSide;
        if (isSideSafe(oppositeSide)) {
          flankSide = oppositeSide;
          memory.flankSwitchCooldownMs =
            this.aiConfig.FLANK_SWITCH_COOLDOWN_MS ?? 450;
        } else {
          // Ambos os lados estão espremidos: aguarda firme encarando o jogador
          memory.flankSide = flankSide;
          result.moveDir = 0;
          result.facing = stableFacing;
          return result;
        }
      }

      memory.flankSide = flankSide;
      const targetX = playerOrigin.x + flankSide * targetDist;
      const diffToTarget = targetX - enemyOrigin.x;

      let desiredDir = 0;
      if (absDx < minDist) {
        desiredDir = flankSide;
      } else {
        const hyst = resolveHorizontalHysteresis(diffToTarget, memory, {
          stopThreshold: tolerance,
          resumeThreshold: tolerance * 1.8,
          facingDeadzone,
          facingLockMs: this.aiConfig.FACING_LOCK_MS ?? 140,
          currentFacing: enemy.facing || stableFacing,
        });
        desiredDir = hyst.moveDir;
      }

      if (
        desiredDir !== 0 &&
        isDirectionBlocked({
          x: enemyOrigin.x,
          dir: desiredDir,
          body: enemy.body,
          worldBounds,
          holes,
          bodyWidth: enemyBox.width,
        })
      ) {
        desiredDir = 0;
      }

      result.moveDir = desiredDir;
      result.facing = stableFacing;
      return result;
    }

    // ---- Perfil SALTADOR CONTÍNUO (ex.: Monstros-Banana): quica constantemente enquanto persegue ----
    if (profile.hopAlways && enemy.isGrounded() && memory.jumpCooldownMs <= 0) {
      result.jump = true;
      memory.jumpCooldownMs = profile.hopCooldownMs ?? 120;
    }

    // ---- Perfil SALTADOR (jumper): prioriza saltos e investidas aéreas ----
    if (
      attackStyle === 'aerial_leap' &&
      hasAttackToken &&
      enemy.isGrounded() &&
      absDy <= 56 &&
      memory.jumpCooldownMs <= 0 &&
      (memory.leapCooldownMs ?? 0) <= 0
    ) {
      const leapMin =
        profile.leapRangeMin ?? this.aiConfig.JUMPER_LEAP_RANGE_MIN ?? 70;
      const leapMax =
        profile.leapRangeMax ?? this.aiConfig.JUMPER_LEAP_RANGE_MAX ?? 220;
      if (absDx >= leapMin && absDx <= leapMax) {
        result.jump = true;
        result.aerialLeap = true;
        result.moveDir = rawFacingToPlayer;
        result.facing = rawFacingToPlayer;
        memory.jumpCooldownMs = this.aiConfig.JUMP_COOLDOWN_MS;
        memory.leapCooldownMs =
          profile.leapCooldownMs ?? this.aiConfig.JUMPER_LEAP_COOLDOWN_MS ?? 1100;
        return result;
      }
    }

    // ---- No ar para Jumper / Saltador Contínuo sem salto de plataforma travado ----
    if (!enemy.isGrounded() && !memory.jumpTarget) {
      if (
        (profile.hopAlways || (attackStyle === 'aerial_leap' && hasAttackToken)) &&
        absDx > facingDeadzone
      ) {
        result.moveDir = rawFacingToPlayer;
        result.facing = rawFacingToPlayer;
      }
      return result;
    }

    // ---- Navegação unificada em plataformas (one-way climb, drop-through e histerese) ----
    const enemyPhysics = {
      GRAVITY_Y: this.physics.GRAVITY_Y,
      PLAYER_MOVE_SPEED: state.moveSpeed,
      PLAYER_JUMP_VELOCITY: state.jumpVelocity,
    };

    const targetGrounded = Boolean(
      targetFighter?.isGrounded?.() ??
        (targetFighter?.body?.blocked?.down || targetFighter?.body?.touching?.down)
    );
    const targetVelocityY = targetFighter?.body?.velocity?.y ?? 0;

    const nav = planPlatformNavigation({
      entityBox: enemyBox,
      entityOrigin: enemyOrigin,
      targetBox: playerBox,
      targetOrigin: playerOrigin,
      isGrounded: enemy.isGrounded(),
      targetGrounded,
      targetVelocityY,
      canJumpPlatforms,
      canDropThrough: true,
      layout,
      entityPhysics: enemyPhysics,
      platformConfig: this.platformConfig,
      aiConfig: this.aiConfig,
      screenWidth: this.screenWidth,
      memory,
      currentFacing: enemy.facing || stableFacing,
    });

    if (nav.dropThrough) {
      result.dropThrough = true;
      result.moveDir = 0;
      result.facing = nav.facing;
      memory.stuckTimerMs = 0;
      memory.lastCheckX = enemyOrigin.x;
      return result;
    }

    if (nav.jump) {
      result.jump = true;
      result.moveDir = nav.moveDir;
      result.facing = nav.facing;
      memory.stuckTimerMs = 0;
      memory.lastCheckX = enemyOrigin.x;
      return result;
    }

    // ---- Detector anti-stuck sem pulos aleatórios (apenas replaneja rota) ----
    // Quando o inimigo está em cima de uma plataforma elevada, buracos no chão abaixo
    // não devem bloquear o deslocamento horizontal sobre a plataforma.
    const activeHoles = nav.onPlatform ? [] : holes;
    const navBlocked =
      nav.moveDir !== 0 &&
      enemy.isGrounded() &&
      isDirectionBlocked({
        x: enemyOrigin.x,
        dir: Math.sign(nav.moveDir),
        body: enemy.body,
        worldBounds,
        holes: activeHoles,
        bodyWidth: enemyBox.width,
      });

    if (
      enemy.isGrounded() &&
      !memory.dropSurfaceId &&
      !nav.inDeadzone &&
      nav.moveDir !== 0 &&
      !navBlocked
    ) {
      memory.stuckTimerMs += deltaMs;
      if (memory.stuckTimerMs >= this.aiConfig.STUCK_CHECK_WINDOW_MS) {
        const movedX = Math.abs(enemyOrigin.x - memory.lastCheckX);
        memory.stuckTimerMs = 0;
        memory.lastCheckX = enemyOrigin.x;

        if (movedX < this.aiConfig.STUCK_MIN_DISTANCE_X && absDx > attack.rangeX) {
          // Limpa cache de rota para replanejar sem forçar pulos no lugar
          memory.cachedNextStep = null;
          memory.decisionTimerMs = 0;
        }
      }
    } else {
      memory.stuckTimerMs = 0;
      memory.lastCheckX = enemyOrigin.x;
    }

    // Em zona morta / parado aguardando: nunca aplicar separação que force oscilação ou flip
    if (nav.inDeadzone || nav.moveDir === 0 || navBlocked) {
      result.moveDir = 0;
      result.facing = nav.facing;
      return result;
    }

    // Separação suave entre inimigos (apenas durante deslocamento ativo)
    let separationForce = 0;
    const radius = this.aiConfig.SEPARATION_RADIUS_X;
    for (const other of activeEnemies) {
      if (!other || other.id === enemy.id || other.isDead?.()) continue;
      const otherOrigin = other.getCombatOrigin();
      if (Math.abs(otherOrigin.y - enemyOrigin.y) > enemyBox.height) continue;

      const diffX = enemyOrigin.x - otherOrigin.x;
      const dist = Math.abs(diffX);
      if (dist > 0 && dist < radius) {
        separationForce += ((radius - dist) / radius) * Math.sign(diffX);
      } else if (dist === 0) {
        separationForce += enemy.id > other.id ? 0.5 : -0.5;
      }
    }

    const clampedSeparation = Math.max(-0.6, Math.min(0.6, separationForce));
    const combinedDir =
      nav.moveDir + clampedSeparation * this.aiConfig.SEPARATION_STRENGTH;
    let finalMoveDir =
      Math.abs(combinedDir) > 0.15 ? Math.max(-1, Math.min(1, combinedDir)) : 0;

    if (
      finalMoveDir !== 0 &&
      enemy.isGrounded() &&
      isDirectionBlocked({
        x: enemyOrigin.x,
        dir: Math.sign(finalMoveDir),
        body: enemy.body,
        worldBounds,
        holes: activeHoles,
        bodyWidth: enemyBox.width,
      })
    ) {
      finalMoveDir = 0;
    }

    result.moveDir = finalMoveDir;
    result.facing = finalMoveDir !== 0 ? Math.sign(finalMoveDir) : nav.facing;
    return result;
  }
}
