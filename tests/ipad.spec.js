import { test, expect } from '@playwright/test';

// iPad profiles exercise native touchscreen taps and captured pointer gestures.
test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length && typeof setupActionCombat === 'function');
  await page.evaluate(() => {
    Game.combatMode = 'action'; startBattle('squirtle');
    Game.battle.enemy.currentHp = Game.battle.enemy.maxHp = 10000;
    actionCombat.nextEnemy = performance.now() + 60000;
  });
  await expect(page.locator('#action-controls')).toBeVisible();
});

test('native touch taps attack, release block, and launch each special', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const box = await page.locator('#battle-arena').boundingBox();
  await page.touchscreen.tap(box.x + box.width * .7, box.y + box.height * .5);
  expect(await page.evaluate(() => actionCombat.energy)).toBe(22);
  await page.touchscreen.tap(box.x + box.width * .15, box.y + box.height * .5);
  expect(await page.evaluate(() => actionCombat.block)).toBeFalsy();
  expect(await page.evaluate(() => actionCombat.pointer)).toBeNull();
  for (const tier of [1, 2, 3]) {
    await page.evaluate(() => { actionCombat.ready = 0; actionCombat.energy = 300; renderActionCombat(); });
    await page.locator(`[data-special="${tier}"]`).tap();
    expect(await page.evaluate(() => actionCombat.energy)).toBe(300 - tier * 100);
  }
  expect(errors).toEqual([]);
});

test('captured gestures support heavy, dash, evade, and cancellation', async ({ page }) => {
  const box = await page.locator('#battle-arena').boundingBox();
  const x = box.x + box.width * .65, y = box.y + box.height * .55;
  await page.mouse.move(x, y); await page.mouse.down();
  await expect.poll(() => page.evaluate(() => actionCombat.energy)).toBe(34);
  await page.mouse.up();
  await page.evaluate(() => { actionCombat.ready = 0; });
  await page.mouse.move(x - 70, y); await page.mouse.down();
  await page.mouse.move(x, y); await page.mouse.up();
  expect(await page.evaluate(() => actionCombat.energy)).toBe(56);
  await page.evaluate(() => { actionCombat.ready = 0; });
  await page.mouse.move(x, y); await page.mouse.down();
  await page.mouse.move(x - 70, y); await page.mouse.up();
  expect(await page.evaluate(() => actionCombat.evade > performance.now())).toBeTruthy();
  await page.mouse.move(box.x + 30, y); await page.mouse.down();
  expect(await page.evaluate(() => actionCombat.block)).toBeTruthy();
  await page.evaluate(() => {
    document.querySelector('#battle-arena').dispatchEvent(new PointerEvent('pointercancel', { pointerId: actionCombat.pointer.id }));
  });
  await page.mouse.up();
  expect(await page.evaluate(() => actionCombat.block)).toBeFalsy();
  expect(await page.evaluate(() => actionCombat.pointer)).toBeNull();
});

test('portrait, landscape, and split view keep combat controls reachable', async ({ page }, testInfo) => {
  for (const viewport of [{ width: 820, height: 1180 }, { width: 1180, height: 820 }, { width: 507, height: 744 }]) {
    await page.setViewportSize(viewport);
    await page.waitForTimeout(350);
    for (const selector of ['#battle-arena', '#action-exit', '#action-catch', '[data-special="1"]', '[data-special="2"]', '[data-special="3"]']) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).toBeTruthy();
      expect(box.x, selector).toBeGreaterThanOrEqual(0);
      expect(box.y, selector).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, selector).toBeLessThanOrEqual(viewport.width + 1);
      expect(box.y + box.height, selector).toBeLessThanOrEqual(viewport.height + 1);
      if (selector !== '#battle-arena') expect(box.height, selector).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.screenshot({ path: testInfo.outputPath(`ipad-${viewport.width}x${viewport.height}.png`) });
  }
});

test('backgrounding cancels a held attack and releases blocking', async ({ page }) => {
  const box = await page.locator('#battle-arena').boundingBox();
  await page.mouse.move(box.x + box.width * .7, box.y + box.height * .5);
  await page.mouse.down();
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')));
  await page.waitForTimeout(650);
  await page.mouse.up();
  expect(await page.evaluate(() => actionCombat.energy)).toBe(0);
  expect(await page.evaluate(() => actionCombat.pointer)).toBeNull();
});
