'use strict';

// Real-time combat owns its timers and input only while an encounter is active.
const ACTION_HEAVY_HOLD_MS = 550;
let actionCombat = null;
function stopActionCombat() {
  const captured = actionCombat?.capture?.phase === 'caught';
  if (actionCombat) {
    cancelActionCapture(actionCombat);
    cancelAnimationFrame(actionCombat.frame);
    actionCombat.resizeObserver.disconnect();
    clearActionEffects();
    clearTimeout(actionCombat.hold);
    actionCombat.battle.actionEnergy = actionCombat.energy;
    actionCombat = null;
  }
  getActionUI().enemy.style.opacity = '';
  getActionUI().enemy.style.visibility = captured ? 'hidden' : '';
  $('#battle-screen').classList.remove('action-mode', 'blocking', 'charging', 'enemy-blocking', 'enemy-windup');
  $('#action-controls').hidden = true;
  ['#ally-sprite', '#enemy-sprite'].forEach(id => { $(id).style.translate = ''; });
  $('#combat-mode').disabled = false;
  getActionUI().effects.replaceChildren();
}
function startActionCombat() {
  stopActionCombat();
  const battle = Game.leagueBattle || Game.battle;
  battle.turn = 'action';
  battle.captureReferenceHp ||= Game.getEffectiveStats(Game.getActivePokemon()).maxHp;
  const now = performance.now();
  actionCombat = {
    battle, playerX: .24, enemyX: .76, playerVelocity: 0, enemyVelocity: 0,
    enemyStunUntil: 0, enemyLastAttack: battle.enemyLastAttack ?? -Infinity,
    enemyBlocking: false, enemyBlockUntil: 0, lastFrame: now, energy: battle.actionEnergy || 0, enemyEnergy: 0,
    blockKeys: new Set(), spacePressedAt: null, combo: 0, lastHit: 0, ready: 0, nextEnemy: now + 1800, block: false, evade: 0, pointer: null,
  };
  const arena = $('#battle-arena');
  const region = currentRegion().name;
  arena.dataset.region = region;
  const backdrop = new URL(`sprites/backdrops/${region.toLowerCase()}.svg`, document.baseURI);
  arena.style.setProperty('--action-backdrop', `url("${backdrop.href}")`);
  $('#battle-screen').classList.add('action-mode');
  $('#action-controls').hidden = false;
  $('#combat-mode').disabled = false;
  $('#action-catch').hidden = Boolean(Game.leagueBattle);
  $('#battle-msg').textContent = 'Fight! Tap right to attack. Hold left to block.';
  actionCombat.resizeObserver = new ResizeObserver(() => {
    if (actionCombat) {
      actionCombat.geometry = null;
      renderActionPositions();
    }
  });
  [getActionUI().arena, getActionUI().ally, getActionUI().enemy].forEach(el => actionCombat.resizeObserver.observe(el));
  renderActionCombat();
  actionCombat.frame = requestAnimationFrame(actionFrame);
}
function renderActionCombat() {
  const a = actionCombat;
  if (!a) return;
  const signature = `${Game.activePokemonId}:${Game.getActivePokemon().currentHp}:${a.battle.enemy.currentHp}`;
  if (a.rendered !== signature) {
    (Game.leagueBattle ? renderLeagueBattle : renderBattle)();
    a.rendered = signature;
  }
  renderActionPositions();
  const ui = getActionUI();
  const ready = !Game.busy && performance.now() >= a.ready;
  const teamAvailable = canAddPokemonToHardModeTeam();
  const hud = `${a.energy}:${a.combo}:${a.block}:${a.enemyBlocking}:${a.warning}:${ready}:${Game.busy}:${teamAvailable}`;
  if (hud === a.hud) return;
  a.hud = hud;
  ui.screen.classList.toggle('enemy-blocking', Boolean(a.enemyBlocking));
  ui.screen.classList.toggle('enemy-windup', Boolean(a.warning));
  $('#action-catch').disabled = Game.busy || !teamAvailable;
  $('#action-exit').disabled = Game.busy;
  $('#battle-screen').classList.toggle('blocking', a.block);
  ui.energy.forEach((bar, i) => {
    bar.style.setProperty('--fill', `${Math.max(0, Math.min(100, a.energy - i * 100))}%`);
  });
  ui.specials.forEach(button => { button.disabled = a.energy < Number(button.dataset.special) * 100 || !ready; });
  $('#action-status').textContent = `ACTION MODE · ${a.combo} HIT COMBO · Energy ${Math.floor(a.energy)} / 300${a.block ? ' · BLOCK' : ''}`;
}
function actionAttack(kind, tier = 0) {
  const a = actionCombat, now = performance.now();
  if (!a || actionCombatPaused() || Game.busy || now < a.ready || (tier && a.energy < tier * 100)) return;
  const pokemon = Game.getActivePokemon();
  const species = getSpecies(pokemon.speciesId);
  const enemy = a.battle.enemy;
  // Choose the best available native attack type, including immunities.
  const type = getAttackTypes(species).reduce((best, next) =>
    getTypeEffectiveness([next], getSpecies(enemy.speciesId).types).multiplier >
    getTypeEffectiveness([best], getSpecies(enemy.speciesId).types).multiplier ? next : best);
  const eff = getTypeEffectiveness([type], getSpecies(enemy.speciesId).types);
  const heavy = kind === 'heavy';
  getActionUI().screen.classList.remove('charging');
  if (kind === 'medium') playActionDash('player');
  const heavyScale = 1.6;
  const scale = tier ? [0, 2.4, 4.2, 6.5][tier] : heavyScale * (heavy ? 1 : kind === 'medium' ? .3 : .2);
  // Movement stops at the opponent's body; only landed hits impart knockback.
  moveActionFighter('player', Math.max(a.playerX + (kind === 'medium' ? .14 : .025), a.enemyX - actionBodyGap() - (tier ? .12 : .01)));
  // Roll for each incoming attack, rather than only after the enemy attacks.
  const blocked = !a.warning && now >= a.enemyStunUntil &&
    now - a.enemyLastAttack >= Game.opponentBlockCooldown * 1000 &&
    Math.random() < Game.opponentBlockChance / 100;
  a.enemyBlocking = blocked;
  a.enemyBlockUntil = blocked ? now + 300 : 0;
  const damage = Math.round(Game.getEffectiveStats(pokemon).damage * scale * eff.multiplier * (blocked ? .25 : 1));
  a.ready = now + (tier ? 1000 : heavy ? 850 : kind === 'medium' ? 450 : 260);
  a.energy = tier ? a.energy - tier * 100 : Math.min(300, a.energy + (heavy ? 42 : 28));
  a.combo = now - a.lastHit < 1800 ? a.combo + 1 : 1;
  a.lastHit = now;
  a.block = false;
  enemy.currentHp = Math.max(0, enemy.currentHp - damage);
  a.battle.attacksReceived = (a.battle.attacksReceived || 0) + 1;
  a.enemyEnergy = Math.min(300, a.enemyEnergy + 20);
  if (damage > 0) {
    applyActionKnockback('enemy', (tier ? .9 + tier * .3 : heavy ? 1.1 : kind === 'medium' ? .65 : .4) * (blocked ? .25 : 1));
    a.enemyStunUntil = now + (blocked ? 60 : tier ? 500 : heavy ? 350 : 140);
    a.nextEnemy = Math.max(a.nextEnemy, a.enemyStunUntil);
  }
  playActionStrike('player', { kind, tier, type, damage, blocked });
  Game.audio.playMove(ATTACK_MOVES[type]);
  $('#battle-msg').textContent = `${tier ? `${['', 'Green', 'Yellow', 'Red'][tier]} ${ATTACK_MOVES[type].name}` : kind} · −${damage} HP${blocked ? ' · Blocked' : ''} ${eff.label}`;
  renderActionCombat();
  if (enemy.currentHp <= 0) {
    if (Game.leagueBattle) endLeagueBattle('win');
    else beginActionCapture();
  }
}
function actionTick() {
  const a = actionCombat, now = performance.now();
  if (!a || Game.busy || Game.screen !== 'battle') return;
  if (actionCombatPaused()) {
    if (a.spacePressedAt !== null || a.blockKeys.size || a.pointer) releaseActionInput();
    a.nextEnemy = now + 1400; a.lastFrame = now; return;
  }
  const elapsed = Math.min(100, now - a.lastFrame);
  if (now >= a.enemyBlockUntil) a.enemyBlocking = false;
  a.lastFrame = now;
  stepActionPhysics(elapsed / 1000);
  // Locomotion cannot cancel the momentum or recovery from a hit.
  if (!a.warning && now >= a.enemyStunUntil && Math.abs(a.enemyVelocity) < .03)
    moveActionFighter('enemy', Math.max(a.playerX + actionBodyGap() + .015, a.enemyX - elapsed * .00013));
  if (now >= a.nextEnemy && now >= a.enemyStunUntil) {
    if (!a.warning) {
      a.warning = true;
      moveActionFighter('enemy', Math.max(a.playerX + actionBodyGap() + .01, a.enemyX - .14));
      a.enemyBlocking = false;
      a.enemyHeavy = Math.random() < .25;
      a.enemySpecial = a.enemyEnergy >= 100 ? Math.min(3, Math.floor(a.enemyEnergy / 100)) : 0;
      a.nextEnemy = now + (a.enemyHeavy || a.enemySpecial ? 1000 : 650);
      $('#battle-msg').textContent = a.enemySpecial ? 'Special incoming! Evade!' : a.enemyHeavy ? 'Heavy incoming! Swipe back!' : 'Incoming attack! Block!';
      playActionWindup(a.enemyHeavy || a.enemySpecial);
    } else {
      a.warning = false;
      const pokemon = Game.getActivePokemon();
      const eff = getTypeEffectiveness([getSpecies(a.battle.enemy.speciesId).types[0]], getSpecies(pokemon.speciesId).types);
      const evaded = now < a.evade || a.enemyX - a.playerX > actionBodyGap() + .12;
      const blocked = a.block && !a.enemyHeavy;
      const heavyScale = 1.5;
      const scale = a.enemySpecial ? 1 + a.enemySpecial * .65 : heavyScale * (a.enemyHeavy ? 1 : .2);
      const damage = evaded ? 0 : Math.round(a.battle.enemy.damage * eff.multiplier * scale * (blocked ? .2 : 1));
      const hpBefore = pokemon.currentHp;
      pokemon.currentHp = Math.max(0, pokemon.currentHp - damage);
      recordCaptureDamage(a.battle, hpBefore - pokemon.currentHp);
      a.enemyEnergy = a.enemySpecial ? a.enemyEnergy - a.enemySpecial * 100 : a.enemyEnergy + 25;
      a.energy = Math.min(300, a.energy + (damage ? 20 : 0));
      a.combo = 0;
      $('#battle-msg').textContent = `${evaded ? 'Evaded!' : blocked ? 'Blocked!' : 'Hit!'} −${damage} HP`;
      playActionStrike('enemy', { kind: a.enemyHeavy ? 'heavy' : 'light', tier: a.enemySpecial, type: getSpecies(a.battle.enemy.speciesId).types[0], damage, blocked, evaded });
      if (damage) {
        applyActionKnockback('player', (a.enemySpecial ? 1 + a.enemySpecial * .3 : a.enemyHeavy ? 1.1 : .65) * (blocked ? .25 : 1));
        a.ready = Math.max(a.ready, now + (blocked ? 80 : 250));
      }
      a.nextEnemy = now + 1500 + Math.random() * 800;
      a.enemyBlocking = false;
      a.enemyLastAttack = a.battle.enemyLastAttack = now;
      if (pokemon.currentHp <= 0) {
        const replacement = Game.getBattleReadyPokemon(pokemon.id)[0];
        if (!replacement) { (Game.leagueBattle ? endLeagueBattle : endBattle)('loss'); return; }
        Game.activePokemonId = replacement.id;
        addBattleParticipant(a.battle, replacement.id);
        a.energy = 0;
        $('#battle-msg').textContent = `Go, ${replacement.name}!`;
      }
    }
  }
  renderActionCombat();
}
function actionEvade() {
  if (!actionCombat || performance.now() < actionCombat.ready) return;
  if (actionCombatPaused()) return;
  moveActionFighter('player', actionCombat.playerX - .2);
  renderActionPositions();
  actionCombat.evade = performance.now() + 650;
  actionCombat.ready = performance.now() + 700;
  playActionDash('player', true);
}
function setupActionCombat() {
  setupCombatSettings();
  const mode = $('#combat-mode');
  mode.value = Game.combatMode;
  mode.addEventListener('change', async () => {
    const battle = Game.leagueBattle || Game.battle;
    if (battle && (Game.busy || (!actionCombat && battle.turn !== 'player'))) {
      mode.value = Game.combatMode;
      $('#battle-msg').textContent = 'Wait for the current attack to finish before switching combat mode.';
      return;
    }
    Game.combatMode = mode.value;
    closeMenu();
    if (battle) {
      if (Game.combatMode === 'action') startActionCombat();
      else {
        stopActionCombat();
        battle.turn = 'player';
        (Game.leagueBattle ? renderLeagueBattle : renderBattle)();
        $('#battle-msg').textContent = 'Simple Mode · Your turn!';
      }
    }
    await saveGame();
  });
  const arena = $('#battle-arena');
  arena.addEventListener('contextmenu', event => { if (actionCombat) event.preventDefault(); });
  arena.addEventListener('dragstart', event => { if (actionCombat) event.preventDefault(); });
  arena.addEventListener('pointerdown', event => {
    const a = actionCombat;
    if (!a || Game.busy || a.pointer || event.target.closest('button')) return;
    event.preventDefault();
    arena.setPointerCapture(event.pointerId);
    const rect = arena.getBoundingClientRect();
    a.pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, consumed: false, left: event.clientX < rect.left + rect.width * .35 };
    a.block = a.pointer.left;
    if (!a.block) {
      getActionUI().screen.classList.add('charging');
      a.hold = setTimeout(() => {
        if (actionCombat !== a || !a.pointer) return;
        a.pointer.consumed = true;
        actionAttack('heavy');
      }, ACTION_HEAVY_HOLD_MS);
    }
    renderActionCombat();
  });
  arena.addEventListener('pointermove', event => {
    const a = actionCombat, p = a?.pointer;
    if (!p || p.id !== event.pointerId || p.consumed) return;
    if (Math.abs(event.clientX - p.x) > 35) {
      getActionUI().screen.classList.remove('charging');
      clearTimeout(a.hold); p.consumed = true; a.block = false;
      if (event.clientX > p.x) actionAttack('medium'); else actionEvade();
    }
  });
  const release = event => {
    const a = actionCombat, p = a?.pointer;
    if (!p || event.pointerId !== p.id) return;
    getActionUI().screen.classList.remove('charging');
    clearTimeout(a.hold); a.block = false; a.pointer = null;
    if (event.type === 'pointerup' && !p.left && !p.consumed) actionAttack('light');
  };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(type => arena.addEventListener(type, release));
  $$('[data-special]').forEach(button => button.addEventListener('click', () => actionAttack('special', Number(button.dataset.special))));
  $('#action-exit').addEventListener('click', () => { if (actionCombat && !Game.busy) (Game.leagueBattle ? endLeagueBattle : endBattle)('fled'); });
  $('#action-catch').addEventListener('click', () => {
    if (!actionCombat || Game.busy || Game.leagueBattle || !canAddPokemonToHardModeTeam()) return;
    stopActionCombat(); Game.battle.turn = 'player'; Game.busy = false; playerCatch();
  });
  document.addEventListener('keydown', handleActionKeyDown);
  document.addEventListener('keyup', handleActionKeyUp);
  window.addEventListener('blur', releaseActionInput);
  window.addEventListener('pagehide', releaseActionInput);
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseActionInput(); });
}

function setupCombatSettings() {
  const chance = $('#opponent-block-chance');
  const cooldown = $('#opponent-block-cooldown');
  chance.value = Game.opponentBlockChance;
  cooldown.value = Game.opponentBlockCooldown;
  $('#combat-settings-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const previous = [Game.opponentBlockChance, Game.opponentBlockCooldown];
    Game.opponentBlockChance = Number(chance.value);
    Game.opponentBlockCooldown = Number(cooldown.value);
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      await saveGame();
      $('#combat-settings-status').textContent = 'Battle settings saved.';
    } catch {
      [Game.opponentBlockChance, Game.opponentBlockCooldown] = previous;
      $('#combat-settings-status').textContent = 'Could not save settings. Please try again.';
    } finally {
      button.disabled = false;
    }
  });
}

function actionCombatPaused() {
  const ui = getActionUI();
  return document.hidden || ui.menu.classList.contains('active') ||
    document.querySelector('dialog[open]') || ui.lore.style.display === 'flex';
}

function releaseActionInput() {
  if (!actionCombat) return;
  clearTimeout(actionCombat.hold);
  getActionUI().screen.classList.remove('charging');
  actionCombat.pointer = null;
  actionCombat.spacePressedAt = null;
  actionCombat.blockKeys.clear();
  actionCombat.block = false;
  renderActionCombat();
}


function renderActionPositions() {
  const a = actionCombat;
  if (!a) return;
  resolveActionBodies();
  const geometry = getActionGeometry();
  for (const side of ['player', 'enemy']) {
    const offset = `${(a[`${side}X`] * geometry.width - geometry[`${side}Home`]).toFixed(2)}px 0`;
    const sprite = side === 'player' ? getActionUI().ally : getActionUI().enemy;
    if (a[`${side}Offset`] !== offset) {
      sprite.style.translate = offset;
      a[`${side}Offset`] = offset;
    }
  }
}

function actionFrame() {
  if (!actionCombat) return;
  actionCombat.frame = requestAnimationFrame(actionFrame);
  actionTick();
}

let actionUI;
function getActionUI() {
  if (!actionUI) {
    const arena = $('#battle-arena');
    const effects = document.createElement('div');
    effects.id = 'action-vfx';
    effects.setAttribute('aria-hidden', 'true');
    arena.append(effects);
    actionUI = {
      arena, effects, screen: $('#battle-screen'), ally: $('#ally-sprite'), enemy: $('#enemy-sprite'),
      menu: $('#menu-dropdown'), lore: $('#lore-modal'),
      energy: [...$$('#action-energy i')], specials: [...$$('[data-special]')],
    };
  }
  return actionUI;
}

function getActionGeometry() {
  const a = actionCombat;
  if (a.geometry) return a.geometry;
  const ui = getActionUI(), rect = ui.arena.getBoundingClientRect();
  const player = ui.ally.parentElement.getBoundingClientRect();
  const enemy = ui.enemy.parentElement.getBoundingClientRect();
  a.geometry = {
    width: Math.max(1, rect.width),
    playerHome: player.left + player.width / 2 - rect.left,
    enemyHome: enemy.left + enemy.width / 2 - rect.left,
    playerRadius: ui.ally.offsetWidth / (2 * Math.max(1, rect.width)),
    enemyRadius: ui.enemy.offsetWidth / (2 * Math.max(1, rect.width)),
    wall: .015,
  };
  return a.geometry;
}


function actionKeyboardAllowed(event) {
  return actionCombat && !Game.busy && !actionCombatPaused() &&
    !event.altKey && !event.ctrlKey && !event.metaKey &&
    !event.target.closest('input, textarea, select, [contenteditable]');
}
function handleActionKeyDown(event) {
  if (!actionKeyboardAllowed(event)) return;
  const key = event.key.toLowerCase();
  if (!['arrowleft', 'arrowright', ' ', 'b', 'j', 'k', 'h', '1', '2', '3'].includes(key)) return;
  // Space and arrows must not scroll or activate a previously focused button.
  event.preventDefault();
  if (event.repeat) return;
  const a = actionCombat;
  if (key === 'arrowleft' || key === 'b') {
    a.blockKeys.add(key);
    a.block = true;
  } else if (key === ' ') {
    if (a.spacePressedAt === null && !a.pointer) {
      a.spacePressedAt = performance.now();
      getActionUI().screen.classList.add('charging');
    }
  } else if (key === 'arrowright' || key === 'k') actionAttack('medium');
  else if (key === 'j') actionAttack('light');
  else if (key === 'h') actionAttack('heavy');
  else actionAttack('special', Number(key));
  if (actionCombat === a) renderActionCombat();
}
function handleActionKeyUp(event) {
  const a = actionCombat;
  if (!a) return;
  const key = event.key.toLowerCase();
  if (key === 'arrowleft' || key === 'b') {
    if (!a.blockKeys.delete(key)) return;
    event.preventDefault();
    a.block = a.blockKeys.size > 0 || Boolean(a.pointer?.left && !a.pointer.consumed);
    renderActionCombat();
  } else if (key === ' ' && a.spacePressedAt !== null) {
    event.preventDefault();
    const duration = performance.now() - a.spacePressedAt;
    a.spacePressedAt = null;
    getActionUI().screen.classList.remove('charging');
    if (actionKeyboardAllowed(event)) actionAttack(duration >= ACTION_HEAVY_HOLD_MS ? 'heavy' : 'light');
  }
}
