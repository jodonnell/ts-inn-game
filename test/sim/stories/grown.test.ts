import { describe, expect, it } from "vitest"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isClosed } from "@/src/sim/openRooms"
import { lengthOfWay } from "@/src/sim/strolling"
import { besideOf, enter, walkMember, walkOut } from "@/src/sim/stories/cast"
import { roomAt } from "@/src/sim/world"
import { grownInn, grownState } from "../grownInn"
import { tallInn, tallState } from "../tallInn"
import { castIn } from "./playing"

/* The stories in an inn that has grown: with a wing, and with a floor above that. */

describe.each([
  ["a wing", grownInn, grownState],
  ["a floor above", tallInn, tallState],
] as const)("in an inn with %s", (_, world, state) => {
  const rooms = Object.keys(world.guestRooms)

  it("a visitor gets to the furthest open room in time, and out again", () => {
    const wayTo = (room: string) =>
      lengthOfWay(
        ...([world, { place: world.wayOut! }] as const),
        ...([world.guestRooms[room].hallwayEntrance, CONFIG] as const),
      )
    const open = rooms.filter((room) => !isClosed(world, state, room, CONFIG))
    const [far] = open.toSorted((one, other) => wayTo(other) - wayTo(one))
    const { guestDestination } = world.guestRooms[far]
    const goal = besideOf(world, guestDestination, CONFIG)!
    let now = enter(world, { ...state, stories: { beats: [] } }, "crewe")
    let steps = 0
    const latest = stepsIn(CONFIG.stories.latest, CONFIG)
    for (let isThere = false; !isThere; steps += 1) {
      expect(steps).toBeLessThan(latest)
      const walked = walkMember(
        ...([world, now, castIn(now, "crewe")!, goal, CONFIG] as const),
      )
      now = { ...walked.state, step: now.step + 1 }
      isThere = walked.isThere
    }
    expect(roomAt(world, castIn(now, "crewe")!.place)).toBe(far)
    const [back] = [now.step]
    now = {
      ...now,
      stories: {
        ...now.stories!,
        cast: [{ ...castIn(now, "crewe")!, does: "leaves", since: back }],
      },
    }
    while (castIn(now, "crewe") && now.step < back + latest)
      now = {
        ...walkOut(world, now, castIn(now, "crewe")!, CONFIG),
        step: now.step + 1,
      }
    // He is gone before he would only be taken away.
    expect(castIn(now, "crewe")).toBeUndefined()
    expect(now.step).toBeLessThan(back + latest)
  })
})
