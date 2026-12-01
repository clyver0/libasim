/**
 * Helpers seguros para leitura de origem de combate e hurtbox de entidades
 * (Player, Enemy, Boss, BrenoBoss, GoldenCharacter, Summons ou mocks em testes).
 */
export function getEntityOrigin(entity, fallback = { x: 0, y: 0 }) {
  if (!entity) return fallback;
  if (typeof entity.getCombatOrigin === 'function') {
    return entity.getCombatOrigin();
  }
  return {
    x: entity.x ?? fallback.x,
    y: entity.y ?? fallback.y,
  };
}

export function getEntityHurtbox(entity) {
  if (!entity) return null;
  if (typeof entity.getHurtbox === 'function') {
    return entity.getHurtbox();
  }
  return entity.hurtbox ?? null;
}
