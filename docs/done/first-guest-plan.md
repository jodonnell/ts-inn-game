# The first guest, again

Asked for on 2026-12-19, after playing: the first choice felt thin, as you hand out a key without knowing anything
about the rooms. Approved the same day, with the report and the guest's pick below. It comes after saving (core plan 4.2 and 4.3). It
replaces the leak of `mvp.org` and `day-1-vertical-slice.md` (deleted since).

## What it teaches

**You can spend more time to get paid more.** Room 1 can be given out at once. Room 2, the master bedroom, pays
more but has to be made up first.

## What was asked for

- The text from whoever is sick says that Room 1 is made up, and that Room 2, the master bedroom, isn't.
- Talking to the guest, you offer Room 1, offer Room 2, or offer both.
- A guest who gets to Room 2 before it's made up comes back to complain, and that lowers the score at the end of
  the day.
- No leak. Room 2 has an unmade bed, and some things on the floor to pick up.

## How it goes

1. **The texts.** Sick: "So sorry, been hugging the toilet all night. Room 1's made up, but I never got to the
   master bedroom, Room 2." The other one still quits.
2. **The guest asks for a room,** and the answers show what each pays:
   - "Room 1 is ready now. 50."
   - "The master bedroom, if you can wait. 90."
   - "You can choose." They pick the master bedroom, and like having been asked.
   - "I'm sorry, we have no room."
3. **The key is still handed over by hand.** Room 1's can be at once. For Room 2 they wait at the desk until you bring
   the key, so when to bring it is up to you. Another key than the one you offered also works: they take it and pay
   for that room.
4. **Making up Room 2:** hold E to make the bed, and press E to pick up each thing on the floor: towels, a pillow,
   a bottle, a tray. About 15 seconds alone, and less with a friend, as there are several things to do at once.
5. **Too early?** They look around, come back to the desk, leave more mud, and say what was wrong: the bed, the
   floor, or both. You can finish it and send them back, or give them Room 1 and the difference in money.
6. **The score.** Each guest remembers how their stay went. Ready room: happy. Chose it themselves: a bit happier.
   Had to complain: much less. Long wait at the desk: a little less.

## Why not always Room 2?

With one guest, waiting costs nothing, so Room 2 would always be right. Two things give time a price: this guest
gets a little less happy after a long wait, and later a second guest will come while you're busy. The second
guest isn't part of this plan.

## Items

Each is a commit, test first, and the story test for two players (`e2e/story.spec.ts`) changes with it.

- [x] 1 **Prices and offers.** Each room has a price. The guest's question has the new answers, and the key settles it.

      **From 1, for the next items:** they all go out at once, so `VERSION` stays 8 and saves stay at version 2.
      Add to the one upgrade there is, `withFirstGuestAnew` in `src/save/format.ts`. `test/save/version1.json`
      has real saves of version 1 to try it on: never change those.

      - 4: whoever gets another room already pays the difference or gets it back, as a payment below zero. The
        guest doesn't say so yet.
      - 5: `asked` of a guest says that they could choose. It stays, whatever room they then get.
      - 6: until the sign is there, only the answers say "master bedroom", and nothing says that it's Room 2.

- [x] 2 **Room 2 not made up.** Its bed is unmade, and things lie on its floor to pick up. Guests check for both.

      **From 2, for the next items:**

      - 4: `faultsIn` lists all that is wrong with a room now. What the guest saw when they looked isn't kept yet.
      - Games of version 1 find Room 2 made up, with nothing on its floor.
        Since item 6, ones saved in the opening scene have it to make up, as in a new game.

- [x] 3 **No more leak.** It goes from the rules, the pictures, the sounds and the tests. Games saved before this
      still open, by the first entry in `UPGRADES`.

      **From 3, for item 4:** the line `complaint` in `src/ui/words.ts` only says that the room isn't ready. It is
      true whatever is wrong there, until they say what it was.

- [x] 4 **Complaining, and going back.** They say what was wrong, and can be sent back to the same room once it's ready.

      **From 4, for items 5 and 7:** `wrong` of a guest says what they had to complain of: the bed, the floor or
      both. It stays, also once they are happy in that room or another, and is null for who never had to. Someone
      who gives up on a room twice keeps only the last. A guest of an older save has null, also if they had
      complained of the leak.

- [x] 5 **How the stay went,** kept for each guest.

      **From 5, for item 7:** `stayOf` in `src/sim/stays.ts` gives a guest's stars, 1 to 5, and the reasons, always
      in the same order: `couldChoose`, what was wrong (`bed`, `floor` or `both`), `longWait`. No reasons means that
      the room was simply ready. It is null until they have settled in.

      - Stars, and one less in each case after a long wait:

        | How it went | Stars |
        | --- | --- |
        | The room was ready | 4 |
        | They could choose, and the room they chose was ready | 5 |
        | They could choose, and got Room 1 instead | 4 |
        | They had to complain, and went back or moved to Room 1 | 2 |
        | They could choose, had to complain, and went back to the room they chose | 3 |
        | They could choose, had to complain, and moved to Room 1 | 2 |

      - `couldChoose` is only there for who got the room they chose. `asked` alone doesn't say that.
      - Who was turned away is gone from `guests`, and nothing else tells of them. While the game has one guest,
        an empty `guests` says just that: nobody stayed and nothing was paid, so there are no stars to show.

- [x] 6 **The words:** the new text, the guest's lines and a sign for the master bedroom on the key wall, in English
      and Spanish.

      **From 6, for item 7:** the room is called `masterBedroom` in `src/ui/words.ts`, and which one that is says
      `MASTER_BEDROOM` in `src/sim/dialogue.ts`.

- [x] 7 **The score at the end.**

      **From 7, for later:** the report is `report` in the state, made once by `src/sim/report.ts` of how things are
      at that moment. `reads` of a player says that they have it open. A real end of the day can set off the same.

      - It knows one guest. With more, it needs the stay of each.
      - Games saved by version 1 in which the guest had settled in, or left, never get one.

## Decided

- **When does the day end?** Nothing ends it yet. So a short report once the guest has settled in and the
  floors are clean: money earned, how the guest's stay went, and what was left undone. Then you can play on. It
  moves to the real end of the day once there is one.
- **Who picks when you offer both?** This guest always takes the master bedroom. Later guests can differ:
  some want it cheap, some want it now.
- **Prices.** Default: 50 and 90.
- **Are things on the floor carried somewhere?** Default: no, picking one up is enough.
