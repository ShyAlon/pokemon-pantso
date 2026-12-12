'use strict';

function recordCaptureDamage(battle, damage) {
  if (battle) battle.captureDamageTaken = (battle.captureDamageTaken || 0) + Math.max(0, damage);
}
function getActionCaptureChance(battle) {
  const ratio = Math.min(1, (battle.captureDamageTaken || 0) / Math.max(1, battle.captureReferenceHp || 1));
  return .95 - .8 * ratio;
}
function cancelActionCapture(a) {
  a.captureTimers?.forEach((resolve, timer) => { clearTimeout(timer); resolve(false); });
  a.captureTimers?.clear();
}
function waitActionCapture(a, duration) {
  return new Promise(resolve => {
    a.captureTimers ||= new Map();
    const timer = setTimeout(() => {
      a.captureTimers.delete(timer);
      resolve(actionCombat === a && Game.battle === a.battle);
    }, duration);
    a.captureTimers.set(timer, resolve);
  });
}
function animateCaptureBall(ball, frames, duration) {
  return trackActionAnimation(ball, actionMotion.matches ? [{ opacity: .7 }, { opacity: 1 }] : frames,
    { duration, easing: 'ease-in-out' });
}
async function beginActionCapture() {
  const a = actionCombat;
  if (!a || a.capture || Game.leagueBattle || a.battle.enemy.currentHp > 0) return;
  Game.busy = true;
  a.block = false;
  a.warning = false;
  clearTimeout(a.hold);
  a.pointer = null;
  getActionUI().screen.classList.remove('charging');
  a.capture = { phase: 'throw', chance: getActionCaptureChance(a.battle) };
  a.battle.turn = 'capture';
  renderActionCombat();
  if (!canAddPokemonToHardModeTeam()) {
    $('#battle-msg').textContent = 'You win! Your Hard Mode team is full, so this Pokémon cannot join.';
    if (await waitActionCapture(a, 1400)) endBattle('win');
    return;
  }
  // Roll once, then keep that outcome through all three shakes.
  a.capture.success = Math.random() < a.capture.chance;
  const ui = getActionUI(), from = actionEffectPoint('player'), target = actionEffectPoint('enemy');
  const floor = Math.min(ui.arena.clientHeight - 45, target.y + ui.enemy.offsetHeight / 2 - 10);
  const banner = document.createElement('div');
  banner.className = 'action-capture-banner';
  banner.textContent = `Victory! Capture chance ${Math.round(a.capture.chance * 100)}%`;
  const ball = document.createElement('div');
  ball.className = 'action-capture-ball';
  ball.style.left = `${target.x}px`;
  ball.style.top = `${floor}px`;
  ui.effects.append(banner, ball);
  $('#battle-msg').textContent = 'Victory! Throwing a Poké Ball…';
  Game.audio.play('captureThrow');
  animateCaptureBall(ball, [
    { transform: `translate(${from.x - target.x}px,${from.y - floor}px) rotate(-240deg) scale(.65)` },
    { transform: `translate(${(from.x - target.x) / 2}px,${Math.max(-140, target.y - floor - 70)}px) rotate(-100deg) scale(1.1)`, offset: .5 },
    { transform: `translate(0,${target.y - floor}px) rotate(0deg) scale(1)` },
  ], 600);
  if (!await waitActionCapture(a, 600)) return;
  a.capture.phase = 'absorb';
  Game.audio.play('capturePull');
  actionBurst(target, '#fb7185', 2);
  trackActionAnimation(ui.enemy, actionMotion.matches ? [{ opacity: 1 }, { opacity: 0 }] : [
    { transform: 'scaleX(-1) scale(1)', filter: 'brightness(1)' },
    { transform: 'scaleX(-1) scale(.1)', filter: 'brightness(2)', opacity: 0 },
  ], { duration: 400, easing: 'ease-in' });
  // Hold the ball at the absorption point while the Pokémon enters it.
  ball.style.top = `${target.y}px`;
  if (!await waitActionCapture(a, 400)) return;
  ui.enemy.style.opacity = '0';
  ball.style.top = `${floor}px`;
  animateCaptureBall(ball, [
    { transform: `translateY(${target.y - floor}px)` },
    { transform: 'translateY(0)', offset: .55 },
    { transform: 'translateY(-18px)', offset: .75 },
    { transform: 'translateY(0)' },
  ], 450);
  if (!await waitActionCapture(a, 450)) return;
  a.capture.phase = 'shake';
  $('#battle-msg').textContent = 'Hold on…';
  for (let i = 0; i < 3; i++) {
    Game.audio.play('captureShake');
    ball.dataset.shake = String(i + 1);
    animateCaptureBall(ball, [
      { transform: 'rotate(0deg)' }, { transform: 'rotate(-22deg)', offset: .2 },
      { transform: 'rotate(20deg)', offset: .5 }, { transform: 'rotate(0deg)' },
    ], 360);
    if (!await waitActionCapture(a, 500)) return;
  }
  if (a.capture.success && canAddPokemonToHardModeTeam()) {
    a.capture.phase = 'caught';
    ball.classList.add('captured');
    actionBurst({ x: target.x, y: floor }, '#a7f3d0', 3);
    Game.audio.play('catchSuccess');
    banner.textContent = `${a.battle.enemy.name} caught!`;
    $('#battle-msg').textContent = 'Click! Capture confirmed!';
  } else {
    a.capture.success = false;
    a.capture.phase = 'escaped';
    ball.classList.add('escaped');
    actionBurst({ x: target.x, y: floor }, '#ffe5aa', 3);
    ui.enemy.style.opacity = '';
    actionAnimate('enemy', [{ opacity: 0, filter: 'brightness(1.5)' }, { opacity: 1, filter: 'none' }], 400);
    Game.audio.play('catchFail');
    banner.textContent = `${a.battle.enemy.name} broke free!`;
    $('#battle-msg').textContent = 'It escaped the ball. You still won the fight!';
  }
  if (!await waitActionCapture(a, 1000)) return;
  // Commit only after the sequence completes, so restart/cancellation cannot
  // award a Pokémon to a different encounter or game.
  const caught = a.capture.success && addPokemonToCollection(a.battle.enemy);
  endBattle(caught ? 'caught' : 'win');
}
