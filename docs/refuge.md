# The diner

Where the two of [the game for two](spotter.md) live, with four people in one room. It began as a small game for one, which is
gone: here is what is left of it. How a day goes, what each of the four asks for and what comes of it is in `spotter.md`.

- **Nora** looks after **Toby**, her son, who is ill and can't walk. **Lorne** sees to the machine that cleans the air, and **Opal** cooks.
- One can't carry or find enough for all, and gives it out by hand: what one has is beside what they have been given, and is
  dragged over to them. Tab shows what one has at any time in there. Nobody is told what is right.
- Who falls out there comes home with nothing.
- One has a flashlight out there, which shines where one aims (`TORCH` in `fog.ts`). It is only light: nobody who hunts notices it.

## Where it is

- Rules: `src/game/sim/refuge/`, with all numbers in `numbers.ts`. Who says what when is in `talk.ts`.
- All that is said: `src/game/ui/refuge/words.ts`. A test goes through the talks and fails if a line has no words.
- The map with the diner as home: `src/outside/town/sim/map/refuge.ts`. The twisted one that is played is made of it
  (`twisted.ts` beside it).
- What the room looks like: `src/outside/town/render/refugeThings.ts`, after a picture that the user made (a fire in a barrel, beds in the booths,
  boarded windows, lanterns).
- Drawing: the usual one of the town, with people who have no part in a fight (`Folk` in `looks.ts`), and nearer by and darker at home.

## Left out on purpose

Money, chores, things to buy, saving, and any language but English.
