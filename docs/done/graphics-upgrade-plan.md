# Graphics upgrade plan: from PixiJS to three.js

Draw the inn as a solid, lit 3D place instead of flat tiles, then improve it in rounds. This follows
what we did in Hue And Me (`../hue-and-me/main/docs/done/graphics-upgrade-plan.md` and `characters-plan.md`),
using its working code where it fits and skipping what it tried and dropped.

> **Under way,** after stage 2 of `multiplayer-core-plan.md` and before its stage 3: the user played the new
> game and approved it, apart from how it looks. The core plan did or replaced stage 0 and items 1.1, 1.2,
> 1.9, 1.11 and 1.12 here. There is no `?view=3d`: the new game is 3D from the start. Where an item
> names `roomState`, `roomLoader.ts` or PixiJS, read the new core instead. There are no Tiled maps either:
> scenery (1.3) is written as data beside the rooms.
>
> **The order now, biggest difference first:**
>
> 1. Light and the finish: 1.8, 2.2, 2.3, 2.5, with 1.10 and 2.1 to keep it fast. **Done.**
> 2. Surfaces: 1.4 and 2.4. **Done.**
> 3. Furniture and things to look at: 1.3, 1.5, 1.6 and 5.2. **Done.**
> 4. People: 1.7, then 4.1 to 4.4. **Done.**
> 5. The rest in order. After 4, stop and compare with Hue And Me side by side.

Work through the stages in order. Each item is one PR unless it says otherwise. The flat game stays the
default until 1.12, and every stage leaves the game playable, so we can stop after any of them.

## Choices made

- **Camera:** Hue And Me's diagonal view, from the south-east. North and west walls stand tall at the
  back; south and east walls are cut low. Most doors, and the key rack, are on north walls, so they face
  the camera. Between the lobby and the hallway there is a door in a west wall, and on its other side an open
  doorway in the low east wall.
- **Look:** smooth and softly lit, like Hue And Me. The pixel art goes. This replaces the decided 640×360
  integer-scaled, nearest-filtered policy in `ARCHITECTURE.md`.
- **Text and UI:** HTML over the 3D picture, and PixiJS is removed. Hue And Me kept it for its many
  floating labels; the inn has four pieces of UI (clock, prompt, dialogue, cleaning bar), and text that
  changes was slow in PixiJS there.
- **TDD:** no exceptions. Most 3D code can be tested in Vitest without a screen, as Hue And Me's
  `store3d.test.ts` does. Shaders need a graphics card, so each starts with a failing Playwright test of
  what it should do on screen (wet mud is shinier than the floor). How good it looks is judged by eye.

## How it lines up

The simulation keeps its coordinates, in pixels, and knows nothing about 3D. One 32 px map tile is one
3D unit: sim x goes east, sim y south, and height is up. Collisions, saves, door zones and test positions
don't change. Two things do:

- **Movement keys go by the screen,** as in Hue And Me: up walks up the screen, which is north-west in the
  map. Only the direction handed to the simulation turns, for keyboard and gamepad alike.
- **Anything drawn over the world** (the prompt, the cleaning bar) finds its place with one tested
  function from a map point and height to the screen.

## Rules for every item

- **Looks only.** No change to game rules, timing, collisions or interaction ranges. The turned movement
  keys (1.2) are the one exception. Adding scenery data to the maps is fine.
- **Room condition stays readable.** Players judge a room by looking, with no status labels. Mud,
  an unmade bed, things on the floor and a missing key must be clear at every hour, night included.
- **Nothing decorative looks like a job.** Mud is a thing to clean here, so no decorative footprints,
  spills or drips on floors.
- **Acting follows the game.** Nobody waits for an animation, and moving drops a pose at once.
- **Made while loading.** All rooms, people and shaders are built before play, behind a loading screen.
- **Still versions.** Moving effects stop with the system's reduced-motion setting.
- **It stays smooth.** 60 fps on the development Mac. A costly effect gets a place in the quality steps,
  or is dropped.
- **Done means:** `npm run prettier; npm run lint; npm run test`, the Playwright suite, and screenshots of
  the hallway and both bedrooms at 5:32 AM, midday and night.

## For later rounds, from the light

- Pass every new lit material through `lights.light(material)`, and call `shadeWindowLight` on furniture
  that should block light from the windows. Keep tall furniture off the patches of sun.
- Never change the number or order of lights, as every shader would be made again during play.
- Give any surface its look with `cover(shape, pattern, gloss)`, and brass with `POLISHED`. Wood for furniture
  is ready. A new pattern costs about 2 MB and some start-up time.
- Thin straight lines along the walls run at exactly 1:2 on screen and break into dots. Patterns are read twice
  to hide it; avoid modelling thin edges.
- Window reflections in the varnish ignore furniture and people (2.6 may fix that).
- Floors and walls cost no measurable time. Two windows at once take about 13 / 16.4 ms, old and new alike, so
  there's little room left. The glow is the only clear cost found, up to 1 ms.
- New decoration goes in a room's `scenery` in `src/sim/rooms.ts`, away from lamps. On walls that face east,
  keep it above 1.3 tiles, or it hides a carried key. Rug lines need to be at least 0.06 tiles wide.
- `facingCamera` drops triangles the camera never sees. It's only for things that cast no shadow and never turn.
- A midday frame with two people is 42 draws and 72,000 triangles in the hallway, 35 and 83,000 in room 2. Two
  windows at once sit at the 60 fps limit on a busy Mac, and one window is far from it.
- A new pose is an entry in `POSES` (`poses.ts`) and a line in `deedOf` (`doing.ts`). `?new&poses` shows it by
  itself. Eyes, brows and mouth have bones. A person's shaders use 116 of the 256 vertex vectors every card has.
- People's materials come from `surfaces.makeMaterial()`, one each, with joints sent as plain numbers: three.js's
  own way, a texture per person per frame, cost 0.9 ms with two windows.
- Custom shaders need three.js's tone mapping and colour space parts, or the plainest step shows them wrong.
- Things that only glow or fade get a `raycast` that does nothing.
- The plainest step (no shadows, window light or finish) is what browser tests mostly see, and must stay
  cheap: the whole Playwright suite takes about 85 s.

## Stage 0: solid ground

- [x] 0.1 **Fix the browser tests.** 3 of 15 fail today, every run, all in `e2e/key-rack.spec.ts`.
      "assigns room-1" expects the player at x = 96, but `d2cefb9` moved that marker to 128. The cause
      of "recovers from a leaking room" and "cleans the guest's trail" isn't found yet.

      These tests are our main proof that the move breaks nothing.

- [x] 0.2 **Make the checks cover everything.** The unquoted `src/**/*.ts` in `package.json` only reaches
      one folder deep, so `src/ecs/systems/` is never linted or formatted, and `src/render/three/`
      wouldn't be either. Quote the patterns and fix what appears (5 lint errors, 4 unformatted files).
- [x] 0.3 **Type-check `src/`.** Nothing runs `tsc` now, and it reports errors in 7 files under `src/`. Add
      `npm run typecheck` for `src/`, and leave the test files' errors for later.
- [x] 0.4 **Loading a room stops drawing it.** `roomLoader.ts` makes tile sprites as it sets up collisions
      and fixtures. Split them, so a view draws whatever `roomState.activeMapKey` says. This also
      covers part of "Separate persistent world state from the active map view" in `tech-debt.org`.

## Stage 1: the same game in 3D

Everything here sits behind `?view=3d` until 1.12. Hue And Me did this in one 5,000-line commit; here it's
split so each part can be reviewed.

- [x] 1.1 **The coordinates.** `src/render/three/space.ts`, pure, adapted from Hue And Me's `space.ts` and
      `iso.ts`: map to 3D and map to screen, tested against a real three.js camera at several positions
      and window sizes.
- [x] 1.2 **A blockout.** The 3D canvas under the PixiJS one, with a plain floor, a box for each collision
      wall, simple figures and a camera that follows the manager. Movement keys go by the screen in this
      view only. Maps without scenery (the test maps) keep this look.

      **Stop here and look.** Walk around and judge the zoom, scale and controls before any art is made.

- [x] 1.3 **Scenery data.** A `scenery` object layer in the Tiled maps with floors, walls, doors and props,
      each with a kind and style. Parsed and validated like the navigation markers, with clear errors.
      Collision objects stay as they are.
- [x] 1.4 **Rooms.** Floors, walls with thickness, skirting, door frames and the bathroom doorway. South and
      east walls are cut low. So is the wall between bedroom and bathroom, which would otherwise hide the
      bathroom behind it.
- [x] 1.5 **Furniture** (a PR per room): hallway chests, vase and cacti; bedroom wardrobe, pictures, rug,
      vases and plants; bathroom toilet, sink, bath, curtain and mat.
- [x] 1.6 **Things you use.** Bed (made and unmade), leak with its puddle and bucket, mud, the key rack and
      the carried key. Each state as clear as it is now.
- [x] 1.7 **People.** The manager with his moustache, navy suit and badge, and the guest as a different
      person, soaked, rather than a tinted manager. They turn, walk and stand.
- [x] 1.8 **Light and time of day.** Sun, sky and lamps follow the game clock, replacing the dark overlay.
- [x] 1.9 **UI in HTML** (a PR each): clock, interaction prompt, dialogue, cleaning bar.
- [x] 1.10 **Automatic quality and a loading screen,** from Hue And Me's `quality.ts`.

      Quality is done. **The loading screen is put off:** everything takes about 0.12 s to build on an M3.
      Add it when that grows noticeable, or with the packaged game (core plan, stage 5).

- [x] 1.11 **Test the 3D view.** The full Playwright suite with `?view=3d` (the three tests that walk with
      arrow keys need the turned directions), a whole playthrough of each
      choice (room 1, room 2 not made up, room 2 made up, turned away), and the packaged Electron app.

      Replaced by the core plan: there is only the 3D view, so all of `e2e/` tests it, and
      `test/sim/story.test.ts` plays the whole story.

- [x] 1.12 **Switch over.** 3D becomes the only view. Remove PixiJS, the tile drawing, unused sheets and
      `?view`. If 3D can't start, say so. Update `ARCHITECTURE.md`.

      Done by the core plan. `needsWebGL` in `src/ui/words/` is what says so.

## Stage 2: light and materials

- [x] 2.1 **A speed test.** A fixed scene with frame times, after `perf-store.mjs`. Write the starting
      figures here, and compare later changes side by side with the code before them.

      `node scripts/perf-inn.mjs http://localhost:5173/ 8`, headless Chrome on an M3 and mains power, after
      round 1. Time to draw a frame in ms, median / 95th percentile, where 60 fps allows 16.7:

      | Scene              | Frame       | Graphics card |
      | ------------------ | ----------- | ------------- |
      | Hallway, 5:32      | 5.4 / 8.6   | 3.7 / 6.4     |
      | Hallway, midday    | 7.9 / 11.5  | 5.4 / 8.4     |
      | Room 2, 5:32       | 8.1 / 11.6  | 5.4 / 8.5     |
      | Room 2, midday     | 8.3 / 11.3  | 5.5 / 8.0     |
      | Two windows, each  | 11.2 / 14.4 | 3.4 / 6.6     |

      The same code varies a lot between runs, so compare old and new back to back. If room is needed,
      starting at 1.5 sharpness instead of 1.75 saves about 1.5 ms with two windows.

- [x] 2.2 **Windows.** The rooms have none, so there's no daylight to see. Add them to the north and
      west walls, with light falling across the floor.
- [x] 2.3 **Lamps.** Wall and bedside lamps with warm pools of light. At 5:32 AM the inn should be warm lamps
      against a cold blue dawn.
- [x] 2.4 **Materials.** Varnished boards, striped wallpaper with slight sheen, glazed tiles, brass, linen.
- [x] 2.5 **The finish.** Corner shading, glow and colour in one pass, from `post.ts`.
- [ ] 2.6 **Floor reflections,** faint, from `reflections.ts`.

      Left out for now (2026-12-25), as it doesn't cost little:

      - A mirrored picture draws all that is in view once more. That is some 40 draws and 80,000 triangles in a frame,
        and two windows at once are at the limit of 60 fps already.
      - Looking it up in the finished picture draws nothing twice, but reads the depth many times for each pixel of the
        floor, which is most of the screen. The finish doesn't know which pixels are floor either.
      - Neither could be measured where it was looked at, without a graphics card.

      The varnish shows lamps and windows as it is, worked out in the shader (`GLEAM` in `surfaces.ts`). What is missing is
      furniture and people in it. If it is tried, try the second way on the Mac first, with a place in the quality steps.

## Stage 3: water and the storm

Water was to be the first day's main problem, as paint is in Hue And Me. Since the leak is gone, it is only
what the storm brings in.

- 3.1 **The leak.** Dropped 2026-12-20: there is no leak any more, by `docs/done/first-guest-plan.md`. Was: a damp
  ceiling patch, drops that fall and splash in time with the drip sound, and ripples in the puddle.
- 3.2 **Containing it.** Dropped with it. Was: the bucket goes down, drops land in it, and the water in it
  ripples. The room must look usable but not repaired.
- [ ] 3.3 **Mud.** Wet, shiny footprints that shrink as they're scrubbed.

      The wet, shiny footprints are there (`mud.ts`). They stay as large until they are gone.

- [x] 3.4 **The soaked guest.** Dark wet clothes, flat hair, drips off the coat. Any water on the floor stays
      the cleanable kind the game already makes.

      The clothes, the hair and beads on the coat came with 1.7 and 4.3 (`people.ts`). The drops that fall off it are in
      `dripping.ts`.

- [x] 3.5 **After the storm.** Wet windows and dripping eaves that clear through the first morning. Weather
      on other days waits for the world seed, which `ARCHITECTURE.md` leaves open.

      The storm itself, with rain on the windows, is item 1 of `docs/done/opening-scene-plan.md`. Dripping eaves are left.

      The eaves drip past the windows, and the glass dries through the first morning after it: `drying.ts`, and the
      panes in `shine.ts`.

## Stage 4: people who act

Poses as pure, tested functions, as in `acting.ts`, with three.js only applying them.

- [x] 4.1 **The pose layer,** and `?poses` to line every pose up for screenshots.
- [x] 4.2 **Manager's work:** scrubbing, making a bed, placing the bucket, taking and handing over a key.
- [x] 4.3 **Guest's feelings:** shivering while waiting, relief at a key, dismay at the leak, crossed arms when
      complaining, slumped shoulders when turned away. Both people face each other to talk.
- [x] 4.4 **Idle life:** blinking, breathing, a look round.

      What the rules don't record, so the picture can't know: when a key changed hands (it's noticed when the
      holder changes), and who brought the bucket (with two on one leak, it goes to the first in the list).

## Stage 5: rooms with character

- [ ] 5.1 **Plain and nice rooms.** The two bedrooms differ by little more than a rug.
      Make room 1 tired but honest (worn boards, faded paper, thin blanket) and room 2 clearly better.
- [x] 5.2 **A real reception.** A desk, bell, guest book and lamp, kept clear of where people walk. Since
      2026-12-19 it is in a room of its own: see `docs/done/front-desk-plan.md`.
- [x] 5.3 **Door numbers** to match the keys, on the two doors at the back of the hallway.

      On the doors of all guest rooms: `doorSigns.ts`.

- [x] 5.4 **Small life:** curtains that stir, a ticking clock showing the game's time, dust in sunlight.

      The clock hangs in the lobby since `docs/done/front-desk-plan.md` (`clocks.ts`). Curtains stir in the shader of
      all that hangs on walls (`stirring.ts`), so they cost no drawing of their own. The dust is in `dust.ts`.


## Stage 6: moments

- [x] 6.1 **Doors that open,** with a quick fade between rooms, never delaying control.
      Replaced by the one map (`docs/done/one-map-plan.md`): doors swing open and shut, and one walks from room to room.
- [x] 6.2 **Payoffs:** the bell shakes as it rings, coins at payment, a glint on a freshly made bed.

      `deskBell.ts`, `coins.ts` and `glint.ts`.

- [x] 6.3 **Camera:** a smooth follow, and a slight push in during conversations.

      It follows by `view.ts`, as it did. The push in is in `closeUp.ts`.

## Using Hue And Me's code

Copy and adapt, rather than share a package: the two games will drift apart.

| Take                                                         | Leave                                             |
| ------------------------------------------------------------ | ------------------------------------------------- |
| `space.ts`, `iso.ts`, `camera.ts`                            | `stations.ts`, `cans.ts`, `paint.ts`, `gauges.ts` |
| `builder.ts`, `batching.ts`, `quality.ts`, `upscale.ts`      | `street.ts`, `shopfronts.ts`, `passersBy.ts`      |
| `post.ts`, `reflections.ts`, parts of `finishes.ts`          |                                                   |
| The approach of `materials.ts`, `acting.ts`, `characters.ts` |                                                   |

Copied code comes in with its tests, or with new ones written first.

## Already learned there

Tried and dropped, so not in this plan: bounced light (flat, slow), shadows from lamps (barely visible,
10-30% slower) and the miniature blur (too subtle).

What caused hitches:

- **Changing the number of lights** rebuilds every lit shader. Every room here must have the same number,
  with spare ones unlit, or each door will stutter.
- **Freeing the last material using a shader** throws the shader away. Keep all rooms built, and hide them.
- **Building shapes during play.** Mud appears mid-game, so make its shapes while loading.
- **One material on both single and grouped meshes** makes three.js redo its shader on every draw.
- **Measuring only in Chrome** hid problems that Safari had.

## Riskiest parts

| Part               | Risk                                   | If it goes wrong                              |
| ------------------ | -------------------------------------- | --------------------------------------------- |
| 1.2 Long hallway   | It runs off screen as a diagonal strip | Zoom out a little, and look ahead when moving |
| 1.2 Controls       | Walking along walls takes two keys     | Offer keys that follow the walls instead      |
| 1.5 Furniture      | Built from code, it looks crude        | Use bought or Blender models for key pieces   |
| 1.7 People         | They lose the sprite's charm           | Bigger heads; keep moustache, suit and badge  |
| 1.8 Night          | Mud is too dark to see                 | Raise the darkest light level                 |
| 1.11 Browser tests | Too slow without a graphics card       | Run them at the lowest quality                |
| 4 Acting           | Arms hide the thing being worked on    | Use the arm further from the camera           |
