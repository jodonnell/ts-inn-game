import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { sleeps } from "@/src/game/sim/residents"
import type { WholeState } from "@/src/game/sim/state"
import { homeHudOf } from "@/src/game/ui/homeHud"
import { eventsHudOf } from "@/src/game/ui/eventsHud"
import { todayOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import { worldOf } from "@/src/sim/wings"
import { findRoom, middleOf } from "@/src/sim/world"
import { after, atTime, begun, livingHere, pressing, withAt } from "./days"

/* What a game with a town adds to the inn goes on in a wing of it too, once that is open. */

const [NAME, WING] = Object.entries(innWorld.wings!)[0]
/** The evening of the day on which it opened, with somebody living in one of its rooms. */
const grown = (minute: number): WholeState => {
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

describe("an open wing", () => {
  const evening = grown(20 * 60)
  const world = worldOf(innWorld, evening)
  const inWing = withAt(
    evening,
    middleOf(world.rooms[WING.hallway].floors[0]),
    "ann",
  )

  it("is there for whoever presses E in it, and for what is said over it", () => {
    const pressed = after(inWing, 1, { ann: pressing })
    expect(stateOf(pressed, innWorld)).not.toBeNull()
    expect(homeHudOf(innWorld, inWing, "ann")).not.toBeNull()
    const events = { ...inWing.town!.events }
    const town = { ...inWing.town!, events }
    expect(eventsHudOf(innWorld, { ...inWing, town }, "ann")).not.toBeNull()
  })

  it("has who has a room in it sleep there", () => {
    const night = after(grown(23 * 60), 2500)
    expect(night.livedIn).toBeDefined()
    expect(sleeps(world, night, "armorer", CONFIG)).toBe(true)
    const [room] = Object.keys(night.livedIn!)
    expect(findRoom(world, night.town!.residents.armorer!.place)).toBe(room)
  })
})
