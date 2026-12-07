# makefun-lantern-league-soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/zyxjody/makefun-lantern-league-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/zyxjody/makefun-lantern-league-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Lantern League — Ember vs Tide** is an original five-a-side soccer game
played under harbour lanterns. You control Ember in a 90-second match against
Tide's pressing, marking, goalkeeping AI. Shape a move with mouse-aimed
passes and through balls: three completed passes charge Lantern Glow, making
the next rising shot faster. Sprinting spends stamina, tackles can win the
ball back, shots can hit the post or be tipped away, and goals bring a
crowd swell, confetti, a kick-off, and a full-time result with match stats.

The game is plain static HTML, CSS, and JavaScript modules under `game/`.
It needs no build step, library, image file, font, or network request; the
pitch, players, crowd, lanterns, and sound effects are generated in code.

Controls: WASD or arrow keys move, Shift sprints, mouse aims, click or Space
passes, J plays a through ball, hold K or right-click to charge a shot, Q/E
switch player, Space/K tackle when defending, P pauses, R restarts, M mutes,
and 1/2/3 select difficulty.

## Run it

```sh
node serve.ts
# then open http://127.0.0.1:8080/
```

Or serve `game/` with any static file server. To build the make.fun dossier
exactly as the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Logic tests run with `node --test tests/game-logic.test.mjs`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=4kchvzgy&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
