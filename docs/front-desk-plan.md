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
        north: manager's door | key wall        | door outside
        +---------------------------------------------------+
        |   (behind the desk: where managers stand)          |
 west:  |   ===== front desk, bell =====  gap to walk out    |
 door   |          guest                                     |
 to the |                                                    |
 hallway|   waiting area: chairs, low table, rug, stove      |
        +---------------------------------------------------+
```

- The desk closes off the space behind it, except for a gap players walk through.
- Guests walk in straight lines, so nothing may stand between the desk, the hallway door and the door outside.

## Items

- [ ] 1 **The room.** The lobby with its walls, doors, desk, key wall and the manager's door. The old desk, key
      rack and manager's door leave the hallway, which gets a door to the lobby.
- [ ] 2 **Guests between rooms.** The first guest waits at the front desk. Guests walk lobby, hallway, room and
      back, leaving mud on the way.
- [ ] 3 **Talking across the desk.** Interact reaches a guest at the desk from behind it, and nobody else farther
      than before.
- [ ] 4 **How it looks.** The waiting area, desk, key wall and front door, as good as the other rooms, at every
      hour and in the storm.

## Defaults, until the user says otherwise

- The door to the outside stays shut to players: nobody goes out in this storm.
- A guest who is turned away disappears as before. Walking out through the front door comes later.
- The leak and the guest's patience are measured again, as the way to the keys is now longer or shorter.
