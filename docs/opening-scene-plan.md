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
- [ ] 3 **Scene timeline.** The timed steps as tested logic, with the player's controls locked until the end.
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

- Strikes at set moments go in `storm.firstStrikes` in `src/sim/config.ts`, each with its step and how many steps
  later its thunder is heard: 20 is one second. After the last, lightning goes on by chance, 12 seconds later at
  the soonest.
- The thunder comes from `node scripts/make-thunder.mjs`.
- There's no sound of rain yet. It needs a sound that goes on and follows how strong the storm is, where
  `src/ui/sounds.ts` has only sounds that play once.
- Browser tests that compare two pictures of a game should wait for `betweenFlashes` first.
- The bedroom is the map `manager-room`. Players start at its markers `by-bed` and `by-daybed`, where they would get
  up from the bed and the daybed. `playerStarts` in `src/sim/rooms.ts` has four places, and more players share them.
- The nightstand is empty but for a mug at the back, so the phone fits in front of it.
- The bell is heard in this room too: see `hearsBell` in `src/sim/opening.ts`.
- Tests of games that start in the hallway use `test/sim/hallwayStart.ts`, and browser tests `goToHallway`.
