# Opening scene plan

Build the opening described in `day-1-vertical-slice.md` (deleted since), on top of the new 3D game from the `upgrade-graphics`
branch. Work through the items in order. Each item is one PR.

- [x] 1 **The storm.** Lightning and thunder, with rain and a dark, stormy sky outside every window. It's still
      going when the game opens, lasts the whole first day, and clears in the night after. A flash lights the room through its
      windows, and its thunder follows. Both players see and hear the same strikes. Flashes are soft, never
      rapid, and calmer with the system's reduced-motion setting. The thunder sound is our own, made in code.
      This replaces the weather half of 3.5 in `graphics-upgrade-plan.md`.
- [x] 2 **Bedroom.** The manager's room, with a bed, a window and a door to the front desk. New games start
      there. The door leads behind the desk of the lobby since 2026-12-19: see `front-desk-plan.md`.
- [x] 3 **Scene timeline.** The timed steps as tested logic, with the player's controls locked until the end.
      The bell goes from one ring to three.
- [x] 4 **Black screen and sound.** Start in black with the bell and thunder, then show the room.
- [x] 5 **Storm light.** A dark bedroom, with faint window light, and the storm's flash and thunder at their
      set moments.
- [x] 6 **In bed.** The manager lies in bed, shouts "One minute!" in English or Spanish, then gets up.
- [x] 7 **Staff texts.** The sick call and the resignation, on a phone by the bed.

## Decided

- The scene can be skipped.
- In co-op, both players watch the same scene.

## For later items

- **Where the scene is:** `sceneAt(state, alpha)` in `src/sim/scene.ts` gives `{ part, seconds, share }`, how far
  it is into that part, or null once play has begun. It needs only the state. `SCENE_PARTS` lists the parts in
  order, and `scene` in `src/sim/config.ts` how long each takes.

  | Part            | From   | What to draw                                     |
  | --------------- | ------ | ------------------------------------------------ |
  | `bell`          | 0 s    | Black. The bell rings once                       |
  | `thunder`       | 2 s    | Black. Thunder, as it starts                     |
  | `moreBells`     | 4.5 s  | Black. The bell rings as it starts, and 0.7 s on |
  | `dark`          | 6 s    | The picture appears, with the manager in bed     |
  | `lightning`     | 7.5 s  | Lightning, as it starts                          |
  | `secondThunder` | 8.5 s  | Its thunder, as it starts                        |
  | `shout`         | 10 s   | "One minute!"                                    |
  | `texts`         | 11.5 s | Still in bed: the text, at once                  |
  | `getUp`         | 19 s   | They get up                                      |
  | Play            | 20.5 s | `sceneAt` is null                                |

- The sounds and the light of the flash are there already: see `sceneRings` and `sceneStrikes`. The first
  thunder's lightning is 0.6 s before it, behind the black screen.
- **What the scene looks like:** `openingAt(state, alpha)` in `src/render/opening.ts` gives how much of the
  picture is seen, how far the lamps are on (`lit`), and how much is left of the scene's own light. All of it
  comes from the state. After a skip it goes on from where the scene was cut to play, in a third of a second.
  Anything else the scene lights, like the glow of the phone, can fade out with `left`.
- The black is the canvas itself, darkened by `src/render/gameView.ts`. It hides nothing that the UI draws, so
  whatever the UI gets for the scene must not show before `dark`.
- **Who is in bed:** `inBedAt(bed, state, alpha, isCalm)` in `src/render/inBed.ts` gives how someone lies and what
  covers them, or null in play. It goes by who stands at `by-bed` and `by-daybed`; anyone else just stands. After a
  skip they get up in the same third of a second as the light comes up. The quilt and the blanket are the ones of
  play, moved by `src/render/bedding.ts`.
- In `texts` the manager is up on the left hand, with the head at about (1.7, 1.3, 4.8) in tiles, and looks at
  (2.5, 0.6, 4.4), on the nightstand, where the phone is. `headOf` gives the head at any moment. No pose reaches
  for the phone.
- "One minute!" stays for 2.6 seconds, so for 1.1 seconds into `texts`, beside the first text. It is `Hud.shout`,
  over the manager's head (`overManager` in `src/ui/Floating.tsx`).
- **The texts:** `sceneTexts` gives the steps at which they come. `Hud.texts` says which are there, and
  `src/ui/StaffTexts.tsx` shows them. All the words of both must be readable in `texts` at 3 words a second, in
  either language: `test/ui/words.test.ts` checks it.
- The phone is the `phone` on the nightstand in `src/sim/rooms.ts`. Its screen is a mesh of its own, seen only while
  `openingAt` gives a `phone` above 0. Its buzz comes from `node scripts/make-buzz.mjs`.
- The colours of the dark room are `UNLIT` in `src/render/storm.ts`. The bedside lamp comes on with all others as
  `getUp` starts, over a second. To have it come on alone needs a level for each lamp in `lights.ts`.
- In the scene the HUD has only a "Skip" button in the lower right corner, and only once a key or the mouse is
  used. Keep the shout and the texts clear of it. `Hud.scene` is null once play has begun.
- The state's `step` never stops, so movement and rain go by it. `playFrom` is the step play began at, or null in
  the scene. Anything that goes by the inn's time, as the clock and the storm do, uses `playStepAt`.
- A press of interact asks to skip the scene, and a player who has asked has `skips`. A cut can come at any
  moment, so nothing may count on having seen `getUp`. `hush` in `src/ui/sounds.ts` then fades all sounds out.
- Games start at play, unless `scene: true` is asked for, as `src/newGame.ts` does. Browser tests press Play with
  `startNewGame`, and skip the scene with `skipScene`. Windows with `?seat=` start without Play.
- After the scene, lightning goes on by chance, 12 seconds later at the soonest. Strikes of play at set moments can
  go in `storm.firstStrikes` in `src/sim/config.ts`.
- The thunder comes from `node scripts/make-thunder.mjs`.
- There's no sound of rain yet. It needs a sound that goes on and follows how strong the storm is, where
  `src/ui/sounds.ts` has only sounds that play once.
- Browser tests that compare two pictures of a game should wait for `betweenFlashes` first.
- The bedroom is the map `manager-room`. Players start at its markers `by-bed` and `by-daybed`, where they would get
  up from the bed and the daybed. `playerStarts` in `src/sim/rooms.ts` has four places, and more players share them.
- The bell is heard in this room too: see `hearsBell` in `src/sim/opening.ts`.
- Tests of games that start in the hallway use `test/sim/hallwayStart.ts`, and browser tests `goToLobby` and
  `goToHallway`.
