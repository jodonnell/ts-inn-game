import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { pantry } from "@/src/game/sim/events/pantry"
import { portionsOf, PORTIONS } from "@/src/game/sim/portions"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import type { WholeState } from "@/src/game/sim/state"
import { innHas } from "@/src/game/sim/storeroom"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { innWorld } from "@/src/sim/rooms"
import { findRoom } from "@/src/sim/world"
import { after, atTime, begun, pressing, until, withAt, withTown } from "./days"

/* Something that came home in a box of food. */

const pantryOf = (state: WholeState) => state.town?.events?.pantry
const foodOf = (state: WholeState) => innHas(state.town!, "food")
const came = until(
  eventInTown(innWorld, { seed: 5, players: ["ann"], event: "pantry" }),
  (state) => pantryOf(state) !== undefined,
)
const beside = (state: WholeState) => withAt(state, pantryOf(state)!.place)
/** Ann stays on its heels until it has had enough. */
const curled = (() => {
  let now = beside(came)
  for (let i = 0; pantryOf(now)!.does !== "curls"; i += 1) {
    if (i > 4000) throw new Error("It never curls up")
    now = after(pantryOf(now)!.does === "about" ? beside(now) : now, 1)
  }
  return now
})()

describe("something in the pantry", () => {
  it("comes only once somebody has brought food home, and while there is any", () => {
    const [some, none] = [3, 0].map((food) =>
      withTown(begun(), {
        ...{ had: ["food"], chest: [] },
        stock: { ...begun().town!.stock, food },
      }),
    )
    expect(pantry.may!(some, 1)).toBe(true)
    expect(pantry.may!(none, 1)).toBe(false)
    expect(pantry.may!(withTown(some, { had: [] }), 1)).toBe(false)
  })

  it("is about where the food is", () => {
    const now = after(came, 300)
    expect(findRoom(innWorld, pantryOf(now)!.place)).toBe("supply-closet")
    expect(pantryOf(now)!.place).not.toEqual(pantryOf(came)!.place)
    expect(stateOf(now, innWorld)).not.toBeNull()
  })

  it("runs from whoever comes near", () => {
    const flees = after(beside(came), 1)
    expect(pantryOf(flees)!.does).toBe("flees")
    const away = until(flees, (state) => pantryOf(state)!.does !== "flees")
    const [ann] = away.players
    expect(
      farBetween(ann.place, pantryOf(away)!.place) / CONFIG.unitsPerTile,
    ).toBeGreaterThan(2)
  })

  it("curls up after some of that, and can be picked up only then", () => {
    const early = after(beside(came), 1, { ann: pressing })
    expect(pantryOf(early)).toBeDefined()
    expect(stateOf(curled, innWorld)).not.toBeNull()
    const caught = after(beside(curled), 1, { ann: pressing })
    expect(pantryOf(caught)).toBeUndefined()
    expect(caught.town!.events!.note!.id).toBe("pantryCaught")
  })

  it("goes on as before if nobody picks it up", () => {
    const door = innWorld.desk
    const again = until(
      withAt(curled, door),
      (state) => pantryOf(state)!.does !== "curls",
    )
    expect(pantryOf(again)!.does).toBe("about")
  })

  it("eats one box each night, of which there is word in the morning", () => {
    let [last, first] = [came, atTime(came, 27 * 60 - 1)]
    while (!pantryOf(first)!.hasEaten) [last, first] = [first, after(first, 1)]
    // Nobody has breakfast before the morning, which may be the same step if all sleep.
    const own = withTown(last, { events: undefined })
    expect(foodOf(first)).toBe(foodOf(after(own, 1)) - 1)
    const morning = until(
      first,
      ({ town }) => town?.events?.note?.id === "pantryLess",
    )
    expect(pantryOf(morning)!.does).toBe("hides")
    expect(stateOf(morning, innWorld)).not.toBeNull()
  })

  it("eats of an open box first, as breakfast does, and as much as is in one", () => {
    const { stock } = came.town!
    const nightWith = (food: number) =>
      until(
        atTime(
          withTown(came, { stock: { ...stock, food }, opened: PORTIONS.thin }),
          27 * 60 - 1,
        ),
        (state) => pantryOf(state)?.hasEaten === true,
      ).town!
    const whole = PORTIONS.box
    expect(portionsOf(nightWith(2))).toBe(2 * whole + PORTIONS.thin - whole)
    expect(portionsOf(nightWith(0))).toBe(0)
  })

  it("is gone once there is nothing left for it", () => {
    const { stock } = came.town!
    const none = withTown(came, { chest: [], stock: { ...stock, food: 0 } })
    expect(pantryOf(after(none, 1))).toBeUndefined()
  })
})
