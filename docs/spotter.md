# One walks, one watches: a rough version to try out

`?event=spotter` starts a small game of its own for two, who talk over a call of their own. It is there to find out whether
guiding a friend through a twisted world is fun. It has nothing of the inn, is in English, and isn't saved.

- **Who walks** (seat 1) has the town at night: the cone of vision, a flashlight, a pistol. They have to fetch three
  suitcases, and don't know where they are. Then they have to get home, to the diner.
- **Who watches** (seat 2) flies a drone: over the ground with WASD, up with Space and down with Shift, or by the wheel. Low down
  they see as near as the walker does, and at the top the whole map, but no small things clearly. They see the suitcases and who
  hunts, with nothing hidden. The walker sees the drone, and the light that it throws on the ground, and can follow that.
- **Each place has something that makes a noise** (◉), which the drone sets off from low over it, with E: a phone, a car alarm,
  a siren, a horn or a radio. Who hunts goes there if they hear it, and stays about while it sounds. What is louder has to
  rest for longer.
- **The drone can search things** (◇) from low over them, also with E: crates, cars, cupboards. What is in there stays written
  on it for who watches, who can't take it. Who walks isn't told by the game, and has to search it as ever. In there are
  rounds, bandages and now and then a gun: the walker has two hearts, so that a bandage is of use.
- **One hunts** the walker from 20 seconds on. Whoever shoots them has them come back from far away. With one suitcase
  left they notice sooner.
- **The town rearranges itself.** Its eight places (the diner, the gas station, the loggers' cabin and so on) stand in nine
  squares of a forest that is alike everywhere, with lanes between them and a crossing at each corner. While the walker is on
  the lanes, places go to other squares: not before 12 seconds, then some 21 seconds apart, and at once after a suitcase was taken. What
  the walker could see stays, and so does all while they are in one of the places. Suitcases go along, and so does who hunts.

Rules are in `src/game/sim/spotter/`, with all numbers in `numbers.ts` and what each place has in `places.ts`. Which place is where is the id of the map itself, such as
`twisted 48031625`: see `src/outside/town/sim/map/twisted.ts`, and `src/outside/town/render/twist.ts` for how it is drawn. The page is
`src/spotterGame.ts`. To try it alone: `?event=spotter&seat=1` in one window and `&seat=2` in another, side by side, as a hidden
window is slowed down by the browser.
