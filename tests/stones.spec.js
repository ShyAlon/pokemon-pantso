import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

// Independently listed routes audited against the stone-evolution reference.
// Covers ordinary forms through Paldea, not regional forms or other held items.
const families = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/stone-families.json'), 'utf8'));

for (const family of families) {
  const finalId = family.steps.at(-1).toId;
  test(`${family.name} follows its full stone route to ${finalId} and saves it`, async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
    const pokemonId = await page.evaluate(family => {
      addPokemonToCollection({ speciesId: family.root, name: family.name });
      Game.stones = {};
      openTeamOverlay('forest');
      return Game.collection.at(-1).id;
    }, family);
    const card = page.locator(`.team-card[data-pokemon-id="${pokemonId}"]`);
    for (const step of family.steps) {
      const target = await page.evaluate(step => ({
        name: getSpecies(step.toId).name,
        branches: Object.keys(EVOLUTION_MAP[step.fromId]).length,
        stoneName: STONES[step.stone]?.name,
      }), step);
      await expect(card.locator('.mini-name')).toHaveText(await page.evaluate(id => getSpecies(id).name, step.fromId));
      let scope = card;
      if (target.branches > 1) {
        await expect(card.locator('.branch-evolution-icon')).toBeVisible();
        await card.locator('.branching-evolution').click();
        scope = page.locator('#evolution-dialog');
      }
      if (step.stone !== 'none') {
        await expect(scope.getByRole('button', { name: `Evolve into ${target.name}`, exact: true })).toBeDisabled();
        await expect(scope).toContainText(`Needs a ${target.stoneName}`);
        await page.evaluate(async ({ pokemonId, step }) => {
          // Direct calls must not bypass the missing-item restriction.
          await evolvePokemon(pokemonId, step.stone);
        }, { pokemonId, step });
        expect(await page.evaluate(id => Game.collection.find(p => p.id === id).speciesId, pokemonId)).toBe(step.fromId);
        await page.evaluate(stone => {
          document.querySelector('#evolution-dialog').close();
          Game.stones[stone] = 1;
          renderTeamGrid();
        }, step.stone);
        if (target.branches > 1) await card.locator('.branching-evolution').click();
      }
      await scope.getByRole('button', { name: `Evolve into ${target.name}`, exact: true }).click();
      // Cards rerender only after the IndexedDB transaction completes.
      await expect(card.locator('.mini-name')).toHaveText(target.name);
      if (step.stone !== 'none') expect(await page.evaluate(stone => Game.stones[stone], step.stone)).toBe(0);
    }
    await expect(card.locator('.evolve-btn')).toHaveCount(0);
    await page.reload();
    await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
    expect(await page.evaluate(id => {
      const pokemon = Game.collection.find(p => p.id === id);
      return { speciesId: pokemon.speciesId, baseSpeciesId: pokemon.baseSpeciesId };
    }, pokemonId)).toEqual({ speciesId: finalId, baseSpeciesId: family.root });
  });
}

test('stone coverage is complete, reachable, acyclic, and documented in the manual', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  const data = await page.evaluate(families => {
    const ids = new Set(ALL_SPECIES.map(s => s.id));
    const expected = families.flatMap(f => f.steps.filter(s => s.stone !== 'none')
      .map(s => `${s.fromId}:${s.stone}:${s.toId}`)).sort();
    const actual = Object.entries(EVOLUTION_MAP).flatMap(([from, choices]) =>
      Object.entries(choices).filter(([stone]) => STONES[stone])
        .map(([stone, to]) => `${from}:${stone}:${to}`)).sort();
    function hasCycle(id, path = []) {
      return path.includes(id) || Object.values(EVOLUTION_MAP[id] || {}).some(to => hasCycle(to, [...path, id]));
    }
    return {
      expected, actual,
      standard: Object.entries(STONES).filter(([, s]) => !s.special).map(([id]) => id).sort(),
      special: Object.entries(STONES).filter(([, s]) => s.special).map(([id]) => id),
      unreachable: families.filter(f => !f.regions.every(region =>
        REGIONS.find(r => r.name === region)?.pokemon.split(' ').includes(f.root))).map(f => f.root),
      missing: Object.entries(EVOLUTION_MAP).flatMap(([from, choices]) => [from, ...Object.values(choices)]).filter(id => !ids.has(id)),
      cycle: Object.keys(EVOLUTION_MAP).some(id => hasCycle(id)),
      duplicateIds: ALL_SPECIES.length !== ids.size,
      unusedStones: Object.keys(STONES).filter(stone => !Object.values(EVOLUTION_MAP).some(choices => choices[stone])),
    };
  }, families);
  expect(data.actual).toEqual(data.expected);
  expect(data.standard).toEqual(['dawn', 'dusk', 'fire', 'ice', 'leaf', 'moon', 'shiny', 'sun', 'thunder', 'water']);
  expect(data.special).toEqual(['oval']);
  expect(data).toMatchObject({ unreachable: [], missing: [], cycle: false, duplicateIds: false, unusedStones: [] });
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: /Manual/ }).click();
  await page.getByRole('tab', { name: 'Stones', exact: true }).click();
  await expect(page.locator('#manual-stone-evolutions details')).toHaveCount(11);
  await page.locator('#manual-stone-evolutions summary').filter({ hasText: 'Dusk Stone' }).click();
  for (const text of ['Murkrow → Honchkrow', 'Misdreavus → Mismagius', 'Lampent → Chandelure', 'Doublade → Aegislash']) {
    await expect(page.locator('#manual-stone-evolutions')).toContainText(text);
  }
});
