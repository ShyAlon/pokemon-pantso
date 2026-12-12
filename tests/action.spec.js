import { test, expect } from '@playwright/test';

test('action mode saves selection and supports attacks, energy, block, and cleanup', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length && typeof setupActionCombat === 'function');
  await page.locator('#menu-btn').click();
  await page.locator('#combat-mode').selectOption('action');
  await page.waitForTimeout(200);
  await page.reload();
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.combatMode === 'action' && Game.collection.length);
  await page.evaluate(() => startBattle('squirtle'));
  await expect(page.locator('#action-controls')).toBeVisible();
  await expect(page.locator('[data-special="1"]')).toBeDisabled();
  const initial = await page.evaluate(() => Game.battle.enemy.currentHp);
  await page.keyboard.press('j');
  expect(await page.evaluate(() => Game.battle.enemy.currentHp)).toBeLessThan(initial);
  await page.keyboard.down('b');
  await expect(page.locator('#battle-screen')).toHaveClass(/blocking/);
  await page.keyboard.up('b');
  await page.evaluate(() => { actionCombat.energy = 300; actionCombat.ready = 0; renderActionCombat(); });
  await expect(page.locator('[data-special="3"]')).toBeEnabled();
  await page.locator('[data-special="3"]').click();
  // A finishing special may already have ended the encounter.
  expect(await page.evaluate(() => !actionCombat || actionCombat.energy === 0)).toBeTruthy();
  await page.evaluate(() => { stopActionCombat(); Game.battle = null; Game.busy = false; showScreen('forest'); });
  expect(await page.evaluate(() => actionCombat)).toBeNull();
  expect(errors).toEqual([]);
});

test('pointer gestures distinguish light, heavy, medium, and block', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  await page.evaluate(() => { Game.combatMode = 'action'; startBattle('squirtle'); Game.battle.enemy.currentHp = 5000; Game.battle.enemy.maxHp = 5000; actionCombat.nextEnemy = performance.now() + 60000; });
  const box = await page.locator('#battle-arena').boundingBox();
  const x = box.x + box.width * .7, y = box.y + box.height * .5;
  await page.mouse.click(x, y);
  expect(await page.evaluate(() => actionCombat.energy)).toBe(28);
  await page.waitForTimeout(300);
  await page.mouse.move(x, y); await page.mouse.down();
  await page.waitForTimeout(650); await page.mouse.up();
  expect(await page.evaluate(() => actionCombat.energy)).toBe(70);
  await page.waitForTimeout(900);
  await page.mouse.move(x - 60, y); await page.mouse.down(); await page.mouse.move(x, y); await page.mouse.up();
  expect(await page.evaluate(() => actionCombat.energy)).toBe(98);
  await page.mouse.move(box.x + 20, y); await page.mouse.down();
  expect(await page.evaluate(() => actionCombat.block)).toBeTruthy();
  await page.mouse.up();
  expect(await page.evaluate(() => actionCombat.block)).toBeFalsy();
});

test('type advantages, enemy attacks, and League encounters use action combat', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  const damage = await page.evaluate(() => {
    Game.combatMode = 'action'; startBattle('squirtle');
    Game.opponentBlockChance = 0;
    Game.battle.enemy.currentHp = Game.battle.enemy.maxHp = 5000;
    actionAttack('light');
    const strong = 5000 - Game.battle.enemy.currentHp;
    Game.battle.enemy.speciesId = 'pikachu'; Game.battle.enemy.currentHp = 5000;
    actionCombat.ready = 0; actionAttack('light');
    return { strong, neutral: 5000 - Game.battle.enemy.currentHp };
  });
  expect(damage.strong).toBeGreaterThan(damage.neutral);
  const hits = await page.evaluate(() => {
    const a = actionCombat, p = Game.getActivePokemon();
    const hp = p.currentHp;
    a.enemyStunUntil = 0; a.warning = true; a.enemyHeavy = false; a.enemySpecial = 0; a.block = true; a.nextEnemy = 0;
    actionTick();
    const blocked = hp - p.currentHp;
    a.enemyStunUntil = 0; a.warning = true; a.block = false; a.nextEnemy = 0;
    const before = p.currentHp; actionTick();
    return { blocked, full: before - p.currentHp };
  });
  expect(hits.blocked).toBeLessThan(hits.full);
  await page.evaluate(() => {
    stopActionCombat(); Game.battle = null; Game.busy = false; healAllPokemon();
    startLeagueBattle(); actionCombat.nextEnemy = performance.now() + 60000;
  });
  await expect(page.locator('#action-controls')).toBeVisible();
  await expect(page.locator('#action-catch')).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500); // Let the screen entrance animation settle.
  await page.screenshot({ path: '/tmp/pokemon-action-mobile.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});

test('action fighters move persistently and the opponent attacks without a player turn', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  await page.evaluate(() => {
    Game.combatMode = 'action'; startBattle('squirtle');
    Game.battle.enemy.currentHp = Game.battle.enemy.maxHp = 10000;
  });
  const initial = await page.evaluate(() => ({ x: actionCombat.playerX, enemy: actionCombat.enemyX, hp: Game.getActivePokemon().currentHp }));
  await expect.poll(() => page.evaluate(() => actionCombat.enemyX)).toBeLessThan(initial.enemy);
  await expect.poll(() => page.evaluate(() => Game.getActivePokemon().currentHp), { timeout: 6000 }).toBeLessThan(initial.hp);
  const box = await page.locator('#battle-arena').boundingBox();
  const x = box.x + box.width * .65, y = box.y + box.height * .55;
  await page.evaluate(() => { actionCombat.playerVelocity = 0; actionCombat.ready = 0; moveActionFighter('player', actionCombat.playerX - .15); });
  const beforeDash = await page.evaluate(() => actionCombat.playerX);
  await page.mouse.move(x - 60, y); await page.mouse.down();
  await page.mouse.move(x, y); await page.mouse.up();
  const forward = await page.evaluate(() => actionCombat.playerX);
  expect(forward).toBeGreaterThan(beforeDash);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => actionCombat.playerX)).toBe(forward);
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(x - 70, y); await page.mouse.up();
  expect(await page.evaluate(() => actionCombat.playerX)).toBeLessThan(forward);
  expect(await page.evaluate(() => Game.battle.turn)).toBe('action');
  await expect(page.locator('#battle-actions')).toBeHidden();
  await expect(page.locator('#action-status')).toContainText('ACTION MODE');
});

test('the menu switches an existing simple encounter into real-time combat', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  await page.evaluate(() => { Game.combatMode = 'simple'; startBattle('squirtle'); });
  await expect(page.locator('#battle-actions')).toBeVisible();
  await page.locator('#menu-btn').click();
  await page.locator('#combat-mode').selectOption('action');
  await expect(page.locator('#action-status')).toContainText('ACTION MODE');
  await expect(page.locator('#battle-actions')).toBeHidden();
  expect(await page.evaluate(() => Game.battle.turn)).toBe('action');
  await page.locator('#menu-btn').click();
  await page.locator('#combat-mode').selectOption('simple');
  await expect(page.locator('#battle-actions')).toBeVisible();
  expect(await page.evaluate(() => actionCombat)).toBeNull();
});

test('physics prevents crossing, tunnelling, and leaving the arena after large impulses', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  const samples = await page.evaluate(() => {
    Game.combatMode = 'action'; startBattle('squirtle'); cancelAnimationFrame(actionCombat.frame);
    const a = actionCombat, result = [];
    const sample = () => {
      const b = actionBodyBounds();
      result.push({ player: a.playerX, enemy: a.enemyX, gap: actionBodyGap(), left: b.wall + b.playerRadius, right: 1 - b.wall - b.enemyRadius });
    };
    moveActionFighter('player', 10); sample();
    moveActionFighter('enemy', -10); sample();
    a.playerVelocity = 100; a.enemyVelocity = -100;
    for (let i = 0; i < 30; i++) { stepActionPhysics(.1); sample(); }
    applyActionKnockback('player', 100); applyActionKnockback('enemy', 100);
    for (let i = 0; i < 30; i++) { stepActionPhysics(.1); sample(); }
    return result;
  });
  for (const s of samples) {
    expect(s.enemy - s.player).toBeGreaterThanOrEqual(s.gap - 1e-8);
    expect(s.player).toBeGreaterThanOrEqual(s.left - 1e-8);
    expect(s.enemy).toBeLessThanOrEqual(s.right + 1e-8);
  }
});

test('landed hits apply frictional knockback, blocks reduce it, and heavy hits push farther', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  const results = await page.evaluate(() => {
    Game.combatMode = 'action'; startBattle('squirtle'); cancelAnimationFrame(actionCombat.frame);
    const a = actionCombat;
    a.battle.enemy.currentHp = a.battle.enemy.maxHp = 10000;
    const hit = (kind, blocked) => {
      a.playerX = .25; a.enemyX = .6; a.playerVelocity = a.enemyVelocity = 0;
      Game.opponentBlockChance = blocked ? 100 : 0;
      a.enemyStunUntil = 0; a.ready = 0;
      actionAttack(kind);
      const velocity = a.enemyVelocity, start = a.enemyX;
      for (let i = 0; i < 10; i++) stepActionPhysics(.016);
      return { velocity, moved: a.enemyX - start, finalVelocity: a.enemyVelocity };
    };
    const light = hit('light', false), blocked = hit('light', true), heavy = hit('heavy', false);
    a.playerX = .4; a.enemyX = a.playerX + actionBodyGap() + .01;
    a.playerVelocity = a.enemyVelocity = 0; a.enemyStunUntil = 0;
    a.warning = true; a.enemySpecial = 0; a.enemyHeavy = false; a.block = false; a.nextEnemy = 0;
    const beforeEnemyHit = a.playerX;
    actionTick();
    return { light, blocked, heavy, playerMovedBack: a.playerX < beforeEnemyHit, playerVelocity: a.playerVelocity };
  });
  expect(results.light.moved).toBeGreaterThan(0);
  expect(results.light.finalVelocity).toBeLessThan(results.light.velocity);
  expect(results.blocked.velocity).toBeLessThan(results.light.velocity);
  expect(results.heavy.velocity).toBeGreaterThan(results.light.velocity);
  expect(results.heavy.moved).toBeGreaterThan(results.light.moved);
  expect(results.playerMovedBack).toBeTruthy();
  expect(results.playerVelocity).toBeLessThan(0);
});

test('rendered fighters stay separated during attack effects and after resizing', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  await page.evaluate(() => {
    Game.combatMode = 'action'; startBattle('squirtle'); cancelAnimationFrame(actionCombat.frame);
    Game.battle.enemy.currentHp = Game.battle.enemy.maxHp = 10000;
  });
  for (const viewport of [{ width: 1180, height: 820 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.evaluate(() => {
      actionCombat.playerX = .4; actionCombat.enemyX = .41;
      renderActionPositions();
    });
    await page.waitForTimeout(350);
    await page.evaluate(() => { actionCombat.ready = 0; actionAttack('heavy'); });
    for (let i = 0; i < 5; i++) {
      await page.waitForTimeout(70);
      const ally = await page.locator('#ally-sprite').boundingBox();
      const enemy = await page.locator('#enemy-sprite').boundingBox();
      const arena = await page.locator('#battle-arena').boundingBox();
      expect(ally.x + ally.width).toBeLessThanOrEqual(enemy.x + 1);
      expect(ally.x).toBeGreaterThanOrEqual(arena.x - 1);
      expect(enemy.x + enemy.width).toBeLessThanOrEqual(arena.x + arena.width + 1);
    }
  }
});

test('combat effects are distinct, bounded under combos, and cleaned up on exit', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  await page.evaluate(() => {
    Game.combatMode = 'action'; startBattle('squirtle'); cancelAnimationFrame(actionCombat.frame);
    Game.battle.enemy.currentHp = Game.battle.enemy.maxHp = 100000;
    actionAttack('light');
  });
  await expect(page.locator('.action-fx-slash')).toHaveCount(1);
  await expect(page.locator('.action-fx-damage')).toHaveCount(1);
  await page.waitForTimeout(750);
  await expect(page.locator('#action-vfx > *')).toHaveCount(0);
  await page.evaluate(() => { actionCombat.energy = 300; actionCombat.ready = 0; actionAttack('special', 3); });
  await expect(page.locator('.action-fx-callout')).toContainText('RED');
  await expect(page.locator('.action-fx-projectile')).toHaveCount(5);
  await page.waitForTimeout(160);
  await page.screenshot({ path: testInfo.outputPath('combat-special.png') });
  const active = await page.evaluate(async () => {
    for (let i = 0; i < 40; i++) {
      actionCombat.ready = 0; actionCombat.energy = 300; actionAttack('special', 3);
    }
    await Promise.resolve();
    return { nodes: getActionUI().effects.childElementCount, animations: actionAnimations.size };
  });
  expect(active.nodes).toBeLessThanOrEqual(48);
  expect(active.animations).toBeLessThanOrEqual(50);
  await page.evaluate(() => stopActionCombat());
  await expect(page.locator('#action-vfx > *')).toHaveCount(0);
  expect(await page.evaluate(() => actionAnimations.size)).toBe(0);
  await page.waitForTimeout(200);
  expect(errors).toEqual([]);
});

test('reduced motion suppresses trails, sparks, and sprite movement effects', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  await page.evaluate(() => {
    Game.combatMode = 'action'; startBattle('squirtle'); cancelAnimationFrame(actionCombat.frame);
    Game.battle.enemy.currentHp = Game.battle.enemy.maxHp = 10000;
    actionAttack('medium');
  });
  await expect(page.locator('.action-fx-trail, .action-fx-slash, .action-fx-spark')).toHaveCount(0);
  expect(await page.locator('#ally-img').evaluate(el => getComputedStyle(el).animationName)).toBe('none');
  expect(await page.evaluate(() => [...actionSpriteAnimations.values()].every(animation =>
    animation.effect.getKeyframes().every(frame => !frame.transform)))).toBeTruthy();
});

test('idle rendering reuses geometry and avoids redundant DOM mutations', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  await page.evaluate(() => { Game.combatMode = 'action'; startBattle('squirtle'); cancelAnimationFrame(actionCombat.frame); });
  await page.waitForTimeout(350);
  const result = await page.evaluate(() => {
    renderActionCombat();
    const geometry = getActionGeometry();
    const observer = new MutationObserver(() => {});
    observer.observe(document.querySelector('#battle-screen'), { subtree: true, attributes: true, childList: true, characterData: true });
    for (let i = 0; i < 60; i++) renderActionCombat();
    const mutations = observer.takeRecords().length;
    observer.disconnect();
    return { mutations, sameGeometry: geometry === getActionGeometry() };
  });
  expect(result.sameGeometry).toBeTruthy();
  expect(result.mutations).toBe(0);
});

test('capture odds decrease with damage, include actual HP loss, and survive mode changes', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  const results = await page.evaluate(() => {
    Game.combatMode = 'action'; startBattle('squirtle'); cancelAnimationFrame(actionCombat.frame);
    const battle = Game.battle;
    battle.captureReferenceHp = 100;
    const chances = [0, 25, 50, 100, 500].map(damage => {
      battle.captureDamageTaken = damage; return getActionCaptureChance(battle);
    });
    battle.captureDamageTaken = 0;
    actionCombat.playerX = .4; actionCombat.enemyX = .4 + actionBodyGap() + .01;
    Game.getActivePokemon().currentHp = 3;
    actionCombat.warning = true; actionCombat.nextEnemy = 0; actionCombat.enemyHeavy = false;
    actionTick();
    return { chances, actual: battle.captureDamageTaken };
  });
  expect(results.chances[0]).toBeCloseTo(.95);
  expect(results.chances[2]).toBeCloseTo(.55);
  expect(results.chances[3]).toBeCloseTo(.15);
  expect(results.chances[4]).toBeCloseTo(.15);
  for (let i = 1; i < 4; i++) expect(results.chances[i]).toBeLessThan(results.chances[i - 1]);
  expect(results.actual).toBe(3); // Overkill is not counted as additional damage.
  await page.evaluate(() => {
    Game.busy = false; healAllPokemon(); startBattle('squirtle');
    Game.battle.captureDamageTaken = 23;
  });
  await page.locator('#menu-btn').click();
  await page.locator('#combat-mode').selectOption('simple');
  await page.locator('#menu-btn').click();
  await page.locator('#combat-mode').selectOption('action');
  expect(await page.evaluate(() => Game.battle.captureDamageTaken)).toBe(23);
});

for (const success of [true, false]) {
  test(`defeated wild opponent triggers animated capture with ${success ? 'success' : 'escape'}`, async ({ page }, testInfo) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
    const initial = await page.evaluate(success => {
      Game.combatMode = 'action'; startBattle('squirtle'); cancelAnimationFrame(actionCombat.frame);
      Game.battle.enemy.currentHp = 1;
      const initial = Game.collection.length;
      window.captureSounds = [];
      const play = Game.audio.play.bind(Game.audio);
      Game.audio.play = sound => { captureSounds.push(sound); play(sound); };
      const random = Math.random;
      Math.random = () => success ? 0 : .999;
      actionAttack('light');
      Math.random = random;
      return initial;
    }, success);
    await expect(page.locator('.action-capture-ball')).toBeVisible();
    await expect(page.locator('.action-capture-banner')).toContainText('Capture chance');
    await expect(page.locator('#action-exit')).toBeDisabled();
    await expect(page.locator('#action-catch')).toBeDisabled();
    expect(await page.evaluate(() => Game.battle.turn)).toBe('capture');
    await expect.poll(() => page.evaluate(() => actionCombat?.capture?.phase)).toBe('shake');
    await page.screenshot({ path: testInfo.outputPath(`capture-${success ? 'success' : 'escape'}.png`) });
    await expect(page.locator('.action-capture-banner')).toContainText(success ? 'caught!' : 'broke free!', { timeout: 7000 });
    expect(await page.evaluate(() => captureSounds.filter(sound => sound === 'captureShake').length)).toBe(3);
    const sounds = await page.evaluate(() => captureSounds);
    expect(sounds).toContain('captureThrow');
    expect(sounds).toContain('capturePull');
    expect(sounds).toContain(success ? 'catchSuccess' : 'catchFail');
    await expect.poll(() => page.evaluate(() => actionCombat), { timeout: 4000 }).toBeNull();
    expect(await page.evaluate(() => Game.collection.length)).toBe(initial + Number(success));
    if (success) {
      await page.reload();
      await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.some(p => p.speciesId === 'squirtle'));
    }
    expect(errors).toEqual([]);
  });
}

test('capture cancellation cannot award a Pokémon or play delayed sounds', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  const initial = await page.evaluate(() => {
    Game.combatMode = 'action'; startBattle('squirtle');
    Game.battle.enemy.currentHp = 1;
    window.captureSounds = [];
    const play = Game.audio.play.bind(Game.audio);
    Game.audio.play = sound => { captureSounds.push(sound); play(sound); };
    actionAttack('light');
    const a = actionCombat;
    stopActionCombat();
    window.cancelledCapture = a;
    Game.busy = false; Game.battle = null; showScreen('forest');
    return Game.collection.length;
  });
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => Game.collection.length)).toBe(initial);
  expect(await page.evaluate(() => cancelledCapture.captureTimers.size)).toBe(0);
  expect(await page.evaluate(() => captureSounds)).toEqual(['captureThrow']);
  await expect(page.locator('.action-capture-ball')).toHaveCount(0);
});

test('League victories and full Hard Mode teams do not capture an opponent', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  await page.evaluate(() => {
    Game.combatMode = 'action'; startLeagueBattle();
    Game.leagueBattle.enemy.currentHp = 1; actionAttack('light');
  });
  await expect(page.locator('.action-capture-ball')).toHaveCount(0);
  expect(await page.evaluate(() => Game.leagueWins)).toBe(1);
  // Use a fresh page so the League's pending transition cannot affect the test.
  await page.reload();
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  await page.evaluate(() => {
    Game.hardMode = true;
    while (Game.collection.length < HARD_MODE_RULES.maxTeamSize) {
      Game.collection.push({ ...Game.collection[0], id: `test-${Game.collection.length}` });
    }
    Game.combatMode = 'action'; startBattle('squirtle');
    Game.battle.enemy.currentHp = 1; actionAttack('light');
  });
  await expect(page.locator('#battle-msg')).toContainText('team is full');
  await expect(page.locator('.action-capture-ball')).toHaveCount(0);
});

async function startKeyboardEncounter(page) {
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  await page.evaluate(() => {
    Game.combatMode = 'action'; startBattle('squirtle');
    Game.battle.enemy.currentHp = Game.battle.enemy.maxHp = 10000;
    actionCombat.nextEnemy = performance.now() + 60000;
  });
}

test('Mac keyboard holds Left to block and Right dashes without key-repeat attacks', async ({ page }) => {
  await startKeyboardEncounter(page);
  await page.keyboard.down('ArrowLeft');
  await expect(page.locator('#battle-screen')).toHaveClass(/blocking/);
  const before = await page.evaluate(() => actionCombat.playerX);
  await page.keyboard.down('b');
  await page.keyboard.up('ArrowLeft');
  expect(await page.evaluate(() => actionCombat.block)).toBeTruthy();
  await page.keyboard.up('b');
  expect(await page.evaluate(() => actionCombat.block)).toBeFalsy();
  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('ArrowRight');
  await page.keyboard.up('ArrowRight');
  expect(await page.evaluate(() => actionCombat.playerX)).toBeGreaterThan(before);
  expect(await page.evaluate(() => Game.battle.attacksReceived)).toBe(1);
  await expect(page.locator('#battle-msg')).toContainText('medium');
});

test('Mac keyboard taps Space for light and charges heavy until Space is released', async ({ page }) => {
  await startKeyboardEncounter(page);
  await page.keyboard.press('Space');
  expect(await page.evaluate(() => actionCombat.energy)).toBe(28);
  await expect(page.locator('#battle-msg')).toContainText('light');
  await page.waitForTimeout(300);
  await page.keyboard.down('Space');
  await page.keyboard.down('Space'); // Browser-generated repeat must not restart charging.
  await page.waitForTimeout(650);
  expect(await page.evaluate(() => actionCombat.energy)).toBe(28);
  await expect(page.locator('#battle-screen')).toHaveClass(/charging/);
  await page.keyboard.up('Space');
  expect(await page.evaluate(() => actionCombat.energy)).toBe(70);
  await expect(page.locator('#battle-msg')).toContainText('heavy');
  await expect(page.locator('#battle-screen')).not.toHaveClass(/charging/);
});

test('Mac keyboard cancels interrupted charges and does not activate focused game buttons', async ({ page }) => {
  await startKeyboardEncounter(page);
  await page.keyboard.down('Space');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(600);
  await page.keyboard.up('Space');
  expect(await page.evaluate(() => actionCombat.energy)).toBe(0);
  await page.locator('#action-exit').focus();
  await page.keyboard.press('Space');
  expect(await page.evaluate(() => actionCombat.energy)).toBe(28);
  expect(await page.evaluate(() => Game.screen)).toBe('battle');
  expect(await page.evaluate(() => Game.busy)).toBeFalsy();
  await page.waitForTimeout(300);
  await page.keyboard.down('Space');
  await page.evaluate(() => document.querySelector('#attack-dialog').showModal());
  await page.waitForTimeout(600);
  await page.keyboard.up('Space');
  expect(await page.evaluate(() => actionCombat.energy)).toBe(28);
  await expect(page.locator('#battle-screen')).not.toHaveClass(/charging/);
});
