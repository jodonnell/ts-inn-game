# The outside, the game on top, and what they share

The code is in four areas, so that what is outside knows nothing of the game that is made of it.

| Area            | Where                                                       | May import         |
| --------------- | ----------------------------------------------------------- | ------------------ |
| Shared          | `src/shared/`                                               | itself             |
| The combat      | `src/outside/combat/`                                       | shared             |
| The town        | `src/outside/town/`                                         | shared, the combat |
| The game on top | `src/game/`, `src/render/`, and the files in `src/` itself  | all                |

Below that each has the usual layers: `src/shared/render/`, `src/outside/combat/sim/` and so on. Which folder is whose is
said once, in `areas.ts`, which lint, the version of the rules and the choice of tests go by. Tests are in the same areas:
`test/shared/`, `test/outside/`, `test/game/` and `test/render/`. Lint refuses an import over a border, also of a type, and
also in a test: see `eslint.config.js`.

There was a fifth area once, the inn, which the game was about before. It is gone, and git has it.

## What is where

- **Shared** knows of no mode. The loop that runs a game here, for a friend or in a friend's window gets `Rules`: how a
  game begins, how it steps, what a player is asked, how what comes from outside is read. Players' links, rooms and
  seats, input and its devices, geometry, chance, the pace of the steps, the basics of drawing, and
  the menu over a game are here too. The hours of dawn, morning, day,
  dusk and night are said here as well (`src/shared/sim/hours.ts`): what they look like is up to each side.
- **The combat** is the yard and what is seen, heard and carried where one goes out (`docs/raid.md`). It is given the
  arena that it goes on in, and what people look like, and doesn't know the town's map.
- **The town** is its map, and the night in the street with its searching. It also has the
  picture of the outside as a whole, as that is a town with a fight in it, and of the diner's room, which is a place in it.
- **The game on top** is the game for two (`docs/spotter.md`): `src/game/*/refuge/` is the diner and who lives there
  (`docs/refuge.md`), and `src/game/*/spotter/` who walks, who flies and all that goes on out there. `src/spotterGame.ts` puts
  the parts together. What people look like is in `src/render/`.

## Where it wasn't clear

- **The input of a fight** is read by the combat, and the shared input knows nothing of it. Whoever puts a game together
  says which input there is besides: see `InputKind`.
- **`front` and `street`** are names that the combat knows, as one sees and sneaks only in the street. What an
  arena of that name looks like is the town's. Nobody plays `front`, the yard with its waves, any more: only tests of the combat do.
- **The time of day** is told to the town by the game on top (`minuteOf` in `src/spotterGame.ts`).
- **A surge** makes who hunts notice sooner. The combat only gets other numbers for a step (`withSurge`), and the town is told
  that there is one.
- **What people look like** (`src/render/lodgers.ts`, `src/game/render/refuge/people.ts`) is the game's on top, which hands it over: see `Looks`.
- **What is found, and what it is called** are the town's. What a thing is good for in the diner is the game's on top (`GOOD_FOR`).
- **The map that is played** is made of the places of an older one, `roadside.ts`, which nobody walks through as it is any more:
  see `docs/roadside-map.md`.
- **The menu over a game** is shared with its explanation of the keys, which still has a word on cleaning rooms. Its words are
  handed over (`MenuWords`) from `src/game/ui/spotter/menuWords.ts`.
