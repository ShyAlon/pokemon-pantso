'use strict';

// Positions and velocities use arena widths and arena widths per second.
// Body sizes come from untransformed sprites, so effects cannot alter collisions.
function actionBodyBounds() {
  return getActionGeometry();
}
function actionBodyGap() {
  const b = actionBodyBounds();
  return b.playerRadius + b.enemyRadius + .01;
}
function resolveActionBodies() {
  const a = actionCombat;
  if (!a) return;
  const b = actionBodyBounds(), gap = b.playerRadius + b.enemyRadius + .01, left = b.wall + b.playerRadius, right = 1 - b.wall - b.enemyRadius;
  a.playerX = Math.max(left, Math.min(right - gap, a.playerX));
  a.enemyX = Math.max(left + gap, Math.min(right, a.enemyX));
  const overlap = gap - (a.enemyX - a.playerX);
  if (overlap > 0) {
    // Keep player on the left even after a large impulse or an orientation change.
    const middle = (a.playerX + a.enemyX) / 2;
    a.playerX = Math.max(left, Math.min(right - gap, middle - gap / 2));
    a.enemyX = a.playerX + gap;
    if (a.playerVelocity > 0) a.playerVelocity = 0;
    if (a.enemyVelocity < 0) a.enemyVelocity = 0;
  }
  if (a.playerX <= left && a.playerVelocity < 0) a.playerVelocity = 0;
  if (a.enemyX >= right && a.enemyVelocity > 0) a.enemyVelocity = 0;
}
function moveActionFighter(side, target) {
  if (!actionCombat) return;
  resolveActionBodies();
  if (side === 'player') actionCombat.playerX = Math.min(target, actionCombat.enemyX - actionBodyGap());
  else actionCombat.enemyX = Math.max(target, actionCombat.playerX + actionBodyGap());
  resolveActionBodies();
}
function applyActionKnockback(side, strength) {
  const a = actionCombat;
  const direction = side === 'player' ? -1 : 1;
  a[`${side}Velocity`] = direction * strength;
  // Begin the hit response immediately, then let momentum and friction finish it.
  a[`${side}X`] += direction * strength * .016;
  resolveActionBodies();
}
function stepActionPhysics(seconds) {
  if (!actionCombat) return;
  const a = actionCombat;
  // Small substeps prevent tunnelling even after a delayed browser frame.
  let remaining = Math.min(.1, Math.max(0, seconds));
  while (remaining > 0) {
    const dt = Math.min(1 / 120, remaining);
    a.playerX += a.playerVelocity * dt;
    a.enemyX += a.enemyVelocity * dt;
    resolveActionBodies();
    const friction = Math.exp(-12 * dt);
    a.playerVelocity *= friction;
    a.enemyVelocity *= friction;
    if (Math.abs(a.playerVelocity) < .003) a.playerVelocity = 0;
    if (Math.abs(a.enemyVelocity) < .003) a.enemyVelocity = 0;
    remaining -= dt;
  }
}
