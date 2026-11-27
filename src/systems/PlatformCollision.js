export function configureOneWayPlatform(body) {
  if (!body?.checkCollision) return false;

  body.checkCollision.up = true;
  body.checkCollision.down = false;
  body.checkCollision.left = false;
  body.checkCollision.right = false;
  return true;
}

export function isOneWayPlatform(body) {
  const c = body?.checkCollision;
  if (!c) return false;
  return Boolean(c.up && !c.down && !c.left && !c.right);
}

export function shouldCollideWithPlatform(player, platformBody) {
  if (player?.isDroppingThrough?.() && isOneWayPlatform(platformBody)) {
    return false;
  }
  return true;
}
