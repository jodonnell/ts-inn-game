# Is the code worth refactoring? A check, 2026-12-26

Of `main` at 9ac84f93. Nothing was changed. Times are from a cloud VM with 4 cores, with other work going on beside
them, so read them as "about". How each number was made is at the end.

## 1. The answer

**Yes, in a few places, and not badly.** The rules themselves are in good order: layers hold, no file imports itself in
a circle, an event that isn't going on costs next to nothing, and the tests are strong. What hurts is around the rules:

- **Shared lists.** An event has files of its own, but also changes some 30 files of `src/` that are there already. Of
  the last 217 merges, 156 had conflicts.
- **Saves.** They say much by its place in a list, so a list that grows in the middle changes what they mean. That has
  already gone wrong for save codes.
- **A few lookups** that go through all rooms for each guest. Ten rooms don't feel it. A hundred do.

What is most worth doing, in this order:

1. **Done: freeze the words that save codes are packed with** (finding 1). Small. Do it before the next stories, as each new
   line in them can now make old codes say something else.
2. **Done: take the copied lists out of the shared tests** (finding 2). Small, and it ends the largest single source of
   conflicts.
3. **Have each new event bring its own state, check, saving and step** (finding 3). The idea of one folder for each
   event is right, but with two short lists that name the events and their steps in order, and not with folders that
   plug themselves in unseen.
4. **Have saves go by names, and open older ones** (finding 4). Best together with 3, as both change the same files.
5. **Look rooms and guests up once** (finding 5). Small and safe, and worth doing before the next floor.

Two things are no refactoring, but decide how far the inn can grow: the night, and what goes over the link (findings 6
and 7). Both need a decision from you before some 30 to 50 rooms, and drawing does as well (finding 8).

Of the 16 bugs in section 4, one should be fixed before any of this: a guest of a story can stop the game from being
saved for up to a minute, and by the code it cuts off a friend as well.

## 2. Findings

Every finding says whether it ends saved games. "Side by side" says whether it can be done on its own branch while other
work goes on.

### 1. ~~Old save codes can come to say something else~~

**Done on 2026-12-26.** The list is in `src/save/pieceList.ts` as it was at 4cba9f4d, and `test/save/pieces.test.ts` lets
nothing in it change. Six codes of that version are kept in `test/save/old/` and have to open. Codes of today are as long
as before. Had the lines of the six stories come after this, they would be 2 characters longer on average and 17 at most,
of some 1,760, over 126 moments of three games of 21 days. With no words at all it would be 2,177. An event that is new and
going on, with three fields and a line, takes some 90 characters, most of which it would take in any case.

**What is wrong.** A code has one character for each of some 1,700 words, by the word's place in a list
(`src/save/pieces.ts:210`). The end of that list is put together from the game's own lists:
`...Object.keys(STORY_LINES)` (line 189). That one is six tables in a row (`src/sim/stories/lines.ts`). A new line in
any table but the last moves all words after it.

**Evidence.**

- It has happened. Between 1cc26eec and `main`, both with save version 96, 365 characters changed their meaning. The
  character that was `ramonaComes` is `comesFromBank` now. I built both and compared them. Those two versions were a few
  hours apart on branches. The game that is deployed now is the same as `main`, so I know of no player who was hit.
- A code that is read wrongly can pass all checks: another line is a line too.
- The test for it (`test/save/pieces.test.ts`, "still reads the codes…") only looks at the first 1,372 characters.
- There is room for 1,920 words of the longer kind, up to U+07FF, and the last one used is U+06F3. So 268 are left. The
  six stories took 341. Past the end nothing warns: such characters are written, but not read back (line 240).

**What to do.** Write the list out as it is today, once, and never derive it again. A test compares it with a frozen
copy, and lets nothing move. Then add nothing to it any more: text without a character of its own is packed as it is.

**What it costs.** Codes get a little longer with new events. As a bound: with no words at all, codes of 36 moments of
long games with five rooms are 1,641 characters on average, against 1,181 now. There is no limit to keep to any more.

**Size and risk:** some 50 lines and the list. Low, if today's order is kept exactly. **Tests:** `pieces`, `code`,
`longGames`. **Ends saved games:** no. **Before:** the next stories or lines. **Side by side:** yes.

### 2. ~~Shared tests hold copies of lists that are somewhere else~~

**Done on 2026-12-26,** but for one thing: the fields aren't in a file for each event. The states that show them build on
each other in one long function, so that would be a large change, and belongs to finding 3. A new event still adds its
fields there. The type check now names a field of the state that no state shows. What saves name is in frozen lists in
`test/save/old/names.ts`. The natures of 46 guests with a name were a copy too, which isn't in the table below. A room
that moves needs no edit for itself, but it isn't harmless as said below: which floorboards are broken goes by where they
are in the inn, and saves have those by their place in the list. The test still fails for that.

**What is wrong.** Every event has to write its names once more into the same few tests.

| Test                                      | What is copied                                                                           | What it catches                                                    |
| ----------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `test/save/version.test.ts` (4,049 lines) | the names of all 1,026 lines, of all events, 972 fields, all sizes of rooms, the version | fields: much. Lines: only a removed one. The version: nothing      |
| `test/save/format.test.ts:915`            | all versions from 5 to 95, each with a comment                                           | nothing that the loop at line 1218 doesn't                         |
| `test/sim/dialogue.test.ts:81`            | which lines open a talk                                                                  | less than its title says: a dead line that is added to both passes |
| `test/ui/words.test.ts:1550`              | reasons for the stars, in three lists matched by position                                | not all: 19 of 90 reasons are missing                              |
| `test/sim/state.test.ts`                  | a whole new game, field by field                                                         | what the type check does already                                   |
| `test/newGame.test.ts:257`                | how many sounds there are (53)                                                           | nothing that its title is about                                    |

**Evidence.** I merged the last 217 merges again. `version.test.ts` had conflicts in 97 of them, `format.test.ts` in 92.
Of the files of the game `state.ts` and `format.ts` come first, with 73. In five days `version.test.ts` changed in 295
of 1,281 commits.

**What to do.**

- Lines and events: compare with a frozen list, and fail only when something is gone or has moved. New ones need no
  edit.
- Versions: delete the list, and keep the loop.
- Fields: keep them, but in one file for each event with the states that show them (see finding 3). Also check that each
  field of the state is in at least one of those states. `wings` and `cleaners` are in none now.
- Reasons: go through all there are, and check that each has words in both languages and that no two are the same.
- Sounds: check that none is loaded twice.
- A room that only moves fails the test as well, though its own message says that needs nothing. Leave out where it is.

**Size and risk:** some 600 lines go at once, and up to 2,000 with the fields. Low, but for the fields: compare the new
ones with today's before the old list goes. **Ends saved games:** no. **After:** finding 1 for the lines. **Side by
side:** yes, but not beside a large merge of events, which would conflict with all of it.

### 3. An event has some 30 shared files to change

**What is wrong.** The list of events says that "nothing elsewhere needs to know of it" (`src/sim/laterEvents.ts`). That
is true of what begins it, and of nothing else.

**Evidence.**

- Over 95 merges of a single branch, mostly events, a branch changed 30 files of `src/` that were there already, as a
  median, and brought 4 new ones. `dialogue.ts`, `tick.ts`, `format.ts` and `state.ts` were in four of five.
- All conflicts together were 6,339 places. In 45% of them both sides had only added something, so there was nothing to
  decide. In the words that was 86%.
- Of 58 events, some 57 are named in the checks, 56 in `tick.ts`, 54 in the types of the state and 50 in the saving.
  These counts go by names, so they are a little high.
- `settle.ts` names each shared field three times (lines 82, 165 and 470). A field that is left out of the third is no
  error, and its tap then does nothing. None is missing now.
- `innScene.ts` has up to seven places for each thing that is drawn. What has to be freed at the end was forgotten
  twice.

**Is one folder for each event right?** Yes, for new events, with three limits:

- **It can't be one folder.** `sim` may not import three.js, and neither drawing nor words belong in the rules. So it is
  a folder of the same name in up to three layers: `src/sim/events/skunk/`, `src/render/events/skunk/` and
  `src/ui/words/events/skunk/`.
- **It shouldn't plug itself in unseen.** The order of the steps is part of the rules: each goes by what those before it
  changed, and draws random numbers after them. So there are two short lists: the events, and their steps in order. Two
  branches then still meet in a line of each. The answer is to keep both, and to think about the order of the steps
  only.
- **What is special stays outside.** How guests decide, what a tap means when two things are near, and who gets a seat
  are rules about several events at once. In a folder they would only be harder to find.

**What it would look like,** with the skunk. Its rules are in `skunk.ts`, `reek.ts` and `stench.ts`. Besides those, some
25 files of `src/` name it.

```ts
// src/sim/events/skunk/index.ts
export const skunk = eventPart({
  // As in LATER_EVENTS now
  entry: {
    id: "skunk",
    weight: 1,
    fromDay: 1,
    comes: { from: 8 * 60, to: 15 * 60 },
    dry: true,
    start: sendSkunk,
  },
  // From state.ts, check/events.ts and both halves of byRoom.ts
  state: {
    skunk: { check: isSkunk, places: true },
    fumes: { check: areFumes },
  },
  // From guestState.ts, check/guests.ts and the bits in byRoom.ts
  guest: { smelledSkunk: isTrue },
  // From config/creatures.ts and config/happiness.ts
  config: { leavesAt: 19 * 60 /* … */ },
  stars: { smelledSkunk: -1 },
  // From dialogue.ts
  lines: { isThatASkunk: shouted(17, 25) },
})

// src/sim/events/index.ts: in the order they came in, as days draw them by it
export const EVENTS = [/* … */ dog, skunk /* … */] as const

// src/sim/events/steps.ts: in the order in which they run in a step
export const LATE_STEPS = [
  /* … */ stepHen,
  stepSkunk,
  airOut,
  letBatIn /* … */,
] as const
```

It is a sketch, not code that I ran. The hours in it stand for what is in the config.

| Now changed for the skunk                                                                                                                        | Then                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| `laterEvents`, `tick`, `state`, `check/events`, `check/guests`, `byRoom` (3 places), `config/creatures`, `config/happiness`, `stays`, `dialogue` | one line in `events/index.ts`, and one for each step in `events/steps.ts`   |
| `en`, `es`, `language`                                                                                                                           | its own words, checked by type in both languages, as the stories do already |
| `innScene`, `session/sounds`, `sounds/animals`                                                                                                   | one line in a list of views, and one in a list of sounds                    |
| `jobs` (washing it off), `check/players`, `hud`, `hud/news`, `GameHud`, `News`                                                                   | as now                                                                      |

So some 20 shared files become four lists and six files. Stories do half of this already (`stories/list.ts`), and work
well.

**What it costs.**

- First the frame: one form for all steps, `(world, state, config, moment) => state`, in place of the several in
  `tick.ts`. Some 150 lines, with no change to the order. A dozen steps at the end stand apart only because
  `withChanges` can't take a field out of the state. This form can.
- Then `settle.ts` begins from the whole state in place of three lists. Some 100 lines fewer.
- Then the part itself for state, check and saving. Try it with three events that differ: the skunk, the nap and the
  wedding. Only go on if the wedding fits without exceptions.
- **Don't move the other 55 for its own sake.** Move one when it is changed anyway. The old lists and the new one can
  stand side by side.
- One thing is lost: who looks for all that a step does has one file to read now, and would have a list and folders.

**Size and risk:** large in all, but in steps that each stand alone. Medium: the order of steps and of random numbers
must stay, and the order of fields in a save too. **Tests:** `tick`, `randomPlay`, `sameDay`, `troubles`, all in
`test/save/`. To be sure, play the same seeds before and after, and compare the states of every step. **Ends saved
games:** no, if fields keep their names. **After:** finding 2. **Side by side:** the frame, no: it changes `tick.ts` and
`settle.ts`, so do it when no events are on their way. After that, that is what it is for.

### 4. Saves go by places in lists, and can't be opened later

**What is wrong.** Raising the version ends all saved games, and that was done some 95 times in eight days. Three things
in `src/save/` cause it:

- **Places in lists.** Cobwebs, floorboards and junk are rows without names, in the order of all there are in the inn
  (`byRoom.ts:809`, `:857`). I added one cobweb to a room and read a save from before it, in which another was swept:
  refused as damaged. Events go by their number (`:208`), what is so of guests by its bit (`:423`), guests and payments
  by the order of their fields (`:328`, `:333`), and leaks and buckets by number too (`:909`, `:928`).
- **Reading and writing are two lists by hand,** some 250 lines each (`placedByRoom` at `:1042`, `placedInInn` at
  `:1476`). What a missing field means is said in the second, for some fields and not for others.
- **There is nowhere to upgrade.** An older version is refused before anything is looked at (`format.ts`).

**Evidence.** Many of the changes that raised the version only added something: cookies, bathrobes, a basket, door
closers, coffee for Sally. With "what isn't there is as at first", those saves would have gone on.

**On your three thoughts.**

- **Freeze the list of words:** yes, now (finding 1).
- **Plain JSON for new things:** yes, by their names. The packing saves less than it seems: a code of the plain state,
  with nothing left out and no words at all, is 2,925 characters on average against 1,181. New things alone are a small
  part of that.
- **Upgrading old saves:** yes, but only from a day that you choose, not for the 96 versions before.

**What to do,** in this order:

1. Give each field one entry: how it is checked, what it is when it is missing, and whether it has places to turn. Both
   directions follow from that. It is the same entry as in finding 3.
2. Save cobwebs, boards, junk, events and leaks by their ids. What an inn hasn't any more is forgotten, as for foam now.
   This is one last change that ends saved games, so do it all at once.
3. From then on: a missing field is no reason to raise the version. For real changes there is a list of upgrades, each a
   function from one version to the next, on the saved JSON.
4. Keep a real save of each version in `test/save/old/`, and have a test open all of them and play on for a day.

**Size and risk:** some 500 lines, most of them moved. Medium. **Tests:** `format`, `version`, `goingOn`, `longGames`,
`stuck`, `wings`. **Ends saved games:** once, at step 2. **After:** finding 1, and with finding 3. **Side by side:** no,
as it changes the same two files as every event.

### 5. Some rules go through all rooms for each guest

**What is wrong.** A step with a guest in every room, by day:

| Rooms | on average, ms | slowest hundredth, ms |
| ----- | -------------- | --------------------- |
| 5     | 0.27           | 3.1                   |
| 10    | 0.36           | 3.4                   |
| 15    | 0.52           | 4.2                   |
| 50    | 1.5            | 7.1                   |
| 100   | 2.5            | 5.8                   |
| 300   | 11             |                       |
| 500   | 25             |                       |

A step has 50 ms. Up to 100 rooms it grows evenly. Past that some rules take over that grow with rooms times guests:

- **Which room is reserved** (`reservedIn`, `src/sim/morningPlan.ts:152`) goes through all guest rooms each time it is
  asked, and `stepMinding` asks for each guest and each thing near them. The answer never changes in a world. It is 38%
  of a step with 300 rooms and 46% with 500. I remembered it for each world in a copy: 11 ms became 6.6.
- **Lyle** (`src/sim/handyman.ts:60`, `:156`, `:331`) lists all jobs of all rooms in each step, to find the one he is
  at. Each room asks all guest rooms for its toilet (`jobs.ts:113`). Measured alone: 0.26 ms with 10 rooms, 4.6 with 200
  and some 250 with 1000.
- **Luggage** (`src/sim/awaiting.ts:72`, `:160`) reads the owner out of each piece's name, for each guest. With one
  piece each: 3.4 ms with 200 rooms, some 150 with 1000.
- **Sally and the cleaners** (`src/sim/housework.ts:477`, `:514`) choose what to do twice in a step, over all rooms.
- **Small ones:** `guests.ts:417`, `makingUp.ts:183`, `restless.ts:66` and `cups.ts:58` look each guest up by id before
  they ask whether anything is going on.

**What to do.** Remember for each world or list, as `litter.ts` and `loose.ts` do. Ask Lyle's chore only of its own
room.

**Size and risk:** 5 to 40 lines each, some 150 in all. Low, if the order of rooms and guests stays, as ties go by it.
**Tests:** `minding`, `handyman`, `checkedHandyman`, `luggage`, `maid`, `cleaners`, `version`. **Ends saved games:** no.
**Side by side:** yes, one commit each. `reservedIn` first: it is five lines.

### 6. One step of the night plays a hundred

**What is wrong.** With all players in bed, a step plays 100 (`nightSteps`). With everybody asleep it takes 14 ms with
15 rooms, 37 with 50 and 85 with 100, and the slowest 134. A step has 50 ms, so from some 60 rooms on the night gets
slower than it should be.

**What to do.** Not a refactoring. Finding 5 helps. Beyond that, a longer night with fewer steps in one is the simplest,
and changes the game. "Far floors as sums" from the plan would solve it for good.

**Size and risk:** a number in the config, or a large piece of work. **Tests:** `bedtime`, `randomPlay`. **Ends saved
games:** no. **Before:** some 50 rooms. **After:** finding 5.

### 7. The whole game goes over the link, 20 times a second

**What is wrong.** The host sends its whole state for each step (`src/session/together.ts:96`), as plain JSON. The
friend's window checks all of it each time, and plays the steps that are under way again.

**Evidence.** With five rooms a message has 7 to 9 KB, so 145 to 185 KB go out each second. The plain state is 16 KB
with 10 rooms full, 23 with 15, 75 with 50 and 150 with 100. That is 3 MB each second with 100 rooms, which many lines
at home can't send. Where a line is too slow, states are left out, so nothing breaks, but the friend sees everything
jump. The comment there still speaks of 3,700 bytes. Checking takes 0.15 to 0.3 ms with five rooms.

There is an end to it as well: a message of more than 256 KB is not sent at all, with only a warning in the console
(`src/net/link.ts:32`, `:80`). By these sizes that is at some 170 full rooms. From then on nobody can join.

The friend's window also plays a whole step for each input that isn't answered yet, only to know where its own player is
(`src/session/prediction.ts:104`). That costs little now, but grows with the length of a step and of the line.

**What to do.** Send only the fields that have changed since the last state that was sent. In a rough try by a helper
that was 1.0 KB on average in place of 8.7, and 3.2 at most. That is cheap to know, as a state shares all that didn't
change (`shared.ts`). Every few seconds, or when the friend asks, send all of it. The first state, when somebody joins,
has to go in pieces once it is too long for one message. Later, let the friend's window step only its own player.

**Size and risk:** some 150 lines in `net` and `session`. Medium: the friend's copy must never differ unseen, so send a
sum of the whole along with it now and then. **Tests:** `online`, `together`, `messages`, the browser tests for two.
**Ends saved games:** no. **Before:** some 30 rooms. **Side by side:** yes, no event changes those files.

### 8. The whole inn is built and kept for drawing

**What is wrong.** All rooms are built at the start. When a wing opens only what is new is built, bit by bit before
that (`src/render/growing.ts`); until then all of it was built again, in the middle of play.

**Evidence,** without a graphics card: 2.1 s and 204 MB of shapes with 5 rooms, 3.3 s and 338 MB with 15, 6.5 s and 751
MB with 45. That is some 14 MB for each room, so a thousand rooms can't work. three.js also goes through hidden rooms
for each picture. Two views are worse than even:

- ~~**Numbers on doors**: each door has the number of every room on it, hidden, for when numbers get mixed up. That is
  25 with 5 rooms, 2,025 with 45, and a million with 1000.~~ Each has one now.
- **Cards on doors** (`:160`): what a door's card says is worked out for each of its 12 cards, in each picture.

**What to do.**

1. ~~One number for each door, whose shape is changed.~~ What a card says once for each room. Low risk, now.
2. Build furniture, doors and beds of the same shape once, and place them. Take hidden rooms out of the scene.
3. Build a room when somebody gets near it, and let far ones go. Large, and only before some 50 rooms. New shapes and
   shaders then come in during play, which `takeIn` is there to avoid.

**Tests:** `roomNumbers`, `signs`, `innScene`, `gameView`, `growingView`. **Ends saved games:** no. **Side by side:**
step 1 yes. Steps 2 and 3 not beside other work on `innScene.ts`.

### 9. ~~Which seats are free is written eight times~~

**Done:** `takenSeats` in `src/sim/seats.ts` says who has which seat, and all ask it. The check of the state is as it was.

**What is wrong.** All eight look at guests. Only `routine.ts:189` also looks at the people of the stories. The others
are in `hiccups.ts:63`, `earlyGuest.ts:136`, `notSpeaking.ts:50`, `seance.ts:104`, `surpriseParty.ts:137` and `:214`,
and `wedding.ts:137`. The check of the state (`check/together.ts:277`) compares only guests, so nothing says a word when
two sit on one seat. That makes a bug: the second in section 4.

**What to do.** One function for who has which seat, for all eight. Begin with a test with somebody of a story in a
seat.

**Size and risk:** some 60 lines. Low to medium: it changes who sits where on such days, which is the point. **Tests:**
`hiccups`, `seance`, `notSpeaking`, `surpriseParty`, `wedding`, `earlyGuest`. **Ends saved games:** no, but don't add it
to the check of the state, as that would refuse saves with two on one seat. **Side by side:** yes.

### 10. A new note to the players is written in eight places

**What is wrong.** "Somebody waits in the lobby" and its like are one rule and one sentence each. But each is written in
`hud/news.ts`, `hud.ts` (three times), `GameHud.tsx:145` to `:174`, `News.tsx` (three times), `words.ts`,
`words/language.ts`, `en.ts` and `es.ts`. `GameHud` only hands on some 30 of them by name.

**Evidence.** Since 2026-12-22 `words.ts` changed in 134 commits, `hud.ts` in 77, `GameHud.tsx` in 48 and `News.tsx`
in 24. `session/sounds.ts` changed in 73, as it calls each of its some 20 ears by name in one function (from line 415
on).

**What to do.** Have `hudOf` return one list of notes, each with the name of its text and what goes into it, and have
`News` show the list. A new note is then its rule and its words. Do the same for the sounds: one list of ears, in the
order they have now.

**Size and risk:** some 150 lines for the notes and 60 for the sounds. Low. The order of both has to stay. **Tests:**
`GameHud`, `hud`, and `test/session/` for the sounds. **Ends saved games:** no. **Before:** the next events, like
finding 3. **Side by side:** yes, but not beside a large merge of events.

### 11. Smaller things that are worth it when somebody is there anyway

- **Amounts and times in the words** are typed by hand: $80 in `words/dot.ts`, $120 in `words/ida.ts`, $200 in
  `words/bank.ts`, and 9:15 and 8:50 for the train in `en.ts`, and all of it in Spanish too. They agree with the config
  now. No test was found that would say so if one changes. One small test does it.
- **What a tap would do** is a list of some 60 names in `words/language.ts:53`, though the rules have them in
  `TapTarget` (`interaction.ts:142`). It can follow from that by type. Low.
- **A new kind of person** is drawn from six files: `crowd.ts`, `doing.ts`, `figurePool.ts`, `moving.ts`, `innScene.ts`
  and `people.ts`. The numbers in `figurePool.ts:64` are counted by hand, and two are the same (bug 4). One table for
  all kinds. Some 200 lines, medium. Guarded by `crowd`, `doing` and `figures`.
- **Two players the other way round:** `src/save/swap.ts` lists by hand each field that names a player, and two are
  missing (bug 6). With finding 3 each event says that itself.
- **Free phone line** is asked in five places: `outsideCall.ts:68`, `stories/calls.ts:108`, `bookings.ts:111`,
  `phone.ts:409` and `:455`. Two of them differ on purpose. Some 20 lines, low.
- **What a guest's `plan` means** is in some seven lists, such as `isWalking` in `guests.ts:87`. A new plan that is left
  out of one is no error. A table that needs each plan would make it one. Some 120 lines, medium, one question at a
  time.
- **People who are no guests** are listed in `outsiders.ts:15`, `strangersSeen.ts:30`, `check/together.ts:418` and
  `:512`. One table. Some 120 lines, low.
- **Wings:** each needs a cleaner of its own, as `wingOf` (`hiring.ts:27`) finds only the first wing of one. The keys of
  each hang where somebody has put them by hand on the lobby's wall, and prices are listed by room
  (`config/money.ts:106`). Fine for three or four. It is a question of what the inn is to be, so yours.
- **Names:** `stepFeud` is in `feud.ts` and in `notSpeaking.ts`, and `feud` in the state is the second. `Ring` is the
  one in the drain (`state.ts`) and the one of the wedding (`weddingParty.ts`).
- **Copied helpers in tests:** `step` is written in 44 test files and `tapOf` in 32. One shared file, used as tests are
  touched.

None of these ends saved games, and all can go side by side.

## 3. What to leave alone, and why

- **The order in `tick.ts`.** It is long, but each line is one rule and the comments say why it is where it is. Only the
  form of the steps is worth changing (finding 3), never the order.
- **The layers.** Nothing reaches into another the wrong way. Lint sees to it, and the lint rules are tested for each
  way to import.
- **`rooms.ts`, `buildWorld.ts` and `wings.ts`.** Long, but data and its check. A floor is one more entry: I built inns
  of 5 to 500 rooms with nothing but more entries, in some ms each.
- **`pickEvents.ts` and `beats.ts`.** They know no event and no story by name, and pick right.
- **Stories.** Their form is better than that of events: ids, words and hints are checked by type. Only
  `stories/step.ts` has a line for each story, which is fine for as few as there are.
- **`check/`.** It is long because it says what every field can be. It is what makes codes from strangers safe.
- **What events do when they aren't going on.** Next to nothing by now. No rule stands out in a step with ten rooms.
- **Animals and crowds that look alike.** The dog, the raccoon, the bat, the bees and the toddler share little but the
  way they walk, and that is shared already (`scurrying.ts`). So are guests from outside (`stranger.ts`) and their
  calls. One base for all would only be full of exceptions.
- **Who is free for an event.** Ten rules ask it each in their own way, and nearly all differences are meant.
- **`doing.ts` in the drawing.** A long row of questions, because what somebody does goes by what comes first.
- **`dialogue.ts`.** Long, but it is data with types. Only some comments have lost the line they were about (227, 723,
  806), and two name `talking.ts` for what has moved (918, 1139).
- **The words.** By a helper's count no text is dead, and both languages have the same 2,065. A missing one is an error
  by type. What stories do, with both languages in a file of their own, is right for events too.
- **What is worked out for the screen.** Only when the state changes, some 0.1 ms, and no more with 15 rooms than
  with 5.
- **`newGame.ts`, `net/hello.ts` and `session/menu.ts`.** No event has to change them any more.
- **Places and seeds in tests.** Rarer than I expected. Most numbers there are of small inns that the test builds
  itself. I would fix them as they fail.
- **The version of the rules** (`rulesVersion.ts`). It follows from the files, so nobody raises it, and it never
  conflicts.
- **Renaming things in the state.** Not worth ending saves for.

Dead code is little. Nothing uses `patternAt` (`src/render/room.ts`), `LETS_GO` (`src/sim/hiring.ts`) and `isWithOwner`
(`src/sim/shoe.ts`). Only tests use `isRaccoonIn`, `isSearchedFor`, `isWaterShort`, `IT_IS`,
`stayOf` and `mouseStanding`. `src/net/index.ts` and `src/session/index.ts` export
nothing, and nobody imports them. In `scripts/riffs/` are 13 pieces of music that the game doesn't play. Keeping those
is a matter of taste.

## 4. Bugs found

All were fixed on 2026-12-26 (`claude/fix-bugs`, and `claude/saves-and-tests` for number 11). They are struck out, and
otherwise written as they were found, so line numbers are of then. "Played" means that I or a helper of mine made it
happen with the rules as they were, and "read" that it follows from the code but wasn't made to happen.

1. ~~**Prudence Tull stops saving and the link.**~~ Played. Begin `?event=bank-1`, give her a room, and leave what she
   then asks for (a coffee, a toilet) undone until seven in the evening. `goesDown` (`src/sim/stories/bank.ts:112`)
   sends her to a seat in the lobby with the wish still open. The check of the state refuses that (`isSeatLikely`,
   `check/likely.ts:254`). With a bot as the player it happened in 2 of 3 games, for 600 and 1,175 steps, so 30 to 60
   seconds. In that time the game isn't saved, though the last good save stays. By the code, a friend's window takes no
   state either, so it says after a second that the link is lost, and nobody can join. **Fixed:** she stays up until she
   has what she asked for. Playing the stories so found two more such states, each for a single step, as Helen and
   Bianca collide, and as a guest is put out whose luggage is still there. `stories/leftUndone.test.ts` now plays the
   day of each beat with all left undone.
2. ~~**A guest sits down on Helen's seat.**~~ Played. On a day on which somebody of a story sits in the lobby, begin the
   hiccups there. In 3 of 4 games two were on one seat, and with the surprise party in 2 of 3. The second event was put
   in by hand. Nothing I read rules it out on a real day. See finding 9. **Fixed** with finding 9.
3. ~~**A thrown snowball doesn't fly across.**~~ Read, and played without a picture. Begin `?event=snowball-fight`. A
   ball that goes more than one tile is at its goal from the first moment, and only goes up and down there:
   `src/render/snowballs.ts:38` uses `placeBetween`, which jumps when it is far. **Fixed.**
4. ~~**Lyle looks like the plumber.**~~ Read, and played without a picture. Have a plumber come and go, then Lyle.
   `figurePool.ts:72` and `:74` give both the same number, `visitorLook + 1`, so he gets the plumber's figure. It should
   be `handymanLook + 1`. **Fixed.**
5. ~~**The event of Saturday decides who phones.**~~ Played. `createGame.ts:135` and `:138` begin the bookings and the
   troubles with the same random numbers, `~seed - 2`, though the comment says "another". They were the same in 50 of 50
   games. With a skunk it is always the hen party that calls. Putting it right changes what new games bring, not saved
   ones. **Fixed.**
6. ~~**After a friend hosts, Bob follows the wrong player.**~~ Played for the swap itself. Lead Bob along, have the link
   end, and go on with the friend's copy. `src/save/swap.ts` leaves out `strayBob.by`, and also who threw a snowball
   that is in the air. **Fixed.**
7. ~~**A bin with room left is said to be full.**~~ Read. Buy the bigger bins, and have Edgar take the call about a bin,
   or have a guest ask about it at the desk while the bell is stuck. `porter.ts:198` and `stuckBellAsks.ts:169` set it
   to `config.binHolds`, where `phone.ts:370` asks `binHoldsOf`. A bin that has more in it even loses some. **Fixed.**
8. ~~**Riders of the bus use a toilet that is blocked.**~~ Played, with the toilet blocked by hand. `bus.ts:97` doesn't
   know of toilets that the fake plumber left clogged, as `phone.ts:212` does. It needs both events on one day.
   **Fixed**, also for a toilet that gurgles or erupts.
9. ~~**What is carried up the stairs stays on the floor below.**~~ Read, and played without a picture. The spare bed
   (`spareBed.ts:61`) and the drops off a wet coat (`dripping.ts:67`) don't ask how high the stairs are there.
   **Fixed**, and the bed lies along the steps.
10. ~~**A room with only a sleepwalker is dark to see, but lit for the bat.**~~ Read. `innLight.ts:216` and `bats.ts:29`
    ask the same question differently. **Fixed.**
11. ~~**Save codes that change their meaning.**~~ **Fixed** with finding 1.
12. ~~**`scripts/perf-inn.mjs` can't run any more.**~~ Read. It changes lines of `config.ts` and `state.ts` that have
    moved elsewhere. ARCHITECTURE.md still says to measure with it. **Fixed.** It ran to its end here only with a small
    picture and without a graphics card, so nothing was measured. With `--open`, the doors of the kitchen and the cellar
    stay shut.
13. ~~**Two small leaks**~~ each time the inn is built again: the mesh in `junk.ts:138` and the material in
    `stairs.ts:326`. Read. **Fixed.**
14. ~~**Trying out Sally's story begins with a state that is refused.**~~ Played, for all six beats, such as
    `?event=sally-1`. `withLyle` and `withoutLyle` (`stories/sally.ts:29`, `:37`) have him hired on day -1 or before,
    and the check wants a day after the first. So such a game can't be saved or joined. Games of players don't begin so.
    **Fixed:** he is hired from the first day on that he can be.
15. ~~**Answers to Sally and Lyle stand in the wrong place.**~~ Read. Talk to Sally as she asks for Joan.
    `Conversation.tsx:61` looks for a guest of that name, finds none, and puts the answers to the right without minding
    what is said. `talkerOf` (`hud/places.ts:34`) knows them. **Fixed**, and it was worse than that: no answers were
    shown at all, neither for the two nor for Lyle's card and the suitcase. Only the number keys gave one.
16. ~~**Squeaks, patter and clucks always sound the same.**~~ Read. `ui/sounds.ts:202` lists them as sounds that vary.
    But that is only used when a sound is played with nothing else said (`:471`), and these always come with a loudness.
    **Fixed.**

## 5. What I didn't look at, or couldn't tell

- **Not read in full:** most shapes and poses in `src/render/`, most tests, most browser tests, the code that makes
  sounds in `scripts/`, and the insides of some events, such as the leaks, the foam, the thief and most of the affair's
  ends. Nor `ui.css`, the pictures in the shop, most of the menus and start pages, and the words themselves line by
  line.
- **Two computers.** No real link between two was tried. What a friend sees in bug 1 follows from the code.
- **No graphics card here.** So nothing is said of how many pictures a second there are, and no bug was seen on a
  screen.
- **No test suite was run,** as no code was changed.
- **The full inns are made up.** I put a guest in each room by hand and added floors to the list. All keys of those
  floors hang on the same hooks. The check of the state refused them as they began, so times are right for the rules,
  but not for what a real inn with 100 rooms would bring. Real games with up to 15 rooms gave similar times.
- **1000 rooms** I only know for single rules and an inn asleep: some 46 ms for a step, so 100 times that for a step of
  the night.
- **At night** only the rules in `stepPlay` run 100 times. The dog, the goose, the bees, the raccoon, the toddler and
  the weather run once (`tick.ts`, at the end). I couldn't tell whether that is meant.
- **Whether other hands made conflicts cheaper.** I counted conflicts by merging again, not the time they took.

**Chosen without asking:** this went to the branch `claude/refactor-check`, as the task says, and not to the one that
the session was set up with. "Files that change most" is counted from 2026-12-22 on, as the events began then.

**How it was measured.** Changes and conflicts: `git log` and `git merge-tree` over the 217 merges since 2026-12-22.
Steps: the rules built as for the game, with 6,000 steps from ten in the morning on, and 500 and 100 steps for 300 and
500 rooms. Codes: 36 moments of two games that nobody cleans in, over three days. The scripts for it are not in git.
