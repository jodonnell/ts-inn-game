# Recurring characters: plan

Guests who come back, and stories that go on over several visits and turn out by what players did. The first is an
affair: a man, his wife, and the woman who isn't his wife.

**Status:** nothing is built. The first version is stages 1 to 5. Then stop and play it. The other stories are only a sketch.

## Why

- The inn has characters already: Sally, Lyle, the bank, Percy Vale, Kevin Strand, the Ostranders, Priscilla Oake. But
  a guest who leaves takes their story with them. Of the past, the game keeps little: which events were seen, which guests come only once,
  whom the goose bit.
- Days bring two events each, drawn by chance. Nothing yet makes Thursday the result of Sunday.

## Rules for every story

- **Three to five beats,** at least two days apart. A beat is one visit, one call or one letter.
- **Choices are things one does,** wherever possible: which key, which door, what became of what was found. Else they are
  answers at the desk or on the phone, as there are now.
- **No choice is marked as right.** Each costs something else.
- **Doing nothing is a choice too.** Every beat ends by itself, and the story goes on from that.
- **It is played through the work of the inn.** No cutscenes, and play never stops for it.
- **The inn has one memory.** With two players, whoever acts first has decided for both.
- **One beat a day at most,** in place of the second event of that day, not on top of both.

## The affair

### Who they are

- **Gordon Pell**, 54, sells conservatories. He signs in under another name each time, and is bad at all of them. He tips
  well, whispers loudly, and thinks that he is suave.
- **Bianca**, 38, is paid by the hour and is the only sane one of the three. She is dry, on time, and always has
  another appointment. She is never the butt of the joke.
- **Helen Pell**, 53, is polite, and has known for longer than anybody thinks. Not a fool, and not a fury either.

**Tone:** farce, played straight, with one quiet line from Helen at the end. What Gordon and Bianca do is never seen or
heard: his door is shut. The game never says what she does for a living. She says "consultant".

**The earrings** tie it together. Gordon gave Bianca a pair of Helen's. So whoever has seen one knows, and it can be told without a word.

### Beat 1: Mr. Smith (from Sunday on)

1. Gordon comes in as a guest for one night, and asks for discretion.
   - _"Of course."_ He puts $20 on the desk.
   - _"We don't discuss guests."_ No money, and nothing is promised.
2. In the evening Bianca comes in by the front door, asks for his room and goes there. Two hours later she leaves.
3. The next day an earring lies in his room, to be found as it is made up. Players can:
   - give it to Gordon, if he is still there: he panics, and tips $10;
   - keep it at the desk: it matters in beat 3;
   - throw it out. Nobody finds out. Yet.

### Beat 2: Mrs. Pell phones (two days later, or more)

She asks whether her husband has stayed there.

- _"Nobody by that name."_ It is even true. The inn has **lied**.
- _"We don't discuss guests."_ She thanks you, and has understood. The inn has **hinted**.
- _"He was here."_ The inn has **told**.
- Nobody answers, after three tries: as **hinted**.

### Beat 3: all three (two days later, or more)

Gordon is back, as Mr. Jones. Bianca is due in the evening. In between Helen comes in.

| The inn has | Helen                                                                              |
| ----------- | ---------------------------------------------------------------------------------- |
| lied        | wants a quiet weekend by herself, and suspects nothing. She takes a room.          |
| hinted      | takes a room and asks at the desk, once, whether he is there.                      |
| told        | wants no room. She sits down in the lobby, facing the door, and waits until 10 PM. |

If no room is free for her, she waits in the lobby whatever was said.

Players can, in any order:

- **Keep them apart.** Give Helen a room that isn't next to his. Warn Gordon, and he stays in his room. Ask Bianca to wait
  in the kitchen, or walk her past while Helen is upstairs.
- **Tell Helen,** in words, or by handing her the earring.
- **Stay out of it,** and see what happens.

**They collide** if Helen sees Gordon, or Bianca, who wears the other earring, in the same room with nothing shut between
them. She raises her voice exactly once. Whoever sleeps nearby wakes up.

### How it ends

| Ending       | When                                     | What comes of it                                                                    |
| ------------ | ---------------------------------------- | ----------------------------------------------------------------------------------- |
| **Secret**   | Bianca has left, and Helen knows nothing | Gordon tips $40. He keeps coming, and wants more each time.                         |
| **Told**     | Helen heard it from the inn              | Gordon leaves at once and pays nothing. Helen stays, and comes back some day alone. |
| **Collided** | Helen saw for herself                    | Both rooms pay, but whoever woke up gives a star less. Gordon sleeps in the lobby.  |

If players took the $20 and told her all the same, Gordon wants it back, loudly, at the desk. Paying it or not is up to them.

**Afterwards**, some mornings later, a postcard lies on the desk. It is from Helen, or after the secret ending from Gordon.
After any ending Bianca may come once more by herself, as an ordinary guest. She sleeps nine hours and gives five stars.

### Draft lines

No line is over 45 characters. Spanish is written along with each item.

- Gordon, arriving: "Smith. John Smith. S, M… the usual way."
- Gordon, on discretion: "I was never here. Is breakfast included?"
- Gordon, second visit: "Jones. We've never met. The same room?"
- Gordon, given the earring: "That's mine. I wear it at weekends."
- Gordon, warned: "Here? HERE here? What is she WEARING?"
- Gordon, wanting his money back: "That was twenty dollars of silence!"
- Bianca, arriving: "Mr. Smith, please. I'm his consultant."
- Bianca, leaving: "He cried. It's extra."
- Bianca, asked to wait: "I bill for waiting, sweetheart."
- Bianca, once found out: "I was told they were his mother's."
- Helen, on the phone: "Tall. Sorry for himself. Is he there?"
- Helen, hinted at: "I see. You've been very discreet. Thank you."
- Helen, given the earring: "I looked for that for a month."
- Helen, colliding: "GORDON." And then: "Those are MY earrings."
- Helen, leaving after it was told: "Thank you. Nobody else said a word."
- Helen, leaving after the secret: "Lovely stay. He'd have hated it here."

The last is the quiet one: whether she knew is left open.

## Items, test first

### 1 Beats

- [ ] 1.1 **A story has beats.** `LATER_EVENTS` can't hold them: an event there is drawn by chance, and comes again only
      once the rest were seen. So stories get a list and a file of their own. For each beat it says after which one it comes, how many days
      later at least, from when until when, and what has to be so. It is pure, and is tested with made-up stories.
- [ ] 1.2 **The inn remembers** which beats are over, on which day, and what was done in each, in the state and in saves.
      This raises `SAVE_VERSION`, with no upgrade of old saves.
- [ ] 1.3 **A beat takes the place of the second event** of its day. It has `notWith` as events do. If its day doesn't suit it, for
      want of a room for example, it waits for the next. The draws of days without a beat stay as they are.
- [ ] 1.4 **`?event=` begins a beat too,** with what was done before it as `ways`, such as `affair-3-told`.

### 2 Mr. Smith

- [ ] 2.1 **Gordon is a named guest** who may come more than once, under another name each time. `named.ts` has one set of lines
      for each, so it needs one for each visit.
- [ ] 2.2 **He asks for discretion,** and the $20 goes to the money of the day.
- [ ] 2.3 **Bianca comes and goes.** She is no guest of the inn, but drawn and heard like one, as the friends of the
      surprise party are. _The riskiest item:_ she goes into a guest's room and shuts the door, and has to get out again if he
      goes out, falls asleep or is woken, or if the room is on fire. Whoever walks in finds them standing, dressed, over a brochure.
- [ ] 2.4 **The earring** lies in his room the next day. It is carried and put down as the keepsakes are, and can be given, kept or
      thrown out. One that is left anywhere is at the desk by the next morning.

### 3 Mrs. Pell phones

- [ ] 3.1 **She phones from outside,** as the owner of the shoe does, with the three answers above. What was said is remembered.
- [ ] 3.2 **Nobody answers:** she tries three times, and that counts as hinted.

### 4 All three

- [ ] 4.1 **Helen comes in,** by what the inn has said. Gordon is there already, and Bianca is due two hours later.
- [ ] 4.2 **Warn, stall, tell:** a tap beside each of the three does it, and the earring can be handed to Helen.
- [ ] 4.3 **They collide** if she sees either. It uses the noise that wakes guests already, and happens once.
- [ ] 4.4 **The three endings,** with money and stars. Each ends by the next morning, whatever players do, also if they sleep.
- [ ] 4.5 **Gordon wants his money back,** if it was taken and she was told.

### 5 Afterwards

- [ ] 5.1 **The postcard,** one for each ending.
- [ ] 5.2 **A bot plays every way through it,** one for each answer and ending, and also does nothing at all. All of them end,
      and leave a right state.
- [ ] 5.3 **Play it.** Is it noticed that beat 3 follows from beat 2? Is there time for it beside the work? Only then go on.

## Later stories

Not planned in detail, and none before the affair was played.

- **Neil and Carla Ostrander** come back. They find each other again, or don't, by how near their rooms were each time. Now they
  come only once.
- **Ida Thripp** (writers' room, 26) left something here in 1987, and each time remembers a little more of it. In the end it can
  be found, perhaps in the [junk cellar](junk-cellar-plan.md).
- **Somebody from the bank** comes in person. The letters get a face, and maybe a soft spot.
- **The taxi driver,** as a local who is there on many days, and whose gossip hints at the next beat of any story.
- **Sally and Lyle:** their ten quarrels in the writers' room, in order, with the kind one last.
- **Gordon goes on,** after the secret ending: he wants more each time, until one is tempted to phone Helen oneself.

## To decide

- **How much should it sting?** Default: farce, with the one quiet line.
- **Is what Bianca does for a living said?** Default: never outright. Everybody understands "consultant".
- **When does it begin?** Default: on Sunday, so that beat 3 comes on Thursday at the earliest. The game goes on after Wednesday,
  but nothing else new comes by then, and a good player begins to run out of money on Thursday. With beats on days in a row it would be over by Tuesday.
- **Can it be played again in the same game?** Default: no. Another game may go another way.
- **Are $20 and $40 right?** They are guesses, next to $50 for a night. Too much, and the secret is the only sensible choice.
