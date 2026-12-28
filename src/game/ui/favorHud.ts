import { dayOf, minutesIntoDay, stepsIn, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { findRoom, type World } from "@/src/sim/world"
import { FAVORS, type SmallThing } from "@/src/game/sim/favors"
import type { WholeState } from "@/src/game/sim/state"
import { innHas, packAtHome } from "@/src/game/sim/storeroom"

/* What is to be shown of what a guest would like to have, worked out from the state. */

export type FavorHud = Readonly<{
  /** For the slip, while it is asked for. */
  open: Readonly<{
    what: SmallThing
    room: string
    /** At which full hour there is no more time for it. */
    until: Readonly<{ hour: number; isTomorrow: boolean }>
    /** There is one in the storeroom, or their own backpack. */
    isHere: boolean
  }> | null
  /** What they say in the room that the player is in. */
  says: Readonly<{
    guest: string
    what: SmallThing
    how: "asks" | "waits" | "got" | "never"
  }> | null
}>

/** For how long they say it, in steps: 7 seconds. */
const SAYS = 140

const NOTHING: FavorHud = { open: null, says: null }

export const favorHudOf = (
  world: World,
  state: WholeState,
  id: string,
  config: Config,
): FavorHud => {
  const { favor } = state.town!
  const guest = state.guests.find((each) => each.id === favor?.guest)
  const own = state.players.find((each) => each.id === id)
  if (!favor || !guest || guest.room === null || !own) return NOTHING
  const { what, since, over, said } = favor
  const ends = timeOf(
    { step: since + Math.round(stepsIn(FAVORS.lasts, config)) },
    config,
  )
  const isHere = findRoom(world, own.place) === findRoom(world, guest.place)
  const isSaying = state.step - (over ? (said ?? -SAYS) : since) < SAYS
  const how = over ?? (isSaying ? "asks" : "waits")
  return {
    open: over
      ? null
      : {
          ...{ what, room: guest.room },
          until: {
            hour: Math.floor(minutesIntoDay(ends, config) / 60),
            isTomorrow:
              dayOf(ends, config) > dayOf(timeOf(state, config), config),
          },
          isHere:
            innHas(state.town!, what) > 0 ||
            packAtHome(state.town!, id).some((each) => each.what === what),
        },
    says: isHere && (!over || isSaying) ? { guest: guest.id, what, how } : null,
  }
}
