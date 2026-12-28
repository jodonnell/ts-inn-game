import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import type { WholeState } from "@/src/game/sim/state"
import { todayOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import { worldOf } from "@/src/sim/wings"
import { middleOf } from "@/src/sim/world"
import { after, atTime, begun, livingHere, withAt } from "./days"

/* A game with a town in which a wing of the inn is open. */

const [NAME] = Object.keys(innWorld.wings!)
export const WING = innWorld.wings![NAME]
/** The evening of the day on which it opened, with somebody living in one of its rooms. */
export const grown = (minute: number): WholeState => {
  const home = livingHere(begun(), { armorer: { thanked: ["ann"] } })
  const wings = { [NAME]: { opensOn: todayOf(home, CONFIG) } }
  // Bought rather than won back by hand, so that its rooms are open at once
  const open = after({ ...home, wings, projects: {} }, 1)
  const [before] = Object.keys(open.livedIn!)
  const room = WING.guestRooms.find((each) => !WING.boardedUp.includes(each))!
  const keys = {
    ...open.keys,
    [before]: "rack",
    [room]: { kind: "guest", id: "armorer" },
  }
  const lives = { ...open, keys, livedIn: { [room]: "armorer" } }
  return atTime(lives as WholeState, minute)
}

/** The same with ann in the hallway of it. */
export const inWing = (state: WholeState): WholeState => {
  const { floors } = worldOf(innWorld, state).rooms[WING.hallway]
  return withAt(state, middleOf(floors[0]), "ann")
}
