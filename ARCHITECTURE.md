# Architecture

The game as it is now: one for two, a walker and a drone pilot, over the internet, in two windows or with a helper that the
computer plays. How it goes is in `docs/spotter.md` and `docs/refuge.md`, what fighting and seeing are like in `docs/raid.md`, and
what is true in its world in `docs/story.md`. What it was before, an inn, is in git, and its plans are in `docs/done/`.

It is TypeScript, built by Vite, for the browser and for the desktop (Electron). three.js draws the world, React everything over it,
Howler plays the sounds, and PeerJS links the two players.

## Layers

The code is in four areas: what all share, the combat, the town, and the game on top. See `docs/areas.md` for what is in each.
`main.ts` starts `src/spotterGame.ts`, which puts the parts together. Each area has these folders, and each folder may import only
what is listed, of its own area and of those that this one may import:

| Folder     | What it is                                                 | May import        | Packages      |
| ---------- | ---------------------------------------------------------- | ----------------- | ------------- |
| `sim/`     | The rules and their numbers: plain data in, plain data out | nothing           | none          |
| `net/`     | The connection, what goes over it, room codes              | sim               | peerjs        |
| `session/` | Running a game: here, as host or as guest; input           | sim, net          |               |
| `render/`  | Draws the state in 3D                                      | sim               | three         |
| `ui/`      | Screens, words, sounds                                     | all of the above  | react, howler |

All but `sim` may import `assets/` too. Lint enforces this (`game/folder-imports` in `eslint.config.js`), and
`test/layerRules.test.ts` checks the lint rules. Within a folder too, no files may import each other in a circle:
`test/importCycles.test.ts` sees to that.

## The rules

- **`Rules`** (`src/shared/session/rules.ts`) are all that the shared parts know of a game: how it begins, one step of it, what a player is
  asked, how what comes from outside is read, and what a guest foresees. Those of the game for two are in
  `src/game/session/spotter/rules.ts`.
- **One step** takes the state and what each player does, 20 times a second, and returns a new state. It leaves the old one as it is. It
  knows no clock and no chance but its seed, so both windows work out the same.
- **The game's step** is `src/game/sim/spotter/tick.ts`. Out there it goes by the town's (`stepStreet.ts`), which goes by the combat's
  (`stepRaid` in `src/outside/combat/sim/raid/step.ts`).
- **Units** are whole numbers, 3200 to a tile. Numbers that tune the game are in the `numbers.ts` of each part.
- **The map** is data, and which one it is follows from its id alone (`theMap.ts`). The twisted one that is played is made of the places of
  two older ones, `refuge.ts` and `roadside.ts`, in `src/outside/town/sim/map/`.
- **The helper** (`src/game/sim/spotter/helper/`) is the second player of the same rules: all that it does is an input.

## Two players

- One player hosts: their window runs the rules and sends the states. The friend sends only inputs, sees at once what they do
  themselves (`foresee` in the rules), and is corrected by the host.
- The first state goes to the friend whole, and from then on only what is new in it since the last that was sent
  (`changes.ts`). The friend puts it together again and checks all of it, each time.
- A link that hears nothing for five seconds takes the other window for gone (`link.ts`). Building a place can hold a window
  up for longer on a slow computer, so whatever builds it calls `stillHere` over and over, which goes on to the link.
- They meet by an invite link with a room code. PeerJS's public broker introduces them, and then they are
  linked directly. A build can name its own broker and relay: see `broker.ts`.
- All that arrives is checked before use: messages in `messages.ts`, states in the `check.ts` of each part.
- Both sides must have the same `VERSION` (`hello.ts`). It follows from the files of the rules (`rulesVersion.ts`), so
  nobody has to raise it.
- `?seat=1` and `?seat=2` play in two windows of one browser, without a network, for trying things out, and `?helper=1` plays alone.

Nothing is saved.

## Drawing, screens and sounds

- `yardView.ts` in `src/outside/town/render/` draws the town and who is in it, smoothed between the last two states. The diner's room is a part
  of it. What only the game for two has is added by `src/game/render/spotter/extra.ts`.
- Shapes, textures and light are made in code: there are no model files. The view lowers its quality by itself where drawing is
  slow. With reduced motion, little moves by itself.
- What people look like is in `src/render/`, and is handed over (`LOOKS`).
- React shows what is over the picture. It only reads the state, and answers go back as input.
- Sounds are in `assets/`, and are made by `scripts/make-*.mjs`, the music in the street by `scripts/make-riffs.mjs`.

## Running and testing

    npm run dev          the game, at http://localhost:5173/
    npm run test         unit tests (Vitest)
    npm run test:e2e     browser tests (Playwright, headless). Leave the computer alone meanwhile
                         :draws runs those that look at the picture alone, :undrawn the others
    npm run typecheck
    npm run build        into dist/
    npm run deploy       puts a build on the `deploy` branch, for the live site

- Most tests are of the rules. Browser tests check only what needs a browser: drawing, input, sound and real links.
- With `?e2e`, a development build lets browser tests read the state, and begin with one of their own.
- `electron/main.js` opens the game in a desktop window, and `npm run build:electron` packages it.
