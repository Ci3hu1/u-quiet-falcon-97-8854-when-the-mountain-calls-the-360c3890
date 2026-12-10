[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Ci3hu1/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Ci3hu1/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

# When the Mountain Calls: The ASCII Roguelike

An original desktop browser ASCII roguelike for the
[make.fun bounty](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).
One `@` adventurer crosses a seeded mountain pass of **nine connected regions**, one
keyboard turn at a time. Each seed sets exactly **one quest** — recover the Sunken
Relic, break the mountain's curse, or drive out the Hollow Beast. A clue-stone in
region 2 carries the one true clue; the whispers lie. Gear found in the pass gates
the danger: the Ember Lantern lights the Dark Hollow and opens the vault, the Iron
Hammer breaks the curse-stone, the Wolfbone Charm drives out the beast. Backtracking
shows the pass **changed** — rockfall, a new cut, new wolves. Death ends the run and
the run reports its outcome.

## The choice that matters

Every ordinary encounter is a real choice with a price on each side:

- **Fight [F]** — your blade, 2 damage (3 with the hammer); the monster answers.
- **Lure [L]** — spend 1 ration and it pads off. Rations are also your only healing,
  so every lure is a heal you gave up.
- **Sneak [S]** — 60% it never sees you; caught, it strikes.

## Play

Open `game/index.html` in a desktop browser — no server, no network request.
Arrows or WASD move, E eats a ration, B breaks the curse-stone, P pauses,
R starts a new mountain. `?seed=N` fixes the mountain.

## Build and verify

```sh
node --test tests/            # the rules, without a browser
node serve.ts                 # http://localhost:8080
MAKEFUN_OUTPUT_DIR=out node main.ts   # copies game/ + screenshots/ to out/, writes dossier.json
```

`STRATEGY.md` explains how the entry meets the judge brief, measure by measure.
All art is original ASCII drawn by the game's own code; no third-party assets,
no library. See the credits line on the title and end screens.
