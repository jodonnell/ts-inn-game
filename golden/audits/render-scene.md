I read every file in scope in full. I ran nothing, so line savings are estimates. There are no runtime import cycles in src/render (checked by script), and `index.ts` is 2 lines of `export {}`.

## Suspected bugs (small; fix separately from the refactor)
1. **Bag, big-bag and empty-cup shapes are never preloaded.**
   - `innScene.ts:1256-1262` puts mud, linen and towels into `crowd.spares` so the graphics card has them before play. `shapeOfBag`, `shapeOfBigBag` (822-823) and `emptyShape` (434) are missing, so each is first uploaded mid-game.
   - `emptyShape` is also missing from `dispose` (1485 adds only the bags), so it isn't freed if no used cup is on screen then.
   - Cause: each loose kind is listed by hand in three places: `showThings` 946-968, `spotsToSee` 1149-1164 and the spares.
2. **Small lamps get no halo in a room without wall lamps** (`shine.ts:559` tests only `room.lamps`, but `haloShape` also draws `smallLampSpots`). This is latent: every room in `rooms.ts` has a wall lamp today.
3. **The lamp patch can fail silently.** `lights.ts` uses `replaceAll("shine += pointLights[ i ].color", …)` on text written in `surfaces.ts` GLEAM and `flood.ts` GLINTS. Rewording either would bring back shine through walls with no error, whereas every `replaceIn` throws. Share the string as a constant.
4. **A doc comment is orphaned** at `innScene.ts:177-183`: the text for `BELOW_HAND` sits above `TURNS_PER_SECOND`.

I found no other real leak. Room and person materials, passes and textures are all disposed.

## 1. innScene.ts: split it (highest value, medium risk)
`createInnScene` is one closure of about 1,280 lines. It is the most-changed render file: 82 commits in 60 days, next is 42.

| Lines | Section | Closes over | Proposed module |
|---|---|---|---|
| 245-337, 1264-1366 | flash, lamps going out, dark rooms, stoves, fuses, glows | lights, shine, `goingOut`, `screens`, `darkRooms`, `airOf`, rooms | `innLight.ts` (~230) |
| 339-427 | room materials, `meshOf`, building rooms | surfaces, lights, shine | `innRooms.ts` (~100) |
| 429-479 | props for the crowd | shapes, `meshOf` | `props.ts` (~50) |
| 481-595 | beds, slept-in quilts | `crowd.underQuilt`, spares | `bedViews.ts` (~115) |
| 596-757 | coffee, desk laptops, bins, cans, rail, shelves | `fixtures[]`, `crowd.isWorking` | `fixtureViews.ts` (~160) |
| 646-675, 759-790, 972-1007 | phone, machines, clocks, bedding | `crowd.handsetOf` | beside `deskPhone`, `washing`, `clocks`, `bedding` |
| 792-970, 1131-1166 | loose things, `spotsToSee` | `crowd.keyOf`, `materialOf`, inn | `looseThings.ts` (~215) |
| 1013-1050, 1168-1207 | hooks, racks, reserved signs, keys | crowd, `isDrawn` | `keyViews.ts` (~90) |
| 1051-1130 | door signs, cards, see-through doors | hooks, rooms | `doorSignViews.ts` (~80) |
| 1209-1254 | mud, leaves | inn | `mudView.ts` (~45) |

That leaves about 300 lines: build, ordered `show`, quality and dispose.

**Interface**
- A natural one exists. `crowd`, `children`, `mice`, `geese`, `goalMarks` and `flood` already return `{group, show, dispose}`, but with differing `show` arguments, e.g. `(frame, shown, seconds, isCalm)` against `(state, alpha, maps, isCalm)`.
- Suggested: `type Moment = {frame, drawn, maps, own, playerId, seconds, isCalm}` and `type Part = {show(moment), dispose?}`.
- Builders take a `Stage = {world, config, meshOf, materialOf, roomOf, inn}`.
- `seconds` is currently worked out 4 times (328, 786, 1176/1414, 1339), some zeroed when calm. Keep those differences.

**Keep `show` as an explicit sequence, not a loop over parts.** The order matters:
- dark rooms before lights
- doors before keys (`isDrawn`)
- crowd before fixtures, phone, keys and things
- `lights.follow` before `lights.carry`
- only the crowd and fixtures get `drawn` (with the visitor in bed); the rest get `current`

**Small gains on the way**
- Bins (678-693) and cans (696-710) are the same code. With coffee, rail and shelves they are five versions of "several meshes, some visible": one helper saves ~25 lines.
- One table of loose kinds (state, shape, size, hand offset) would feed `showThings`, `spotsToSee` and spares. It fixes bug 1 and saves ~25 lines.

Do it one part per commit. Tests go through `createInnScene` and mesh names, so names must not change.

## 2. Have `buildRoom` return an object (high value, medium risk)
- `room.ts` returns a bare `Group` and hides the rest in three module-level WeakMaps (`doorsOf`, `partsOf`, `disrepairOf`).
- `innScene` finds parts again by name, 6 times (381, 390, 398, 1011, 1090, 1108), mostly with `!`.
- `partsByWall` is computed in both files (`room.ts:394`, `innScene.ts:393`).
- Return `{group, sides, leaves, parts, showDoors, showDisrepair, standingDoors}`.
- Cost: `poseLineUp.ts` and about 5 test files. The tests also use mesh names, so keep them.
- Split the ~160-line `buildRoom` in the same change. Door drawing (`openDoorway` to `drawDoor`) can move to its own file.

## 3. Shared helpers (low risk, do first)
- **Mesh setup:** `frustumCulled = false` is set at 19 sites in 11 files, with the same explanatory comment in 8. One `readyMesh(shape, material, name, {casts, receives})` saves ~50 lines.
- **Easing and mixing:**
  - `smooth(share)` is written identically in `poses.ts:73`, `powerCut.ts:25` and `morningScore.ts:50`.
  - 15 files import it from the 1,333-line `poses.ts`, among them `storm`, `headlights` and `swinging`.
  - Linear mix is redefined in `daylight:143`, `storm:40`, `patterns:38`, `poses:77`, `mouseMoves:228` and `bodies:83`.
  - Move both to `easing.ts` (~30 lines). Leave `view.ts` `ease` (unclamped) and the 3-argument `smooth` in `patterns.ts`.
- **"Which floor is this on":** `sim/reach.isWithin` is written out by hand in `lights.floorUnder` (49), `hangings.kindOf` (789), `flood.seepAt` (363) and `ornaments.heightUnder` (432). ~24 lines.
- **Room bounds:** min/max over floors appears in `lights.boundsOf` (139), `lights.moveTo` (287), `flood.rectOf` (516) and `view.drawnPart` (31). Use `around(floors.map(areaOf))` from `areas.ts`. ~25 lines.
- **Turned shape facing south:** `spindle({x:0,z:0}…).rotateX(π/2).translate(x,y,z)` appears about 16 times in 13 files. `washing.onFront` is already a local version. A `knobAt` or `turnedSouth` in `shapes.ts` saves ~40 lines. The coat buttons in `hangings.ts:654` and `managerThings.ts:72` are the same shape.
- **Merge then dispose** by hand at `shine.ts:464`, `shine.ts:507` and `wallThings.ts:305` is exactly `join`.
- **`litter.ts`:** `.translate(0, RUG_HEIGHT + 0.002, 0)` 7 times; make it `onRug`.
- **Tufted padding** maths is duplicated in `beds.ts:103` and `seats.ts:97`.
- **Colours:** `beds.ts:26` `WOOD` equals `MAHOGANY`; `IRON` 0x2b2f35 is defined 3 times (`things`, `washing`, `coffee`).

## 4. File names and dispatch (medium value, low risk, pure moves)
- **`things.ts` (766)** no longer says what it holds. Split into:
  - tool shapes and drop, 100-279 → `toolShapes.ts`
  - mud → `mudShape.ts`
  - keys, rack and number plates → `keys.ts`
  - door signs and cards → `signs.ts`, or `doorSigns.ts` if that gets too big. The five card functions there become one table.
- **`hangings.ts` (829):** ~290 lines (89-380) are painting data → `paintings.ts`; curtains and valance could go too.
- **`litter.ts` (598):** also holds bins, the can, the street bin and closet linen (from 214) → `bins.ts`, `linen.ts`.
- **`wallThings.ts`** is only windows and lamps → `windowsAndLamps.ts`. **`managerThings.ts`** is only wall hangings.
- **Dispatch is mostly consistent:** `FURNITURE`, `MAKERS` and litter `SHAPES` are exhaustive Records. Only `hangings.shapesOf` is a `switch` whose `default` means "a picture". A Record is optional.

## 5. Shaders (low to medium value)
- The "keep the old `onBeforeCompile`, chain the cache key" wrapper appears 4 times (`lights:196`, `windowLight:230`, `figures:160`, `animals:176`). A `patchShader(material, keyOf, change)` in `shaders.ts` saves ~20 lines. `keyOf` must stay a function, as `windowLight`'s key changes with plain mode.
- `bendWith` in `figures.ts` and `animals.ts` is the same function apart from the joint count and key prefix. Merging saves ~20 lines.
- In `finish.ts`, `createSmoothing` repeats the shared `VERTEX`, and the glow's 9-tap blur is written twice (~12 lines).

## Leave alone
- **GLSL `hash`/`noise` in shine, flood, surroundings and finish:** different constants, so merging changes the picture.
- **`vPlace`, `vLampAt`, `vWater`:** the same value three times, but plain mode omits `vPlace`, and compile order and cost matter.
- **Three BRASS colours** (`shapes`, `things`, `wallThings`) and the two `plump`/`pillow` versions: deliberately different.
- **Long builders full of numbers** (furniture, doors, bathroom, seats): that is data, and splitting adds only indirection.
- **`...([a, b] as const)` spreads** (268 lines on their own in src/render): ugly, apparently there to keep Prettier from giving every argument its own line. Changing `block`/`rod`/`spindle` signatures would touch nearly every shape file for looks only. Don't add more.
- **`flood.ts`, `patterns.ts`, `finish.ts`, `outline.ts`:** long but each does one thing. `gameView.ts` is an acceptable orchestrator.
- **`poseLineUp`'s second `InnScene`:** small and separate on purpose.
- **Global `CONFIG` in some shape files, a passed `config` in others:** inconsistent but harmless while units are fixed.

## Suggested order
Bugs → section 3 helpers → file moves (4) → `buildRoom` object → innScene parts (loose things, beds and fixtures, keys and signs, light last) → shader helper.

Net saving is roughly 300 lines. The real gain is `innScene.ts` going from 1,496 to about 300-400 lines.
