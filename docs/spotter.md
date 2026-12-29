# One walks, one watches: a rough version to try out

`?event=spotter` starts a small game of its own for two, who talk over a call of their own. It is there to find out whether
guiding a friend through a twisted world is fun. It has nothing of the inn, is in English, and isn't saved.

- **It begins in the diner**, among Nora, Toby, Lorne and Opal, who each need something: medicine, a battery, food, wood. It
  goes on as in [the refuge](refuge.md), with the same rules, talk and two days, but that nobody has enough time to
  look for all of it alone. The walker talks to them, goes out by the door, and comes back in whenever they
  like, with whatever they have. Then they give it out by hand. Whoever falls out there is carried home without any of it.
- **Who walks** (seat 1) has the town at night: the cone of vision, a flashlight, a pistol. They have four minutes outdoors,
  or six once Lorne's machine runs, and that stands still in any house. They have to remember what was asked for.
- **Who watches** (seat 2) flies a drone: over the ground with WASD, up with Space and down with Shift, or by the wheel. Low down
  they see as near as the walker does, and at the top the whole map, but no small things clearly. They see who
  hunts, with nothing hidden, what everybody in the diner needs, and how much time the walker has. The walker sees the
  drone, and the light that it throws on the ground, and can follow that. While the walker is in the diner the drone waits over
  it with the roof open, and the pilot reads along with what is said, but can't answer.
- **Each place has something that draws who hunts** (◉), which the drone sets off from low over it, with E. Phones, horns
  and the radio are for ears, the car alarm and the siren flash too, for eyes, and stew or glue on a fire is for the nose.
  Whoever has the sense for it goes there, and stays about while it goes on. What is stronger has to rest for longer.
- **The drone can search things** (◇) from low over them, also with E: crates, cars, cupboards. What is in there stays written
  on it for who watches, who can't take it. Who walks isn't told by the game, and has to search it as ever. In there is
  all that lies about in the town of the inn. The walker has two hearts, so that a bandage is of use.
- **The drone is bait:** low down, who hears follows it when it is near, and who sees does when it is before them. They can do
  nothing to it, and let it be as soon as they notice the walker, or for something that it has set off.
- **Three hunt the walker,** each by one sense, which the pilot sees written over them. None has any idea of where the walker is
  until it notices them, and whoever is right beside one is noticed by any. Shot ones come back from far away. On the second day the last two come sooner.
  - _The nose_ is there from 20 seconds on. It goes to and fro in the woods until it gets a whiff of where the walker went
    in the last 45 seconds. Then it follows, beside the lanes rather than on them, and comes out for who is near. Running gets one away
    from it.
  - _The ears_ come after 75 seconds. They go from place to place, blind. They hear who runs or shoots, and hardly who
    walks.
  - _The eyes_ come after two and a half minutes. They go along the lanes, look ahead, and shoot. They are deaf.
- **The town rearranges itself.** Its eight places (the diner, the gas station, the loggers' cabin and so on) stand in nine
  squares of a forest that is alike everywhere, with lanes between them and a crossing at each corner. While the walker is on
  the lanes, places go to other squares: not before 12 seconds, then some 21 seconds apart, and at once after something was taken. What
  the walker could see stays, and so does all while they are in one of the places. What lies in them goes along, and so does who hunts. The diner is no different: home may be elsewhere.

Rules are in `src/game/sim/spotter/`, those of the diner in `src/game/sim/refuge/`, with all numbers in `numbers.ts` and what each place has in `places.ts`. Which place is where is the id of the map itself, such as
`twisted 48031625`: see `src/outside/town/sim/map/twisted.ts`, and `src/outside/town/render/twist.ts` for how it is drawn. The page is
`src/spotterGame.ts`. To try it alone: `?event=spotter&seat=1` in one window and `&seat=2` in another, side by side, as a hidden
window is slowed down by the browser.
