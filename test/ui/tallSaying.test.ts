import { expect, it } from "vitest"
import { calledBy } from "@/src/ui/hud/saying"
import { CONFIG } from "@/src/sim/config"
import { middleOf } from "@/src/sim/world"
import { staying } from "../sim/withLuggage"
import { floor, stairsUpIn, tallInn, tallState } from "../sim/tallInn"

it("has who shouts from another floor heard by the stairs to it", () => {
  const [{ stairs, lower }] = stairsUpIn(tallInn)
  const [room] = floor.guestRooms
  const viewer = {
    id: "ann",
    place: tallInn.rooms[lower].markers.entrance,
  }
  const guest = {
    ...staying(),
    room,
    place: middleOf(tallInn.rooms[room].floors[0]),
    says: { line: "comesFromBank" as const, since: tallState.step },
  }
  const [said] = calledBy(
    tallInn,
    tallState,
    guest,
    viewer,
    () => false,
    CONFIG,
  )
  expect(said?.door).toEqual(stairs.steps)
})
