import { describe, expect, it } from "vitest"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { isClosed } from "@/src/sim/openRooms"
import { outsideOf } from "@/src/sim/priscilla"
import { lengthOfWay } from "@/src/sim/strolling"
import { besideOf, enter, walkMember, walkOut } from "@/src/sim/stories/cast"
import { leansAt } from "@/src/sim/stories/dot"
import { cluesOf } from "@/src/sim/stories/panel"
import { isStuck } from "@/src/sim/walking"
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

  it("what Ida Thripp remembers leaves some rooms, and never all", () => {
    for (const clue of ["isNear", "isSunny"] as const) {
      const so = rooms.filter((room) => cluesOf(world, room, CONFIG)[clue])
      expect(so.length).toBeGreaterThan(rooms.length / 4)
      expect(so.length).toBeLessThan((3 * rooms.length) / 4)
    }
  })

  it("a visitor gets to the furthest open room in time, and out again", () => {
    const wayTo = (room: string) =>
      lengthOfWay(
        ...([world, { place: world.wayOut! }] as const),
        ...([outsideOf(world, room), CONFIG] as const),
      )
    const open = rooms.filter((room) => !isClosed(world, state, room, CONFIG))
    const [far] = open.toSorted((one, other) => wayTo(other) - wayTo(one))
    const { guestDestination } = world.guestRooms[far]
    const goal = besideOf(world, guestDestination, CONFIG)!
    let now = enter(world, { ...state, stories: { beats: [] } }, "bianca")
    let steps = 0
    const latest = stepsIn(CONFIG.stories.latest, CONFIG)
    for (let isThere = false; !isThere; steps += 1) {
      expect(steps).toBeLessThan(latest)
      const walked = walkMember(
        ...([world, now, castIn(now, "bianca")!, goal, CONFIG] as const),
      )
      now = { ...walked.state, step: now.step + 1 }
      isThere = walked.isThere
    }
    expect(roomAt(world, castIn(now, "bianca")!.place)).toBe(far)
    const [back] = [now.step]
    now = {
      ...now,
      stories: {
        ...now.stories!,
        cast: [{ ...castIn(now, "bianca")!, does: "leaves", since: back }],
      },
    }
    while (castIn(now, "bianca") && now.step < back + latest)
      now = {
        ...walkOut(world, now, castIn(now, "bianca")!, CONFIG),
        step: now.step + 1,
      }
    // She is gone before she would only be taken away.
    expect(castIn(now, "bianca")).toBeUndefined()
    expect(now.step).toBeLessThan(back + latest)
  })

  it("Dot Marsh has a place to lean on", () => {
    const place = leansAt(world, CONFIG)
    const room = roomAt(world, world.desk)
    expect(roomAt(world, place)).toBe(room)
    expect(isStuck(place, world.rooms[room], CONFIG)).toBe(false)
  })
})
