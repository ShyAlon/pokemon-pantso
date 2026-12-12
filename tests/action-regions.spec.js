import { test, expect } from '@playwright/test';

async function ready(page) {
  await page.goto('/');
  await expect(page.locator('.iso-tile').first()).toBeVisible();
}

test('each region loads its own action backdrop, including on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ready(page);
  const scenes = await page.evaluate(async () => {
    const result = [];
    for (const region of REGIONS) {
      stopActionCombat(); Game.battle = null; Game.busy = false;
      Game.region = region.name; Game.combatMode = 'action';
      startBattle('squirtle');
      cancelAnimationFrame(actionCombat.frame);
      const arena = document.querySelector('#battle-arena');
      const background = getComputedStyle(arena).backgroundImage;
      const image = new Image();
      image.src = background.match(/url\("?([^"\)]+)/)[1];
      await image.decode();
      result.push({ region: arena.dataset.region, background, width: image.naturalWidth,
        fits: arena.getBoundingClientRect().right <= innerWidth });
    }
    return result;
  });
  expect(scenes).toHaveLength(9);
  expect(new Set(scenes.map(scene => scene.background)).size).toBe(9);
  for (const scene of scenes) {
    expect(scene.background).toContain(`${scene.region.toLowerCase()}.svg`);
    expect(scene.width).toBeGreaterThan(0);
    expect(scene.fits).toBe(true);
  }
});

test('opponent block chance and attack recovery apply to incoming hits', async ({ page }) => {
  await ready(page);
  await page.clock.install();
  await page.clock.pauseAt(new Date());
  const result = await page.evaluate(() => {
    Game.combatMode = 'action'; startBattle('squirtle');
    const a = actionCombat;
    cancelAnimationFrame(a.frame);
    a.battle.enemy.currentHp = a.battle.enemy.maxHp = 100000;
    a.nextEnemy = Infinity;
    const originalRandom = Math.random;
    const hit = (random, kind = 'light') => {
      Math.random = () => random;
      a.ready = 0; a.enemyStunUntil = 0;
      const before = a.battle.enemy.currentHp;
      actionAttack(kind);
      return { blocked: a.enemyBlocking, damage: before - a.battle.enemy.currentHp };
    };
    try {
      const defaults = [Game.opponentBlockChance, Game.opponentBlockCooldown];
      const below = hit(.499);
      const above = hit(.5);
      Game.opponentBlockChance = 0;
      const never = hit(0);
      Game.opponentBlockChance = 100;
      const always = hit(.999);
      const heavy = hit(.1, 'heavy');
      // Force the opponent's attack to land now, then try to block immediately.
      a.warning = true; a.nextEnemy = 0; a.enemyStunUntil = 0;
      actionTick();
      const lastAttack = a.enemyLastAttack;
      const recovery = hit(0);
      return { defaults, below, above, never, always, heavy, recovery,
        recorded: lastAttack === performance.now() };
    } finally { Math.random = originalRandom; }
  });
  expect(result.defaults).toEqual([50, 1]);
  expect(result.below.blocked).toBe(true);
  expect(result.above.blocked).toBe(false);
  expect(result.below.damage).toBeLessThan(result.above.damage);
  expect(result.never.blocked).toBe(false);
  expect(result.always.blocked).toBe(true);
  expect(result.heavy.blocked).toBe(true);
  expect(result.recorded).toBe(true);
  expect(result.recovery.blocked).toBe(false);
  await page.clock.runFor(999);
  expect(await page.evaluate(() => {
    actionCombat.ready = 0; actionCombat.enemyStunUntil = 0; actionAttack('light');
    return actionCombat.enemyBlocking;
  })).toBe(false);
  await page.clock.runFor(1);
  expect(await page.evaluate(() => {
    actionCombat.ready = 0; actionCombat.enemyStunUntil = 0; actionAttack('light');
    return actionCombat.enemyBlocking;
  })).toBe(true);
});

test('battle settings save, reload, and reject values outside their ranges', async ({ page }) => {
  await ready(page);
  await page.locator('#menu-btn').click();
  await page.locator('.combat-settings summary').click();
  await page.locator('#opponent-block-chance').fill('75');
  await page.locator('#opponent-block-cooldown').fill('2.5');
  await page.getByRole('button', { name: 'Save battle settings' }).click();
  await expect(page.locator('#combat-settings-status')).toHaveText('Battle settings saved.');
  await page.reload();
  await expect(page.locator('.iso-tile').first()).toBeVisible();
  await expect(page.locator('#opponent-block-chance')).toHaveValue('75');
  await expect(page.locator('#opponent-block-cooldown')).toHaveValue('2.5');
  await page.locator('#menu-btn').click();
  await page.locator('.combat-settings summary').click();
  await page.locator('#opponent-block-chance').fill('101');
  await page.getByRole('button', { name: 'Save battle settings' }).click();
  expect(await page.evaluate(() => Game.opponentBlockChance)).toBe(75);
});

test('light and dash deal 20% and 30% of unchanged heavy damage on both sides', async ({ page }) => {
  await ready(page);
  const damage = await page.evaluate(() => {
    Game.combatMode = 'action'; Game.opponentBlockChance = 0;
    startBattle('eevee'); cancelAnimationFrame(actionCombat.frame);
    const a = actionCombat;
    const originalStats = Game.getEffectiveStats;
    Game.getEffectiveStats = function (pokemon) { return { ...originalStats.call(this, pokemon), damage: 100 }; };
    const hit = (kind, tier = 0) => {
      a.ready = 0; a.energy = 300;
      a.battle.enemy.currentHp = a.battle.enemy.maxHp = 100000;
      actionAttack(kind, tier);
      return 100000 - a.battle.enemy.currentHp;
    };
    const enemyHit = heavy => {
      const pokemon = Game.getActivePokemon();
      pokemon.currentHp = 10000;
      a.battle.enemy.damage = 100;
      a.playerX = .4; a.enemyX = a.playerX + actionBodyGap() + .01;
      a.enemyStunUntil = 0; a.warning = true; a.nextEnemy = 0;
      a.enemyHeavy = heavy; a.enemySpecial = 0; a.block = false; a.evade = 0;
      actionTick();
      return 10000 - pokemon.currentHp;
    };
    try {
      return { light: hit('light'), dash: hit('medium'), heavy: hit('heavy'),
        special: hit('special', 1), enemyLight: enemyHit(false), enemyHeavy: enemyHit(true) };
    } finally { Game.getEffectiveStats = originalStats; }
  });
  expect(damage).toEqual({ light: 32, dash: 48, heavy: 160, special: 240, enemyLight: 30, enemyHeavy: 150 });
});

test('four light hits charge the first special and energy remains capped at three bars', async ({ page }) => {
  await ready(page);
  const energy = await page.evaluate(() => {
    Game.combatMode = 'action'; Game.opponentBlockChance = 0;
    startBattle('eevee'); cancelAnimationFrame(actionCombat.frame);
    const a = actionCombat;
    a.battle.enemy.currentHp = a.battle.enemy.maxHp = 100000;
    for (let i = 0; i < 4; i++) { a.ready = 0; actionAttack('light'); }
    const firstSpecial = a.energy;
    a.ready = 0; actionAttack('special', 1);
    const afterSpecial = a.energy;
    for (let i = 0; i < 12; i++) { a.ready = 0; actionAttack('light'); }
    return { firstSpecial, afterSpecial, capped: a.energy };
  });
  expect(energy).toEqual({ firstSpecial: 112, afterSpecial: 12, capped: 300 });
});
