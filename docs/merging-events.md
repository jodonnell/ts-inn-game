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

- `SAVE_VERSION` stays at the one of this branch, as all events go into `main` together. Don't add to the list of
  old versions in `test/save/format.test.ts`.
- Lists are solved by keeping both sides: words in both languages, dialogue, config, checks, the steps in `tick.ts`, the
  shape and the states in `test/save/version.test.ts`. Mind the order in `tick.ts`: read why each step is where it is.
- The hashes of a run (`runDown`) in the version test are of neither side: take what the test says, once all else passes.
- Nothing of either side may get lost silently. After each merge look at `git diff <branch>...HEAD` for its files, and say
  in the message of the merge what was left out and why.
- A save code has to stay under 2000 characters, as `test/save/longGames.test.ts` checks: only a few are left. What an
  event keeps in the state is left out of a save while it is as usual, as `byRoom.ts` does. Don't raise the limit.
- What two events both change, such as who sits where or who is at the door, needs `notWith` or a rule for both.

## Checks

`npm run prettier; npm run lint; npm run typecheck; npm run test:changed -- <commit before the merge>`, and a look at
`?event=<id>` in a browser. `test/sim/troubles.test.ts` checks that every entry begins and leaves a right state. Both whole
suites run once, before all of it goes into `main`.
