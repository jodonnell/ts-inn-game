# What goes, now that the game is about going out: plan

The inn was a game of its own: a first day of disasters, a mortgage that climbs, and two events a day. Now it is the home
that one goes out from (`town-plan.md`). What doesn't serve that is cut, whole, before anything new is built in its place.

**Status:** agreed on 2026-12-27. All that goes is cut (steps 0 to 7). The new first day is a draft, further down.

**What stays has to do one of three things:** give a reason to go out, show what was brought home, or be the light work of
the day that pays for it.

## How a thing is cut

One thing is one commit, and takes all of itself along. Nothing is switched off, left empty or commented out.

- **Its rule**, and where `tick.ts`, `settle.ts` and `interaction.ts` call it.
- **Its state:** the field in `state.ts`, its start in `createGame.ts`, its check in `src/sim/check/`, its place in `src/save/`.
- **Its numbers** in `src/sim/config/`, and its words in English and Spanish.
- **What is seen and heard of it:** drawing, poses, sounds, music, and the files in `assets/` that nothing else uses.
- **Its tests**, helpers for tests, browser tests, and ways to try it out (`?event=`).
- **What it alone kept alive:** a helper, a type, a parameter that now always has the same value, a list with one entry.
- **What is said of it** in comments and docs. A plan of something cut is deleted: git has it.

Then search for its name once more, and run the check for unused code (step 0). Tests of what stays are not weakened to pass:
if one fails, either it was about what was cut, or something was cut that shouldn't have been.

Saved games from before needn't open any more. `SAVE_VERSION` rises once for each step below that changes what is saved, not for
each commit, and there are no upgrades.

## The order

What hangs on something else goes before it. Events and stories use pieces of the first day, so they go first.

- [x] 0 **A check for unused code.** `knip`, as `npm run unused`, for files, exports and packages that nobody uses. First put
      right what it finds today, so that whatever it finds later is ours. It can't see unused state, numbers, words or
      assets: those are searched for by hand.
- [x] 1 **Events:** 52 of 58, listed below. The ones that nothing else uses first. Gone so far: `train`, `stuck-bell`, `geyser`, `hot-water`, `foam`, `walking-washer`, `smoke`, `broken-bed`, `clocks`, `trevor`, `edgar`, `coffee-envy`, `hiccups`, `alarms`, `not-speaking`, `wont-leave`, `vanished`, `early-guest`, `sleepwalker`, `toddler`, `snowball-fight`, `night-cheese`,
      `other-lobby`, `box`, `shoe`, `ring`, `wrong-hook`, `reservation`, `double-booked`, `locked-in`, `room-numbers`,
      `bob`, `two-singers`, `priscilla`, `ostranders`, `seance`, `reviewer`, `choir`, `tour-bus`, `nap-convention`,
      `surprise-party`, `wedding`, `valuer`, `inspector`, `fake-plumber`, `bees`, `hen`, `raccoon`, `skunk`,
      `bat`, `mouse-rubbish`, `goose-returns`.
- [x] 2 **Stories:** all of `src/sim/stories/`, their words, the board behind the desk, and calls that are only theirs.
- [x] 3 **The first day:** the opening scene and texts, the wind, the set crowd, the goose, the pile-up, the ending with its
      visitor and children, the morning after, the frenzy of the music, and `secondDay.ts`. In its place, until step 9, a plain
      inn to begin from: empty, all rooms ready, at 6 AM on Friday. `laterDay.ts` and the town's `begin.ts` start from it too,
      with guests who sleep there from the start (`sleepers.ts`). See "An inn to begin from" in `open-questions.md`.
      What is left of the storm of that day is weather, as Rooms 4 and 5 closed by it until step 5b.
- [x] 4 **The mortgage:** the bill, its page, the bank's letters, `paidUp`. The report leads straight to the shop until
      the shop is open by day.
- [x] 5a **The junk cellar:** its room, stairs, door, junk, and selling it. Until wood and metal from outside pay for repairs
      (step 8), each costs $100 and nothing else.
- [x] 5b **Rooms 4 and 5** are boarded up from the start, not by a storm on Saturday.
- [x] 6 **Things to buy that are only a joke:** karaoke, the parrot, the portrait, the vending machine.
- [x] 7 **Look again.** Unused code, and the names of what was cut, in code and pictures. `pickEvents.ts` stays as it is,
      since new events that fit this world are to come. Older plans in `docs/` still name what was cut: they are history.

Then what is built instead, test first, each a piece of its own:

- [ ] 8 Wood and metal from outside repair Rooms 4 and 5.
- [ ] 9 The new first day.
- [ ] 10 Gas, food and water run out: see the end of this plan.
- [ ] 11 The town is the usual game, and can be saved. Today a game with a town never is.
- [ ] 12 Sally, Lyle, the chef and the cleaners are found outside, as the baker is. Hiring and wages go in the same step, so
      that there is never a game without a way to get them.
- [ ] 13 The shop is open by day, and the bar earlier, as one goes out from 20:00.

Chores are only thinned out (cobwebs, floorboards, toilets) if days still drag once this has been played.

## Events

**Stay:** `cold`, `storm-in`, `roof-leaks`, `mouse`, `dog`, `thief`.

**Go:**

- Visitors and crowds: `choir`, `tour-bus`, `nap-convention`, `surprise-party`, `wedding`, `seance`, `reviewer`, `inspector`,
  `valuer`, `fake-plumber`, `priscilla`, `ostranders`, `bob`, `two-singers`
- Guests with a quirk: `trevor`, `edgar`, `hiccups`, `alarms`, `coffee-envy`, `wont-leave`, `vanished`, `early-guest`,
  `not-speaking`, `sleepwalker`, `toddler`, `snowball-fight`, `night-cheese`
- Rooms, keys and lost things: `reservation`, `double-booked`, `wrong-hook`, `locked-in`, `room-numbers`, `box`, `other-lobby`,
  `shoe`, `ring`
- The house: `stuck-bell`, `geyser`, `hot-water`, `foam`, `walking-washer`, `smoke`, `broken-bed`, `train`, `clocks`
- Animals: `goose-returns`, `hen`, `bees`, `raccoon`, `bat`, `skunk`, the mouse in the rubbish

## Looks like it goes, but stays

- `power.ts`, `outage.ts` and the fuse box: the storm uses them, and so will the new first day.
- Buckets, for the roof. The fire, for the cold. The vacancy sign, for the first day.

## Beside other work

- `combat-feedback2` and others change `src/outside/`, `src/game/` and `src/newGame.ts`, and hardly anything of the inn. Steps 0 to 7
  stay out of the first two and touch the third as little as they can. Merge `combat` in often.
- Steps 8 to 13 need what is on those branches, so they wait until that is in `combat`.
- After step 1, fixes of the inn on `main` no longer merge in cleanly. Fix what both have on `main` first.

## The new first day: a draft

> maybe it actually starts with like no electricity and it forces you outside for a very brief stint to get gas. then you
> can turn on the hotel vacancy sign and that starts people coming.

1. **Dark.** Dusk, no power, no guests, the sign out. The generator is empty, and says so. There is nothing else to do.
2. **Out.** The front door opens at once, not at 20:00. Up the highway the light of the gas station shows through the trees.
3. **The pump.** It fills the can by itself, and is loud. That is the scare. This is built already.
4. **Home.** Pour it in: the generator coughs, and the lights come on room by room.
5. **The sign.** Somebody has to switch it on. It buzzes, and VACANCY is the first color in the picture.
6. **They come.** Headlights, then the first guest. The sign already decides who comes in from the street (`vacancy.ts`).
   One of the first is hurt, which is the reason for the second trip.

So it teaches the whole loop in some five minutes: go out, bring something home, and the inn comes alive.

**Defaults, to be changed by whoever plays it:**

- If it gets an opening scene, the clock doesn't start until play does: step 0 is the first step of play. The old one ran in
  steps of the game, so everything that asked for the time had to know when play had begun (`playFrom`, in 66 files).
- The first trip has far fewer who hunt than a usual night, and going down costs nothing: one wakes up in the dark inn, and
  goes again.
- With two, one can fill the can while the other keeps watch.

## What sends one out again

Decided on 2026-12-27, in the place of the mortgage: the inn runs out of things, and they are only to be had outside.

| What      | Without it                                                            | How far it is, in a game with a town                                                                         |
| --------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| **Gas**   | The generator stops: no lights, the sign is out, and nobody new comes | Built: the pump, the can, and the generator, which burns by day, and more with more guests                   |
| **Food**  | The kitchen has nothing to cook                                       | Found and used up, but only a bonus so far: soup on the next morning                                         |
| **Water** | To be decided. Proposed: no showers, laundry or coffee                | Found and used up a day at a time. On a day without any, guests mind it from noon on, and that is all so far |

- A can of gas lasts some days. None of the three ever ends the game: it gets worse at the inn until somebody goes out.
- They shouldn't all run out on the same day, and one sees ahead of time what is low.
