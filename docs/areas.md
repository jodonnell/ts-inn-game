# The inn, the outside, and what they share

The code is in four areas. So a change of the inn runs no test of the combat, and the other way round.

| Area            | Where                                               | May import         |
| --------------- | --------------------------------------------------- | ------------------ |
| Shared          | `src/shared/`                                       | itself             |
| The inn         | `src/sim`, `net`, `save`, `session`, `render`, `ui` | shared             |
| The combat      | `src/outside/combat/`                               | shared             |
| The town        | `src/outside/town/`                                 | shared, the combat |
| The game on top | `src/game/`, and the files in `src/` itself         | all                |

Below that each has the usual layers, with the rules that they have always had: `src/shared/render/`,
`src/outside/combat/sim/` and so on. Which folder is whose is said once, in `areas.ts`, which lint, the version of the
rules and the choice of tests go by. Tests are in the same areas: `test/shared/`, `test/outside/`, `test/game/`, and
all other folders of `test/` are the inn's. Lint refuses an import over a border, also of a type, and also in a test:
see `eslint.config.js`.

The inn stays where it was, and is whatever isn't in one of the other three. It gets fixes on `main`, which are
merged here, so its files move only where both sides need them.

## What is where

- **Shared** knows of no mode. The loop that runs a game here, for a friend or in a friend's window gets `Rules`: how a
  game begins, how it steps, what a player is asked, how what comes from outside is read. Players' links, rooms and
  seats, input and its devices, geometry, chance, the pace of the steps, checking of data, the basics of drawing, and
  the menu over a game are here too. So is the weather of a game that has something outside (`src/shared/sim/weather.ts`): a
  part of its state, which belongs neither to the inn nor to the street. Both only read it. The surges are drawn from its seed beside it (`surge.ts`), and
  their light swells by the same rule on both sides (`src/shared/render/surge.ts`). The hours of dawn, morning, day,
  dusk and night are said here too (`src/shared/sim/hours.ts`): what they look like is up to each side.
- **The combat** is the yard and what is seen, heard and carried where one goes out (`docs/raid.md`). It is given the
  arena that it goes on in, and what people look like, and knows neither the town's map nor the inn's guests.
- **The town** is its map, the night in the street with its searching, bags and whoever is shut in there, and the stroll. It also has the
  picture of the outside as a whole, as that is a town with a fight in it.
- **The game on top** has the whole state (the inn's, with a yard and a town that can be there), its check, its
  step, going out and coming home, what the town does in the inn by day, and the opening of a new game, which the inn, the
  street and the town know nothing of. `App` and `newGame.ts` put the rest together.

## Where it wasn't clear

- **The input of a fight** is read by the combat, and the shared input knows nothing of it. Whoever puts a game together
  says which input there is besides: see `InputKind`.
- **`front`, `street` and `stroll`** are names that the combat knows, as one sees and sneaks only in the street. What an
  arena of that name looks like is the town's.
- **The weather** goes by the clock of the inn, which goes on while people are out. The street is told the time by the game
  on top (`nowOf`). At the inn only `src/sim/storm.ts`, and what is wet or lit in `src/render`, know that the classic game still has planned
  spells of its own instead.
- **The air of the inn** is the game's on top (`src/game/sim/air.ts`), with the scrubber and the filter, and what the scrubber is made better by (`scrubber.ts`). What guests do in bad air is the
  inn's (`src/sim/badAir.ts`), which is told how bad it is for one step at a time.
- **A surge** makes who hunts notice sooner. The combat only gets other numbers for a step (`withSurge`), the town is told that
  there is one, and the game on top knows when.
- **What guests look like** (`lodgers.ts`, `people.ts`) is the inn's, as new guests come there all the time. The outside
  draws the same people, so the game on top hands them over: see `Looks`.
- **Guests from the town** at the inn's bar (`townspeople.ts`, `townRegulars.ts`, `townLodgers.ts`) are the inn's. They
  have nothing to do with the town outside.
- **The diner** (`src/refugeGame.ts`, `src/game/*/refuge/`) is a game of its own on top, beside the inn: see `docs/refuge.md`.
  It uses the town with another map, and of the inn only what people look like, its styles, the menu and the reading of the controls.
- **What is found, and what it is good for** (`gives.ts`), and the words of the town are the town's, also those that are
  said at the inn, as both sides need them and the top may import them.
- **The menu before a game** with its saved games is the inn's. A save is the whole state as it is, and the check of it is that of the
  rules that the menu is given. So the town is saved too, and `src/save/` knows nothing of it.
- **`src/newGame.ts` stays where it is**, though it is of the game on top: `main` goes on changing it. All in `src/` itself
  counts as that.
- **The menu over a game** is shared with its explanation of the keys, which has a word on cleaning rooms: the outside has
  always shown the same one. Its words are handed over (`MenuWords`), and are the inn's.
- **Two windows over a slow link** (`test/game/session/`), and bots that play whole days and nights
  (`test/game/sim/bots.ts`), are tests of the game on top, as they go by the rules of all of it.
