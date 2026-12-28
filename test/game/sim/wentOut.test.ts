import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { WENT_OUT } from "@/src/game/sim/events/numbers"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { goOut } from "@/src/game/sim/leaving"
import type { WholeState } from "@/src/game/sim/state"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { TILE } from "@/src/outside/town/sim/place"
import { reachableIn } from "@/src/outside/town/sim/reachable"
import { STRAY } from "@/src/outside/town/sim/stray"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { NO_INPUT } from "@/src/shared/sim/input"
import { middleOf } from "@/src/shared/sim/places"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { findRoom, roomAt } from "@/src/sim/world"
import { unhunted } from "../../outside/town/sim/field"
import { after, atTime, pressing, until, withAt, withTown } from "./days"

/* A guest who hasn't come back from a short walk. */

const wentOutOf = (state: WholeState) => state.town?.events?.wentOut
const guestOf = (state: WholeState, id: string) =>
  state.guests.find((each) => each.id === id)
const strayOf = (state: WholeState) => state.town?.night?.stray

const goes = until(
  eventInTown(innWorld, { seed: 5, players: ["ann"], event: "went-out" }),
  (state) => wentOutOf(state) !== undefined,
)
const { who } = wentOutOf(goes)!
const isOut = until(goes, (state) => wentOutOf(state)!.does === "isOut")
const told = after(atTime(isOut, 16 * 60), 2)

/** In the street, where nobody hunts, and ann there. */
const outside = (state: WholeState, at?: { x: number; y: number }) => {
  const out = goOut(state, state.town!)
  const { ann } = out.yard!.fighters
  return {
    ...withTown(out, { night: unhunted(out.town!.night!) }),
    yard: { ...out.yard!, foes: {}, fighters: { ann: { ...ann, ...at } } },
  }
}
const beside = (state: WholeState) => {
  const { x, y } = wentOutOf(state)!.at
  return outside(state, { x: x + TILE / 2, y })
}
const holding = { ann: { ...NO_INPUT, interactHeld: true } }
const found = until(
  beside(told),
  (state) => strayOf(state)!.does === "follows",
  holding,
  200,
)
/** Both at the inn's door, for so long that they go in. */
const home = until(
  {
    ...withTown(found, {
      night: {
        ...found.town!.night!,
        ...{
          isAway: true,
          stray: { ...strayOf(found)!, ...TOWN.home.starts[0] },
        },
      },
    }),
    yard: {
      ...found.yard!,
      fighters: {
        ann: { ...found.yard!.fighters.ann, ...middleOf(TOWN.home.door) },
      },
    },
  },
  (state) => state.town!.night === undefined,
)

describe("a guest who went out", () => {
  it("walks out of the door, and is told of as they stay away", () => {
    expect(guestOf(isOut, who)!.plan).toBe("out")
    expect(stateOf(isOut, innWorld)).not.toBeNull()
    expect(wentOutOf(isOut)!.isTold).toBeUndefined()
    expect(wentOutOf(told)!.isTold).toBe(true)
    expect(told.town!.events!.note).toMatchObject({
      ...{ id: "wentOutMissing", room: guestOf(told, who)!.room },
    })
  })

  it("sits near the inn, where one can walk to", () => {
    const { at } = wentOutOf(told)!
    const far = farBetween(at, TOWN.home.starts[0]) / TILE
    expect(far).toBeGreaterThan(5)
    expect(far).toBeLessThan(30)
    expect(reachableIn(TOWN)).toContainEqual(at)
    const out = outside(told)
    expect(strayOf(out)).toMatchObject({ ...at, does: "waits" })
    expect(stateOf(out, innWorld)).not.toBeNull()
  })

  it("sits there even if one goes out right after them", () => {
    expect(wentOutOf(goes)!.does).toBe("goes")
    const out = outside(goes, middleOf(TOWN.home.door))
    expect(strayOf(out)).toMatchObject(wentOutOf(goes)!.at)
    expect(stateOf(out, innWorld)).not.toBeNull()
    const night = { ...out.town!.night!, isAway: true as const }
    const back = until(
      withTown(out, { night }),
      (state) => state.town!.night === undefined,
    )
    expect(stateOf(back, innWorld)).not.toBeNull()
    until(back, (state) => wentOutOf(state)!.does === "isOut")
  })

  it("isn't out there on any other day", () => {
    const { events: _, ...town } = told.town!
    void _
    expect(strayOf(outside({ ...told, town }))).toBeUndefined()
  })

  it("is helped up by who holds E for a moment, and follows", () => {
    const first = after(beside(told), 2, holding)
    expect(strayOf(first)!.does).toBe("waits")
    expect(after(first, STRAY.helped, holding).town!.night!.stray!.does).toBe(
      "follows",
    )
    expect(stateOf(found, innWorld)).not.toBeNull()
  })

  it("comes along home, is grateful, and stays", () => {
    expect(wentOutOf(home)!.does).toBe("thanks")
    const guest = guestOf(home, who)!
    expect(guest.plan).not.toBe("out")
    expect(findRoom(innWorld, guest.place)).toBe(
      roomAt(innWorld, innWorld.desk),
    )
    expect(stateOf(home, innWorld)).not.toBeNull()
    let now = after(withAt(home, guest.place), 1, { ann: pressing })
    expect(now.town!.events!.talks!.ann.line).toBe("wentOutThanks")
    for (let i = 0; i < 4; i += 1) now = after(now, 1, { ann: pressing })
    expect(moneyOf(now)).toBeGreaterThan(moneyOf(home))
    expect(wentOutOf(now)).toBeUndefined()
  })

  it("is still out there on the next trip if one comes home without them", () => {
    const out = outside(told, middleOf(TOWN.home.door))
    expect(wentOutOf(out)!.does).toBe("sought")
    const night = { ...out.town!.night!, isAway: true as const }
    const back = until(
      withTown(out, { night }),
      (state) => state.town!.night === undefined,
    )
    expect(wentOutOf(back)!.does).toBe("isOut")
    expect(guestOf(back, who)!.plan).toBe("out")
    expect(strayOf(outside(back))).toMatchObject(wentOutOf(back)!.at)
  })

  it("steps back now and then, and up to the wall again, with their face to it", () => {
    let now = until(
      atTime(told, 27 * 60 - 1),
      (state) => wentOutOf(state)!.does === "stands",
    )
    // The night goes by at once, in which nobody sees them walk there.
    now = until(now, ({ players }) =>
      players.every(({ inBed }) => inBed === undefined),
    )
    let way = { x: 0, y: 0 }
    const { every } = WENT_OUT.stepsBack
    const last = (Math.floor(now.step / every) + 2) * every - 1
    while (now.step < last) {
      const before = guestOf(now, who)!.place
      now = after(now, 1)
      const { x, y } = guestOf(now, who)!.place
      if (x !== before.x || y !== before.y)
        way = { x: x - before.x, y: y - before.y }
    }
    expect(way.x).toBe(0)
    expect(way.y).toBeLessThan(0)
  })

  it("comes back by themselves in the night, and stands there", () => {
    const night = until(
      atTime(told, 27 * 60 - 1),
      (state) => wentOutOf(state)!.does === "stands",
    )
    const there = after(night, 600)
    const guest = guestOf(there, who)!
    expect(findRoom(innWorld, guest.place)).toBe(
      roomAt(innWorld, innWorld.desk),
    )
    expect(stateOf(there, innWorld)).not.toBeNull()
    const paid = there.payments.length
    const gone = until(
      { ...there, step: there.step + 4 * 60 * 12.5 },
      (state) => guestOf(state, who) === undefined,
    )
    expect(gone.payments.length).toBe(paid + 1)
    expect(gone.keys[guest.room!]).toBe("rack")
    expect(wentOutOf(gone)).toBeUndefined()
  })
})
