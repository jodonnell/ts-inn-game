import { describe, expect, it } from "vitest"
import type { Tip } from "@/src/game/sim/barter"
import { HELP_THEMSELVES } from "@/src/game/sim/breakfast"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as config } from "@/src/game/sim/config"
import { comeIn, goOut } from "@/src/game/sim/leaving"
import { isOut } from "@/src/game/sim/people"
import { portionsOf } from "@/src/game/sim/portions"
import type { WholeState } from "@/src/game/sim/state"
import { homeHudOf } from "@/src/game/ui/homeHud"
import { packOf } from "@/src/outside/town/sim/packing"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { NO_INPUT } from "@/src/shared/sim/input"
import { newcomer, newGuestId } from "@/src/sim/arrivals"
import { dayOf, MINUTES_PER_DAY, timeOf } from "@/src/sim/clock"
import { innWorld as world } from "@/src/sim/rooms"
import type { Guest } from "@/src/sim/state"
import { unhunted } from "../../outside/town/sim/field"
import {
  after,
  atTime,
  begun,
  beside,
  pressing,
  until,
  withAt,
  withTown,
} from "./days"

/* Breakfast, what a guest asks for and what they pay with, for who is in while the other is out. */

const HOUR = 60
const PLAYERS = ["ann", "bob"]
const larder = beside("larder")
const table = beside("table")
const [room] = Object.keys(world.guestRooms)
const isLetIn = (state: WholeState) =>
  stateOf(JSON.parse(JSON.stringify(state)), world) !== null
const todayOf = (state: WholeState) => dayOf(timeOf(state, config), config)

describe.each([
  ["ann", "bob"],
  ["bob", "ann"],
])("with %s at the inn and %s out", (inside, outside) => {
  /** The other out in a house, where nobody comes. */
  const withOneOut = (state: WholeState): WholeState => {
    const out = goOut(state, state.town!, false, [outside])
    const { fighters } = out.yard!
    const there = { ...fighters[outside], ...TOWN.people.baker }
    return {
      ...withTown(out, { night: unhunted(out.town!.night!) }),
      yard: { ...out.yard!, foes: {}, fighters: { [outside]: there } },
    }
  }
  const press = (state: WholeState) => after(state, 1, { [inside]: pressing })
  /** The next morning, with food for two days. */
  const morning = (minute: number) => {
    const first = begun(PLAYERS)
    const stock = { ...first.town!.stock, food: 2, water: 5 }
    return after(
      atTime(withTown(first, { stock, nights: 1 }), 24 * HOUR + minute),
      1,
    )
  }

  describe("breakfast", () => {
    const early = morning(7 * HOUR)

    it("is set out and cleared away by who is in", () => {
      const got = press(withAt(withOneOut(early), larder, inside))
      expect(got.town!.breakfast?.carries).toBe(inside)
      const set = press(withAt(got, table, inside))
      expect(set.town!.breakfast?.set?.how).toBe("thin")
      const isOver = (state: WholeState) =>
        state.town!.breakfast?.isOver === true
      const done = until(withAt(set, larder, inside), isOver, {}, 6000)
      expect(isOut(done, outside)).toBe(true)
      expect(done.town!.breakfast!.had.length).toBeGreaterThan(0)
      expect(press(withAt(done, table, inside)).town!.dishes).toBeUndefined()
      expect(isLetIn(done)).toBe(true)
    })

    it("goes back to the larder as who has it in hand goes out, for the other", () => {
      const got = after(withAt(early, larder, outside), 1, {
        [outside]: pressing,
      })
      expect(got.town!.breakfast?.carries).toBe(outside)
      const gone = after(withAt(got, world.wayOut!, outside), 2)
      expect(isOut(gone, outside)).toBe(true)
      expect(portionsOf(gone.town!)).toBe(portionsOf(early.town!))
      const next = press(withAt(gone, larder, inside))
      expect(next.town!.breakfast?.carries).toBe(inside)
      expect(isLetIn(next)).toBe(true)
    })

    it("doesn't wait for who is out", () => {
      const late = after(withOneOut(morning(HELP_THEMSELVES - 1)), 50)
      expect(late.town!.breakfast?.set?.how).toBe("alone")
      expect(portionsOf(late.town!)).toBeLessThan(portionsOf(early.town!))
    })
  })

  describe("a guest", () => {
    const asks = "sleeper-room-3-1"
    const nine = morning(9 * HOUR)
    const place = { x: world.desk.x, y: world.desk.y + 5 * config.unitsPerTile }
    const beside = { ...place, x: place.x + config.unitsPerTile }
    /** Up in the lobby, and nobody else stays for long enough. */
    const lobby: WholeState = {
      ...nine,
      guests: nine.guests.map((guest) => {
        const day = todayOf(nine)
        if (guest.id !== asks) return { ...guest, checksOut: day }
        const { shift: _, outing: __, alarm: ___, ...rest } = guest
        void [_, __, ___]
        return {
          ...{ ...rest, place, plan: "stand" as const, doing: undefined },
          ...{ checksOut: day + 2, decided: day },
          busyUntil: Math.floor(timeOf(nine, config)) + 3 * HOUR,
        }
      }),
    }

    it("asks who is in for something, and not who has gone out from there", () => {
      const left = withOneOut(
        withAt(withAt(lobby, larder, inside), beside, outside),
      )
      const alone = after(left, 5)
      expect(alone.town!.favor).toBeUndefined()
      const asked = after(withAt(alone, beside, inside), 2)
      expect(asked.town!.favor?.guest).toBe(asks)
      const { what } = asked.town!.favor!
      const given = press(withTown(asked, { chest: packOf([what], 40) }))
      expect(given.town!.favor?.over).toBe("got")
    })

    it("has it on the slip of who is in, and of nobody in the street", () => {
      const asked = after(withOneOut(withAt(lobby, beside, inside)), 2)
      expect(homeHudOf(world, asked, inside)?.favor.open).not.toBeNull()
      expect(homeHudOf(world, asked, outside)).toBeNull()
    })
  })

  describe("a tip for a room", () => {
    const nine = morning(9 * HOUR)
    const id = newGuestId(nine.arrivals.came + 1)
    /** With somebody who offers one, and is about to get their key. */
    const asking = ((): WholeState => {
      const { guest } = newcomer(world.wayOut!, nine, config)
      const day = todayOf(nine)
      const waits: Guest = {
        ...{ ...guest, id, offers: "tip", plan: "wait", place: world.desk },
        ...{ checksOut: day + 1, answer: "given" },
        alarm: (day + 1) * MINUTES_PER_DAY + 8 * HOUR,
      }
      const { x, y } = world.desk
      return {
        ...withAt(nine, { x: x + config.unitsPerTile, y }, inside),
        keys: { ...nine.keys, [room]: { kind: "player", id: inside } },
        arrivals: { ...nine.arrivals, came: nine.arrivals.came + 1 },
        guests: [...nine.guests.filter((each) => each.room !== room), waits],
      }
    })()
    const told = press(after(withOneOut(asking), 1))
    const tipsOf = (state: WholeState): readonly Tip[] => state.town!.tips ?? []
    const liesAt = (state: WholeState, { spot }: Tip) =>
      state.town!.night!.lies[spot] ?? []
    /** With it in somebody's pocket out there. */
    const withFound = (state: WholeState): WholeState => {
      const night = state.town!.night!
      const [tip] = tipsOf(told)
      const lies = liesAt(state, tip).map((each) =>
        each === tip.what ? null : each,
      )
      return withTown(state, {
        night: { ...night, lies: { ...night.lies, [tip.spot]: lies } },
      })
    }

    it("is true at once, on the trip that goes on, and stays so", () => {
      expect(tipsOf(told)).toHaveLength(1)
      const [tip] = tipsOf(told)
      expect(liesAt(told, tip)).toContain(tip.what)
      expect(told.town!.today?.left).toBeUndefined()
      expect(isLetIn(told)).toBe(true)
      const home = comeIn(world, told, [outside], "home", config)
      const later = after(home, 2)
      expect(tipsOf(later)).toEqual([tip])
      const again = goOut(later, later.town!, false, [inside])
      expect(liesAt(again, tip)).toContain(tip.what)
    })

    it("is off the slip as soon as the other has it, and isn't there twice", () => {
      const found = after(withFound(told), 1)
      expect(tipsOf(found)).toEqual([])
      const both = goOut(withFound(told), withFound(told).town!, false, [
        inside,
      ])
      const [tip] = tipsOf(told)
      expect(liesAt(both, tip)).not.toContain(tip.what)
    })

    it("isn't about where the other has just looked", () => {
      const out = withOneOut(asking)
      const night = out.town!.night!
      const [tip] = tipsOf(told)
      const looked = withTown(out, {
        night: {
          ...night,
          uncovered: { ...night.uncovered, [tip.spot]: { shown: 0, took: 0 } },
        },
      })
      const other = press(after(looked, 1))
      expect(tipsOf(other)).toHaveLength(1)
      expect(tipsOf(other)[0].spot).not.toBe(tip.spot)
    })
  })

  it("has who is out do nothing there", () => {
    const out = withOneOut(withAt(morning(7 * HOUR), larder, outside))
    const still = after(out, 2, { [outside]: { ...NO_INPUT, ...pressing } })
    expect(still.town!.breakfast?.carries).toBeUndefined()
  })
})
