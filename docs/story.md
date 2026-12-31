# The story behind it all

What is true in this world, for whoever makes the game. **Players are never told it.** They find pieces, and may put them
together or not. Nothing here is a feature to build: it is what words, things, places and sounds are chosen by.

Read this before adding anything that players see, read or hear, then see "Leaving a clue" below. What is marked
_proposed_ isn't decided by the user yet: hint at it at most, and never make a rule depend on it.

## What is true

1. **The people here aren't human.** They are a soft, clay-like folk with big eyes, and a little silly. They have inns,
   highways, diners and debts, as we do. To themselves they are simply people, and nobody ever remarks on it.
2. **Their air has little oxygen in it,** and they evolved for that.
3. **Humans ruined their own world.** They sent out machines to make other planets fit to live on, and later set off in
   ships themselves, hoping to find one of them finished.
4. **One machine came down here,** at the far end of the map from the inn. It is making the air right for humans. It means
   no harm, and doesn't know that anybody lives here.
5. **Oxygen makes the people here lose their minds.** First they are dizzy and confused, then suspicious, then violent. After
   long enough it doesn't go away. That is what the gas mask is for, and why one can't stay out for long.
6. **Those who hunt outside were people,** and some of the animals are just animals. Not everybody out there is gone:
   some only loot because they are desperate.
7. **Now and then the machine surges.** Then there is more oxygen everywhere, and all out there get worse at once.
8. **The inn is safe because it cleans its air.** A scrubber takes the oxygen out, for as long as it has power.

So the thing that we call life-giving is the danger here, and the monsters who sent it are us.

## What nobody here knows

- Nobody knows what the machine is, who sent it, or that it is one. People say "the air", "since the air went", "a bad
  air day". They have theories, and all of them are wrong.
- Nobody has a word for humans.
- **Never in the game,** in words that players see or hear: oxygen, human, Earth, terraform, alien, planet, colony. Nor
  zombie or infected. The code may call things what they are.

## Not decided

| Question                                    | Until then                                                                            |
| ------------------------------------------- | ------------------------------------------------------------------------------------- |
| Are the ships still on their way?           | Never answer it. A clue may make one wonder                                           |
| Can somebody who was out too long get well? | Nobody knows of any who did                                                           |
| Do the people look different from now on?   | They stay as they are drawn. The blue ball with big eyes is an idea, not an order     |
| What became of the old town                 | `done/town-map.md` has everybody checking out at once, politely. It isn't tied to this yet |

## Proposed: what follows from it

These fit what is true and what is in the game already. The user hasn't agreed to them yet.

- **Rust.** More oxygen means that iron rusts far too fast. New cars are rusted through and tins are orange within days.
- **Fire burns too well** out there. A match flares, a candle is gone in an hour, and lanterns are turned down low.
- **The scrubber eats iron.** Iron that rusts takes oxygen out of the air, so its filters are scrap metal and come out as
  orange powder. That is a reason for bringing metal home.
- **Insects are getting large.** So they did on Earth when there was more oxygen.
- **Those of clay and the Glazed** are two ends of the same illness: one went soft and lost its face, the other dried out
  hard with its last polite smile on.

## Leaving a clue

**How much:** at most one for each piece of work, and often none. A clue is something that would be there anyway. If a place,
a line or a thing works without it, it is in the right place.

**How plain:** a player should be able to walk past it. If it can only mean one thing, it is too loud.

- **Things rather than words.** A mask hung up for a child says more than a diary.
- **Nobody explains.** No diaries with the answer, no recordings, no scientist. People talk about their own day.
- **People are wrong, and sure of it.** They blame the lake, the government, the neighbours, the soup.
- **It can be funny and sad at once,** as all of the game is. The voice is in `writers-room.md`.
- **What humans made is strange here:** white, clean, exact, the wrong size for anybody. Its writing can't be read, and is
  never in English or Spanish. It is rare, and gets more frequent the nearer one is to the machine.
- **Hands:** a print with five long fingers is a strong clue. First look at how many our own people are drawn with.
- **The nearer to the machine, the plainer.** At the inn only habits and sayings, on the road traces, and beyond that things
  that nobody here could have made.
- **Never needed.** No rule, task or way on depends on having understood any of it.

| Layer          | Where                     | What may be there                                                                        |
| -------------- | ------------------------- | ---------------------------------------------------------------------------------------- |
| 1. Habits      | At the inn, by its guests | How people talk of the air. Masks on coat hooks. Who holds their breath at the door      |
| 2. Losses      | In houses, on the road    | A patched coat on a hunter that one has seen in a photograph. A door locked from outside |
| 3. Traces      | Further out               | A clean white bolt that fits nothing. Ground scraped flat in a perfect line              |
| 4. The machine | The far end, much later   | A hum before a surge. Lights in the wrong order. A picture of somebody with a small face |

Examples, to show how loud is right. They are free to be used:

- A guest at check-in: "Can I get a room that faces away from it?" Nobody asks from what.
- A sign at the diner: `NO MASK, NO PIE`. Below it, by another hand: `no pie`.
- A child's drawing on a fridge: the family, the house, and a very tall thin figure whom nobody talks about.

And too loud: a note that says "The machine is changing the air!", or a guest who used to be a scientist.

## What has been left where

Add a line in the same commit as the clue. Look here first: the same one twice is no clue, it is a decoration. What players see
twice on purpose is said here too.

| Clue                                                                                    | Layer | Where, and in which file                                                                        | Hints at                                     |
| --------------------------------------------------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------- | -------------------------------------------- |
| "It smells so clean out here. I've been having ever so much of it."                     | 1     | Who knocks without a mask, `src/game/ui/eventWords.ts`                                          | 5: they are odd by then                      |
| "It's a lovely evening. Is it evening?"                                                 | 2     | The guest who sits outside, `src/outside/town/ui/townWords.ts`                                  | 5: the air confuses them                     |
| Something like a pearly woodlouse, as large as a loaf                                   | 1     | By the larder, `src/game/render/pantry.ts`                                                      | Insects are getting large, which is proposed |
| Orange powder comes out of the scrubber's filter. "All that orange came out of it"      | 1     | Before the scrubber in the lean-to, `src/game/render/events.ts` and `src/game/ui/eventWords.ts` | The scrubber eats iron, which is proposed    |
| "It makes its own air. Everybody blames the air, but it's the damp."                    | 1     | A guest with a machine for air of their own, `src/game/ui/eventWords.ts`                        | Nobody knows what is wrong with the air      |
| "Could we have a room that faces away from it? He droops."                              | 1     | Judith at the desk, `src/outside/town/ui/regularWords.ts`                                       | 5: something in the air, which nobody names  |
| "One came down past the point, at night. Lamps all along it, in rows. It didn't answer" | 4     | Silas in the lobby, `src/outside/town/ui/regularWords.ts`                                       | 4: the machine came down                     |
