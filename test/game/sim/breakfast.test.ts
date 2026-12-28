import { describe, expect, it } from "vitest"
import type { Inputs } from "@/src/shared/sim/input"
import { actOf } from "@/src/game/sim/acts"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { breakfastHudOf } from "@/src/game/ui/breakfastHud"
import {
  forBreakfast,
  headsOf,
  portionsOf,
  PORTIONS,
} from "@/src/game/sim/portions"
import { chestIn } from "@/src/game/sim/storeroom"
import { hasNoFood } from "@/src/game/sim/supplies"
import type { WholeState } from "@/src/game/sim/state"
import { timeOf } from "@/src/sim/clock"
import { innWorld } from "@/src/sim/rooms"
import { isInReach, nearest } from "@/src/sim/reach"
import { stayOf } from "@/src/sim/stays"
import {
  after,
  atTime,
  begun,
  beside,
  hidden,
  minuteOf,
  pressing,
  until,
  withAt,
  withTown,
} from "./days"

/* One breakfast for everybody, which somebody sets out on the table in the lobby. */

const HOUR = 60
const larder = beside("larder")
const table = beside("table")
const both = ["ann", "bob"]

/** The next morning, with so many boxes of food. */
const morning = (
  boxes = 2,
  hour = 7,
  players: readonly string[] = ["ann"],
): WholeState => {
  const first = begun(players)
  const stock = { ...first.town!.stock, food: boxes, water: 5 }
  return after(atTime(withTown(first, { stock }), (24 + hour) * HOUR), 1)
}
const press = (state: WholeState, id = "ann"): WholeState =>
  after(state, 1, { [id]: pressing } satisfies Inputs)
const actAt = (state: WholeState, id = "ann") =>
  actOf(
    ...([innWorld, state, state.players.find((each) => each.id === id)!] as [
      typeof innWorld,
      WholeState,
      WholeState["players"][number],
    ]),
    CONFIG,
  )
const does = (state: WholeState, id = "ann") => {
  const act = actAt(state, id)
  return act?.kind === "breakfast" ? act.does : null
}
const fetched = (state: WholeState) => press(withAt(state, larder, "ann"))
const thin = (state: WholeState) => press(withAt(fetched(state), table, "ann"))
const proper = (state: WholeState) => press(thin(state))

/** Somebody who could come down: up, in their room, and with nothing before them. */
const freeGuest = "sleeper-room-3-1"
const withFree = (state: WholeState): WholeState => {
  const now = Math.floor(timeOf(state, CONFIG))
  const day = Math.floor(now / (24 * HOUR))
  return {
    ...state,
    guests: state.guests.map((guest) => {
      if (guest.id !== freeGuest) return guest
      const { shift: _, outing: __, alarm: ___, ...rest } = guest
      void [_, __, ___]
      return {
        ...{ ...rest, plan: "stay", doing: "reading" },
        ...{ decided: day, checksOut: day + 2, busyUntil: now + 600 },
        tired: { ...guest.tired, at: now, level: 0, isFalling: false },
      }
    }),
  }
}
const guestIn = (state: WholeState) =>
  state.guests.find(({ id }) => id === freeGuest)!
/** What a breakfast takes for all who are there. */
const takes = forBreakfast(headsOf(morning()).length, true)
const isLetIn = (state: WholeState) =>
  stateOf(JSON.parse(JSON.stringify(state)), innWorld) !== null

describe("a box of food in the morning", () => {
  it("is fetched from the larder, and is still the inn's until it is set out", () => {
    expect(does(withAt(morning(), larder))).toBe("fetch")
    const state = fetched(morning())
    expect(state.town!.breakfast?.carries).toBe("ann")
    expect(state.town!.stock.food).toBe(2)
    expect(does(state)).toBe("putBack")
    expect(press(state).town!.breakfast?.carries).toBeUndefined()
    expect(isLetIn(state)).toBe(true)
  })

  it("makes a thin breakfast with half a portion for each", () => {
    const state = thin(morning(1))
    expect(portionsOf(state.town!)).toBe(PORTIONS.box - takes.thin)
    expect(takes.thin).toBeLessThan(takes.proper)
    expect(hasNoFood(state, CONFIG)).toBe(false)
    expect(isLetIn(state)).toBe(true)
  })

  it("makes a proper one with a whole one for each", () => {
    const state = proper(morning(1))
    expect(portionsOf(state.town!)).toBe(PORTIONS.box - takes.proper)
    expect(state.town!.breakfast).toMatchObject({ set: { how: "proper" } })
    expect(state.town!.breakfast?.carries).toBeUndefined()
    expect(does(state)).toBeNull()
  })

  it("is thin with no more than that left, of which nobody has the rest", () => {
    const half = withTown(morning(0), { opened: takes.thin })
    expect(hasNoFood(half, CONFIG)).toBe(false)
    const state = thin(half)
    expect(portionsOf(state.town!)).toBe(0)
    expect(does(state)).toBeNull()
  })

  it("goes back for who walks off with the rest of it, or out", () => {
    const off = after(withAt(thin(morning()), larder), 1)
    expect(off.town!.breakfast?.carries).toBeUndefined()
    expect(does(off)).toBeNull()
    const out = after(withAt(fetched(morning()), innWorld.wayOut!), 1)
    expect(out.town!.breakfast?.carries).toBeUndefined()
    expect(portionsOf(out.town!)).toBe(portionsOf(morning().town!))
  })

  it("is only carried by one of two", () => {
    const state = withAt(fetched(morning(2, 7, both)), larder, "bob")
    expect(does(state, "bob")).toBeNull()
  })
})

describe("guests at breakfast", () => {
  const set = (how: typeof thin) => withFree(how(morning(2)))
  const eaten = (how: typeof thin) =>
    until(set(how), ({ town }) => town!.breakfast!.had.includes(freeGuest))

  it("stay in bed with a hangover, and nobody waits for them", () => {
    const start = withFree(proper(morning()))
    const ill = {
      ...start,
      guests: start.guests.map(({ craving: _, ...guest }) => {
        void _
        return guest.id === freeGuest
          ? { ...guest, hungover: true as const }
          : guest
      }),
    }
    for (let state: WholeState = ill; !state.town!.breakfast?.isOver;) {
      state = after(state, 50)
      expect(guestIn(state).plan).toBe("stay")
      expect(minuteOf(state)).toBeLessThan(11 * HOUR)
    }
  })

  it("come down for it, eat, and go up again", () => {
    const state = eaten(proper)
    expect(["sit", "stand"]).toContain(guestIn(state).plan)
    expect(isLetIn(state)).toBe(true)
    const up = until(state, (each) => guestIn(each).plan === "stay")
    expect(minuteOf(up) - minuteOf(state)).toBeLessThan(1.5 * HOUR)
  })

  it("mind a thin one a little, and less than none at all", () => {
    const state = after(withAt(eaten(thin), larder), 2)
    expect(guestIn(state).thinBreakfast).toBe(true)
    expect(stayOf(guestIn(state))?.reasons).toContain("thinBreakfast")
    expect(CONFIG.stars.thinBreakfast).toBeLessThan(0)
    expect(CONFIG.stars.hungry).toBeLessThan(CONFIG.stars.thinBreakfast)
    expect(isLetIn(state)).toBe(true)
    const well = after(withAt(eaten(proper), larder), 2)
    expect(guestIn(well).thinBreakfast).toBeUndefined()
  })

  it("leave the dishes, which are cleared away before the next one is set out", () => {
    const over = until(eaten(proper), ({ town }) => town!.dishes === true)
    expect(does(withAt(over, table))).toBe("clear")
    const next = after(atTime(over, 31 * HOUR), 1)
    const fetchedAgain = withAt(fetched(next), table)
    expect(does(fetchedAgain)).toBe("clear")
    const cleared = press(fetchedAgain)
    expect(cleared.town!.dishes).toBeUndefined()
    expect(does(cleared)).toBe("setOut")
    expect(isLetIn(cleared)).toBe(true)
  })
})

it("is taken by nobody once the morning is over, as by who gets the first room that day", () => {
  const state = morning(2, 14)
  const unfed = withTown(state, { supplied: undefined, breakfast: undefined })
  const later = after(unfed, 5)
  expect(portionsOf(later.town!)).toBe(2 * PORTIONS.box)
  expect(later.town!.breakfast?.set).toBeUndefined()
})

it("goes back for who takes something else in their hands", () => {
  const state = fetched(morning())
  expect(state.town!.breakfast?.carries).toBe("ann")
  const [room] = Object.keys(state.keys)
  const key = { kind: "player", id: "ann" } as const
  const both = { ...state, keys: { ...state.keys, [room]: key } }
  expect(after(both, 1).town!.breakfast?.carries).toBeUndefined()
})

it("isn't fetched by who is nearer to the chest", () => {
  const chest = chestIn(innWorld)!
  const { furniture } = Object.values(innWorld.rooms).find((room) =>
    room.furniture.includes(chest as (typeof room.furniture)[number]),
  )!
  const box = furniture.find(({ kind }) => kind === "larder")!
  const state = morning()
  const step = CONFIG.unitsPerTile / 2
  const spots = Array.from({ length: 400 }, (_, i) => ({
    x: chest.x + ((i % 20) - 10) * step,
    y: chest.y + (Math.floor(i / 20) - 10) * step,
  })).filter((at) => isInReach(at, box, CONFIG) && isInReach(at, chest, CONFIG))
  expect(spots.length).toBeGreaterThan(0)
  for (const at of spots)
    expect(does(withAt(state, at)) === "fetch").toBe(
      nearest(at, [box, chest]) === box,
    )
})

it("is a proper one at once for only one", () => {
  const state = morning()
  const alone = { ...state, guests: state.guests.slice(0, 1) }
  const set = thin(alone)
  expect(set.town!.breakfast).toMatchObject({ set: { how: "proper" } })
  expect(portionsOf(set.town!)).toBe(portionsOf(alone.town!) - 1)
  expect(set.town!.breakfast?.carries).toBeUndefined()
})

describe("a morning on which nobody has a room", () => {
  const empty = (hour: number) => ({ ...morning(2, hour), guests: [] })

  it("has nothing to set out", () => {
    const state = withAt(empty(7), larder)
    expect(does(state)).toBeNull()
    expect(breakfastHudOf(innWorld, state, "ann", CONFIG).isDue).toBe(false)
  })

  it("costs no food", () => {
    const state = after(atTime(empty(9), (24 + 10) * HOUR), 5)
    expect(portionsOf(state.town!)).toBe(2 * PORTIONS.box)
    expect(state.town!.breakfast?.set).toBeUndefined()
  })
})

describe("guests for whom nobody sets anything out", () => {
  const before = morning(2, 9.4)
  const helped = after(before, 200)

  it("help themselves to a portion each, and leave no dishes", () => {
    expect(portionsOf(before.town!)).toBe(2 * PORTIONS.box)
    expect(portionsOf(helped.town!)).toBe(2 * PORTIONS.box - takes.proper)
    expect(helped.town!.breakfast?.set?.how).toBe("alone")
    expect(helped.town!.dishes).toBeUndefined()
    expect(does(withAt(helped, larder))).toBeNull()
    expect(isLetIn(helped)).toBe(true)
  })

  it("take what there is, if that is less", () => {
    const half = withTown(morning(0, 9.4), { opened: takes.thin })
    expect(portionsOf(after(half, 200).town!)).toBe(0)
  })

  it("don't mind it, nor that everybody is out", () => {
    const out = after(hidden(before), 200)
    expect(portionsOf(out.town!)).toBe(2 * PORTIONS.box - takes.proper)
    for (const state of [helped, out]) {
      const noon = after(atTime(state, 12.2 * HOUR), 1)
      expect(
        noon.guests.some(
          ({ hungry, thinBreakfast }) => hungry || thinBreakfast,
        ),
      ).toBe(false)
    }
  })
})
