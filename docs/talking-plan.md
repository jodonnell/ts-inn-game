# Talking on the move

Asked for on 2026-12-20: talking happens in a box at the bottom of the screen that stops you, as in an old
role-playing game. In an inn where you are always busy, guests should start talking when they see you, and you
should answer as you bustle off. On 2026-12-21: no picking answers on the move, but one key for "I'll be right
with you"; a babble of a voice as the words come, as in Celeste or Hollow Knight; and no emoticons. Not approved
yet: see To decide.

A mockup of how a guest's words look: https://claude.ai/artifact/CfwM2FsNZacNfg7F8nL1t6

## What it teaches

**Guests are people in the room, not menus.** You hear them as you pass, you can stop for them or not, and what
you leave unanswered stays there to be seen.

## How it goes

1. **A guest says their words over their head,** a sentence at a time. Each types out, rises a little, and fades
   after a few seconds, while the next comes up under it.
2. **They have a voice.** As the words type out you hear a babble, short blips with no real words in them, as in
   Celeste or Hollow Knight. Each guest has their own pitch, and so does each player.
3. **The further you are, the less you hear.** Their words get smaller, fainter and a little blurred as you walk
   away, and their voice quieter. Out of earshot the words are only "· · ·" and the voice is gone. It is for each
   player alone: someone by the desk hears all, someone in the corridor hears nothing.
4. **Guests start on their own.** One who has something to say starts when a player comes near. Nobody has to
   press anything first.
5. **"I'll be right with you."** One key, Q, says it as you go by, without stopping. The guest stops talking and
   waits for you, and doesn't start again on their own. Their patience is as it is now.
6. **You stop to answer.** Walk up to a guest and press E, and the answers show small by your head, each with a
   number. What you said pops up over your head for a moment, in your voice, for everyone to see.
7. **Ignoring a guest is rude.** Walk out of earshot while they talk to you, with no answer and no "right with
   you", and they are insulted: it takes a star off how their stay went. They go on waiting, and ask again, in
   short, when someone comes back.
8. **Nothing to press at the end.** Lines without answers just play out. What comes of them, like a guest going
   to their room or leaving, happens when the last sentence is said.
9. **The box goes.** Nothing stops you to talk any more. There are no icons or emoticons over heads: only words
   and voices.

## Items

Each is a commit, test first, and the story tests (`test/sim/story.test.ts`) change with it. After each the game
can be played as before.

- [x] 1 **Sentences.** Each line in `src/ui/words.ts` becomes a list of short sentences, in English and Spanish.
      The box still shows them all, joined, so nothing changes on screen.

      - A sentence should fit on one line over a head: about 45 characters at most. Long ones get split.
      - The question a guest asks is the last sentence of its line, so that it is what you see when they stop.
      - Built: long sentences were split at a comma or an "and", with the same words, so the box reads as before.
        Some pieces are fragments ("and haven't slept all night.").

- [x] 2 **Words over the guest's head.** The guest's line leaves the box, which keeps only the answers. A sentence
      types out over the head, with `overPerson` in `src/ui/Floating.tsx`, rises and fades; the next follows.

      - Which sentence is said, and how far, comes from the tick the line started on, so that every player sees
        the same. `talk` of a player gets `since`. It is saved. Old saves needn't open: no upgrade.
      - How long a sentence stays: a set time and a little per character, in `src/sim/config.ts`. Default: 1 s and
        35 ms a character, about 2.5 s for a long one.
      - Each sentence is on a box of black at 72%, with rounded corners, so it can be read on any floor. Cream
        text on it is about 8.5:1 on white, and more on anything darker. 55% is the least for 4.5:1, and 58% for
        5:1. A test checks the contrast against a white floor.
      - With reduced motion, a sentence shows whole, and goes without rising.
      - Screen readers get each sentence once, from a live region, as the box gave them the line.
      - Built: with this cream (`#fdf3df`) on a white floor, 72% black gives 8.4:1; about 57% is the least for
        4.5:1 and 61% for 5:1. The last sentence, the question, stays over the head until the talk ends. Everyone
        in the guest's room sees and is read the words. Saves go to version 6, and older ones are
        refused.

- [x] 3 **A voice.** While a sentence types out, the guest babbles: a blip every few letters, none for spaces and
      a short rest at a full stop or comma.

      - The blips are made by a script, `scripts/make-voice.mjs`, as the other sounds are: a handful of short
        vowel-like syllables in one file, with nothing taken from another game.
      - Each person's pitch comes from their id, so it stays the same for the whole game and for every player.
        Guests are spread over a range, and players get their own part of it.
      - `play` in `src/ui/sounds.ts` takes a pitch and a loudness as well, for this.
      - The blips are picked from the letters, so a sentence sounds the same each time it is said.
      - When the words show whole at once, with reduced motion, the voice is one short babble.
      - Built: six vowels of 90 ms, 150 ms apart in `assets/sfx/voice.wav`, played as parts of it at 0.25 of full
        loudness. A blip every 3 letters, and 2 more letters of rest after a stop or a comma; each syllable is picked
        from the letters, never the one just said. Guests' pitches are from 0.98 to 1.5 of the file's, players'
        from 0.75 to 0.92. With reduced motion, the first 3 blips of each sentence. The voice goes by the time the
        letters would take even past a sentence's end, so a blip more than 3 letters late is never played.

- [x] 4 **Fading by earshot.** For the player who looks, how big, how clear and how faint a guest's words are,
      and how loud their voice, comes from how far away they are on the map. Only the picture and the sound
      change, not the rules.

      - Default: all is heard up to 3 tiles away, nothing past 8, and "· · ·" when there is a fifth left.
      - While the words can still be read, they only get smaller. They fade, box and all, once they are past the
        middle of the way out of earshot, so the contrast holds for whatever is meant to be read.
      - The voice gets quieter all the way out.
      - Through a wall, or on another map, nothing is heard.
      - Built: how much is heard is `heardAt` in `src/sim/talking.ts`, from the straight line between the two, with
        the tiles in `earshot` of `src/sim/config.ts`, for item 5 to use. A room joined by an open door is heard, as
        it is seen; any other is not. The words shrink to 0.6 of their size by the time a fifth is left; from the
        middle they also fade to 0.4 and blur up to 1.5 px. "· · ·" is clear again, at 0.8, and stays past 8 tiles
        for as long as the guest is in view. The voice's loudness is the share heard. Screen readers are told only
        what can be read. Guests' words now show in rooms an open door joins, too.

- [x] 5 **Answers by your head.** The answers leave the box and show small by your head, each with its number:
      1 to 4 picks it, as do a click and up, down and E. Walking out of earshot ends the talk with no answer, and
      the guest goes on with what they were doing.

      - The box is gone after this item.
      - Nobody else can talk to that guest while you do, as now. Someone else who comes near only hears them.
      - A tap of E at a guest still starts a talk.
      - Built: whoever talks now walks, and their talk ends once `heardAt` of the guest is 0 for them (past 8
        tiles, or through a wall), in `stepTalk`: with no outcome while answers wait, and with the line's outcome
        (turned away, sent back, let choose) once one was given, as a press would. The answers sit beside the
        head, as high as it, on the side away from the guest, so that they never cover the guest's words and
        leave the space over the head for item 6. While answers show, the arrow keys' up and down and the
        gamepad's pad move the marked one, and W, S and the stick walk; with no answers the arrows walk as
        before. 1 to 4 (also on the number pad) pick answers, never the report. The answers are dark like the
        guest's words, the marked one cream, each with its number; screen readers get the same buttons, under a
        hidden "Guest" heading, with `aria-keyshortcuts`. "Go on" is a button there too. E while answers show
        still picks, so a door can't be opened while talking: one walks off within the room or through an open
        door. A talker corrected online is eased to their place, as anyone who walks, and kept in a room they
        walked into until that step has its answer.

- [x] 6 **Your answer over your head, and no press to end.** What you picked shows over your head for about 2
      s, for everyone, with your voice. A line without answers ends the talk by itself once its last sentence has
      been said, and what comes of it happens then.

      - Built: an answer is `said` of the player in the state, with its step, for `answerSteps` (2.5 s, so the
        longest types out and can still be read), and is checked and saved: saves go to version 7. It types out
        over their head as a guest's sentence does, in the player's pitch, faded by earshot for each who looks, and
        the dots of listening go from over their head meanwhile. How long a sentence stays is `sentenceSteps` in
        `src/sim/talking.ts`, which the words over heads use too. How long each line's sentences are is in
        `SENTENCE_LENGTHS` of `src/sim/dialogue.ts`: those of the language that takes longest to say it, which
        `test/ui/words.test.ts` checks against `words.ts`. So every window ends a line on the same step, and in the
        quicker language its last sentence stays a little longer. A line without answers ends on the step its last
        sentence would give way to a next, and E does nothing meanwhile. "Go on" is gone. The guest's next line
        starts as the answer does, as before.

- [x] 7 **Guests speak first.** A guest with something to say starts with the nearest player who comes within 3
      tiles and isn't talking to anyone. One who was left with no answer says only the short question again, from
      `words.ts`: "A room, please?", "My room isn't ready."

      - With two players coming at once, the one nearer at that tick, then the one first in `players`.
      - E at a guest still starts a talk, for answering them. A key is still given by walking up to a guest with
        it and pressing E, as now.
      - Built: who has something to say is a guest at the desk, waiting for a room or complaining, who hasn't been
        answered there: `answer` of the guest, saved and checked (saves go to version 8), is `given` once someone
        picks an answer, `none` once someone walks out of earshot while answers show, and is dropped when they set
        off for a room. `speakUp` in `src/sim/talking.ts` starts each one, after the step's presses, with the
        nearest free player within `earshot.allTiles`, by the square of the distance in whole units, in their
        room or one an open door joins to it, as `heardAt` would have it; whoever talks, reads the report or is
        away isn't free. A press of E still waiting to be a tap or a hold is spent when a guest speaks up. A player who carries a key the guest can have isn't
        asked, so that E gives it. No more is remembered of who walked off: a talk ends unanswered only out of
        earshot, so the guest starts again, in short, only when someone is within 3 tiles again, which may be
        another player who was near all along. The short lines `needsRoomAgain` and `complaintAgain` have the
        same answers as the long ones. One who was answered ("I'll wait here") says nothing by themselves, and E
        at them is as before. The story tests now let the guest speak first, and whoever goes by the desk first
        answers them, as one can't open a door or take a key while a guest talks to them.

- [x] 8 **"I'll be right with you."** Q, while a guest is talking to you, says "I'll be right with you" over your
      head, in your voice, for everyone. It ends the talk, and you keep walking. Ignoring a guest now counts
      against you.

      - The guest is then told: they don't start again on their own with anyone, until someone talks to them with
        E.
      - Q does nothing when no guest is talking to you. The hint for it shows only while one is.
      - Walking out of earshot of a guest who is talking to you, with neither an answer nor Q, insults them. Their
        stay gets the reason "ignored", worth -1, as a long wait is, in `stars` of `src/sim/config.ts`. It shows
        in the report: "You walked off while they were talking to you."
      - It counts once a stay, however often they are ignored.
      - Walking off while their answers show, after E, ignores them too.
      - Being told, and being insulted, are saved. Old saves needn't open: no upgrade.
      - The words are in English and Spanish, in `words.ts`.
      - Built: Q is the answer `rightWithYou`, sent as any choice is, and taken only while the line has
        answers, before walking out of earshot in the same step. It ends the talk and is `said` over the head as
        an answer is. The guest's `answer` is then `told`: they don't speak first again, and E at them gets the
        short question. Patience is untouched: it counts as for anyone nobody talks to. Walking out of earshot
        while answers wait sets `ignored` of the guest, which stays, and is the reason "ignored" (-1, `stars`),
        shown last of the reasons. On a line without answers Q does nothing, and walking off then isn't
        ignoring. Q is under the answers as a button "Q I'll be right with you.", which a click or a tap
        presses too, and which shows only while answers do; there are no touch controls otherwise. On a gamepad
        it is B (button 1). Saves go to version 9, the network to 16. In a window 400 px or less high, the report
        is up to 30em wide, so that all its reasons fit without scrolling.

- [x] 9 **Taking turns.** Asked for on 2026-12-21: the answers showed while the guest was still talking, the
      guest replied over the player's answer, and E at a guest who had been answered asked the same question
      again.

      - Built: the answers show, and can be picked, only once the guest has asked: all but the last sentence of
        the line said, and the last typed out, as long as that takes in any language (`isAsked` in
        `src/sim/talking.ts`). Q works before then, while they still talk. The guest's reply begins
        `replySteps` (1.5 s, `src/sim/config.ts`) after the answer, and is not shown or heard before. A guest
        who was answered and waits for a key says only "I'll wait here for my key.", with nothing to answer;
        one told their room will be made ready asks "Is my room ready yet?", with the complaint's answers. One
        promised a room can't be turned away after: who isn't sure says Q, and is asked again. Window 2's Q,
        which the host refused before, now gets there. Saves go to version 12, the network to 18.

## To decide

- **How much is ignoring worth?** Default: one star, once a stay. More for each time, or for a guest who is
  ignored and then waits long, is for later.
- **Which key?** Default: Q, as it is free and next to E. On a phone, a button that shows while a guest talks.
- **Can an answer be missed?** Default: no, the guest waits for one as long as you are in earshot. Later, a guest
  in a hurry could take silence as a no, as in Oxenfree.
- **Four answers to a first guest** is a lot to read. Default: keep them, as they show the prices. Cutting to two
  is for another plan.
- **Is the box gone for good?** Default: yes. If the report or the texts need it, they keep their own.
