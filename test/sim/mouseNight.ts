import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { ALL_REPAIRED, at, DAY, fridayNight, HOUR } from "./saturday"
import { asleepSince, onlyResting } from "./tired"

/*
 * A night of a later day on which a mouse comes for rubbish: see rubbishMouse.ts.
 */

export const NIGHT = CONFIG.troubles.fromDay
/** When it comes in, and the first midnight of the morning after. */
export const COMES = NIGHT * DAY + CONFIG.troubles.rubbishMouse.comes.from + 1
export const MORNING = (NIGHT + 1) * DAY

/** Asleep since that evening, and here for days to come. */
const asleep = ({ alarm: _, ...guest }: Guest): Guest => {
  void _
  return {
    ...{ ...onlyResting(guest), ...asleepSince(NIGHT * DAY + 23 * HOUR) },
    ...{ checksOut: NIGHT + 5, decided: NIGHT },
  }
}

/** A moment before it comes, in a full and clean inn but for so much in these bins. */
export const mouseNight = (
  bins: GameState["bins"] = {},
  change: Partial<GameState> = {},
): GameState => {
  const night = at(fridayNight(world), COMES - 1)
  return {
    ...{ ...night, ...ALL_REPAIRED },
    guests: night.guests.map(asleep),
    bins: {
      ...Object.fromEntries(Object.keys(night.bins).map((room) => [room, 0])),
      ...bins,
    },
    troubles: {
      ...{ random: 1, day: NIGHT, seen: [] },
      due: [{ id: "mouse-rubbish", at: COMES }],
    },
    ...change,
  }
}
