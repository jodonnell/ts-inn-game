# The lobby and its front desk

Asked for on 2026-12-19. It comes before core plan 3.6. In code this room is the map `lobby`; the online menu
of core 3.5 is called a room, not a lobby, so the two don't get mixed up.

## What was asked for

- A new room, the lobby: a waiting area and the front desk.
- The manager's room opens behind the front desk.
- The bell is on the front desk, and the key wall is behind it.
- One door leads to the hallway with the guest rooms, another to the outside.
- When the manager comes out, the guest stands waiting at the front desk, by the bell.
- People talk across the desk, so interact reaches farther there.

## Layout

The camera looks from the south-east, so only back (north) and left (west) walls show what hangs on them.

```
        north: manager's door | key wall | chest | door outside
        +----------------------------------------------------+
        |   (behind the desk: where managers stand)          |
        |===== front desk, bell =====     gap to walk out    |
 west:  |          guest, and a queue to the right           |
 door   |                                                    |
 to the |                                                    |
 hallway|   waiting area: chairs, low table, rug, plants     |
        +----------------------------------------------------+
```

- The desk closes off the space behind it, except for a gap players walk through.
- Guests walk in straight lines, so nothing may stand between the desk, the hallway door and the door outside.

## Items

- [x] 1 **The room.** The lobby with its walls, doors, desk, key wall and the manager's door. The old desk, key
      rack and manager's door leave the hallway, which gets a door to the lobby.
- [x] 2 **Guests between rooms.** The first guest waits at the front desk. Guests walk lobby, hallway, room and
      back, leaving mud on the way.
- [x] 3 **Talking across the desk.** Interact reaches a guest at the desk from behind it, and nobody else farther
      than before.
- [x] 4 **How it looks.** The waiting area, desk, key wall and front door, as good as the other rooms, at every
      hour and in the storm.

## Defaults, until the user says otherwise

- The door to the outside stays shut to players: nobody goes out in this storm.
- A guest who is turned away disappears as before. Walking out through the front door comes later.
- The leak and the guest's patience are measured again, as the way to the keys is now longer or shorter.

## For later items

- A door has a `facing` in `src/sim/rooms.ts`: south (as most do), east or west. One that faces west is in the low
  wall on the right, which one sees from behind, so it is drawn as an open doorway (`openDoorway` in
  `src/render/room.ts`). It is as tall as any door, and is seen through while
  it hides someone (`src/render/seeThrough.ts`).
- `frontDoor` is drawn, and no rule knows of it. To let guests walk out, make it one of the `doors` and have
  players' presses skip it.
- The `counter` in `rooms.ts` says where one stands `behind` it and where a guest waits in `front`. From anywhere
  behind it E reaches a guest who waits or complains in front, and no key or door, also when there is nobody to
  talk to. `behind` ends where the last half tile of floor for feet begins: right up to the wall, E is for the
  keys and the manager's door. Keep `manager-room-door`, where one comes out, inside `behind`, or a press too many
  leads back in. What a press does is tested in `test/sim/rooms.test.ts`.
- Guests find their way by the doors (`passageTowards` in `src/sim/doors.ts`), the fewest rooms first. Within a
  room they walk straight, so keep the lines between the markers `desk`, `hallway-door` and the queue free.
- What stands on the desk may not reach higher than 1.05 tiles at its back edge, or it hides a key in hand.
- The hallway is 8 tiles shorter, as the stretch with the old desk, rack and manager's door is gone.
- Rules that are compared with the old game go by `test/sim/oldHallway.ts`, where the desk is still in the hallway.
- The stove stands exactly where the chest of drawers stood, and the coat stand where a plant did, so only the
  games table by the wall on the right takes floor from players. Its fire (`src/render/stove.ts`, and `createFire`
  in `shine.ts`) and its glow on the floor are no lights, as their number may not change.
- The carpet from the front door is two areas in `rooms.ts` that are drawn as one piece: first the one from the
  back, then the one it ends at. It is green, as mud must stand out on it.
- The clock in the lobby shows the game's time. Another can hang on any wall that faces south (`clocks.ts`).
- The glass of the front door has the weather in it, like the windows, but lets no light in.
- Drawing the lobby takes about 5.2 ms a frame, and took 5.1 before: the quickest runs of `scripts/perf-inn.mjs` on
  an M3, as others take twice as long with either.

### The race with the leak

**Settled on 2026-12-20:** the leak is gone (first-guest-plan.md, item 3), so the race is now making up Room 2.
The rest of this section is how it was.

The guest in room 2 now puts up with the leak for 3.6 seconds (`inspectSteps` 72, was 60). Nothing else in
`src/sim/config.ts` changed. Seconds that are left as the leak is contained, or missing (-), with one player waiting
in room 2 from the moment the key is taken:

| Who contains it                 | Before       | With the lobby, at 3.0 | At 3.6      |
| ------------------------------- | ------------ | ---------------------- | ----------- |
| One alone, after giving the key | -6.35, -6.4  | -8.05, -7.7            | -7.45, -7.1 |
| The one who waits, with no help | -0.7, -1.05  | -0.85, -0.7            | -0.25, -0.1 |
| Both                            | +0.45, +0.25 | -0.45, -0.2            | +0.15, +0.4 |

The first number is for a key taken straight from the desk, the second for one who comes from room 2.
