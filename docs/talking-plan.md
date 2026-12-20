# Talking on the move

Asked for on 2026-12-20: talking happens in a box at the bottom of the screen that stops you, as in an old
role-playing game. In an inn where you are always busy, guests should start talking when they see you, and you
should answer as you bustle off. Not approved yet: see To decide.

A mockup of how a guest's words look: https://claude.ai/artifact/CfwM2FsNZacNfg7F8nL1t6

## What it teaches

**Guests are people in the room, not menus.** You hear them as you pass, you can stop for them or not, and what
you leave unanswered stays there to be seen.

## How it goes

1. **A guest says their words over their head,** a sentence at a time. Each types out, rises a little, and fades
   after a few seconds, while the next comes up under it.
2. **The further you are, the less you hear.** Their words get smaller, fainter and a little blurred as you walk
   away, and out of earshot they are only "· · ·". It is for each player alone: someone by the desk hears all,
   someone in the corridor hears nothing.
3. **Guests start on their own.** One who has something to say starts when a player comes near. Nobody has to
   press anything first.
4. **You answer without stopping.** The answers show by your own head, small, each with a number key, as long as
   you are in earshot. You walk on as you pick one. What you said pops up over your head for a moment, for
   everyone to see.
5. **No answer is an answer, for now.** Walk out of earshot before you pick one and the guest stops and goes on
   waiting. They ask again, in short, when someone comes back.
6. **Nothing to press at the end.** Lines without answers just play out. What comes of them, like a guest going
   to their room or leaving, happens when the last sentence is said.
7. **The box goes.** Nothing stops you to talk any more.

## Items

Each is a commit, test first, and the story test for two players (`e2e/story.spec.ts`) changes with it. After
each the game can be played as before.

- [ ] 1 **Sentences.** Each line in `src/ui/words.ts` becomes a list of short sentences, in English and Spanish.
      The box still shows them all, joined, so nothing changes on screen.

      - A sentence should fit on one line over a head: about 45 characters at most. Long ones get split.
      - The question a guest asks is the last sentence of its line, so that it is what you see when they stop.

- [ ] 2 **Words over the guest's head.** The guest's line leaves the box, which keeps only the answers. A sentence
      types out over the head, with `overPerson` in `src/ui/Floating.tsx`, rises and fades; the next follows.

      - Which sentence is said, and how far, comes from the tick the line started on, so that every player sees
        the same. `talk` of a player gets `since`. It is saved, so saves need an upgrade (see `src/save/format.ts`).
      - How long a sentence stays: a set time and a little per character, in `src/sim/config.ts`. Default: 1 s and
        35 ms a character, about 2.5 s for a long one.
      - Each sentence is on a box of black at 72%, with rounded corners, so it can be read on any floor. Cream
        text on it is about 8.5:1 on white, and more on anything darker. 55% is the least for 4.5:1, and 58% for
        5:1. A test checks the contrast against a white floor.
      - With reduced motion, a sentence shows whole, and goes without rising.
      - Screen readers get each sentence once, from a live region, as the box gave them the line.

- [ ] 3 **Fading by earshot.** For the player who looks, how big, how clear and how faint a guest's words are
      comes from how far away they are on the map. Only the picture changes, not the rules.

      - Default: all is heard up to 3 tiles away, nothing past 8, and "· · ·" when there is a fifth left.
      - While the words can still be read, they only get smaller. They fade, box and all, once they are past the
        middle of the way out of earshot, so the contrast holds for whatever is meant to be read.
      - Through a wall, or on another map, nothing is heard.

- [ ] 4 **Answering on the move.** While you talk, you can walk. The answers leave the box and show small by your
      head, each with its number: 1 to 4 picks it, as do a click and up, down and E. Walking out of earshot ends
      the talk with no answer, and the guest goes on with what they were doing.

      - The box is gone after this item.
      - Nobody else can talk to that guest while you do, as now. Someone else who comes near only hears them.
      - A tap of E at a guest still starts a talk, until item 6.

- [ ] 5 **Your answer over your head, and no press to end.** What you picked shows over your head for about 2
      s, for everyone. A line without answers ends the talk by itself once its last sentence has been said, and
      what comes of it happens then.

- [ ] 6 **Guests speak first.** A guest with something to say starts with the nearest player who comes within 3
      tiles and isn't talking to anyone. One who was left with no answer says only the short question again, from
      `words.ts`: "A room, please?", "My room isn't ready."

      - With two players coming at once, the one nearer at that tick, then the one first in `players`.
      - The tap at a guest goes, with its hint. A key is still given by walking up to a guest with it and pressing
        E, as now.

## To decide

- **Can an answer be missed?** Default: no, the guest waits for one as long as you are in earshot. Later, a guest
  in a hurry could take silence as a no, as in Oxenfree.
- **Answers by number, or by where they are?** Default: number keys 1 to 4. Placing them around you, one for each
  way to walk, is quicker but harder to read with four.
- **Four answers to a first guest** is a lot to read while walking. Default: keep them, as they show the prices.
  Cutting to two is for another plan.
- **Is the box gone for good?** Default: yes. If the report or the texts need it, they keep their own.
- **What a guest has to say, as an icon over their head** once they have stopped (a bed, a broom) is the next
  plan, not this one.
