# Merging an event branch

For whoever merges a branch `day-…` with an event of later days into `day-all`. How the list of events works is in
ARCHITECTURE.md, under "How a day picks", "To add an event" and "To try an event".

## The event becomes one entry

Add one entry to `LATER_EVENTS` in `src/sim/laterEvents.ts`:

- `id` is the name of the branch without `day-`, such as `goose-returns`.
- `comes` and `fromDay` are the branch's own times and first day, but a `fromDay` of 2 that only meant the first later day
  is 1 now, as events begin at noon on Saturday (`fromTime` in `config/troubles.ts`). `weight` is 1, unless one is to be rarer.
- `start` is what the branch does as its event begins.
- `dry: true` if it can't be on a day with rain or thunder. An event that brings weather of its own needs it too.
- `comes: { inRain: { from, to } }` is for what only happens on a day with planned rain or thunder, counted from its begin.
- `notWith` names events that can't be on the same day.
- `comes: { in: "…", after: { from, to } }` is for what only happens in the course of another event.

A branch with two events has two entries.

## What goes away

- Its percentage, its own daily draw and what that keeps in the state. `troubles.due` says what comes and when.
- Its own link (`?trouble=`, `?try=`, `?raccoon` and so on), and its copy of `rehearsal.ts`, `laterDay.ts`,
  `onDemand.ts` or `startEvent.ts`, with their tests. `?event=<id>` does that for all, and never saves.
- Its own rain or power cut by chance, and any change to `forecastFor`: the planned weather of `main` wins.

Keep the tests of what the event does. If they began it by its own draw or link, begin it with `withAsked`.

## What it needs to be tried out

`laterDay` gives a morning with guests and begins 30 minutes of the clock before the event. If that isn't enough, use
`tryOut` in the entry: `before` for an earlier beginning, also the evening before, and `prepare` for the state it needs,
such as a guest in a certain room. Real games never use either, so `start` must cope without them: if what it needs isn't
there, it returns the state as it is.

## Conflicts

- `SAVE_VERSION` stays as it is: players have saved games, and another version ends them. So what an event adds to the
  state may be missing in a save. `test/save/oldCodes.test.ts` opens codes that players may have, and fails otherwise.
- Lists are solved by keeping both sides: words in both languages, dialogue, config, checks, the steps in `tick.ts`, the
  shape and the states in `test/save/version.test.ts`. Mind the order in `tick.ts`: read why each step is where it is.
- In `LATER_EVENTS` the entries that `main` has stay where they are, and new ones go to the end, as saves have them by
  their place. `test/save/names.test.ts` fails otherwise.
- `runDown` in the version test only changes with a room or its place in the inn. Then cobwebs and floorboards that
  saves have by their place are others, so don't just take what the test says.
- Nothing of either side may get lost silently. After each merge look at `git diff <branch>...HEAD` for its files, and say
  in the message of the merge what was left out and why.
- What an event keeps in the state may make save codes longer: they have no limit to stay under any more, so don't pack it.
- What two events both change, such as who sits where or who is at the door, needs `notWith` or a rule for both.

## What needs no edit

- **Tests that go through all there are:** new lines, reasons for the stars, things that are sold, guests with a name, sounds
  and events need no line in `version`, `names`, `format`, `dialogue`, `state`, `words` or `newGame.test.ts`. A line fails
  only if nobody says it, a reason if it has no words of its own in both languages, and a sound if it is loaded twice.
  If a branch still brings its line for one of the lists that were there, leave that out.
- **Save codes:** `src/save/pieceList.ts` is frozen, so add nothing there. What is new is packed as it is.
- **The frozen lists in `test/save/old/`** say what saves of players name. They only ever change if those saves may end.

What the version test does need is each new field that a save has: a line in `SHAPE`, and a state that shows it. The type
check names a field of the state that has none.

## Checks

`npm run prettier; npm run lint; npm run typecheck; npm run test:changed -- <commit before the merge>`, and a look at
`?event=<id>` in a browser. `test/sim/troubles.test.ts` checks that every entry begins and leaves a right state. Both whole
suites run once, before all of it goes into `main`.
