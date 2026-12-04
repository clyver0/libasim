import { ENEMY_CONFIG } from '../constants/enemies.js';
import { GAMEPLAY } from '../constants/gameplay.js';
import { PLATFORM_CONFIG } from '../constants/platforms.js';
import { canJumpBetween } from './PlatformGenerator.js';

export function getSurfaceBounds(surface) {
  return {
    left: surface.x - surface.width / 2,
    right: surface.x + surface.width / 2,
    top: surface.y - surface.height / 2,
    bottom: surface.y + surface.height / 2,
  };
}

export function mergeContiguousGroundSegments(groundSegments = []) {
  if (!Array.isArray(groundSegments) || groundSegments.length <= 1) {
    return groundSegments ?? [];
  }

  const sorted = [...groundSegments].sort(
    (a, b) => a.x - a.width / 2 - (b.x - b.width / 2)
  );
  const merged = [];

  for (const seg of sorted) {
    const left = seg.x - seg.width / 2;
    const right = seg.x + seg.width / 2;
    const prev = merged[merged.length - 1];

    if (
      prev &&
      Math.abs(prev.y - seg.y) <= 4 &&
      Math.abs(prev.height - seg.height) <= 4 &&
      left <= prev.right + 4
    ) {
      const newLeft = Math.min(prev.left, left);
      const newRight = Math.max(prev.right, right);
      prev.left = newLeft;
      prev.right = newRight;
      prev.width = newRight - newLeft;
      prev.x = (newLeft + newRight) / 2;
    } else {
      merged.push({
        ...seg,
        id: `ground_merged_${merged.length}`,
        left,
        right,
        isGround: true,
      });
    }
  }

  return merged;
}

export function getLayoutSurfaces(layout) {
  if (!layout) return [];
  const groundList = layout.groundSegments?.length
    ? mergeContiguousGroundSegments(layout.groundSegments)
    : layout.ground
      ? [layout.ground]
      : [];
  return [...groundList, ...(layout.platforms ?? [])];
}

export function getLayoutWorldBounds(layout, screenWidth = GAMEPLAY.SCREEN_WIDTH) {
  if (layout?.ground) {
    return {
      left: layout.ground.x - layout.ground.width / 2,
      right: layout.ground.x + layout.ground.width / 2,
    };
  }
  if (layout?.groundSegments?.length) {
    let left = Infinity;
    let right = -Infinity;
    for (const seg of layout.groundSegments) {
      left = Math.min(left, seg.x - seg.width / 2);
      right = Math.max(right, seg.x + seg.width / 2);
    }
    if (Number.isFinite(left) && Number.isFinite(right)) {
      return { left, right };
    }
  }
  return { left: 0, right: screenWidth };
}

export function hasHoleAtX(x, holes = [], margin = 10) {
  if (!Array.isArray(holes) || holes.length === 0) return false;
  return holes.some((h) => x >= h.left - margin && x <= h.right + margin);
}

export function hasHoleBetween(x1, x2, holes = [], margin = 4) {
  if (!Array.isArray(holes) || holes.length === 0) return false;
  const minX = Math.min(x1, x2);
  const maxX = Math.max(x1, x2);
  return holes.some((h) => h.right + margin > minX && h.left - margin < maxX);
}

/**
 * Verifica se há uma superfície sólida (chão ou plataforma inferior) abaixo de `x`
 * e que não seja um buraco, garantindo drop-through seguro.
 */
export function hasSafeGroundBelow(
  x,
  currentTopY,
  surfaces = [],
  holes = [],
  margin = 10
) {
  if (hasHoleAtX(x, holes, margin)) {
    // Ainda pode haver uma plataforma intermediária cobrindo o buraco
    return surfaces.some((s) => {
      if (s.isGround) return false;
      const b = getSurfaceBounds(s);
      return b.top > currentTopY + 8 && x >= b.left + margin && x <= b.right - margin;
    });
  }

  return surfaces.some((s) => {
    const b = getSurfaceBounds(s);
    return b.top > currentTopY + 8 && x >= b.left + 4 && x <= b.right - 4;
  });
}

/**
 * Verifica se avançar na direção `dir` (-1 ou +1) a partir de `x` está bloqueado
 * por parede física, limite da arena ou buraco à frente.
 */
export function isDirectionBlocked({
  x,
  dir,
  body = null,
  worldBounds = null,
  holes = [],
  bodyWidth = 28,
  edgeMargin = 18,
}) {
  if (!dir) return false;
  if (dir < 0 && body?.blocked?.left) return true;
  if (dir > 0 && body?.blocked?.right) return true;

  const probeDist = Math.max(8, bodyWidth * 0.45 + 4);
  const probeX = x + dir * probeDist;

  if (worldBounds) {
    if (dir < 0 && probeX <= worldBounds.left + bodyWidth * 0.5 + 4) {
      return true;
    }
    if (dir > 0 && probeX >= worldBounds.right - bodyWidth * 0.5 - 4) {
      return true;
    }
  }

  if (hasHoleAtX(probeX, holes, 2)) {
    return true;
  }

  return false;
}

/**
 * Resolve direção horizontal e `facing` com zona morta e histerese para eliminar
 * oscilações esquerda-direita quando o alvo está alinhado em X.
 */
export function resolveHorizontalHysteresis(
  dx,
  memory,
  {
    stopThreshold = ENEMY_CONFIG.AI.HORIZONTAL_STOP_DEADZONE ?? 18,
    resumeThreshold = ENEMY_CONFIG.AI.HORIZONTAL_RESUME_THRESHOLD ?? 36,
    facingDeadzone = ENEMY_CONFIG.AI.FACING_DEADZONE ?? 16,
    facingLockMs = ENEMY_CONFIG.AI.FACING_LOCK_MS ?? 140,
    currentFacing = 1,
  } = {}
) {
  const absDx = Math.abs(dx);
  const desiredFacing = dx >= 0 ? 1 : -1;

  let facing = currentFacing || 1;
  if (
    absDx >= facingDeadzone &&
    desiredFacing !== facing &&
    (memory.facingLockTimerMs ?? 0) <= 0
  ) {
    facing = desiredFacing;
    memory.facingLockTimerMs = facingLockMs;
  }

  if (memory.horizontalLocked) {
    if (absDx > resumeThreshold) {
      memory.horizontalLocked = false;
      return { moveDir: desiredFacing, facing, locked: false };
    }
    return { moveDir: 0, facing, locked: true };
  }

  if (absDx <= stopThreshold) {
    memory.horizontalLocked = true;
    return { moveDir: 0, facing, locked: true };
  }

  return { moveDir: desiredFacing, facing, locked: false };
}

/**
 * Identifica a superfície (chão ou plataforma) sobre a qual uma hurtbox está apoiada
 * ou mais próxima abaixo dela caso esteja no ar.
 */
export function findReferenceSurface(
  hurtbox,
  surfaces,
  toleranceY = ENEMY_CONFIG.AI.SURFACE_TOLERANCE_Y
) {
  if (!hurtbox || !surfaces?.length) return null;

  const footY = hurtbox.y + hurtbox.height;
  const boxLeft = hurtbox.x;
  const boxRight = hurtbox.x + hurtbox.width;

  let exactMatch = null;
  let bestBelow = null;
  let bestBelowDist = Infinity;

  for (const surface of surfaces) {
    const bounds = getSurfaceBounds(surface);
    const overlapsX = boxRight > bounds.left - 2 && boxLeft < bounds.right + 2;
    if (!overlapsX) continue;

    const dy = bounds.top - footY;
    if (Math.abs(dy) <= toleranceY) {
      if (!exactMatch || bounds.top < getSurfaceBounds(exactMatch).top) {
        exactMatch = surface;
      }
    } else if (dy >= -toleranceY && dy < bestBelowDist) {
      bestBelowDist = dy;
      bestBelow = surface;
    }
  }

  return exactMatch ?? bestBelow ?? surfaces.find((s) => s.isGround) ?? null;
}

/**
 * Encontra o próximo degrau alcançável por BFS usando exclusivamente `canJumpBetween`
 * com os parâmetros físicos reais da entidade, evitando plataformas impossíveis.
 */
export function findNextReachableStep(
  fromSurface,
  targetSurface,
  surfaces,
  entityPhysics,
  platformConfig = PLATFORM_CONFIG
) {
  if (!fromSurface || !targetSurface || !surfaces?.length) return null;
  if (fromSurface.id === targetSurface.id) return targetSurface;

  const visited = new Set([fromSurface.id]);
  const queue = [{ surface: fromSurface, firstStep: null }];

  while (queue.length > 0) {
    const { surface: current, firstStep } = queue.shift();

    for (const candidate of surfaces) {
      if (visited.has(candidate.id)) continue;

      const reachableByJump = canJumpBetween(
        current,
        candidate,
        entityPhysics,
        platformConfig
      );
      const reachableByDrop =
        !current.isGround &&
        candidate.y - candidate.height / 2 > current.y - current.height / 2;

      if (!reachableByJump && !reachableByDrop) continue;

      const nextFirstStep = firstStep ?? candidate;
      if (candidate.id === targetSurface.id) {
        return nextFirstStep;
      }

      visited.add(candidate.id);
      queue.push({ surface: candidate, firstStep: nextFirstStep });
    }
  }

  return null;
}

/**
 * Calcula o ponto de decolagem na superfície atual para saltar até `nextSurface`.
 * Como todas as plataformas da arena são one-way (atravessáveis por baixo),
 * quando `nextSurface` está acima e sobreposta em X, permite pular diretamente
 * de dentro da faixa horizontal da plataforma, eliminando desvios e oscilações.
 */
export function computeTakeoffPoint(
  currentSurface,
  nextSurface,
  entityCenterX,
  bodyWidth,
  screenWidth = GAMEPLAY.SCREEN_WIDTH,
  aiConfig = ENEMY_CONFIG.AI,
  worldBounds = null
) {
  const cur = getSurfaceBounds(currentSurface);
  const nxt = getSurfaceBounds(nextSurface);
  const halfBody = bodyWidth / 2;
  const worldLeft = worldBounds?.left ?? Math.min(0, cur.left - 32);
  const worldRight =
    worldBounds?.right ?? Math.max(screenWidth, cur.right + 32);
  const minSurfaceX = Math.max(worldLeft + halfBody + 4, cur.left + halfBody + 4);
  const maxSurfaceX = Math.min(
    worldRight - halfBody - 4,
    cur.right - halfBody - 4
  );

  if (minSurfaceX > maxSurfaceX) {
    return currentSurface.x;
  }

  // Plataforma one-way acima: alinhar dentro da projeção horizontal da plataforma alvo
  if (nxt.top < cur.top) {
    const inset = Math.min(halfBody + 4, (nxt.right - nxt.left) * 0.35);
    const idealLeft = Math.max(minSurfaceX, nxt.left + inset);
    const idealRight = Math.min(maxSurfaceX, nxt.right - inset);

    if (idealLeft <= idealRight) {
      return Math.max(idealLeft, Math.min(idealRight, entityCenterX));
    }
  }

  // Salto lateral entre plataformas ou borda mais próxima (ex.: sobre buraco)
  return Math.max(minSurfaceX, Math.min(maxSurfaceX, nextSurface.x));
}

/**
 * Planejador unificado de navegação em plataformas (one-way climb, drop-through seguro,
 * salto sobre buracos e histerese horizontal) compartilhado por EnemyAI e SummonFighter.
 */
export function planPlatformNavigation({
  entityBox,
  entityOrigin,
  targetBox,
  targetOrigin,
  isGrounded,
  targetGrounded = true,
  targetVelocityY = 0,
  canJumpPlatforms = true,
  canDropThrough = true,
  layout = null,
  entityPhysics,
  platformConfig = PLATFORM_CONFIG,
  aiConfig = ENEMY_CONFIG.AI,
  screenWidth = GAMEPLAY.SCREEN_WIDTH,
  memory,
  currentFacing = 1,
}) {
  const dx = targetOrigin.x - entityOrigin.x;
  const surfaces = getLayoutSurfaces(layout);
  const worldBounds = getLayoutWorldBounds(layout, screenWidth);
  const holes = layout?.holes ?? [];

  // Continua guiando um salto em andamento até aterrissar
  if (!isGrounded && memory.jumpTarget) {
    const target = memory.jumpTarget;
    const isLateralJump =
      Math.abs(target.top - (memory.jumpFromTop ?? target.top)) <= 8;
    const inset = isLateralJump
      ? Math.min(entityBox.width + 12, (target.right - target.left) * 0.35)
      : Math.min(entityBox.width * 0.5 + 4, (target.right - target.left) * 0.35);
    const safeLeft = target.left + inset;
    const safeRight = target.right - inset;
    const desiredX =
      safeLeft <= safeRight
        ? Math.max(safeLeft, Math.min(safeRight, entityOrigin.x))
        : target.x;
    const targetDx = desiredX - entityOrigin.x;
    const moveDir = Math.abs(targetDx) <= (isLateralJump ? 6 : 14) ? 0 : Math.sign(targetDx);
    return {
      moveDir,
      jump: false,
      dropThrough: false,
      facing: moveDir !== 0 ? moveDir : currentFacing,
      inDeadzone: moveDir === 0,
      unreachableAbove: false,
    };
  }

  if (isGrounded && memory.jumpTarget) {
    memory.jumpTarget = null;
  }

  // Sem chão no ar e sem salto planejado: não oscila durante a queda
  if (!isGrounded) {
    return {
      moveDir: 0,
      jump: false,
      dropThrough: false,
      facing: currentFacing,
      inDeadzone: true,
      unreachableAbove: false,
    };
  }

  const entitySurface = findReferenceSurface(
    entityBox,
    surfaces,
    aiConfig.SURFACE_TOLERANCE_Y
  );
  const onPlatform = Boolean(entitySurface && !entitySurface.isGround);
  let targetSurface = findReferenceSurface(
    targetBox,
    surfaces,
    aiConfig.SURFACE_TOLERANCE_Y
  );

  // Ignora pulos passageiros do alvo no ar: só escala plataforma quando o alvo
  // está realmente apoiado nela (ou não está em salto transitório no ar).
  const targetFootY = targetBox.y + targetBox.height;
  const targetOnSurface =
    targetSurface &&
    Math.abs(getSurfaceBounds(targetSurface).top - targetFootY) <=
      (aiConfig.SURFACE_TOLERANCE_Y ?? 12);
  const targetIsAirborne =
    !targetGrounded && (Math.abs(targetVelocityY) > 1 || !targetOnSurface);

  if (!targetIsAirborne && targetSurface) {
    memory.lastTargetSurfaceId = targetSurface.id;
  } else if (targetIsAirborne && targetSurface && !targetSurface.isGround) {
    const remembered = memory.lastTargetSurfaceId
      ? surfaces.find((s) => s.id === memory.lastTargetSurfaceId)
      : null;
    if (remembered) {
      targetSurface = remembered;
    } else if (entitySurface?.isGround) {
      targetSurface = entitySurface;
    }
  }

  // Chão contínuo sem buraco entre entidade e alvo: nunca entra em BFS de saltos
  const sameContinuousGround =
    entitySurface?.isGround &&
    targetSurface?.isGround &&
    !hasHoleBetween(entityOrigin.x, targetOrigin.x, holes);

  if (
    entitySurface &&
    targetSurface &&
    entitySurface.id !== targetSurface.id &&
    !sameContinuousGround
  ) {
    const curBounds = getSurfaceBounds(entitySurface);
    const targetBounds = getSurfaceBounds(targetSurface);

    // 1. Alvo está abaixo e entidade está em plataforma one-way: drop-through seguro
    if (targetBounds.top > curBounds.top + 8 && !entitySurface.isGround) {
      const safeBelow = hasSafeGroundBelow(
        entityOrigin.x,
        curBounds.top,
        surfaces,
        holes
      );
      if (canDropThrough && safeBelow && (memory.dropCooldownMs ?? 0) <= 0) {
        memory.dropSurfaceId = null;
        memory.dropCooldownMs = aiConfig.DROP_THROUGH_COOLDOWN_MS ?? 420;
        const { facing } = resolveHorizontalHysteresis(dx, memory, {
          stopThreshold: aiConfig.HORIZONTAL_STOP_DEADZONE ?? 18,
          resumeThreshold: aiConfig.HORIZONTAL_RESUME_THRESHOLD ?? 36,
          facingDeadzone: aiConfig.FACING_DEADZONE ?? 16,
          facingLockMs: aiConfig.FACING_LOCK_MS ?? 140,
          currentFacing,
        });
        return {
          moveDir: 0,
          jump: false,
          dropThrough: true,
          facing,
          inDeadzone: true,
          unreachableAbove: false,
          onPlatform,
        };
      }

      // Fallback seguro quando há buraco diretamente abaixo ou drop em cooldown:
      // escolhe borda segura travada na memória para não oscilar; se a borda voltada
      // ao alvo ainda tiver buraco abaixo, cai no bloco 2 para pular da plataforma até o chão.
      const leftDropX = curBounds.left - entityBox.width * 0.7;
      const rightDropX = curBounds.right + entityBox.width * 0.7;
      const canDropLeft =
        leftDropX > worldBounds.left + 16 &&
        hasSafeGroundBelow(leftDropX, curBounds.top, surfaces, holes);
      const canDropRight =
        rightDropX < worldBounds.right - 16 &&
        hasSafeGroundBelow(rightDropX, curBounds.top, surfaces, holes);

      const targetIsRight = targetOrigin.x > curBounds.right;
      const targetIsLeft = targetOrigin.x < curBounds.left;
      const preferredDropSafe =
        (targetIsRight && canDropRight) ||
        (targetIsLeft && canDropLeft) ||
        (!targetIsRight && !targetIsLeft && (canDropLeft || canDropRight));

      if (preferredDropSafe) {
        if (memory.dropSurfaceId !== entitySurface.id) {
          let chosenDropX = entityOrigin.x;
          if (targetIsLeft && canDropLeft) {
            chosenDropX = leftDropX;
          } else if (targetIsRight && canDropRight) {
            chosenDropX = rightDropX;
          } else if (canDropLeft && canDropRight) {
            chosenDropX =
              Math.abs(entityOrigin.x - leftDropX) <=
              Math.abs(entityOrigin.x - rightDropX)
                ? leftDropX
                : rightDropX;
          } else {
            chosenDropX = canDropRight ? rightDropX : leftDropX;
          }

          memory.dropSurfaceId = entitySurface.id;
          memory.dropTargetX = chosenDropX;
        }

        const dropDx = memory.dropTargetX - entityOrigin.x;
        const moveDir = Math.abs(dropDx) <= 8 ? 0 : Math.sign(dropDx);
        return {
          moveDir,
          jump: false,
          dropThrough: false,
          facing: moveDir !== 0 ? moveDir : currentFacing,
          inDeadzone: moveDir === 0,
          unreachableAbove: false,
          onPlatform,
        };
      }
    }

    // 2. Alvo está acima ou em outra superfície lateral (ex.: após buraco)
    memory.dropSurfaceId = null;

    if (canJumpPlatforms) {
      if (
        (memory.decisionTimerMs ?? 0) <= 0 ||
        memory.cachedFromId !== entitySurface.id ||
        memory.cachedTargetId !== targetSurface.id
      ) {
        memory.decisionTimerMs = aiConfig.DECISION_INTERVAL_MS ?? 180;
        memory.cachedFromId = entitySurface.id;
        memory.cachedTargetId = targetSurface.id;
        memory.cachedNextStep = findNextReachableStep(
          entitySurface,
          targetSurface,
          surfaces,
          entityPhysics,
          platformConfig
        );
      }

      const nextStep = memory.cachedNextStep;
      if (nextStep && nextStep.id !== entitySurface.id) {
        const nextBounds = getSurfaceBounds(nextStep);
        const takeoffX = computeTakeoffPoint(
          entitySurface,
          nextStep,
          entityOrigin.x,
          entityBox.width,
          screenWidth,
          aiConfig,
          worldBounds
        );

        const distToTakeoff = takeoffX - entityOrigin.x;
        const isClimb = nextBounds.top < curBounds.top;
        const withinClimbSpan =
          isClimb &&
          entityOrigin.x >= nextBounds.left + 4 &&
          entityOrigin.x <= nextBounds.right - 4;

        if (Math.abs(distToTakeoff) <= 24 || withinClimbSpan) {
          const jumpMoveDir = withinClimbSpan
            ? 0
            : nextStep.x >= entityOrigin.x
              ? 1
              : -1;
          if ((memory.jumpCooldownMs ?? 0) <= 0) {
            memory.jumpCooldownMs = aiConfig.JUMP_COOLDOWN_MS ?? 450;
            memory.jumpTarget = {
              x: nextStep.x,
              top: nextBounds.top,
              left: nextBounds.left,
              right: nextBounds.right,
            };
            memory.jumpFromTop = curBounds.top;
            memory.horizontalLocked = false;
            return {
              moveDir: jumpMoveDir,
              jump: true,
              dropThrough: false,
              facing: jumpMoveDir !== 0 ? jumpMoveDir : currentFacing,
              inDeadzone: jumpMoveDir === 0,
              unreachableAbove: false,
            };
          }

          // Aguardando cooldown do pulo no ponto de decolagem: fica parado sem oscilar
          const { facing } = resolveHorizontalHysteresis(dx, memory, {
            stopThreshold: aiConfig.HORIZONTAL_STOP_DEADZONE ?? 18,
            resumeThreshold: aiConfig.HORIZONTAL_RESUME_THRESHOLD ?? 36,
            facingDeadzone: aiConfig.FACING_DEADZONE ?? 16,
            facingLockMs: aiConfig.FACING_LOCK_MS ?? 140,
            currentFacing,
          });
          return {
            moveDir: 0,
            jump: false,
            dropThrough: false,
            facing,
            inDeadzone: true,
            unreachableAbove: false,
          };
        }

        const dirToTakeoff = distToTakeoff >= 0 ? 1 : -1;
        memory.horizontalLocked = false;
        return {
          moveDir: dirToTakeoff,
          jump: false,
          dropThrough: false,
          facing: dirToTakeoff,
          inDeadzone: false,
          unreachableAbove: false,
          onPlatform,
        };
      }
    }

    // 3. Alvo em plataforma acima inalcançável (ou entidade não pula plataformas, ex.: Tank):
    // aproxima até a zona morta ampla com histerese e aguarda estável olhando para o alvo
    const unreachableAbove = targetBounds.top < curBounds.top - 8;
    const { moveDir, facing, locked } = resolveHorizontalHysteresis(dx, memory, {
      stopThreshold: unreachableAbove
        ? aiConfig.UNREACHABLE_STOP_DEADZONE ?? 26
        : aiConfig.HORIZONTAL_STOP_DEADZONE ?? 18,
      resumeThreshold: unreachableAbove
        ? aiConfig.UNREACHABLE_RESUME_THRESHOLD ?? 52
        : aiConfig.HORIZONTAL_RESUME_THRESHOLD ?? 36,
      facingDeadzone: aiConfig.FACING_DEADZONE ?? 16,
      facingLockMs: aiConfig.FACING_LOCK_MS ?? 140,
      currentFacing,
    });
    return {
      moveDir,
      jump: false,
      dropThrough: false,
      facing,
      inDeadzone: locked || moveDir === 0,
      unreachableAbove,
    };
  }

  // Mesma superfície (ou layout sem plataformas): perseguição horizontal com histerese
  memory.dropSurfaceId = null;
  const { moveDir, facing, locked } = resolveHorizontalHysteresis(dx, memory, {
    stopThreshold: aiConfig.HORIZONTAL_STOP_DEADZONE ?? 18,
    resumeThreshold: aiConfig.HORIZONTAL_RESUME_THRESHOLD ?? 36,
    facingDeadzone: aiConfig.FACING_DEADZONE ?? 16,
    facingLockMs: aiConfig.FACING_LOCK_MS ?? 140,
    currentFacing,
  });

  return {
    moveDir,
    jump: false,
    dropThrough: false,
    facing,
    inDeadzone: locked || moveDir === 0,
    unreachableAbove: false,
  };
}
