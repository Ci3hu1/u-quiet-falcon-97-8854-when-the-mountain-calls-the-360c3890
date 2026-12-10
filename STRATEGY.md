# Strategy — When the Mountain Calls: The ASCII Roguelike

## What the game is

One `@` adventurer crosses a seeded mountain pass of **nine connected regions** (a 3×3
grid: Gate of Pines, Whisper Gallery, Scree Field, Dark Hollow, Bell Shrine, Wolf Den,
Flooded Stair, Cursed Cairn, Hollow Throne), one keyboard turn at a time, in a desktop
browser with no network request. Arrows or WASD move; bumping a monster opens a choice;
E eats a ration; B breaks the curse-stone; P pauses; R starts a new mountain.

Each seed sets **exactly one quest** (seed % 3): recover the Sunken Relic from the vault
in region 9, break the curse-stone in region 8, or drive out the Hollow Beast in
region 9. A clue-stone in region 2 carries the **one true clue**; the whispers in
regions 5, 7 and 8 lie. Three named gear items gate the danger: the **Ember Lantern**
(region 3) lights the Dark Hollow and opens the vault door, the **Iron Hammer**
(region 4) breaks the curse-stone, the **Wolfbone Charm** (region 6) drives out the
beast. Backtracking re-enters a region that has **changed** — rockfall seals the old
way, a new cut opens through the pillars, new wolves move in — and the game says so
on a banner. Death ends the run and the run reports its outcome: won or slain, turns,
foes, score, gear, regions crossed, seed and quest.

## The tactical choice (the first-place measure)

Every ordinary encounter — a cave wolf or a stone warden barring the way — is a real
choice with a price on each side, not a free attack:

- **Fight [F]** — your blade, 2 damage (3 with the Iron Hammer). The wolf answers
  with 1, the warden with 2. Two hits kill a wolf, three a warden, and each hit you
  take is health you cannot buy back except with a ration.
- **Lure [L]** — spend 1 ration and the monster pads off after the food, calm for ten
  turns. Rations are also your only healing (E, +4 health), so every lure is a heal
  you gave up.
- **Sneak [S]** — 60% it never sees you and you pass for free; caught, it strikes
  and you lose the turn. The odds are shown on the panel, so the gamble is informed.

The gear shapes the same choice differently: with the hammer, fighting is suddenly
cheap; without rations, luring is off the table and the panel says so; in the Dark
Hollow without the lantern you cannot see beyond four tiles, so every encounter there
is a surprise. The twist no other entry has: **the lure is paid in healing** — the
same ration that buys a monster's absence is the only medicine in the game, so the
safe choice and the recovery choice are one resource, and the panel forces you to
spend it in front of the monster.

## How the brief's measures are met

1. **Complete playable game as described** — nine regions, one quest per seed, true
   clue, gear-gated danger, a changed pass on the way back, death with a run report.
   All of it runs offline from static files; `tests/world.test.mjs` covers the rules
   without a browser (20 tests: determinism, reachability, gear gating, the changed
   pass, encounter resolution, death and victory).
2. **Real tactical choice in an ordinary encounter** — F/L/S above, with the
   lure-vs-heal trade-off as the twist.
3. **Map/quest legibility** — the HUD names the seed, the region (n/9) and the quest
   on the top bar, the true clue on the bottom bar, the gear beside it, and a 3×3
   mini-map shows where you are in the pass. Screenshots are labelled the same way.
4. **Gear shaping decisions** — the lantern opens the vault and the dark, the hammer
   breaks the curse and strengthens the blade, the charm ends the beast; each quest
   needs its gear, and the gear is found by crossing the pass, not given.
5. **The return journey changing the pass** — re-entering a visited region after
   three regions crossed (or any re-entry on the return leg) applies rockfall, a new
   cut and new wolves, under the banner "THE PASS HAS CHANGED".
6. **Credited art supporting play** — all art is original ASCII drawn by the game's
   own code (walls, doors, water, the vault, the mountain on the title screen); the
   title and end screens carry the line "ASCII art: original · No third-party
   assets · Built for make.fun". No library, no copied assets.

## Source layout

- `game/src/config.js` — constants: field, regions, quests, gear, monsters, palette.
- `game/src/random.js` — seeded mulberry32.
- `game/src/gen.js` — region generation, paths, the changed pass.
- `game/src/world.js` — the rules: turns, encounters, gear, death, victory.
- `game/src/render.js` — drawing only: map, HUD, panels, title and end screens.
- `game/src/input.js` — keyboard input, one action per keypress.
- `game/src/shots.js` — the screenshot autopilot (plays the real rules forward).
- `game/src/main.js` — boot, screens, the action queue, `?shot=` staging.
- `game/index.html` — the page. `main.ts` (root) copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` with the vendored make.fun library.

## Determinism

Seeded generation is reproducible: the same seed builds the same nine regions and the
same playthrough plays the same run (tested). `?seed=N` fixes the mountain;
`?shot=start|play|back|end&seed=N` stages the four screenshots from the real game.
