# The diner: a rough version to try out

`?event=diner` starts a small game of its own, with the old inn left alone. It is there to find out whether coming home
to people who need things is better than coming home to chores. It is for one player, in English, and isn't saved.

## How it goes

Two days. Each has a trip into the town and an evening in the diner. Four people live there in one room:

| Who   | Wants                                          | And                                                        |
| ----- | ---------------------------------------------- | ---------------------------------------------------------- |
| Nora  | Medicine for Toby, or a battery for his heater | Finds out if one lies to her. Steals food for him          |
| Toby  | Nothing, he says                               | Dies the night that he gets no medicine. Warmth works once |
| Lorne | A battery, fuel or two scrap, for the air      | Has a bad hand, and would have the medicine for it         |
| Opal  | Food, and wood to cook it with                 | Says that she has eaten when she hasn't                    |

- One can't carry or find enough for all, and gives it out by hand: what one has is beside what they have been given, and is
  dragged over to them. Tab shows what one has at any time in there. Nobody is told what is right.
- Whoever goes to bed without having eaten has a heart less on the next trip.
- With the air machine dead one has a minute outdoors, and with it on a minute and a half.
- The medicine is always in the ambulance in the woods. Nora says so if asked, and then an arrow leads there. A bot that hurries has it
  home in some 20 seconds (`test/outside/town/sim/refugeBots.test.ts`), so the rest of the time is for the others.
- Who falls out there comes home with nothing.
- One has a flashlight out there, which shines where one aims (`TORCH` in `fog.ts`). It is only light: nobody who hunts notices it.

## Where it is

- Rules: `src/game/sim/refuge/`, with all numbers in `numbers.ts`. Who says what when is in `talk.ts`.
- All that is said: `src/game/ui/refuge/words.ts`. A test goes through the talks and fails if a line has no words.
- The map: `src/outside/town/sim/map/refuge.ts`, the usual town with the diner as home.
- What the room looks like: `src/outside/town/render/refugeThings.ts`, after a picture that the user made (a fire in a barrel, beds in the booths,
  boarded windows, lanterns).
- Drawing: the usual one of the town, with people who have no part in a fight (`Folk` in `looks.ts`), and nearer by and darker at home.

## Left out on purpose

Money, guests, chores, things to buy, a second player, saving, Spanish, and more than two days.
