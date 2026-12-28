import { worldOf } from "@/src/sim/wings"
import { roomAt, type World } from "@/src/sim/world"
import { isScrubbing } from "../sim/air"
import { isOut } from "../sim/people"
import { pieceIn } from "../sim/places"
import { paceOf, SLOWEST } from "../sim/scrubberPace"
import type { WholeState } from "../sim/state"
import { doorsTo } from "../sim/theWay"

/* How loud the scrubber hums, which stops with the power: see airAudio.ts for how it sounds. */

/** With so many doors in between. Further off nobody hears it. */
const THROUGH_DOORS = [1, 0.4, 0.12]

/** How high it hums: 1 as usual, and lower the slower it runs. It stops at its lowest. */
export const pitchOfScrubber = (state: WholeState): number =>
  paceOf(state) || SLOWEST

/** How loud it is to somebody at the inn, up to 1. */
export const humOfScrubber = (
  inn: World,
  state: WholeState,
  id: string,
): number => {
  const own = state.players.find((each) => each.id === id)
  if (!state.town || !own || isOut(state, id) || !isScrubbing(state)) return 0
  const world = worldOf(inn, state)
  const found = pieceIn(world, "scrubber")
  const way = found && doorsTo(world, roomAt(world, own.place), found.room)
  return way ? (THROUGH_DOORS[way.length] ?? 0) : 0
}
