import { CONFIG, type Config } from "@/src/sim/config"
import type { GameState, Guest } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import { minutesOf, UP_ALL_NIGHT } from "./saturday"
import { partyNight, singerOf } from "./party"
import { atEase, awakeSince, onlyResting, outOfBed } from "./tired"

/*
 * A night on which everybody is asleep, but for two who come home from the same party.
 */

/** The room of the other one, in the same hallway. */
const OTHERS_ROOM = "room-3"
/** The others, whose doors both pass. */
export const NEIGHBORS = ["room-1", "room-2"] as const

/** Both, the one who comes in first ahead of the other. */
export const bothOf = (state: GameState): readonly [Guest, Guest] => [
  singerOf(state),
  state.guests.find(({ room }) => room === OTHERS_ROOM)!,
]

/** A moment before the first comes home, with these players far from there. */
export const nightOfTwo = (
  world: World,
  options: Readonly<{ seed?: number; players?: readonly string[] }> = {},
): GameState => {
  const night = partyNight(world, options)
  const back = Math.floor(minutesOf(night)) + 1
  const [first, second] = bothOf(night)
  const goesOut = (guest: Guest, other: Guest, back: number): Guest => {
    const { doing: _, ...up } = outOfBed(onlyResting(guest))
    void _
    return {
      ...{ ...up, ...awakeSince(back - 60), ...atEase },
      ...{ plan: "out", place: world.wayOut!, decided: 0 },
      ...{ busyUntil: back, duet: { with: other.id, back } },
    }
  }
  const { apart } = CONFIG.troubles.twoSingers
  return {
    ...night,
    guests: night.guests.map((guest) =>
      guest === first
        ? goesOut(first, second, back)
        : guest === second
          ? goesOut(second, first, back + apart)
          : guest,
    ),
  }
}

/** The config with two whose singing always wakes, or never does. */
export const duetWakesBy = (percent: number): Config => ({
  ...UP_ALL_NIGHT,
  singing: {
    ...CONFIG.singing,
    duet: { ...CONFIG.singing.duet, wakes: percent },
  },
})
