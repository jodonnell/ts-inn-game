# One walks, one watches: a rough version to try out

`?event=spotter` starts a small game of its own for two, who talk over a call of their own. It is there to find out whether
guiding a friend through a twisted world is fun. It has nothing of the inn, is in English, and isn't saved.

- **Who walks** (seat 1) has the town at night: the cone of vision, a flashlight, a pistol. They have to fetch three
  suitcases, and don't know where they are. Then they have to get home, to the diner.
- **Who watches** (seat 2) flies a drone: over the ground with WASD, up with Space and down with Shift, or by the wheel. Low down
  they see as near as the walker does, and at the top the whole map, but no small things clearly. They see the suitcases and who
  hunts, with nothing hidden. At three places they can ring a phone from low down, which draws off who hunts. The walker sees the
  drone, and the light that it throws on the ground, and can follow that.
- **One hunts** the walker from 20 seconds on. Whoever shoots them has them come back from far away. With one suitcase
  left they notice sooner.
- **The world rearranges itself** with each suitcase: two rows of firs stand across the forest, and other gaps in them are open.
  One always gets round in the south, past the inn.

Rules are in `src/game/sim/spotter/`, with all numbers in `numbers.ts` and the ways the world can be in `layouts.ts`. The page is
`src/spotterGame.ts`. To try it alone: `?event=spotter&seat=1` in one window and `&seat=2` in another, side by side, as a hidden
window is slowed down by the browser.
