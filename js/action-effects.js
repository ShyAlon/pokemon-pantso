'use strict';

// Effects never translate collision bodies sideways. Every animation is owned by
// the encounter, bounded in count, and cancelled when combat ends.
const ACTION_SPECIAL_COLORS = ['', '#4ade80', '#facc15', '#fb7185'];
const actionMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const actionAnimations = new Set();
const actionSpriteAnimations = new Map();

function clearActionEffects() {
  actionAnimations.forEach(animation => animation.cancel());
  actionAnimations.clear();
  actionSpriteAnimations.clear();
}
function trackActionAnimation(element, frames, options, remove = false) {
  const animation = element.animate(frames, options);
  actionAnimations.add(animation);
  const finish = () => {
    actionAnimations.delete(animation);
    if (remove) element.remove();
  };
  animation.finished.then(finish, finish);
  return animation;
}
function actionAnimate(side, frames, duration = 350) {
  const sprite = side === 'player' ? getActionUI().ally : getActionUI().enemy;
  if (actionMotion.matches) frames = [{ filter: 'brightness(1.1)' }, { filter: 'none' }];
  const previous = actionSpriteAnimations.get(sprite);
  if (previous) {
    previous.cancel();
    actionAnimations.delete(previous);
  }
  if (side === 'enemy') frames = frames.map(frame => ({ ...frame,
    ...(frame.transform ? { transform: `${frame.transform === 'none' ? '' : frame.transform} scaleX(-1)` } : {}),
  }));
  const animation = trackActionAnimation(sprite, frames, {
    duration: actionMotion.matches ? 80 : duration, easing: 'cubic-bezier(.16,.8,.3,1)',
  });
  actionSpriteAnimations.set(sprite, animation);
  const finish = () => { if (actionSpriteAnimations.get(sprite) === animation) actionSpriteAnimations.delete(sprite); };
  animation.finished.then(finish, finish);
}
function actionEffectPoint(side) {
  const ui = getActionUI();
  const arena = ui.arena.getBoundingClientRect();
  const rect = (side === 'player' ? ui.ally : ui.enemy).getBoundingClientRect();
  return { x: rect.left + rect.width / 2 - arena.left, y: rect.top + rect.height / 2 - arena.top };
}
function actionEffect(kind, point, color, frames, duration = 450, text = '', delay = 0) {
  const layer = getActionUI().effects;
  // Sustained combos cannot build an unbounded particle or animation backlog.
  if (layer.childElementCount >= 48) return;
  const node = document.createElement('span');
  node.className = `action-fx action-fx-${kind}`;
  node.style.left = `${point.x}px`;
  node.style.top = `${point.y}px`;
  node.style.setProperty('--fx-color', color);
  node.textContent = text;
  layer.append(node);
  trackActionAnimation(node, actionMotion.matches ? [{ opacity: .8 }, { opacity: 0 }] : frames, {
    duration: actionMotion.matches && !['damage', 'callout'].includes(kind) ? 100 : duration, delay: actionMotion.matches ? 0 : delay, easing: 'ease-out',
  }, true);
}
function actionBurst(point, color, power = 1, blocked = false) {
  actionEffect(blocked ? 'shield' : 'ring', point, color, [
    { transform: 'translate(-50%,-50%) scale(.2)', opacity: .9 },
    { transform: `translate(-50%,-50%) scale(${power + .8})`, opacity: 0 },
  ], 350 + power * 90);
  if (actionMotion.matches) return;
  const count = Math.min(10, 4 + power * 2);
  for (let i = 0; i < count; i++) {
    const angle = i * Math.PI * 2 / count;
    actionEffect('spark', point, color, [
      { transform: `rotate(${angle}rad) scaleX(.3)`, opacity: 1 },
      { transform: `translate(${Math.cos(angle) * (35 + power * 20)}px,${Math.sin(angle) * (25 + power * 15)}px) rotate(${angle}rad) scaleX(1.6)`, opacity: 0 },
    ], 280 + i * 18);
  }
}
function playActionStrike(side, { kind, tier = 0, type, damage, blocked = false, evaded = false }) {
  const target = side === 'player' ? 'enemy' : 'player';
  const from = actionEffectPoint(side), hit = actionEffectPoint(target);
  const color = blocked ? '#a5e8ff' : TYPE_COLORS[type];
  const power = tier ? tier + 1 : kind === 'heavy' ? 2 : 1;
  actionAnimate(side, [
    { transform: 'scaleY(.9)', filter: `drop-shadow(0 0 4px ${color})` },
    { transform: `translateY(-${tier ? 20 : kind === 'heavy' ? 14 : 7}px) scaleY(1.08)`, filter: `drop-shadow(0 0 ${tier ? 26 : 12}px ${color})`, offset: .28 },
    { transform: 'none', filter: 'none' },
  ], tier ? 650 : kind === 'heavy' ? 440 : 240);
  if (tier) {
    actionEffect('special-wash', { x: 0, y: 0 }, ACTION_SPECIAL_COLORS[tier], [
      { opacity: 0 }, { opacity: .25, offset: .25 }, { opacity: 0 },
    ], 850);
    actionEffect('callout', { x: getActionGeometry().width / 2, y: 95 }, ACTION_SPECIAL_COLORS[tier], [
      { opacity: 0, transform: 'translate(-50%,10px) scale(.85)' },
      { opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: .2 },
      { opacity: 0, transform: 'translate(-50%,-15px) scale(1.05)' },
    ], 1000, `${ATTACK_MOVES[type].name} · ${['', 'GREEN', 'YELLOW', 'RED'][tier]}`);
    const count = actionMotion.matches ? 1 : tier + 2;
    for (let i = 0; i < count; i++) actionEffect('projectile', from, color, [
      { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 },
      { opacity: 1, offset: .15 },
      { transform: `translate(${hit.x - from.x}px,${hit.y - from.y + (i % 2 ? -15 : 15)}px) scale(${1 + tier * .3})`, opacity: 0 },
    ], 500, ATTACK_MOVES[type].icon, i * 65);
  } else if (!actionMotion.matches) {
    actionEffect('slash', hit, color, [
      { transform: `translate(-50%,-50%) rotate(${kind === 'heavy' ? -20 : 35}deg) scale(.2)`, opacity: 0 },
      { opacity: .9, offset: .15 },
      { transform: 'translate(-50%,-50%) rotate(100deg) scale(1.4)', opacity: 0 },
    ], 260);
  }
  if (damage > 0) {
    actionAnimate(target, [{ transform: 'scaleY(.87)', filter: `drop-shadow(0 0 12px ${color}) brightness(1.5)` }, { transform: 'none', filter: 'none' }], 250);
    actionBurst(hit, color, power, blocked);
  }
  actionEffect('damage', { x: hit.x, y: hit.y - 30 }, blocked ? '#b8eeff' : '#fff4bb', [
    { transform: 'translate(-50%,0) scale(.6)', opacity: 0 },
    { transform: 'translate(-50%,-16px) scale(1.1)', opacity: 1, offset: .2 },
    { transform: 'translate(-50%,-55px) scale(.9)', opacity: 0 },
  ], 650, evaded ? 'EVADE' : damage === 0 ? 'IMMUNE' : `${blocked ? 'BLOCK ' : ''}−${damage}`);
}
function playActionWindup(heavy) {
  actionAnimate('enemy', [
    { transform: 'scaleY(.92)' },
    { transform: 'scaleY(1.08)', filter: `drop-shadow(0 0 24px ${heavy ? '#fb7185' : '#facc15'})` },
  ], heavy ? 800 : 500);
}
function playActionDash(side, backwards = false) {
  if (actionMotion.matches) return;
  const point = actionEffectPoint(side);
  actionAnimate(side, [{ transform: 'translateY(-8px) scaleY(.94)' }, { transform: 'none' }], 260);
  for (let i = 0; i < 4; i++) actionEffect('trail', { x: point.x, y: point.y + i * 12 - 18 }, '#c7eaff', [
    { transform: 'translateX(-50%) scaleX(.2)', opacity: .65 },
    { transform: `translateX(${backwards ? 65 : -85}px) scaleX(1.6)`, opacity: 0 },
  ], 260 + i * 35);
  actionEffect('dust', { x: point.x, y: point.y + 45 }, '#d9d4ad', [
    { transform: 'translate(-50%,0) scale(.4)', opacity: .5 },
    { transform: 'translate(-50%,-12px) scale(2)', opacity: 0 },
  ], 450);
}
