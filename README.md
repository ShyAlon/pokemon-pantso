# Pokémon Bantso

A Pokémon-themed progressive web app (PWA) designed for young children — optimized for iPad, works completely offline, and relies heavily on visual iconography with minimal text.

**Version:** 2.1.0

---

## How to Run

Serve the project root with any HTTP server and open on iPad (or any modern browser):

```bash
cd /path/to/pokemon
python3 -m http.server 8080
```

Then open `http://localhost:8080` in Safari. For the full PWA experience, tap **Share → Add to Home Screen** to install as a standalone app that runs without browser chrome.

The service worker (v2) caches all game files on first load, so the game works completely offline after that.

---

## Project Structure

```
pokemon/
├── index.html              ← Thin shell (~200 lines) — HTML layout + script tags
├── manifest.json           ← PWA manifest (name, icons, display mode)
├── sw.js                   ← Service worker (cache-first offline strategy, v2)
├── icon.svg                ← Pokéball app icon
├── package.json            ← Playwright test dependency
├── playwright.config.js    ← Playwright configuration
├── README.md               ← This file
├── css/
│   └── game.css            ← All styles (~920 lines) — screens, animations, layout
├── js/
│   ├── app.js              ← Entry point, version banner, init sequence
│   ├── state.js            ← Central Game state object
│   ├── db.js               ← IndexedDB wrapper (open, get, put, clear)
│   ├── persist.js          ← Save/load game, heal Pokémon, clear all data
│   ├── audio.js            ← Web Audio API: SFX + procedural theme music
│   ├── species.js          ← 191 species/forms: stats, types, lore, type effectiveness
│   ├── ui.js               ← DOM helpers ($, $$), showScreen, progress bar
│   ├── effects.js          ← Animations: confetti, shake, flash, catch sequence
│   ├── battle.js           ← Forest battle system + attack narration + flee
│   ├── league.js           ← League arena: infinite scaling battles
│   ├── forest.js           ← Isometric grid exploration, pathfinding, hints
│   ├── team.js             ← Team selection overlay
│   ├── lore.js             ← Pokémon lore modal (info popup)
│   ├── menu.js             ← ☰ Menu: restart, new game, confirmation
│   └── events.js           ← All event listener setup
└── tests/
    └── game.spec.js        ← Playwright E2E test suite (20 tests)
```

### Load Order

`index.html` loads JS files in dependency order:

```
db.js → audio.js → species.js → state.js → persist.js → ui.js →
effects.js → battle.js → league.js → forest.js → team.js →
lore.js → menu.js → events.js → app.js
```

---

## Core Game Loop

```
[Forest Exploration] → [Turn-Based Battle] → [Catch / Defeat / Flee] → [Level Up] → … → [League Unlocked]
                                                                                              ↓
                                                                                       [Infinite Arena]
```

### 1. Forest Exploration (Isometric View)

- **11×11 isometric diamond-tile grid** with procedurally generated terrain: grass, bushes, and trees
- The player controls a **child character** (blue cap, red shirt, backpack) by tapping any tile
- The character walks there via **BFS shortest-path** — each step takes ~350ms
- Every step has a **10% encounter chance** with a wild Pokémon
- After reaching level 10, exploration ends and the League unlocks

#### Pokémon Hints
- 2–4 tiles glow with a **pulsing golden aura** and floating emojis
- Each hint is pre-assigned a specific Pokémon species — the emojis reflect its **elemental types** (e.g., 🔥 for Fire, 💧 for Water, ⚡ for Electric)
- Stepping onto a hint tile has a **95% encounter chance** with that exact species
- Hints refresh every 12 seconds

#### Ambush
When a **random encounter** triggers (not from a hint tile):
- The battle screen flashes **red** instead of white
- The message reads **"⚠️ Ambush! Charmander!"**
- The **enemy attacks first**, skipping the player's opening turn
- After the ambush strike, normal turn order resumes

---

### 2. Turn-Based Battle

#### Layout
- Split screen: player's Pokémon on the left, wild Pokémon on the right
- Colored health bars (green → yellow → red)
- **Type badges** (colored pills like `FIR`, `WAT`, `ELE`) below each name
- **Matchup indicators** showing type advantage/disadvantage before attacking
- Four action buttons at the bottom: **ATTACK**, **CATCH**, **SWAP**, **RUN**

#### Actions

| Action | Button | Effect |
|--------|--------|--------|
| **ATTACK** | Red ⚔️ | Deals damage with type effectiveness applied |
| **CATCH** | Blue 🔵 | Attempts to catch the wild Pokémon |
| **SWAP** | Yellow 🔄 | Opens team overlay to switch active Pokémon |
| **RUN** | Grey 🏃 | Attempt to flee (see below) |

#### Battle Flow
1. **Player turn**: choose an action (or enemy attacks first during an Ambush)
2. **Animation plays**: damage/catch logic runs, sprites shake, health bars update
3. **Enemy turn**: enemy attacks after a 1.2s delay
4. Repeat until win, catch, flee, or loss

#### Level Scaling
- Wild enemy **level matches the player's current level**
- Enemy **max HP = 70%** of the player's active Pokémon HP
- Enemy **damage = 15%** of the player's max HP
- The player should win roughly 90% of fights

---

### 3. Type Effectiveness

All Pokémon have canonical types (1–2 each). Attacks apply the full **18-type effectiveness chart**:

| Multiplier | Meaning | Example |
|-----------|---------|---------|
| **2×** | Super effective | Water → Fire |
| **1×** | Neutral | Normal → Normal |
| **0.5×** | Not very effective | Fire → Water |
| **0×** | No effect | Normal → Ghost |

Press **Attack** to choose a named move. Dual-type Pokémon get one move per type. Single-type Pokémon also get Tackle, or Rock Smash if their type is Normal. The picker shows 👍 for favorable attacks and 👎 for unfavorable attacks. Dual-type defenders multiply both matchups against the selected move's type.

> *"Squirtle used Water Gun! — 50 HP — Super effective!"*

> *"Pikachu used Thunder Shock! — 6 HP — Not very effective…"*

#### Matchup Indicators
Before attacking, each side shows a persistent matchup label under the type badges:
- **⚔️ Advantage!** (green) — that Pokémon's attacks are super effective
- **🛡️ Resist…** (red) — the opponent's types resist those attacks

This lets young players see at a glance whether they have the upper hand.

#### Attack Narration
20 randomized templates with the Pokémon's name and action, e.g.:
- *"Charmander slashes through! — 28 HP"*
- *"Whoa! Pikachu smashes! — 30 HP — Super effective!"*
- *"Bulbasaur lands a critical hit! — 22 HP"*

---

### 4. Catching Pokémon

Catch probability formula:

```
Catch_Chance = 0.30 + (1.0 − Enemy_Current_HP / Enemy_Max_HP) × 0.50
```

| Enemy Health | Catch Chance |
|-------------|-------------|
| Full HP | 30% |
| Half HP | 55% |
| Near 0 HP | 80% |

On success: **Pokéball shakes 3 times**, confetti burst, Pokémon added to collection.
On failure: **Pokéball shakes twice**, cracks open, red **✕** appears.

---

### 5. Fleeing (RUN)

The **🏃 RUN** button appears in all battles:

- **50%** chance to escape — returns to forest/arena with *"Got away safely!"*
- **50%** chance to fail:
  - Enemy gets a free attack
  - **25%** chance of **losing a random Pokémon** from your collection
  - **Pikachu is always safe** — never selected as the loss victim
  - Lost Pokémon are permanently removed; the active Pokémon auto-switches if needed

> *"Failed! Lost Charmander! Enemy attacks!"*

---

### 6. Leveling & Progression

```
Player_Level = ⌊ Unique_Pokémon_Caught / 2 ⌋ + 1
```

- Every **2 new unique species** caught → level up
- Pokémon stats scale with player level:
  - `maxHp = baseHp + (level − 1) × 15`
  - `damage = baseDmg + (level − 1) × 2`
- **Max level: 10** (requires 18 unique species caught)
- Progress bar at the top shows: *"X / 18 Catch to Unlock!"*

At level 10:
1. **League Unlocked** celebration screen — trophy, confetti, fanfare — with buttons to enter the arena, return to the forest, or restart
2. After 3 seconds (or a tap), transitions to the **League Arena**

---

### 7. League Arena (Infinite Mode)

After unlocking the League, an infinite arena mode becomes available:

- **🏟️ LEAGUE** button appears on the forest screen
- Arena has a **soccer field theme** — green pitch with white boundary lines, center circle, goals at each end, and crowd stands
- Arena battles use the same combat system but with **no CATCH option**
- Opponents are "Champion" versions of random Pokémon
- **Opponents scale infinitely** with league wins:

```
scale = 1 + leagueWins × 0.08
enemyMaxHp = playerMaxHp × 0.70 × scale
enemyDamage = playerMaxHp × (0.15 + leagueWins × 0.015)
```

- Win counter displayed on the field
- Unique **arena victory fanfare** on each win
- **RUN** still available in arena battles

---

### 8. Team Collection

- Accessible from the forest (🎒 button) or during battle (SWAP)
- Grid of Pokémon cards showing sprite, name, **type badges**, HP bar
- Tap a card to set it as the active Pokémon
- **ℹ️ info button** on each card (and on battle sprites) opens a lore modal with a short, kid-friendly description

---

### 9. Menu & Data Management

The **☰ menu button** in the progress bar offers:

| Option | Effect |
|--------|--------|
| **🔄 Restart** | Resets to level 1, keeps only starter Pikachu |
| **🗑️ New Game** | Wipes everything — fresh start |
| **✕ Close** | Dismisses the menu |

Both destructive actions show a confirmation dialog before executing.

---

## Audio

All audio is generated procedurally — **no audio files needed**.

### Sound Effects (Web Audio API)
- Encounter chime (rising sawtooth)
- Attack impact (noise burst + low tone)
- Victory fanfare (ascending C–E–G–C)
- Catch success / failure beeps
- UI click, level-up chime, arena win fanfare

### Procedural Theme Music
Two looping melodies generated from note sequences:

| Theme | Context | Tempo | Voices |
|-------|---------|-------|--------|
| **Forest** | Exploration + Arena | 110 BPM | Triangle melody + sine bass (C major pentatonic) |
| **Battle** | Combat | 155 BPM | Square melody + sawtooth bass (A minor) |

Music switches automatically when entering/exiting battle via `showScreen()`.

---

## Persistence

Game state is saved to **IndexedDB** (via a thin native wrapper in `db.js`):

| Store | Contents |
|-------|----------|
| `playerState` | Level, caught count/species, active Pokémon, league unlocked flag |
| `collection` | All owned Pokémon (species, current HP) |
| `leagueState` | League win streak |

- State is saved after every battle, catch, swap, restart, and level-up
- Force-closing and reopening restores the exact game state
- On load, `caughtSpecies` is **rebuilt from the actual collection data** to prevent stale-state bugs

---

## Visual Effects

| Effect | Trigger |
|--------|---------|
| White flash | Encounter start (hint) |
| **Red flash** | Ambush encounter |
| Sprite shake (300ms) | Attack hit |
| Slash overlay (💥) | Attack hit |
| Confetti burst (50 pieces) | Victory / catch success |
| Green checkmark (✅) | Victory |
| Red crossmark (❌) | Failed catch / flee |
| Pokéball wobble (2–3 shakes) | Catch attempt |
| Level-up glow (golden) | Level up |
| Healing sparkles (✨💚) | After battle / level up |
| Screen fade transition | All screen changes |
| Battle entrance slide | Pokémon enter from sides |
| Hint pulse (gold glow) | Isometric hint tiles |
| Floating type emojis | Hint tiles |
| Walking bounce | Character movement |

---

## Original Pokémon Species (launch roster)

| # | Name | Types | Pokédex | Base HP | Base DMG |
|---|------|-------|---------|---------|----------|
| 1 | Pikachu | Electric | 25 | 100 | 25 |
| 2 | Charmander | Fire | 4 | 95 | 26 |
| 3 | Bulbasaur | Grass / Poison | 1 | 105 | 23 |
| 4 | Squirtle | Water | 7 | 100 | 24 |
| 5 | Jigglypuff | Normal / Fairy | 39 | 115 | 20 |
| 6 | Meowth | Normal | 52 | 90 | 22 |
| 7 | Psyduck | Water | 54 | 95 | 23 |
| 8 | Growlithe | Fire | 58 | 100 | 25 |
| 9 | Abra | Psychic | 63 | 85 | 28 |
| 10 | Machop | Fighting | 66 | 110 | 24 |
| 11 | Geodude | Rock / Ground | 74 | 105 | 22 |
| 12 | Ponyta | Fire | 77 | 95 | 26 |
| 13 | Slowpoke | Water / Psychic | 79 | 120 | 20 |
| 14 | Magnemite | Electric / Steel | 81 | 90 | 26 |
| 15 | Doduo | Normal / Flying | 84 | 95 | 24 |
| 16 | Seel | Water | 86 | 105 | 22 |
| 17 | Grimer | Poison | 88 | 110 | 23 |
| 18 | Gastly | Ghost / Poison | 92 | 85 | 27 |
| 19 | Onix | Rock / Ground | 95 | 115 | 21 |
| 20 | Eevee | Normal | 133 | 100 | 25 |

Sprites are loaded from [PokeAPI's official sprite repository](https://github.com/PokeAPI/sprites) with emoji fallbacks if images fail to load.

---

## Console Logging

Every significant action logs to the browser console with a `[Bantso:module]` prefix for debugging:

```
[Bantso:app]    — Initialization, version banner
[Bantso:db]     — IndexedDB operations
[Bantso:audio]  — AudioContext, music start/stop
[Bantso:species]— Species loaded count
[Bantso:state]  — State initialization
[Bantso:persist]— Save/load game data
[Bantso:ui]     — Screen changes, progress bar updates
[Bantso:battle] — Damage, catch attempts, type effectiveness, flee
[Bantso:league] — League battles, win tracking
[Bantso:forest] — Tile clicks, pathfinding, hint spawns, ambush
[Bantso:team]   — Team overlay open/close, Pokémon selection
[Bantso:lore]   — Lore modal
[Bantso:menu]   — Restart, new game, confirmations
[Bantso:events] — Button clicks, event registration
[Bantso:SW]     — Service worker lifecycle
```

---

## Testing

Automated end-to-end tests are written with **Playwright**. The test suite validates all game systems and detects console errors and exceptions.

### Setup (first time)

```bash
cd /path/to/pokemon
npm install
npx playwright install chromium
```

### Running Tests

```bash
npm test               # run all 20 tests (headless)
npm run test:headed    # run with visible browser window
npm run test:debug     # step through tests one at a time
```

The Playwright config automatically starts `python3 -m http.server 8080` before running tests and shuts it down afterward. IndexedDB is cleared between tests for clean state.

### Viewing Results

- **Terminal output**: pass/fail list with timing for each test
- **HTML report**: after a run, open `playwright-report/index.html` in a browser for a rich visual report with screenshots of failures
- **Trace viewer**: on test retries, run `npx playwright show-trace test-results/.../trace.zip` for a timeline of every action

### Test Coverage

| # | Test | What It Validates |
|---|------|-------------------|
| 1 | Page load | Forest grid renders, child character visible, no errors |
| 2 | Version banner | `v2.1.0` and `INIT COMPLETE` logged to console |
| 3 | Species loaded | 67 regular and 14 legendary wild species initialized |
| 4 | Tile click | Child character moves on grid click |
| 5 | Team overlay | Opens from forest, shows cards with type badges, closes |
| 6 | Lore modal | Opens from team card info button, shows lore text |
| 7 | Menu dropdown | Opens, shows Restart/New Game, closes |
| 8 | Confirmation | Restart shows Yes/No dialog, cancels correctly |
| 9 | Progress bar | Shows correct initial values |
| 10 | Forest hints | Hint tiles with floating emojis appear |
| 11 | Battle screen | All 4 action buttons visible, type badges, sprites |
| 12 | No audio errors | Zero `AudioParam` or `non-finite` errors |
| 13 | Service worker | Registers successfully |
| 14 | League arena | Soccer field, win counter, FIGHT button render |
| 15 | League battle | FIGHT triggers battle with "Champion" enemy, CATCH hidden |
| 16 | Flee button | RUN button present during battle |
| 17 | Matchup indicators | ⚔️/🛡️ labels render for both sides |
| 18 | Music system | Music starts on screen change, no errors |
| 19 | Persistence | Catching Charmander persists across page reload |
| 20 | Stress test | Multiple tile clicks + menu + team overlay with zero errors |

---

## PWA & Offline Support

- **manifest.json**: `"display": "standalone"` — runs fullscreen on iOS Home Screen
- **service worker (v2)**: caches all HTML, CSS, JS, and the icon on install; serves from cache first, falls back to network, then to the root page
- **apple-mobile-web-app-capable**: enabled — no Safari chrome when installed
- **IndexedDB**: all game state persists locally — no server required
- **Web Audio API**: all sounds generated client-side — no audio files to download

---

## Design Principles

- **No text walls**: every UI message is ≤ 3 words; heavy reliance on emoji, color, and animation
- **Large touch targets**: all buttons ≥ 64×64px with rounded corners
- **90% win rate**: enemy HP is capped at 70% of the player's, ensuring most fights are winnable
- **Visual feedback**: every action has a distinct animation and sound
- **Kid-friendly**: bright colors, cute character, encouraging messages, no punishing mechanics
- **Zero dependencies at runtime**: pure HTML/CSS/JS — no frameworks, no CDNs needed after sprite caching

### Regions and travel

Explore Kanto, Johto, Hoenn, Sinnoh, Unova, Kalos, Alola, Galar, and Paldea.
They form a wrapping 3×3 world in that order, with Kanto at the top left.
Tap any of the four golden diamond tips or its softly glowing destination name
to walk to that corner, dissipate there, and materialize on the opposite tip square
of the new region. Exit routes avoid surprise battles.
The transfer locks movement until arrival and respects reduced-motion settings.
Ordinary exploration keeps its existing encounter rules.

Each region has a different sky, ground palette, terrain distribution, and wild
encounter pool drawn from the existing Bantso roster. The **?** field guide at the
top right lists the current region’s regular Pokémon, rare encounters, and routes.
All evolution-stone habitats remain available in every region. The current region
is saved automatically, older saves begin in Kanto, and restarting returns to Kanto.

### Game time

New games and restarts begin at noon. One real second advances one game minute,
so a full day lasts 24 real minutes. Day runs from 06:00 to 18:00; a sun crosses
the sky, followed by a moon at night. Dawn and dusk blend with each region’s
palette. Stars and galaxies stay fixed in the night sky. The map clock shows
the current time. Time continues through battles, travel and background tabs;
it is saved with progress and every 15 seconds, and resumes from the saved time
when the game reopens (time while the game is closed does not advance).

### Regional constellations

Kanto, Johto, Sinnoh, Unova, Kalos, and Galar use a northern sky with Cassiopeia
and the Big Dipper (the familiar asterism in Ursa Major). Hoenn, Alola, and Paldea
use a southern sky with Crux (the Southern Cross) and Triangulum Australe
(the Southern Triangle). This is a gameplay assignment, not real-world regional
latitude. The field guide names each sky’s patterns. Stars and faint connecting
lines remain stationary; shapes are stylized rather than a seasonal sky chart.
Patterns are based on the [IAU constellation charts](https://iauarchive.eso.org/public/themes/constellations/).

The night sky now contains six compact constellation patterns per hemisphere:
Big Dipper, Cassiopeia, Cygnus, Lyra, Cepheus, and Corona Borealis in the north;
Crux, Triangulum Australe, Scorpius, Vela, Carina, and Pavo in the south.
A faint, stationary Milky Way and 180 dim background stars add depth. Stars use
blue-white, cream, and warm orange tints; a minority gently vary in brightness
with staggered timing. Reduced-motion settings disable twinkling. All star
positions remain fixed and all night layers fade out in daylight.

Open the menu to set the game clock to any hour and minute using **Game time →
Set time**. The sky updates immediately, the chosen time is saved, and the clock
continues at its normal rate. The dropdown stays above the map and scrolls on
short screens.

### Evolution paths

Evolution stage order and branch targets follow the [official Pokédex](https://www.pokemon.com/us/pokedex/)
for the roster included in Bantso. The trainer guide shows complete paths from the
family root and highlights the current form. Branching team cards open an evolution selection dialog with each direct next
step, its types, and any stone cost. Cancel or Escape leaves progress unchanged; a branching species never chooses a default when no path is supplied.

- Eevee has all eight branches: Vaporeon, Jolteon, Flareon, Leafeon, Glaceon,
  Espeon, Umbreon, and Sylveon ([official family](https://sg.portal-pokemon.com/pokedex/0133/)).
- Slowpoke branches directly into Slowbro or Slowking; Slowking is not a later
  stage of Slowbro ([official family](https://sg.portal-pokemon.com/pokedex/79/)).
- Kubfu offers Urshifu's Single Strike (Fighting/Dark) and Rapid Strike
  (Fighting/Water) styles as alternative final forms sharing Pokédex #892
  ([official forms](https://swordshield.pokemon.com/en-au/expansionpass/pokemon/urshifu/)).
  Existing `urshifu` saves retain Single Strike; Rapid Strike has its own form ID.

Bantso keeps its existing simplified evolution rules and custom battle stats.
Level, friendship, time, trade, held-item, move, and training requirements are
simplified into immediate choices. Only listed stones are consumed. For example,
Espeon and Umbreon do not require a clock change here, Sylveon does not require
learning a Fairy move, and Slowking does not require trading with a King's Rock.
Hard Mode still requires releasing a teammate. Regional forms, Mega Evolutions,
and missing earlier stages are outside this roster. Ronny Hamudi → King Ronny
remains a custom family, separate from official Pokémon.

### Six more branching families

Six new wild starters and 18 evolved species bring the regular wild roster to 30.
All use the existing branch selection dialog, trainer guide, battle types, sprites,
and saved collection. Final forms are obtained by evolving their starter.

| Wild starter | Regions | Evolution paths |
| --- | --- | --- |
| Oddish | Kanto, Johto | Gloom → Vileplume (Leaf Stone) or Bellossom (Sun Stone) |
| Poliwag | Kanto, Johto | Poliwhirl → Poliwrath (Water Stone) or Politoed |
| Tyrogue | Johto | Hitmonlee, Hitmonchan, or Hitmontop |
| Ralts | Hoenn, Sinnoh, Kalos | Kirlia → Gardevoir or Gallade (Dawn Stone) |
| Snorunt | Hoenn, Sinnoh, Galar | Glalie or Froslass (Dawn Stone) |
| Applin | Galar, Paldea | Flapple, Appletun, or Dipplin → Hydrapple |

Sun Stones spawn on fire terrain and Dawn Stones on river terrain, joining the
existing one-stone-at-a-time rotation in every region. Older saves can collect
these stones immediately; no save reset is required.

As with the existing roster, only listed stones cost items. Tyrogue's Attack/Defense
comparison, Gallade/Froslass gender restrictions, special apples, trade requirements,
and Hydrapple's move requirement are simplified into explicit choices.

### Complete stone coverage (ordinary forms through Paldea)

Bantso now has all ten standard evolution stones: Fire, Water, Thunder, Leaf,
Moon, Sun, Shiny, Dusk, Dawn, and Ice. The special **Oval Stone** is also included.
“Twilight Stone” is not the English name used here; look for **Dusk Stone**.
Dusk Stones appear on rocky ground; Oval Stones appear on grass. Both join the
normal collectible rotation in every region and work with existing saves.

The roster contains **191 species/forms**, including **67 regular wild entries**,
14 legendary/mythical wild entries, and 110 evolved entries. This expansion adds
84 species/forms. Every ordinary-form stone evolution family has an encounterable
starter and its complete progression, with 49 stone-consuming routes in total.
Pichu, Igglybuff, and Pineco also complete the earlier stages of existing families;
existing wild encounters and save identifiers are preserved.

The manual’s Stones tab has an expandable reference for each stone. It lists
all supported routes, and is generated from the same progression data as the
team cards. Branching cards show a forked-arrow icon and the number of options;
selecting one opens the evolution dialog.

| Stone | Supported evolution routes |
| --- | --- |
| Water Stone | Shellder → Cloyster; Staryu → Starmie; Lombre → Ludicolo; Panpour → Simipour; Poliwhirl → Poliwrath; Eevee → Vaporeon |
| Thunder Stone | Nosepass → Probopass; Eelektrik → Eelektross; Charjabug → Vikavolt; Tadbulb → Bellibolt; Eevee → Jolteon; Pikachu → Raichu; Magneton → Magnezone |
| Fire Stone | Vulpix → Ninetales; Pansear → Simisear; Capsakid → Scovillain; Eevee → Flareon; Growlithe → Arcanine |
| Leaf Stone | Weepinbell → Victreebel; Exeggcute → Exeggutor; Nuzleaf → Shiftry; Pansage → Simisage; Gloom → Vileplume; Eevee → Leafeon |
| Ice Stone | Crabrawler → Crabominable; Cetoddle → Cetitan; Eevee → Glaceon |
| Moon Stone | Nidorina → Nidoqueen; Nidorino → Nidoking; Clefairy → Clefable; Skitty → Delcatty; Munna → Musharna; Jigglypuff → Wigglytuff |
| Sun Stone | Sunkern → Sunflora; Cottonee → Whimsicott; Petilil → Lilligant; Helioptile → Heliolisk; Gloom → Bellossom |
| Dusk Stone | Murkrow → Honchkrow; Misdreavus → Mismagius; Lampent → Chandelure; Doublade → Aegislash |
| Oval Stone (special item) | Happiny → Chansey |
| Dawn Stone | Kirlia → Gallade; Snorunt → Froslass |
| Shiny Stone | Roselia → Roserade; Minccino → Cinccino; Floette → Florges; Togetic → Togekiss |

Coverage was audited against [Pokémon Database’s stone evolution reference](https://pokemondb.net/evolution/stone),
[the Dusk Stone reference](https://bulbapedia.bulbagarden.net/wiki/Dusk_Stone), and
[the Oval Stone reference](https://bulbapedia.bulbagarden.net/wiki/Oval_Stone).
Dex IDs and types were checked against PokéAPI’s public Pokémon/type tables.
The fixture in `tests/fixtures/stone-families.json` independently records the
expected paths and regional starters for regression tests.

The scope is ordinary forms through Paldea. Regional variants, Mega Evolutions,
fossils, battle-only form changes, and the full set of other evolution items
(such as Metal Coat, special apples, armor, and trading items) are not added by
this stone expansion. Existing non-stone routes retain Bantso’s simplified rules.
The Oval Stone normally involves holding an item and leveling in daytime; here
it is consumed directly on Happiny. Aegislash uses its Shield Forme artwork and
Steel/Ghost typing; battle-only stance switching is not simulated.


### Action combat

Choose **Menu → Combat → Action Mode** instead of **Simple Mode** before an encounter or during an idle moment in battle. The choice is saved and applies to wild and League battles. Hard Mode rules still apply independently.

- Tap the right side of the arena for a light attack; hold it for 550 ms for a heavy attack.
- Hold the left third of the arena to block. Heavy attacks break blocks.
- Swipe right to dash forward with a medium attack; swipe left to evade. Evading has a short cooldown.
- Attacking and taking damage build energy, capped at 300. Green, yellow, and red specials consume 100, 200, and 300 energy. Each Pokémon uses its available attack types and the existing type chart.
- Enemy windups announce incoming attacks. Block ordinary attacks or time an evade against heavy and special attacks. Enemies can also block; heavy attacks and specials break through.
- Keyboard: hold **Left Arrow** to block, tap **Space** for light, hold **Space** for at least 550 ms and release for heavy, **Right Arrow** to dash with a medium attack, and **1–3** for specials. **J/K/H/B** remain aliases for light/medium/heavy/block. Swipe left with touch or mouse to evade.
- Wild battles retain catching. A failed catch resumes action combat; retreat returns to exploration. Fainted Pokémon are replaced by the next eligible teammate.

Animations use the existing Pokémon sprites with lunges, knockback, shields, and type-themed special projectiles.


### iPad compatibility checks

Run `npx playwright install webkit` once, install Google Chrome, then run:

```sh
npx playwright test --project=ipad-webkit --project=ipad-chrome
```

These projects check the saved mode choice, native touchscreen taps, captured pointer gestures, specials, type advantages, League encounters, interruption cleanup, and visible 44-pixel controls in portrait (820×1180), landscape (1180×820), and split view (507×744). WebKit uses Playwright's iPad device profile; Chrome runs with the same device emulation. They are automated browser-engine checks, not tests on physical iPad hardware or installed iPad browser apps.


Action fighters keep their positions between hits: forward swipes close the gap, back swipes retreat, and the opponent approaches and attacks without waiting for player input. The combat HUD says **ACTION MODE** when this controller is running. On a Mac, use mouse clicks/holds/drags with the same left/right zones, or the keyboard shortcuts above. The service worker now fetches current app files when online and uses its cache offline; an older installed worker may need a reload to activate the update.


Action combat physics keeps fighters in their left/right order and constrains their bodies to the arena walls, including after orientation changes. Dashes stop on contact. Landed hits apply knockback with friction; blocks reduce the impulse, while heavy attacks and specials apply stronger impulses. Hit recovery briefly prevents the opponent from immediately walking back through the knockback. Attack effects do not change the collision bodies or move sprites through one another.


Combat visuals include breathing stances, a heavy-charge aura, slashes, impact rings and sparks, dash trails and dust, block effects, floating damage numbers, and type-colored special volleys with tier callouts. Reduced-motion preferences suppress trails, sparks, and sprite movement effects.

The action implementation is split between `js/action.js` (combat, input, and rendering), `js/action-physics.js` (bodies and knockback), `js/action-effects.js` (bounded, encounter-owned effects), and `css/action.css`. The loop uses `requestAnimationFrame`; DOM references and collision geometry are cached, with geometry refreshed by `ResizeObserver`. Health and HUD updates run only when their state changes. Particles are capped at 48, and exiting combat cancels its animation frame, animations, hold timer, and resize observer.


### Capture after an Action Mode victory

Defeating a wild Pokémon automatically starts a Poké Ball capture attempt. The chance is `95% − 80% × min(1, damage taken / starting Pokémon max HP)`: no damage gives 95%, losing half that HP gives 55%, and losing that much HP or more gives 15%. Only actual incoming HP loss counts, including chip damage through blocks; overkill is excluded. Damage accumulates across teammates and combat-mode changes during the encounter.

The sequence shows the capture chance, an arcing throw, energy absorption, a bounce, three ball shakes, and a capture glow or break-free burst. Throw, absorption, shake, and result sounds use the game's sound engine. Reduced-motion preferences replace large movements with fades. Successful captures join the collection and are saved; an escaped opponent still counts as a battle victory. League opponents are not capturable, and a full Hard Mode team prevents a capture attempt. Restarting or leaving cancels pending capture stages before any Pokémon is awarded.

`js/action-capture.js` owns capture odds, timing, and outcomes; its animations use the shared encounter effects lifecycle.
