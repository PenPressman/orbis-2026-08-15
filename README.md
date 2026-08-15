# Orb Drop

A tiny browser physics puzzle. Drop glowing celestial orbs into a jar; when
two orbs of the same kind touch they merge into the next size up. Chain merges
to rack up points — but if the pile stacks past the dashed line at the top for
too long, the jar overflows and the game ends.

Orbs go: **Mote → Spark → Comet → Moon → Planet → Ringworld → Star → Giant →
Nebula.** Only the smaller ones ever fall from the top, so the big orbs are
purely a reward for good merging.

## How to run

No build step and no dependencies. Just open the page:

```
# from the project directory
open index.html          # macOS
xdg-open index.html      # Linux
# or simply double-click index.html in a file browser
```

If your browser blocks `localStorage` on `file://` URLs, run a quick static
server instead (the game still works without it, you just lose the "best
score" memory):

```
python3 -m http.server 8000
# then visit http://localhost:8000
```

**Controls:** move the mouse (or drag your finger) to aim, click/tap to drop.

## How to test

The physics and merge rules are covered by a dependency-free test suite that
runs in Node:

```
node test.js
```

## What "working correctly" looks like

- Running `node test.js` prints `All 10 tests passed.` and exits with status 0.
- Opening `index.html` shows a dark jar with a pending orb tracking your
  cursor and a dashed deadline line near the top.
- Dropping two matching orbs so they touch makes them **merge into a single
  larger orb**, a `+points` flash appears, and the score counter goes up.
- Orbs fall under gravity, bounce lightly off the floor and walls, settle into
  a pile, and never escape the jar.
- Letting the pile rest above the dashed line ends the game with a "Jar
  Overflowed!" panel and a **Play again** button that resets the score.

The concrete success metric: from a fresh page you can drop two identical orbs,
watch them combine into the next tier, and see the score increase — and the
test suite reports 10 passing tests.
