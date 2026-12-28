import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { actOf } from "@/src/game/sim/acts"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { withHousemates } from "@/src/game/sim/residents"
import type { WholeState } from "@/src/game/sim/state"
import { innHas } from "@/src/game/sim/storeroom"
import { innWorld } from "@/src/sim/rooms"
import { insideFrontDoor } from "@/src/sim/ways"
import { findRoom, isInStreet, roomAt } from "@/src/sim/world"
import { after, atTime, pressing, until, withAt, withTown } from "./days"

/* Somebody without a mask at the front door. */

const inside = insideFrontDoor(innWorld)!
const lobby = roomAt(innWorld, innWorld.desk)
const press = { ann: pressing }

const themOf = (state: WholeState) => state.town?.events?.noMask
const drawnOf = (state: WholeState) =>
  withHousemates(innWorld, state).guests.find(
    ({ id }) => id === themOf(state)?.id,
  )

const comes = until(
  eventInTown(innWorld, { seed: 5, players: ["ann"], event: "no-mask" }),
  (state) => themOf(state) !== undefined,
)
const heardOut = (state: WholeState): WholeState => {
  let now = after(state, 1, press)
  for (let i = 0; i < 6 && now.town!.events?.talks?.ann; i += 1)
    now = after(now, 1, press)
  return now
}
const stocked = withTown(comes, {
  stock: { ...comes.town!.stock, water: 2 },
})
const letIn = heardOut(withAt(stocked, inside))

describe("somebody without a mask", () => {
  it("stands outside the front door, and is seen there", () => {
    expect(isInStreet(innWorld, themOf(comes)!.place)).toBe(true)
    expect(drawnOf(comes)).toMatchObject({ place: themOf(comes)!.place })
    expect(stateOf(comes, innWorld)).not.toBeNull()
  })

  it("is talked to from inside the door, and stays out if one walks off", () => {
    const at = withAt(comes, inside)
    expect(actOf(innWorld, at, at.players[0], CONFIG)?.kind).toBe("event")
    const talks = after(at, 1, press)
    expect(talks.town!.events!.talks!.ann.line).toBe("noMaskAsks")
    expect(stateOf(talks, innWorld)).not.toBeNull()
    const off = after(withAt(talks, innWorld.desk), 2)
    expect(off.town!.events?.talks?.ann).toBeUndefined()
    expect(themOf(off)?.does).toBe("waits")
  })

  it("comes in once heard out, and drinks a box of water", () => {
    expect(themOf(letIn)?.does).toBe("isOdd")
    expect(innHas(letIn.town!, "water")).toBe(
      innHas(stocked.town!, "water") - 1,
    )
    const later = after(letIn, 400)
    expect(findRoom(innWorld, themOf(later)!.place)).toBe(lobby)
    expect(stateOf(later, innWorld)).not.toBeNull()
  })

  it("comes in where there is no water too", () => {
    const dry = withTown(comes, { stock: { ...comes.town!.stock, water: 0 } })
    expect(themOf(heardOut(withAt(dry, inside)))?.does).toBe("isOdd")
  })

  it("does one odd thing after another until the evening", () => {
    const seen = new Set<string>()
    let now = letIn
    for (let i = 0; i < 6; i += 1) {
      now = after(now, 900)
      const { odd } = themOf(now) ?? {}
      if (odd) seen.add(odd)
    }
    expect([...seen].toSorted()).toEqual(["counts", "names", "wall"])
  })

  it("gives something in the evening to who hears them, and goes", () => {
    const well = until(atTime(letIn, 18 * 60 + 40), (state) =>
      Boolean(themOf(state)?.does === "isWell" && themOf(state)?.isThere),
    )
    const given = heardOut(withAt(well, themOf(well)!.place))
    const { gift } = themOf(well)!
    expect(innHas(given.town!, gift)).toBe(innHas(well.town!, gift) + 1)
    const gone = until(given, (state) => themOf(state) === undefined)
    expect(gone.town!.events).toBeUndefined()
  })

  it("leaves it on the desk if nobody hears them", () => {
    const { gift } = themOf(letIn)!
    const gone = until(
      atTime(letIn, 21 * 60 + 29),
      (state) => themOf(state) === undefined,
    )
    expect(innHas(gone.town!, gift)).toBe(innHas(letIn.town!, gift) + 1)
    expect(gone.town!.events?.note?.id).toBe("noMaskLeft")
  })

  it("is gone by evening if nobody lets them in, and gives nothing", () => {
    const { gift } = themOf(comes)!
    const gone = after(atTime(comes, 18 * 60), 3)
    expect(themOf(gone)).toBeUndefined()
    expect(innHas(gone.town!, gift)).toBe(innHas(comes.town!, gift))
  })

  it("is heard out by either of two, each with a talk of their own", () => {
    const two = until(
      eventInTown(innWorld, {
        ...{ seed: 5, players: ["ann", "bob"], event: "no-mask" },
      }),
      (state) => themOf(state) !== undefined,
    )
    const both = after(withAt(two, inside), 1, { ann: pressing, bob: pressing })
    expect(Object.keys(both.town!.events!.talks!)).toEqual(["ann", "bob"])
    let now = both
    for (let i = 0; i < 4; i += 1) now = after(now, 1, { bob: pressing })
    expect(themOf(now)?.does).toBe("isOdd")
    // What ann hears is no longer asked.
    expect(now.town!.events?.talks).toBeUndefined()
  })

  it("isn't taken from a friend's window if it is wrong", () => {
    const wrong = withTown(comes, {
      events: { noMask: { ...themOf(comes)!, does: "nope" as "waits" } },
    })
    expect(stateOf(wrong, innWorld)).toBeNull()
  })
})
