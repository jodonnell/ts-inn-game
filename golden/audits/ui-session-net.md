Read-only audit, nothing run. Line savings are estimates. Any edit under src/sim, src/net or src/session changes the hash in `rulesVersion.ts`, so windows on old and new builds won't pair. That is harmless, but don't deploy each step separately.

## Do, best value for risk first

**1. Sound playback table: `src/ui/sounds.ts` (low risk, ~60 lines saved)**
- `session/sounds.ts` decides what this player hears. `ui/sounds.ts` plays it through Howler. That split is right; keep both files.
- The `howls` record (385-416) repeats every key of `SOUNDS` (49-103) as `x: load(SOUNDS.x)`. Put `sprite` in the table and build `howls` by mapping it.
- Five near-identical sprite builders (106-148) become one `spriteOf(notes)`.
- Adding a one-shot now touches 5 places: the `Sound` union (session:50), the code that emits it, then the import, `SOUNDS` and `howls` in ui. This makes it 4.

**2. One table for looping sounds (low-medium risk, ~50 lines in src, more in tests)**
- Rain, ring, mop, spark, flood, air and crickets each appear in: `EarsOptions` (session:174-186), the destructuring (208-214), the call (528-536), then ui import, constant (191-203), `Sounds` type (222-234), `createLoop` (418-424), the `loops` array (425) and the return (466-472). That is about 9 places per loop.
- Replace with a `Loop` name union, a `LOOPS: Record<Loop, …>` table and one `loop(name, loudness)` callback. Adding one then takes about 4.
- Tests stub every callback by hand: `crickets() {}` occurs about 13 times in 4 test files.
- Don't merge the ears' decision logic into the table; each rule is different.

**3. Split `hud.ts` (1012 lines, low risk, mostly a move)**

| Lines | Responsibility | Target |
|---|---|---|
| 63-81, 622 | `Person`, `placeOf`, `areaOf` | `hud/people.ts` |
| 97-141, 574-598 | scene, texts, bedtime, ending | `hud/scene.ts` |
| 143-191, 231-407 | told and saying | `hud/saying.ts` |
| 193-229, 409-437 | bite, bang, checkout news | `hud/news.ts` |
| 439-572 | report, mortgage, shop, in bed | `hud/evening.ts` |
| 600-738, 801-878 | marks and hints | `hud/taps.ts` |
| 740-799, 884-1012 | `Hud`, `hudOf`, `createHud` | `hud.ts` |

While there:
- `hintFor` lists about 36 cases only to return `{ kind: tap.kind }` (838-874). List the key taps explicitly and make that the default: ~35 lines saved. A new tap missing from `TapHint` should still be a type error.
- `talking`, `away` and `asleep` (957-974) are the same "others in this room" filter three times. One helper saves ~10 lines.
- `keySlot.label` is looked up 7 times, and "room and isMaster" is built twice (445, 807). Use one `nameOf`.
- `inView.includes(roomAt(…))` occurs 9 times. Use one `isSeen(place)`.
- `tapMarkOf` uses global `CONFIG` at 678 and 680 although `hudOf` was given a config. Pass it through.
- The furniture lookup repeats 4 times in `tapMarkOf` (668-706).

**4. Split `words.ts` (1944 lines) by language (low risk, pure move)**
- English is 346-1063, Spanish 1064-~1795, `createWords` 1804-1942. Suggest `words/language.ts` (types, id lists), `words/en.ts`, `words/es.ts`, and `words.ts` keeping `createWords`, so imports don't change.
- By topic would be worse: the `Language` type already forces both languages to match, and a translator wants one file.
- Missing translations are a type error (254-340). A test also checks both languages (`words.test.ts:892-985`), but its hand-kept list omits report, mortgage, shop, reasons and more. With the languages exported, a ~20-line recursive test for same keys and same `{{placeholders}}` could cover everything and replace most of those ~90 lines.
- The key strings passed to `i18n.t` are not checked by any type I saw. Typing them against `Language` would catch typos.
- **Unused keys: none found.** `yourFriend` looks unused but is read at 1928. The method `line` (1828) is used only by tests (~24 calls); move the join into a test helper.
- A stray doc comment near 1832 belongs to `mortgageLeft`.

**5. `newGame.ts` (317 lines, medium-low risk)**
- `showGame` (72-170) takes 7 positional arguments and mixes view, pause and audio.
- Extract the audio wiring (107-135 plus volume and disposal) as something like `src/ui/gameAudio.ts` with `{ play, cut, quiet, setVolume, dispose }`. That moves ~45 lines and gives the ordering rules in its comments one home.
- Move `showPoses` (176-189) out, and pass an options object.
- `startGame` is reasonable wiring; leave it.
- Keep the order: sounds, then music, then ears, then `game.start()`.

**6. React repetition (low risk, ~50 lines)**
- The "takings" block is repeated in `Report.tsx:53-71`, `Shop.tsx` (JSX in `Shop`) and `Mortgage.tsx` (JSX). Make one component beside `Sign`.
- `GameHud.tsx` (308 lines): `GameHud` itself is ~200. Move the floating items (205-274) into `Overlays.tsx`. Bite/bang and away/asleep are duplicate markup pairs.
- Escape plus gamepad Back/Menu handling appears in `Sign.tsx:93-111`, `GameMenu.tsx:67-80` and `menuKeys.ts:53-68`. A small shared "escape was pressed" helper is enough. Don't merge the effects; each has different rules.
- `friend ?? ""` occurs 4 times; normalise once.

**7. `session/sounds.ts` (614 lines, medium risk, mostly a move)**
- `createEars` is ~410 lines. The parts that take `(last, state)` and play can move out: goose and bites (330-371), water (373-400), cues (466-511).
- `loudnessAt` (290) and `throughWallsAt` (317) share the same distance calculation. Merge that part only.
- The order of `play` calls is behaviour; tests may pin it.

**8. `menu.ts` (475 lines, medium risk, small gain)**
- `isTogether ? together : alone` and its view equivalent recur about 6 times (322, 329, 336, 374, 402-403). A `kinds` record with `saves`, `view` and `start` saves ~15 lines. Do this last, if at all.

## Rules in the UI that belong in `src/sim`
- **Evening total**, `hud.ts:507-518`: adds mortgage and wages field by field. Add `eveningBill` beside `payEvening` in `money.ts`.
- **Late enough for bed just now**, `hud.ts:578`: borderline. It is notification timing, so I would leave it.
- Display durations (`CHOMP_STEPS`, `BANG_STEPS`, `CHECKED_OUT_SECONDS`) are presentation; keep them in ui.

## Suspected bugs
- **`electron/main.js`, likely real:** `ready-to-show` is registered after `await mainWindow.loadURL(…)`. If the event fires before the load finishes, the window (`show: false`) never appears. `did-fail-load` is also attached too late to see a first failure. Register all listeners before loading. Behaviour change, so commit it separately. Not reproduced. `__filename`, `__dirname` and `void __dirname` there are dead.
- **`hud.ts:678,680`:** the ignored config above. Production passes `CONFIG`, so it only bites with a custom config.
- **`menu.ts:412-420`, minor:** `bringIn` rechecks only `view.kind` after its await, while `getCode` compares the exact view. Leaving and reopening the screen during decoding could apply the old code.
- **Listeners:** 31 `addEventListener` and 31 `removeEventListener` in src. I found no leak in the files I read. `newGame.ts:119,126` drops its unwatch functions, but the watchers die with the game.

## Dead code
- **CSS:** no dead classes found. Every class in `ui.css` matches a quoted name in the UI, render or HTML files. I did not check descendant selectors or `data-*` states.
- `index.ts` in session, net, render and save is only `export {}` plus a layer comment. I found no importers of the session and net ones. Harmless.

## Leave alone
- **`seat.ts` and `room.ts`:** similar shape, but seat has no lobby, tokens, kept places or news. The common part is already in `together.ts` and `greet`.
- **`localGame`, `guestGame`, `prediction`, `timeline`, `inputQueue`:** no duplicated state machine. They share `createLoop` and `createWatchers`. The subtle ordering is commented.
- **The small listener sets** in `controls` and `pictures`: `createWatchers` calls back at once and isolates errors, so swapping it in changes behaviour.
- **`link.ts` and `windows.ts` listener lists:** ~12 similar lines, different closing rules.
- **Zoom keys outside `keyboard.ts`:** they allow key repeat, which the keyboard device ignores.
- **`throughWallsAt` versus sim's `heardFar`:** one applies a flat share through walls, the other a factor per shut door. Merging changes loudness.
- **`Said.tsx` refs and direct DOM writes, `Floating`:** deliberate, to avoid a React render per picture.
- **The two "menu is open" effects** (`GameHud.tsx:132`, `GameMenu.tsx:81`): one is a layout effect for the notice, the other pauses the game and restores focus.
- **`Plaque.tsx`, `ReportSign.tsx`, `brass.tsx`:** long because they are drawings.
- **`music.ts`, `morningMood.ts`, `score.ts`, `voice.ts`, `recordings.ts`:** cohesive; the shared loader is already extracted.

Suggested order: 1, 2, 3, 4, 6, 5, 7, 8, with the Electron fix on its own.
