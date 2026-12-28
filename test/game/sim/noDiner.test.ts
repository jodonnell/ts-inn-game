import { describe, expect, it } from "vitest"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { actOf } from "@/src/game/sim/acts"
import { stateOf } from "@/src/game/sim/check"
import { noDiner } from "@/src/game/sim/events/noDiner"
import { NO_DINER } from "@/src/game/sim/events/numbers"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { forBreakfast, headsOf, portionsOf } from "@/src/game/sim/portions"
import type { WholeState } from "@/src/game/sim/state"
import { innWorld } from "@/src/sim/rooms"
import { findRoom, roomAt } from "@/src/sim/world"
import {
  after,
  atTime,
  beside,
  hearingOut,
  minuteOf,
  pressing,
  until,
  withAt,
} from "./days"

/* Some come in for breakfast who take the inn for a diner. */

const NO_DINER_DAY = noDiner.fromDay
const visitOf = (state: WholeState) => state.town?.events?.visit
const press = (state: WholeState) => after(state, 1, { ann: pressing })
const begins = eventInTown(innWorld, {
  ...{ seed: 5, players: ["ann"], event: "no-diner" },
})
const asks = until(begins, (state) => visitOf(state)?.does === "asks")
const [{ place }] = visitOf(asks)!.ones
const left = (state: WholeState) => portionsOf(state.town!)
const stocked = (state: WholeState, food = 3) => {
  const { opened: _, ...town } = state.town!
  void _
  return { ...state, town: { ...town, stock: { ...town.stock, food } } }
}

describe("some who take the inn for a diner", () => {
  it("come in the morning, before anybody has helped themselves, and stand at the table", () => {
    const { ones } = visitOf(asks)!
    expect(ones).toHaveLength(NO_DINER.many)
    for (const one of ones)
      expect(findRoom(innWorld, one.place)).toBe(
        roomAt(innWorld, innWorld.desk),
      )
    expect(new Set(ones.map((one) => JSON.stringify(one.place))).size).toBe(3)
    expect(minuteOf(asks)).toBeLessThan(NO_DINER.gone)
    expect(stateOf(asks, innWorld)).not.toBeNull()
  })

  it("eat a portion each if one serves them, and leave a tip", () => {
    const before = stocked(withAt(asks, place))
    const fed = hearingOut(before)
    expect(left(before) - left(fed)).toBe(NO_DINER.many)
    expect(fed.town!.tips).toHaveLength(1)
    expect(visitOf(fed)?.does).toBe("goes")
    expect(stateOf(fed, innWorld)).not.toBeNull()
  })

  it("wait if there is too little for them", () => {
    const { ann } = hearingOut(stocked(withAt(asks, place), 0), 1).town!.events!
      .talks!
    expect(ann.line).toBe("noDinerWaits")
  })

  it("help themselves to a breakfast that is set out for others, which is thin then", () => {
    const fetched = press(withAt(stocked(asks), beside("larder")))
    expect(fetched.town!.breakfast?.carries).toBe("ann")
    const atTable = withAt(fetched, beside("table"))
    const act = actOf(innWorld, atTable, atTable.players[0], CONFIG)
    expect(act).toEqual({ kind: "breakfast", does: "setOut" })
    const set = after(press(atTable), 1)
    expect(set.town!.breakfast?.set?.how).toBe("thin")
    expect(set.town!.breakfast?.carries).toBeUndefined()
    expect(left(atTable) - left(set)).toBe(
      forBreakfast(headsOf(asks).length, true).proper,
    )
    expect(visitOf(set)?.does).toBe("goes")
    expect(set.town!.tips).toBeUndefined()
    expect(stateOf(set, innWorld)).not.toBeNull()
  })

  it("sit down after a while to one that stood there before them", () => {
    const fetched = press(withAt(stocked(begins), beside("larder")))
    const set = press(withAt(fetched, beside("table")))
    expect(set.town!.breakfast?.set?.how).toBe("thin")
    expect(visitOf(set)).toBeUndefined()
    const here = until(set, (state) => visitOf(state)?.does === "asks")
    expect(visitOf(after(here, 1))?.does).toBe("asks")
    const sat = until(here, (state) => visitOf(state)?.does !== "asks")
    expect(minuteOf(sat)).toBeLessThan(NO_DINER.gone - 1)
    expect(sat.town!.events!.note?.id).toBe("noDinerAte")
  })

  it("go by themselves before guests help themselves, for whoever keeps the food back", () => {
    const late = after(atTime(asks, NO_DINER.gone), 1)
    expect(visitOf(late)?.does).toBe("goes")
    expect(left(late)).toBe(left(asks))
  })

  it("don't come to an inn without enough to eat", () => {
    const day = NO_DINER_DAY
    expect(noDiner.may!(stocked(asks), day)).toBe(true)
    expect(noDiner.may!(stocked(asks, 0), day)).toBe(false)
  })
})
