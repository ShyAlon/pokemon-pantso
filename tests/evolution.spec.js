import { test, expect } from '@playwright/test';

const families = [
  { root: 'oddish', name: 'Oddish', stages: ['Gloom'], branch: 'Gloom', paths: [
    { name: 'Vileplume', id: 'vileplume', stone: 'leaf', types: ['Grass', 'Poison'] },
    { name: 'Bellossom', id: 'bellossom', stone: 'sun', types: ['Grass'] },
  ] },
  { root: 'poliwag', name: 'Poliwag', stages: ['Poliwhirl'], branch: 'Poliwhirl', paths: [
    { name: 'Poliwrath', id: 'poliwrath', stone: 'water', types: ['Water', 'Fighting'] },
    { name: 'Politoed', id: 'politoed', types: ['Water'] },
  ] },
  { root: 'tyrogue', name: 'Tyrogue', stages: [], branch: 'Tyrogue', paths: [
    { name: 'Hitmonlee', id: 'hitmonlee', types: ['Fighting'] },
    { name: 'Hitmonchan', id: 'hitmonchan', types: ['Fighting'] },
    { name: 'Hitmontop', id: 'hitmontop', types: ['Fighting'] },
  ] },
  { root: 'ralts', name: 'Ralts', stages: ['Kirlia'], branch: 'Kirlia', paths: [
    { name: 'Gardevoir', id: 'gardevoir', types: ['Psychic', 'Fairy'] },
    { name: 'Gallade', id: 'gallade', stone: 'dawn', types: ['Psychic', 'Fighting'] },
  ] },
  { root: 'snorunt', name: 'Snorunt', stages: [], branch: 'Snorunt', paths: [
    { name: 'Glalie', id: 'glalie', types: ['Ice'] },
    { name: 'Froslass', id: 'froslass', stone: 'dawn', types: ['Ice', 'Ghost'] },
  ] },
  { root: 'applin', name: 'Applin', stages: [], branch: 'Applin', paths: [
    { name: 'Flapple', id: 'flapple', types: ['Grass', 'Dragon'] },
    { name: 'Appletun', id: 'appletun', types: ['Grass', 'Dragon'] },
    { name: 'Dipplin', id: 'hydrapple', next: 'Hydrapple', types: ['Grass', 'Dragon'] },
  ] },
];

for (const family of families) {
  test(`${family.name} can follow every branch from a caught starter and persist its final forms`, async ({ page }) => {
    await page.goto('/');
    await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
    await page.locator('#team-access-btn').click();
    for (const path of family.paths) {
      await page.evaluate(({ family, path }) => {
        addPokemonToCollection({ speciesId: family.root, name: family.name });
        Game.stones = { thunder: 2, ...(path.stone ? { [path.stone]: 1 } : {}) };
        renderTeamGrid();
      }, { family, path });
      for (const stage of family.stages) {
        await page.getByRole('button', { name: `Evolve into ${stage}`, exact: true }).click();
        await expect.poll(() => page.evaluate(() => Game.busy)).toBe(false);
      }
      await page.getByRole('button', { name: `Evolve ${family.branch}`, exact: true }).click();
      const dialog = page.getByRole('dialog', { name: `Evolve ${family.branch}`, exact: true });
      await expect(dialog.locator('.evolve-btn')).toHaveCount(family.paths.length);
      await dialog.getByRole('button', { name: `Evolve into ${path.name}`, exact: true }).click();
      await expect.poll(() => page.evaluate(() => Game.busy)).toBe(false);
      if (path.next) {
        await page.getByRole('button', { name: `Evolve into ${path.next}`, exact: true }).click();
        await expect.poll(() => page.evaluate(() => Game.busy)).toBe(false);
      }
      const result = await page.evaluate(id => {
        const pokemon = Game.collection.find(p => p.speciesId === id);
        return { base: pokemon.baseSpeciesId, hp: pokemon.currentHp,
          types: getSpecies(id).types, stones: Game.stones,
          final: !EVOLUTION_MAP[id] };
      }, path.id);
      expect(result).toMatchObject({ base: family.root, types: path.types, final: true,
        stones: { thunder: 2, ...(path.stone ? { [path.stone]: 0 } : {}) } });
      expect(result.hp).toBeGreaterThan(0);
    }
    await page.reload();
    await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
    expect(await page.evaluate(root => Game.collection.filter(p => p.baseSpeciesId === root)
      .map(p => p.speciesId).sort(), family.root)).toEqual(family.paths.map(p => p.id).sort());
  });
}

test('new starters are encounterable in their regional field guides and stone branches require their items', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof Game !== 'undefined' && Game.db && Game.collection.length);
  for (const [region, names] of [
    ['Kanto', ['Oddish', 'Poliwag']], ['Johto', ['Tyrogue']],
    ['Hoenn', ['Ralts']], ['Sinnoh', ['Snorunt']], ['Galar', ['Applin']],
  ]) {
    await page.evaluate(region => { Game.region = region; showRegionGuide(); }, region);
    for (const name of names) await expect(page.locator('#region-pokemon')).toContainText(name);
    await page.getByRole('button', { name: 'Close region guide' }).click();
  }
  const roster = await page.evaluate(() => ({
    uncovered: SPECIES.filter(s => !REGIONS.some(r => r.pokemon.split(' ').includes(s.id))).map(s => s.id),
    duplicateIds: ALL_SPECIES.map(s => s.id).filter((id, i, ids) => ids.indexOf(id) !== i),
  }));
  expect(roster).toEqual({ uncovered: [], duplicateIds: [] });
  await page.evaluate(() => {
    addPokemonToCollection({ speciesId: 'snorunt', name: 'Snorunt' });
    Game.stones = {};
    openTeamOverlay('forest');
  });
  await page.getByRole('button', { name: 'Evolve Snorunt', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Evolve Snorunt', exact: true });
  await expect(dialog.getByRole('button', { name: 'Evolve into Froslass', exact: true })).toBeDisabled();
  await expect(dialog).toContainText('Needs a Dawn Stone');
  await expect(dialog.getByRole('button', { name: 'Evolve into Glalie', exact: true })).toBeEnabled();
});
