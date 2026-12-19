# Opening scene plan

Build the opening described in `day-1-vertical-slice.md`, on top of the new 3D game from the `upgrade-graphics`
branch. Work through the items in order. Each item is one PR.

- [x] 1 **The storm.** Lightning and thunder, with rain and a dark, stormy sky outside every window. It's still
      going when the game opens, and clears through the first morning. A flash lights the room through its
      windows, and its thunder follows. Both players see and hear the same strikes. Flashes are soft, never
      rapid, and calmer with the system's reduced-motion setting. The thunder sound is our own, made in code.
      This replaces the weather half of 3.5 in `graphics-upgrade-plan.md`.
- [x] 2 **Bedroom.** The manager's room, with a bed, a window and a door to the front desk. New games start
      there.
- [x] 3 **Scene timeline.** The timed steps as tested logic, with the player's controls locked until the end.
      The bell goes from one ring to three.
- [ ] 4 **Black screen and sound.** Start in black with the bell and thunder, then show the room.
- [ ] 5 **Storm light.** A dark bedroom, with faint window light, and the storm's flash and thunder at their
      set moments.
- [ ] 6 **In bed.** The manager lies in bed, shouts "One minute!" in English or Spanish, then gets up.
- [ ] 7 **Staff texts.** The sick call and the resignation, on a phone by the bed.

## Decided

- The scene can be skipped.
- In co-op, both players watch the same scene.

## For later items

- **Where the scene is:** `sceneAt(state, alpha)` in `src/sim/scene.ts` gives `{ part, seconds, share }`, how far
  it is into that part, or null once play has begun. It needs only the state. `SCENE_PARTS` lists the parts in
  order, and `scene` in `src/sim/config.ts` how long each takes.

  | Part            | From   | What to draw                                      |
  | --------------- | ------ | ------------------------------------------------- |
  | `bell`          | 0 s    | Black. The bell rings once                        |
  | `thunder`       | 2 s    | Black. Thunder, as it starts                      |
  | `moreBells`     | 4.5 s  | Black. The bell rings as it starts, and 0.7 s on  |
  | `dark`          | 6 s    | The picture appears, with the manager in bed      |
  | `lightning`     | 7.5 s  | Lightning, as it starts                           |
  | `secondThunder` | 8.5 s  | Its thunder, as it starts                         |
  | `shout`         | 10 s   | "One minute!"                                     |
  | `texts`         | 11.5 s | Still in bed: the two texts                       |
  | `getUp`         | 18 s   | They get up                                       |
  | Play            | 19.5 s | `sceneAt` is null                                 |

- The sounds and the light of the flash are there already: see `sceneRings` and `sceneStrikes`. The first
  thunder's lightning is 0.6 s before it, where the black screen is to hide it.
- The state's `step` never stops, so movement and rain go by it. `playFrom` is the step play began at, or null in
  the scene. Anything that goes by the inn's time, as the clock and the storm do, uses `playStepAt`.
- A press of interact asks to skip the scene, and a player who has asked has `skips`. A cut can come at any
  moment, so nothing may count on having seen `getUp`. `hush` in `src/ui/sounds.ts` then ends all sounds.
- Games start at play, unless `scene: true` is asked for, as `src/newGame.ts` does. Browser tests skip the scene
  with `skipScene`.
- After the scene, lightning goes on by chance, 12 seconds later at the soonest. Strikes of play at set moments can
  go in `storm.firstStrikes` in `src/sim/config.ts`.
- The thunder comes from `node scripts/make-thunder.mjs`.
- There's no sound of rain yet. It needs a sound that goes on and follows how strong the storm is, where
  `src/ui/sounds.ts` has only sounds that play once.
- Browser tests that compare two pictures of a game should wait for `betweenFlashes` first.
- The bedroom is the map `manager-room`. Players start at its markers `by-bed` and `by-daybed`, where they would get
  up from the bed and the daybed. `playerStarts` in `src/sim/rooms.ts` has four places, and more players share them.
- The nightstand is empty but for a mug at the back, so the phone fits in front of it.
- The bell is heard in this room too: see `hearsBell` in `src/sim/opening.ts`.
- Tests of games that start in the hallway use `test/sim/hallwayStart.ts`, and browser tests `goToHallway`.
