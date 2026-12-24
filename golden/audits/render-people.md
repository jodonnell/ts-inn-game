Read-only audit; nothing was run. Bugs are from reading, not reproduced. "Saved" figures are estimates. I read goals.ts, signs.ts and heads.ts only in part.

## Answers

**(1) crowd.ts (1072 lines)**

| Lines | Section |
|---|---|
| 101-136 | timings |
| 139-203 | `Member`, 34 fields |
| 205-238 | `Crowd` interface |
| 249-274 | stance helpers |
| 293-391 | shapes, figure pool, props, looks |
| 393-437 | `join` |
| 439-466 | speed, doors |
| 468-530 | off their feet: lying, rising |
| 532-557 | key reaching |
| 560-635 | sitting up, anger, phone |
| **644-919** | **`showPerson`: 276 lines, 8 params** |
| 922-949 | `everyoneIn` |
| 953-1071 | `show`, queries, `dispose` |

State: `members`, `unused`, five per-figure prop maps (301-308), `handings`, `passing`.

**(2) There is one main flow, not competing ones.** state → `deedOf` (doing.ts) → `actor.act` (acting.ts, blends poses.ts) → crowd replaces it with a `Lying` stance (inBed.ts) if off their feet → crowd overlays (anger, shock, bend, laptop, cup, sway, song) → `life` → `figure.hold`.
- poses, doing and acting are cleanly separated. The muddle is that the second half lives inline in `showPerson` (808-901).
- Real overlap: anger is decided in doing.ts:492-498 and again in crowd.ts:593-633, both through `outrageOf`.
- inBed.ts mixes three things: the opening scene (66-368), guests' beds (370-483), chairs and seats (486-640).

**(3) people.ts:** about 340 of 1155 lines are the `LODGERS` table (581-921), but its entries hold builder closures (`top`, `day`), so it isn't pure data. The rest is clothes and named characters.

**(4) Animals** already share animals.ts, animalMoves.ts and animalTrack.ts. Left over:
- leg stretching (goose.ts:435-448, mouse.ts:365-376)
- the idle "looks to" (gooseMoves.ts:170-177, mouseMoves.ts:178-184)
- mesh setup

The larger duplicate is people vs animals (finding 4).

**(5) Test or dev only**
- poseLineUp.ts is dev tooling (`?poses`, lazy import at newGame.ts:180). Keep it. `keyIn` is exported from crowd.ts only for it.
- `blend` (bodies.ts:24) is dead: no use in src or test.
- `mouseStanding` (mouseMoves.ts:117) is used only by tests.
- `KEYS_AT`, `BANG_EVERY` and `easeTo` are exported but not used by any other file.

**(6) Rules:** findings 3 and 8.

## Do, ranked by value against risk

**1. Split `showPerson` and crowd.ts.** Highest value, medium risk. Few lines saved; crowd.ts drops to roughly 350. Do it in this order:
- a. `figurePool.ts` (293-391, plus naming in 396-410 and disposal). Replace the five Maps with one `{figure, tools?, phone?, laptop?, cup?, cigarette?}` record, which removes about 10 `.get(figure)` guards. Low risk.
- b. `carrying.ts`: cup, laptop and phone state (`carries, drinks, fills, sips, sitsWithCup`), lines 859-884 and 902-906.
- c. `offFeet.ts`: 470-530, 560-633, 808-858, owning `isUp, reads, anger, glance, shock, goesDown, stood, lay`.
- d. `moving.ts`: place, heading and `walked`, 656-758.
- e. An ordered list of stance overlays for 892-901.

Hazards:
- `sitUp` reads *last* picture's `isSeated` but *this* picture's `member.last` (568-572, set at 708).
- `gotUpFrom` reads last picture's `lying` (791) before it is overwritten (852).
- Overlay order matters.

Also replace the 8 positional parameters, passed through a cast tuple (994-1005), with an object. Safety net: crowd, sitting, working, cup, intruding, upAndAbout, asleep and maid tests.

**2. `render/easing.ts`.** High value, very low risk, about 60 lines saved. `smooth` lives in poses.ts, so 15 modules (storm, headlights, opening, swinging, both animals…) import the people's pose file for it.

| Helper | Copies in render |
|---|---|
| clamped smoothstep | 4: poses:73, morningScore:50, powerCut:25, inline swaying:27-31 |
| scalar lerp | 9: poses:77, inBed:110, bodies:83, mouseMoves:228, daylight:143, storm:40, patterns:38, handing:66, bedding:265 |
| `lerpSpot` | 2: poses:79, inBed:112 |
| step towards 0/1 | 5: crowd:249, crowd:736-741, animalMoves:31, acting:233-236, life:62-64 |
| shortest angle | 5: crowd:608, inBed:422, animalTrack:13, smoothing:73, mouseMoves:268 |
| `(step + alpha) / stepsPerSecond` | 8, 3 of them in crowd (485, 706, 958) |

- For the last row add `secondsOf(frame, config)` beside `Frame`.
- `view.ts:102` is unclamped and `patterns.ts:41` takes edges: check callers before folding them in.
- Keep the infinity and zero-duration handling of the "step towards" copies (`passed` can be `Infinity`).

**3. Ask sim how getting up works.** High value, low risk, about 20 lines. The bed/desk/seat choice of where they end up is written in sim/guests.ts:340-350 and again in crowd.ts:511-530 (bitten.ts:183 has the seat part). `risenBy` (502-509) also encodes how sim counts `riseSteps`. Put `standsUpAt(world, doors, guest, config)` and `risenShare(guest, alpha, config)` in sim/beds.ts. If they drift, people jump as they stand.

**4. One skinned-mesh builder.** Good value, low-medium risk, about 45 lines. figures.ts:159-176 and 223-236 repeat animals.ts `bendWith` and `bendable`: same shader patch, skeleton binding and shadow material. Let `createFigure` use `bendable`. Keep the program cache key distinct per joint count. Add a `castsAndReceives(mesh)` helper for the setup repeated 5 times (crowd:319, geese:54, mice:39, children:425, poseLineUp:126).

**5. Split poses.ts (1333 lines).** Medium value, low risk (moves only). `POSES` and `TOOLS` are already registries.
- `poses/jobs.ts` 164-608 (tools with their poses)
- `poses/feelings.ts` 667-941
- `poses/lying.ts` 943-1080
- `poses/sitting.ts` 1082-1177
- `poses/holding.ts` (cup, laptop) 1179-1254
- an index with the registries

This also stops `tools`, `phone` and `laptop` pulling in everything.

**6. Split inBed.ts:** `openingBed.ts`, `guestBed.ts`, `seats.ts`, and a small `lying.ts` with `Lying`, `mixLying`, `upright`, `layDown`, `headOf`. Medium value, low risk. Rename the unrelated `Lying` in sleeping.ts:12, which has the same name and a different shape. `acting.Doing` and doing.ts's private `Doing` clash too.

**7. Split people.ts and children.ts.** Medium-low value, trivial risk.
- people.ts → `clothes.ts`, `lodgers.ts`, `people.ts`
- children.ts:53-323 (270 lines of shapes) → `childShapes.ts`, leaving the view

Optional: each lodger's head is built twice, for `sleepers` and `dressed` (1149-1154). Sharing it would skip 8 head builds at startup, but `join` disposes its inputs (shapes.ts:409), so it needs a clone. Measure first.

**8. doing.ts (671 lines).** Medium value, low risk.
- Move 117-252 (where to stand for a job, about 135 lines) to `workSpots.ts`.
- Use sim's `middleOf` (doing:90 is identical to sim/world.ts:617) and smoothing's `distance` (doing:165). About 8 lines.
- `player.workIn === 0` followed by `.hold` is a rule repeated in doing.ts:115 and ui/hud.ts:895 (related: sim/press.ts:43). Export one `jobInHand` from sim.

## Suspected bugs

1. **Visitor getting out of bed, the morning after** (medium-high confidence, about one step long). `withVisitorInBed` draws them as kind `guest`; at `leaves` they become kind `visitor` with the same `nameOf`. Every "just got up" guard needs `guest`: crowd.ts:668, 790 and 980-984. So the bed-to-bedside jump (about 1.3 tiles) counts as walking. That gives a huge pace from `speedOf` (459), a lurch, and a heading that doesn't continue from `lay`. Fix: decide by the member having lain, not by kind. Write a failing test first.
2. **The mouse looks at players it shouldn't** (high confidence, cosmetic). mice.ts:57-63 takes the nearest of all players, with no filter for `away` and none for walls. Sim's `nearTo` (scurrying.ts:399-412) and doing.ts:347 do filter.
3. **`placeBetween` ignores the config passed around it** and uses the global `CONFIG` (smoothing.ts:19). Harmless in play.
4. **Stale comment** at crowd.ts:144-145: two doc comments on one field.

Bugs 1-2 change behaviour, so commit them apart from the refactor.

## Leave alone

- **Goose and mouse actors, moods and joints.** They look parallel but differ in gait, tail and wash. A generic animal would cost more than the ~20 lines it saves. Sharing only the leg stretch is fine.
- **`stride.legAt` vs `footAt`:** toe constants differ (1.5 vs 1.3).
- **`sway` in poses vs animalMoves:** opposite sign for the phase argument, so merging invites a silent bug.
- **Render's `Math.hypot` vs sim's `Math.sqrt`:** deliberate in sim, for the same result in every browser. Don't share a render helper into sim.
- **`speedOf` guessing walk or run (465)** instead of sim's `hasRun`: pictures can skip states, and crowd.test.ts:103 covers that.
- **`isReadingAt`, sway and hand-over timing in render:** ARCHITECTURE.md says the reading and the swaying are only drawn; sim keeps no hand-over time.
- **Two shout lengths** (crowd 2 s, inBed 1.6 s): different situations.
- **Numbers and pose functions:** art, not duplication. `...standing()` in most of them is fine.
- **camera, inView, opening, swinging, handing, tools, cigarette, phone, laptop, stance, figures' maths, morningScore (but for `smooth`):** small and cohesive.

Suggested order: 2, 3, 4, then 1a-1e, then the file splits 5-8.
