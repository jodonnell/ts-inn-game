# The great refactor: same inn, less rot behind the wallpaper

The game plays, looks and sounds the same, and old saves still open. Fixes that do change something are only in part 1.
The gain is mostly smaller, clearer files; I expect roughly 1,000 to 1,500 fewer lines, out of 68,000 in `src`.

**Your OK needed:** AGENTS.md wants a failing test before any new file. Pure moves can't have one. Approving this plan approves new files for moved code, guarded by part 0 and the existing tests.

## 0. Safety net first
- Temporary, never merged: hash whole seeded games (several days, two players, random button mashing) and compare after each `sim` commit.
- The same for the 3D scene: about 30 states dumped (shapes, places, materials), plus browser pictures for shaders.

## 1. Bugs found on the way (each its own commit, failing test first where it's game code)
Found by reading, not yet reproduced. Any that doesn't reproduce, I drop and tell you.
- `scripts/deploy.sh` carries on after a failed build, and can force-push an old one.
- The desktop window may never appear: `electron/main.js` listens for "ready" only after loading.
- A garbage bag can vanish if two are taken from the same bin in one step.
- Bags and used cups first reach the graphics card mid-game, which may cause a hitch.
- Mice look at players through walls, and at ones who are away. Players who are away also stop cobwebs growing back.
- The visitor may lurch as they get out of bed on the morning after.

## 2. Small shared helpers (low risk)
- `sim`: one each for clock sums (39 places), "stop saying that line" (4 copies), changing one guest (about 14), and distance (5).
- `render`: `easing.ts` (15 files import `poses.ts` just for `smooth`), one mesh setup (19 places), one shader patcher (4 copies).
- Tests: shared silent ears, empty room, and guest/step helpers. About 400 lines go.

## 3. The rules (`src/sim`)
- `tick.ts`: `stepPlayer` and `settle` get their own files. `stepPlay`'s 166 hand-threaded lines become two ordered lists, before and after the clock moves.
- Bags, towels, cups and linen share one `loose.ts`. Players and Sally share one function for handling them.
- Split by topic, mostly moves: `talking`, `guests`, `check`, `world`, `state`, `morningAfter`, `config` (each number beside its explanation).
- `dialogue.ts`: each line holds its own sentence lengths. `Guest`'s 71 fields get grouped types; the saved data stays flat.

## 4. The drawing (`src/render`)
- `innScene.ts`: its 1,282-line function becomes about ten parts (loose things, beds, fixtures, keys, door signs, lights...), called in the same order.
- `buildRoom` returns an object, instead of hidden maps and lookups by name.
- `crowd.ts`: break up the 276-line `showPerson`, and ask `sim` where people stand up rather than working it out twice.
- Split `poses`, `inBed`, `people`, `things`, `hangings` and `litter` into files named for what they hold.

## 5. Interface and sound
- One table for one-shot sounds and one for loops: a new loop takes about 4 edits instead of 9.
- Split `hud.ts` by topic and `words.ts` into English and Spanish. Share the "takings" block of three screens. Move sound wiring out of `newGame.ts`.

## 6. Tests, scripts and docs
- Split the five biggest test files alongside their sources. Share the sound scripts' copied helpers, only where the output stays byte for byte the same.
- Lint `scripts/`, fix the stale bits of `ARCHITECTURE.md`, and move the nine finished plans to `docs/done/`.

## Leaving alone
Nesting the saved guest data (it kills every save), a generic goose-mouse, noise shaders, room layouts, `seat.ts`/`room.ts`, and `version.test.ts`.

## How
In this order, small atomic commits, affected tests before each. Both full suites once at the end, with the latest `main` merged in, then the merge.
Since `innScene`, `tick` and `config` get cut up, other worktrees should merge first or wait.

**Question:** may I move `list*.md` and `things.md` to `docs/done/` too? They quote your own notes, so I'd leave them unless you say yes.
