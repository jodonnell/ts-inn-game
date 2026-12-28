import { grown, inWing, WING } from "../sim/grown"
import { describe, expect, it } from "vitest"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { FILTER } from "@/src/game/sim/events/numbers"
import type { Fever } from "@/src/game/sim/events/state"
import type { WholeState } from "@/src/game/sim/state"
import { WING_TRIALS } from "@/src/game/sim/tryWing"
import { worldOf } from "@/src/sim/wings"
import { heardOfEvents } from "@/src/game/session/eventEars"
import { innWorld } from "@/src/sim/rooms"
import { insideFrontDoor } from "@/src/sim/ways"
import { after, beside, until, withAt, withTown } from "../sim/days"

/* What is heard of what the day brought. */

const options = { seed: 5, players: ["ann"] }

/** All that ann hears in so many steps. */
const heardIn = (state: WholeState, steps: number) => {
  let [last, now] = [state, state]
  return Array.from({ length: steps }, () => {
    ;[last, now] = [now, after(now, 1)]
    return heardOfEvents(innWorld, last, now, "ann")
  }).flat()
}

it("knocks at the front door again and again, louder the nearer one is", () => {
  const knocks = until(
    eventInTown(innWorld, { ...options, event: "no-mask" }),
    ({ town }) => town?.events?.noMask !== undefined,
  )
  const near = heardIn(withAt(knocks, insideFrontDoor(innWorld)!), 400)
  expect(new Set(near.map(({ name }) => name))).toEqual(new Set(["knocks"]))
  expect(near.length).toBeGreaterThan(1)
  expect(near.length).toBeLessThan(6)
  const { hallwayEntrance } = innWorld.guestRooms["room-3"]
  const [far] = heardIn(withAt(knocks, hallwayEntrance), 400)
  expect(far.loudness).toBeLessThan(near[0].loudness)
  expect(far.loudness).toBeGreaterThan(0)
  const inBed = knocks.players.map((each) => ({ ...each, inBed: 2 }))
  const two = { ...after(knocks, 200), players: inBed }
  expect(heardOfEvents(innWorld, { ...knocks, players: inBed }, two, "ann"))
    // Nobody hears it in their sleep.
    .toEqual([])
})

it("gurgles by the generator while somebody siphons, and no longer", () => {
  const goes = until(
    eventInTown(innWorld, { ...options, event: "hose" }),
    ({ town }) => town?.events?.hose !== undefined,
  )
  expect(heardIn(goes, 50)).toEqual([])
  const at = until(goes, ({ town }) => town!.events!.hose!.does === "siphons")
  const heard = heardIn(at, 300)
  expect(heard.length).toBeGreaterThan(2)
  expect(heard[0].name).toBe("siphons")
  const back = until(at, ({ town }) => town!.events!.hose!.does === "back")
  expect(heardIn(back, 200)).toEqual([])
})

it("patters while something runs about in the pantry, and not once it curls up", () => {
  const came = until(
    eventInTown(innWorld, { ...options, event: "pantry" }),
    ({ town }) => town?.events?.pantry !== undefined,
  )
  const heard = heardIn(came, 400)
  expect(new Set(heard.map(({ name }) => name))).toEqual(new Set(["patters"]))
  const pantry = { ...came.town!.events!.pantry!, does: "curls" } as const
  const still = withTown(came, { events: { pantry } })
  expect(heardIn(still, 100)).toEqual([])
})

it("coughs beside the generator until the scrubber stands still or is clean", () => {
  const coughs = until(
    eventInTown(innWorld, { ...options, event: "filter" }),
    ({ town }) => town?.events?.filter !== undefined,
  )
  const near = withAt(coughs, beside("scrubber"))
  const heard = heardIn(near, 300)
  expect(new Set(heard.map(({ name }) => name))).toEqual(new Set(["coughs"]))
  const [far] = heardIn(withAt(coughs, innWorld.desk), 300)
  expect(far.loudness).toBeLessThan(heard[0].loudness)
  expect(heardIn(after(near, FILTER.grace), 200)).toEqual([])
  const filter = { ...coughs.town!.events!.filter!, doneAt: coughs.step }
  expect(heardIn(withTown(near, { events: { filter } }), 200)).toEqual([])
})

describe("a guest with a fever", () => {
  const lies = until(
    eventInTown(innWorld, { ...options, event: "fever" }),
    ({ town }) => town?.events?.fever?.does === "lies",
  )
  const { fever } = lies.town!.events!
  const room = lies.guests.find(({ id }) => id === fever!.who)!.room!
  const { hallwayEntrance } = innWorld.guestRooms[room]
  const withFever = (state: WholeState, more: Partial<Fever>) =>
    withTown(state, { events: { fever: { ...fever!, ...more } } })
  const names = (state: WholeState, steps: number) => [
    ...new Set(heardIn(state, steps).map(({ name }) => name)),
  ]
  it("coughs, which is heard at their door, but not all over the inn", () => {
    const atDoor = withAt(lies, hallwayEntrance)
    expect(names(atDoor, 700)).toEqual(["coughsInBed"])
    expect(names(withAt(lies, innWorld.desk), 700)).toEqual([])
  })

  it("is heard at a door in the wing too, once that is open", () => {
    const { wings, closedRooms, ...home } = WING_TRIALS["town-wing-open"](
      ...([innWorld, options] as const),
    )
    const inn = worldOf(innWorld, { wings })
    const [room] = innWorld.wings!["east-wing"].guestRooms
    const { guestDestination, hallwayEntrance } = inn.guestRooms[room]
    const ill = lies.guests.find(({ id }) => id === fever!.who)!
    const guest = { ...ill, room, place: guestDestination }
    const now = { ...home, wings, closedRooms, guests: [guest] }
    const since = { since: now.step - 1 }
    const { step } = now
    const heard = Array.from({ length: 700 }, (_, i) =>
      heardOfEvents(
        innWorld,
        withFever(withAt({ ...now, step: step + i }, hallwayEntrance), since),
        withFever(
          withAt({ ...now, step: step + i + 1 }, hallwayEntrance),
          since,
        ),
        "ann",
      ),
    ).flat()
    expect(heard.map(({ name }) => name)).toContain("coughsInBed")
  })

  it("no longer does once they have had medicine", () => {
    const well = withFever(withAt(lies, hallwayEntrance), { given: 2 })
    expect(names(well, 700)).toEqual([])
  })

  it("is fetched by a car that is heard as it comes and as it drives off, once each", () => {
    const before = withAt(lies, insideFrontDoor(innWorld)!)
    const at = (more: Partial<Fever>) =>
      heardOfEvents(
        ...([innWorld, before] as const),
        withFever({ ...before, step: before.step + 1 }, more),
        "ann",
      ).map(({ name }) => name)
    const now = before.step + 1
    expect(at({ does: "leaves", since: now })).toEqual(["car"])
    expect(at({ does: "leaves", since: now - 1 })).toEqual([])
    expect(at({ does: "leaves", since: now - 9, goneAt: now })).toEqual(["car"])
  })
})

it("hears who lies ill in a wing from the hallway of it", () => {
  const evening = grown(20 * 60)
  const [room] = WING.guestRooms
  const { guestDestination: place } = worldOf(innWorld, evening).guestRooms[
    room
  ]
  const [first, ...others] = evening.guests
  const ill = { ...first, room, place }
  const fever = { who: ill.id, does: "lies", since: evening.step } as Fever
  const lies = withTown(
    { ...evening, guests: [ill, ...others] },
    { events: { fever } },
  )
  const { hallwayEntrance } = worldOf(innWorld, lies).guestRooms[room]
  const heard = [inWing(lies), withAt(lies, hallwayEntrance)].map((state) =>
    heardOfEvents(innWorld, state, { ...state, step: state.step + 300 }, "ann"),
  )
  expect(heard.at(-1)!.map(({ name }) => name)).toEqual(["coughsInBed"])
})
