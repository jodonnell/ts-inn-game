import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { WALK_ALONG } from "@/src/game/sim/events/numbers"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { goalFor } from "@/src/game/sim/events/walkAlong"
import { goOut } from "@/src/game/sim/leaving"
import { portionsOf } from "@/src/game/sim/portions"
import type { WholeState } from "@/src/game/sim/state"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { placeNameOf } from "@/src/outside/town/ui/townHud"
import { reachableIn, SQUARE } from "@/src/outside/town/sim/reachable"
import { mapOf, TOWN } from "@/src/outside/town/sim/theMap"
import type { Stray } from "@/src/outside/town/sim/state"
import { middleOf, type Point } from "@/src/shared/sim/places"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { unhunted } from "../../outside/town/sim/field"
import { after, atTime, hearingOut, until, withAt, withTown } from "./days"

/* A guest is to be collected somewhere out there, and doesn't want to go alone. */

const walkOf = (state: WholeState) => state.town?.events?.walkAlong
const strayOf = (state: WholeState) => state.town?.night?.stray
const asks = until(
  eventInTown(innWorld, { seed: 5, players: ["ann"], event: "walk-along" }),
  (state) => walkOf(state)?.does === "asks",
)
const { who } = walkOf(asks)!
const guestIn = (state: WholeState) =>
  state.guests.find(({ id }) => id === who)!
const { place } = guestIn(asks)
const ready = hearingOut(withAt(asks, place))

/** Out there, where nobody hunts, with ann at this place. */
const outside = (state: WholeState, at?: Point): WholeState => {
  const out = state.yard ? state : goOut(state, state.town!)
  const ann = { ...out.yard!.fighters.ann, ...at }
  return {
    ...withTown(out, { night: unhunted(out.town!.night!) }),
    yard: { ...out.yard!, foes: {}, fighters: { ann } },
  }
}
const withStray = (state: WholeState, more: Partial<Stray>) =>
  withTown(state, {
    night: {
      ...state.town!.night!,
      stray: { ...strayOf(state)!, ...more },
    },
  })
const along = after(outside(ready), 1)
const { to } = walkOf(ready)!
const there = until(
  withStray(outside(along, to), to),
  (state) => walkOf(state)?.does === "there",
)
/** Ann through the inn's door, with whoever is near her. */
const home = (state: WholeState) => {
  const { night } = state.town!
  const at = outside(state, middleOf(TOWN.home.door))
  return until(
    withTown(at, { night: { ...night!, leaves: { ann: 0 } } }),
    ({ town }) => town!.night === undefined,
  )
}
/** Once they are back at the inn and it is over. */
const evening = (state: WholeState) =>
  until(atTime(state, WALK_ALONG.back - 1), (each) => !walkOf(each))

describe("a guest who is to be walked somewhere", () => {
  it("wants to go to the pumps, on each map", () => {
    for (const id of [undefined, "old"] as const) {
      const map = mapOf(id)
      const goal = goalFor(map)!
      const far = reachableIn(map).map((each) => farBetween(each, goal))
      expect(Math.min(...far)).toBeLessThan(SQUARE)
      expect(["pumps", "petrol"]).toContain(placeNameOf(map, goal))
    }
  })

  it("waits near the door once that is agreed, and comes along with who goes out", () => {
    expect(walkOf(ready)?.does).toBe("ready")
    expect(after(ready, 40).town!.events!.walkAlong!.does).toBe("ready")
    expect(stateOf(ready, innWorld)).not.toBeNull()
    expect(walkOf(along)?.does).toBe("walks")
    expect(strayOf(along)).toMatchObject({ id: who, does: "follows", to })
    expect(guestIn(along).plan).toBe("out")
    expect(stateOf(along, innWorld)).not.toBeNull()
  })

  it("doesn't set out while whoever is out there is far from the inn", () => {
    const off = after(outside(ready, to), 3)
    expect(walkOf(off)?.does).toBe("ready")
    expect(strayOf(off)).toBeUndefined()
  })

  it("is left there, and back in the evening with something for the company", () => {
    expect(strayOf(there)?.isThere).toBe(true)
    expect(stateOf(there, innWorld)).not.toBeNull()
    const alone = home(there)
    expect(walkOf(alone)?.does).toBe("there")
    expect(guestIn(alone).plan).toBe("out")
    const back = evening(alone)
    expect(moneyOf(back) - moneyOf(alone)).toBe(WALK_ALONG.pays)
    expect(guestIn(back).plan).not.toBe("out")
    expect(guestIn(back).unsettled).toBeUndefined()
    expect(stateOf(back, innWorld)).not.toBeNull()
  })

  it("is seen there no more once they are back, also if one is still out", () => {
    const late = evening(there)
    expect(strayOf(after(late, 1))).toBeUndefined()
    expect(stateOf(late, innWorld)).not.toBeNull()
  })

  it("comes home again with who turns round, and waits for the next to go", () => {
    const back = home(withStray(along, middleOf(TOWN.home.door)))
    expect(walkOf(back)?.does).toBe("ready")
    expect(guestIn(back).plan).toBe("stay")
    expect(walkOf(after(outside(back), 2))?.does).toBe("walks")
  })

  it("finds the way alone if they are left behind or run off, pays nothing and minds", () => {
    const [door] = TOWN.home.starts
    const middle = {
      x: Math.round((door.x + to.x) / 2),
      y: Math.round((door.y + to.y) / 2),
    }
    expect(farBetween(middle, to)).toBeGreaterThan(0)
    const left = home(withStray(along, { ...middle, does: "hides" }))
    expect(walkOf(left)?.does).toBe("lost")
    const back = evening(left)
    expect(moneyOf(back)).toBe(moneyOf(left))
    expect(guestIn(back).unsettled).toBe(true)
  })

  it("goes alone if one says no, or nobody goes for too long, and is thirsty after it", () => {
    const talks = hearingOut(withAt(asks, place), 1)
    const no = after(withAt(talks, innWorld.desk), 2)
    const late = after(atTime(asks, WALK_ALONG.until), 1)
    const waited = after(atTime(ready, WALK_ALONG.until), 1)
    for (const state of [no, late, waited]) {
      expect(walkOf(state)?.does).toBe("alone")
      const gone = until(state, (each) => guestIn(each).plan === "out")
      const before = portionsOf(gone.town!, "water")
      expect(before).toBeGreaterThan(0)
      const back = evening(gone)
      expect(portionsOf(back.town!, "water")).toBe(
        Math.max(0, before - WALK_ALONG.drinks),
      )
      expect(moneyOf(back)).toBe(moneyOf(gone))
    }
  })
})
