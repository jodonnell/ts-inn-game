Read-only audit. I ran nothing, and `node_modules` isn't installed here, so "identical bytes" below comes from reading the arithmetic. Items marked * are inferred, not observed.

## Do these, by value versus risk

**1. `scripts/deploy.sh` can publish a stale build (bug, 12 lines, low risk).**
- It has no `set -e`. If `npm run build` fails while an old `dist/` exists, lines 4-10 still commit it and force-push `deploy`.
- It deploys whatever branch is checked out.
- In a worktree, `git checkout main` (line 12) fails if `main` is checked out elsewhere, leaving you on `deploy`.
- `rm -rf assetsbk` (line 11) is a leftover.
- Fix: `set -eu`, build first, refuse a dirty tree, return to the starting branch.

**2. `electron/main.js` (bugs, about 10 lines, low risk).**
- Line 38 awaits `loadURL`, and only then does line 40 register `ready-to-show`. If that event fires first, the `show: false` window never appears.*
- `did-fail-load` (line 48) is also registered too late for the first load.
- Register the listeners before loading. The mocks in `test/electron/main.test.ts` never fire the event, so add a failing test.
- `registerFileProtocol` (line 69) is deprecated; `protocol.handle` replaces it. Check it against Electron 45.
- `void __dirname` and its setup (lines 2, 3, 5, 6, 8) are dead.

**3. The desktop package holds the audio three times.**
- Vite already bundles every sound. `prepare:electron-assets` copies `assets/` into `dist/assets/`, and `build.files` packs `assets/**/*` again: about 25 MB extra.
- Core plan item 5.1 already suspects this; 5.2 (check the packaged app) is still open.
- Remove both, and update `test/electron/package.test.ts:23-29,43-48`, which pins them. Needs one real packaged build to confirm.

**4. Checks that skip files.**
- `lint` and `prettier` globs omit `scripts/**/*.mjs` (about 5,400 lines). Expect some first-run fixes.
- `typecheck` never covers `vite.config.ts` or `test/electron`. `tsconfig.test.json` lists test folders by hand, so a new one is silently skipped. `test/electron` imports untyped JS, which may be why it is missing.*
- The root `tsconfig.json` `include` is used by no npm script, though editors use it.

**5. Shared sound helpers: about 120-150 lines saved, medium value.** Same operation order, so bytes should match:

| Repeated code | Where | Use |
|---|---|---|
| Peak normalising | 12 top-level: air, birds, buzz, crickets, hum, mopping, rain, register, ring, rustle, sigh, snore. In functions: bite:30, mouse:28, door:124, flood:16, song:93, voice (`peaks`) | `loudest` in `things.mjs:12` |
| `finished` | bite:24, mouse:23 | one helper |
| `samplesOf` | door:59, mouse:20, power:30; fixed-length in bus:32, gust:31; inlined in about 8 more | one in `wav.mjs` |
| `chance` | bus, children, mopping, sparks, rain; `chanceOf` in gust:30 | `chanceOf` |
| Seamless loop blend | air:38-43, rain:70-75, flood:67-70 | one helper |
| Low-pass, `blow` | title:26, title:32 | `createLowPass(rate)`, `swell(time, 0, …)` |
| `put` | goose:142 | `things.mjs:5` |
| tanh rounding | thunder:71-76 | `pressed(samples, 1.8)` |
| WAV header, written 3 times | `wav.mjs:36`, `band.mjs` `writeMono`, `writeStereo` | one writer taking channels, rate, scale |

The writer must keep both scales: 32767 in `wav.mjs` and `writeStereo`, 32000 in `writeMono`. `make-title.mjs:255` compensates for the latter.

**How to verify:**
1. On untouched code, with Node 24 (`.nvmrc`), run each `make-*.mjs` except `elise-tango`, then `git status --short assets`. This baseline matters: some shared code and scripts changed after their assets were last committed (`band.mjs` after `low.wav`; `make-power.mjs` after `power-on.wav`; `make-door.mjs` after `latch.wav`).
2. Fix or note any drift, refactor one helper per commit, rerun, and require no new diff.
3. `make-morning-mood` needs ffmpeg with LAME (not on PATH here), and its MP3 bytes may depend on that build.* Hash the float samples and compare the JSON files instead.
4. `elise-tango` takes an output path: compare two files outside the repo.

**6. Documents.**
- Nine plans are fully ticked, about 870 lines: clay, first-guest, front-desk, more-rooms, one-map, opening-scene, sturdy-tests, talking, trash. Move them to `docs/done/`.
- `list*.md` and `things.md` (320 lines) are also finished. They are Claude-written plans with the **user's own words quoted at the bottom**, committed under the user's name with a Claude co-author line where I read the full message. Archive, never delete, and ask first.
- `docs/graphics-upgrade-plan.md` has 11 open boxes. 1.11 and 1.12 (`?view=3d`, remove PixiJS) are obsolete, since core 5.1 removed the old game. The `do-plan` skill picks plans by unchecked items, so these can mislead it. Check the other nine with the user.
- `tech-debt.org` says nothing is open, and tells people to deliver PRs and rerun the full suite after each change; `AGENTS.md` says the opposite. Trim it.
- `decisions.md` (4 lines) only repeats README links. Delete.
- `docs/day-1-vertical-slice.md:40-61` still describes the removed leak.
- Links to fix when moving files: `src/sim/rooms.ts:18`, `do-plan/SKILL.md` (names the talking and graphics plans), `ARCHITECTURE.md:3-4`, and links between plans.

**7. `ARCHITECTURE.md` mismatches.** I searched for every backticked name and spot-checked some numbers (8 s door, 2 h/1 h laundry, coffee times, zoom keys), which match.
- Line 186: `lateTowel` no longer exists; the field is `lateWish` (`stays.ts:42`).
- Line 335: "all but the bell and the drip": there is no drip sound any more.
- The first day's music (`src/ui/music.ts`, `score.ts`, `make-mountain-king.mjs`) isn't described.
- The guests section (lines 60-225) is one bullet of about 165 lines. Split it under headings.

## Nothing to do
- **Orphaned assets: none.** All audio and music JSON is statically imported, mostly in `src/ui/sounds.ts`, `music.ts` and `morningMood.ts`. There is no `import.meta.glob`; the only dynamic asset path is in `test/ui/listening.ts:12`.
- **Unused npm dependencies: none found.** `@testing-library/dom` is a required peer of `@testing-library/react`. `@typescript/native` looks unused but supplies the `tsc` binary; the `typescript` alias only supplies `tsc6`.

## Leave alone
- **Names inside `band.mjs` and `make-mountain-king.mjs` instruments.** `make-mountain-king.mjs:351-355` classifies notes by running regexes for `rnd`, `gate`, `phase` and `sign` over `f.toString()`. Renaming a variable, or moving code into a helper, can silently change the music. Add a warning comment, or replace it with explicit flags as a separate change.
- **Goose's loudness maths** (goose:152,157): it multiplies in another order, so `loudest` could change rounding.
- **`formant` in morning-mood:32**: close to `svf`, but with a varying Q and no cutoff cap.
- **Seeds and noise call order**: any reordering changes the sound.
- **`perf-inn.mjs` patching source by regex**: ugly, but it throws when a pattern stops matching, and the four I checked still match.
- **`make-elise-tango.mjs`** (353 lines, unused by the game): deliberately kept "for later". Ask.
- **`in-turn.sh`, the Windows browser bridge, the three focused tsconfigs, and `MAY_IMPORT` in the ESLint config**: each has a clear purpose, and `in-turn.sh` and the import rules have tests.