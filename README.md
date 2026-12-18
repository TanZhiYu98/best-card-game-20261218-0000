# Koiwake — Stack or split your bids for lanterns • 48 cards • 6 rivals • 3 modes • 12 puzzles

![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)
![rank](https://make.fun/badge/best-card-game-20261218-0000/TanZhiYu98/best-card-game-20261218-0000/rank.svg)
![reward](https://make.fun/badge/best-card-game-20261218-0000/TanZhiYu98/best-card-game-20261218-0000/reward.svg)

Entry for [Make the best card game](https://make.fun/bounty/best-card-game-20261218-0000) on make.fun.

![License](https://img.shields.io/github/license/TanZhiYu98/best-card-game-20261218-0000)
![Last commit](https://img.shields.io/github/last-commit/TanZhiYu98/best-card-game-20261218-0000)
![Repo size](https://img.shields.io/github/repo-size/TanZhiYu98/best-card-game-20261218-0000)
![Top language](https://img.shields.io/github/languages/top/TanZhiYu98/best-card-game-20261218-0000)

A two-player bidding duel for a desktop browser, played with keyboard and mouse. Two painted carp pull paper lanterns in opposite directions across a midnight pond. Each tide you play exactly two cards onto three lanterns. Higher bid takes the lantern's whole stake. Seven tides, most points wins.

![Table](screenshots/1-pond.jpg)

## How to play

- **Each tide, play 2 cards.** You see the rival's five cards and the two bids it has already locked. It commits first, in view, without seeing your hand.
- **Higher bid wins each lantern** and takes the whole stake (2, 3 or 4 points). A tie in a lane belongs to the rival. A lantern nobody bids on goes unclaimed.
- **Bids.** A card bids its rank, **+2 if its suit matches the lantern** (Lotus, Moon, Reed, Ember). Stacking two cards in one lane adds them, and equal ranks add **Twins +2**.
- **Wake.** Split across two *adjacent* lanterns, and a card whose arrow points at your other card gives that card **+2**. Facing each other gives both +2. Arrows never buff the card itself, the rival, or an empty lane.
- **Keep three, draw two.** The next tide's lanterns are shown, so saving a strong card is an informed bet.
- **Tied totals** go to whoever won more 4-point lanterns, then more 3s, then the rival.
- Two optional **STACK** and **SPLIT** buttons at the bottom stage the best stack and the best split. They are shortcuts, never the only moves.

**Keys:** `1`–`5` pick a card, `A` `S` `D` pick a lantern, `Enter` locks in, `Z` undoes, `Esc` cancels targeting, then opens pause, `Tab` / `Shift+Tab` and `Space` move through every control, `M` mutes, `?` help. Click a card then a lantern, or drag a card onto one.

### Modes

1. **Duel.** *Play Duel* opens **First Pond** (a fixed opening against Sumi) in one click or `Enter`. *Fresh Deal* lets you pick any of six rivals and a seed. Best margin per rival is kept locally.
2. **Lantern Run.** Three fresh duels in a row: pick Sumi or Pip, then Moss or Rill, then Halo or Nacre. Win to advance; one defeat ends the run.
3. **Riddles.** Twelve fixed one-tide puzzles, all unlocked, one star each when solved.

### Rivals

| Rival | Habit |
| --- | --- |
| Sumi, catfish | Hoards high cards |
| Pip, kingfisher | Chases the four |
| Moss, turtle | Builds towers |
| Rill, twin-tailed carp | Rides currents |
| Halo, crane | Follows colors |
| Nacre, crowned eel | Protects a lead |

Rivals choose from the same 90 placements you do, using only public information. On fresh duels each rival's occupied lane gets a visible **+2** (`+2/lane` on its plaque); First Pond has none.

## Run it

Static files, no build step, no network, no dependencies.

```
node serve.ts            # then open http://localhost:8080  (Node 22.18+)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's unchanged `vendor/makefun-game.ts`.

## Checks

```
node tools/test-engine.mjs      # rules, opener forecasts, conservation, shuffle chi-square, replay, 12 puzzles
node tools/probe.mjs 1 500      # balance probe (add a third argument to try a rival lane bonus)
node tools/gen-puzzles.mjs      # offline puzzle search that writes game/puzzles.js
node tools/double-run.mjs       # main.ts twice, byte-identical, packaging limits
node tools/capture.mjs <playwright-core dir>   # the four real captures listed in shots.json
node tools/ui-test.mjs <playwright-core dir>   # keyboard, mouse, drag, pause, riddle and run flows
```

Capture and UI tools need `playwright-core` and a Chromium, kept outside this repository. Balance numbers, revisions and known gaps are in [`work/build-notes.md`](work/build-notes.md).

## Layout

`game/` is static HTML, CSS and native modules, one job per file: `shuffle.js` (seeded streams), `packs.js` (faces and dealing), `bids.js` (the single evaluator), `plans.js` (90 placements, advice), `rivals.js` (six policies), `match.js` (phases and commits), `modes.js` (screens and progress), `riddles.js` and `puzzles.js` (objectives and verified boards), `table.js`, `screens.js`, `koi.js` (original canvas art), `motion.js`, `sound.js` (synthesised), `controls.js`, `replay.js`, `start.js`.

All art and sound are drawn or synthesised in code. MIT licensed.
