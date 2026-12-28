# The fight in the yard: a prototype

Guests who never checked out come over the fence at night, in their dressing gowns and with their luggage. One or two
managers have a pistol and a roll. It is there to find out whether that is fun, and can be thrown away or moved.

## How to try it

- `npm run dev`, then open `/?event=yard`. "Play alone" begins the fight. For two on one computer, open
  `/?event=yard&seat=1` and `/?event=yard&seat=2` in two windows.
- For two on two computers, both open the address of the same dev server (`npm run dev -- --host`) with `?event=yard`,
  one hosts, and the other joins with the code. In every build the address works, also in the one for players.
- Nothing of it is ever saved. A saved game stays as it is, and isn't offered at that address, or Enter would lead there.

|             | Keyboard and mouse  | Gamepad                                                   |
| ----------- | ------------------- | --------------------------------------------------------- |
| Walk        | WASD, arrow keys    | Left stick                                                |
| Aim         | Mouse               | Right stick, with a little help. At rest, where one walks |
| Shoot       | Left button, held   | Right trigger                                             |
| Roll        | Space, right button | Left trigger, B, A                                        |
| Reload      | R                   | X                                                         |
| Help up     | E, held             | X or A, held                                              |
| Start again | Any of these        | Any of these                                              |

Enter does what A does: it helps up who lies beside one, and rolls elsewhere. Escape opens the menu alone, which stops
the fight. For two it does nothing in the middle of a wave, and the button in the corner opens the menu.

## What was chosen

- **A magazine of ten, and 0.9 seconds to reload.** It reloads by itself when empty, and R does so early. Without one,
  one only holds the button. With one there is a rhythm: shoot, get away, shoot. To try it without, set
  `pistol.reload` to 1.
- **The pace of the steps stays 20 a second.** That is slow for a fight, so what is between them is drawn: one's own
  walk, aim and roll go on ahead of the last step, shots are drawn by where they are at that very moment, and each shot is
  checked along its whole way and not only where a step ends. A press still waits for the next step, 25 ms on average and
  50 at most. If shooting feels late, that is why, and only a faster pace for the yard would help.
- **What is fair for two.** The one who joined works out the whole fight ahead on their own computer, so that their roll,
  shots and hits show at once. The host uses their presses in order, one for each step, and what they see is worked out
  from just those that the host hasn't used yet. So a roll in time on their own screen is in time at the host too, for as
  long as the link is even. When it stutters, the host's word counts.
- **All down:** they lie there, and any press puts them at the gate again, before the first wave. There is no way through
  the lobby, as one wants to try again at once.
- **A wave that is over** gives everybody a heart, and gets up who lies there with two.
- **For two** 1.85 times as many come, and 1.7 times as many at once.
- **The last guest** runs, spits a fan, and spits a ring once half of what they take is gone.

## The numbers of feel

All of them are in `src/outside/combat/sim/yard/numbers.ts`, in steps (20 a second) and units (3200 a tile), unless another file is named.

| What                            | Now                    | What it does                                                                      |
| ------------------------------- | ---------------------- | --------------------------------------------------------------------------------- |
| `fighter.speed`                 | 720 (4.5 tiles/s)      | Who runs is faster (1120), who shambles is slower (250)                           |
| `fighter.spared`                | 20                     | A second without harm after being hurt                                            |
| `roll.steps`                    | 10 steps, 3.5 tiles    | Quick first, slow last                                                            |
| `roll.safe`, `roll.wait`        | 8, 4                   | Safe for 0.4 s of 0.5 s, and 0.2 s until the next                                 |
| `pistol.every`                  | 4                      | Five shots a second                                                               |
| `pistol.speed`, `spread`        | 17 tiles/s, 10 of 4096 |                                                                                   |
| `push.first`, `left`            | 520, 45 %              | How far a hit throws back                                                         |
| `spit.speed`                    | 900 (5.6 tiles/s)      | Slow enough to be walked away from                                                |
| `foes.runner.warns`             | 13 (0.65 s)            | The time to get out of the way                                                    |
| `foes.spitter.warns`            | 15 (0.75 s)            |                                                                                   |
| `waves.breath`                  | 70 (3.5 s)             |                                                                                   |
| Waves, and what stands there    |                        | `ARENAS` in `src/outside/combat/sim/yard/arena.ts`                                |
| Stops on a burst, on being hurt | 45, 70 ms              | `STOPS` in `src/outside/town/render/yardView.ts`                                  |
| Tiles in the window, look ahead | 15, 16 %               | `TILES`, `TO_MOUSE` there                                                         |
| Shake                           |                        | `SHAKES` in `src/outside/combat/render/yard/effects.ts`. None with reduced motion |
| What a guest bursts into        |                        | `BURSTS` there                                                                    |
| How loud each sound is          |                        | `src/outside/combat/ui/yard/noises.ts`. The sounds: `scripts/make-yard.mjs`       |

## How bots do

`test/outside/combat/sim/yard/bots.ts` has one that stands and shoots, one that walks to where it is safest, and the same one that rolls
too. They see all of it 0.2 seconds late, and aim up to 6 degrees off. This is of 12 games each: how many games in a
hundred got through each wave in a row, and then the hearts that a wave cost who began with it.

|               | 1   | 2   | 3   | 4   | 5   | Last |
| ------------- | --- | --- | --- | --- | --- | ---- |
| Stands        | 100 | 42  | 0   | 0   | 0   | 0    |
| Walks         | 100 | 100 | 100 | 100 | 50  | 8    |
| Rolls         | 100 | 100 | 100 | 100 | 92  | 67   |
| Two stand     | 100 | 67  | 0   | 0   | 0   | 0    |
| Two roll      | 100 | 100 | 100 | 100 | 58  | 17   |
| Hearts: walks | 0   | 0.5 | 1.5 | 2.1 | 4.3 | 3.3  |
| Hearts: rolls | 0   | 0.3 | 0.8 | 1.3 | 2.7 | 3.4  |

A bot sees everything on the whole yard at once, so for people the later waves are likely harder than this.

## The Steam Controller

What is known, and how well:

- Without Steam, the old controller acts as a mouse and keys by itself: the right pad is the mouse, the triggers are its
  buttons, A is Enter and B is Escape. The driver in Linux says so in its comments (`drivers/hid/hid-steam.c`).
- With Steam's desktop layout, guides of players say the same: right pad mouse, right trigger left button, left trigger
  right button, A Enter, B Escape. For the arrow keys they name the directional pad. Whether the stick gives them too on
  each of the two controllers wasn't found.
- **Valve's own pages couldn't be read from where this was built**, and neither controller was tried.

So with no setup: the pad aims, the right trigger shoots, the left one rolls, A rolls or helps up, the arrow keys walk,
and B opens the menu alone and does nothing in a wave for two. Reloading comes by itself.

**What should work best in a browser** is a layout that acts as a gamepad for walking and a mouse for aiming. The game takes
both at once: whatever moved last aims, with 150 ms before it changes over.

1. In Steam: Settings, Controller, Desktop Layout, Edit.
2. Pick the template for a gamepad, if there is one, and set the right pad to be a mouse.
3. Leave the triggers and buttons as a gamepad's. Press one in the page, for the browser to find the gamepad.
4. If the browser finds none, go back to the usual desktop layout, and set the stick to WASD or the arrow keys.

The names of these may differ between versions of Steam. Some players write that the desktop layout can't always be saved.

**Through Electron, added to Steam** as a game that isn't from Steam ("Add a Non-Steam Game"), it would have a layout of
its own, apart from the desktop's, for as long as it runs. Valve writes that on Windows Steam's overlay shows games an Xbox
controller. Electron reads gamepads as Chrome does, so it should see that one, but it has to be tried: the overlay and
Electron don't always go together. `electron/main.js` would need the address with `?event=yard`, as it opens the plain one.

## Where it is

- `src/outside/combat/sim/yard/`: the rules. An arena is data: its size, what stands in it, where one begins, its waves.
- `src/outside/combat/session/`: the controls, and what a guest foresees.
- `src/outside/combat/render/yard/`: the picture. `src/outside/combat/ui/yard/`: hearts, words, sounds.
- Hooks in what is shared: the first line of `tick`, `yard?` in the state and `fight?` in the input with their checks,
  autosave and menu (never saved), `prediction.ts` and `guestGame.ts` (foreseeing), `newGame.ts` and `App.tsx` (showing).

To throw it away, delete the four folders, their tests, `scripts/make-yard.mjs`, `assets/sfx/yard-*` and `e2e/outside/yard.spec.ts`, and
follow the type checker through the hooks.

## What isn't there

- The keys that are shown at the start are those of the keyboard, also for who has a gamepad.
- There is no music in the yard, only crickets. In the street there is: see [raid.md](raid.md).
- How fast the graphics card draws wasn't measured, as the machine this was built on has none. With 40 guests, 150 shots
  and 40 spits a step takes 0.4 ms and the script of a picture 2 ms. A picture has 131 draw calls and 740,000 triangles.

## What could come next

- Down in the cellar as a mine: arenas with doors between them, and wood, metal and money to carry up.
- Other things to shoot with: a fire extinguisher, a champagne bottle, the mop as a sweep that clears puddles.
- Things that break: crates that are cover for only so long.
- Something to pick up from who has burst: coins from unpaid bills, a slipper that is thrown.
- A guest who hides behind their luggage until it is shot away, and one who calls others.
- The other player as a reason to stay close: rolling through them reloads their pistol.
