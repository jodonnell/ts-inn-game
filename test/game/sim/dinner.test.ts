import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as config } from "@/src/game/sim/config"
import { HELP_THEMSELVES } from "@/src/game/sim/breakfast"
import { DINNER } from "@/src/game/sim/dinner"
import {
  forBreakfast,
  forDinner,
  headsOf,
  portionsOf,
  withEaten,
  withHad,
} from "@/src/game/sim/portions"
import type { WholeState } from "@/src/game/sim/state"
import { NO_INPUT } from "@/src/shared/sim/input"
import { dayOf, timeOf } from "@/src/sim/clock"
import { dishOf, hasDined, isDinnerOn } from "@/src/sim/dinner"
import { innWorld as world } from "@/src/sim/rooms"
import {
  after,
  atTime,
  begun,
  lodgerIn,
  until,
  withIll,
  withTown,
} from "./days"

/* Once a day the food of that day is cooked, if there is a kitchen for it. */

const isOn = (state: WholeState) => isDinnerOn(state, config)
/** So many minutes before the hour of dinner. */
const before = (state: WholeState, minutes = 2) =>
  after(atTime(state, DINNER.at - minutes), 1)
const pastIt = (state: WholeState) => after(atTime(state, DINNER.at + 1), 2)
/** What a dinner takes for all who are there. */
const takes = (state: WholeState) => forDinner(headsOf(state).length)
const noFood = (state: WholeState) => {
  const { supplied: _, ...town } = state.town!
  void _
  const stock = { ...town.stock, food: 0 }
  return { ...state, town: { ...town, stock } }
}

describe.each([{ players: ["ann"] }, { players: ["ann", "bob"] }])(
  "the hot dinner of $players",
  ({ players }) => {
    it("is at its hour, and there is one a day", () => {
      const start = before(begun(players))
      expect(isOn(start)).toBe(false)
      const first = until(start, isOn)
      expect(stateOf(first, world)).not.toBeNull()
      const over = after(atTime(first, DINNER.at + config.dinner.lasts + 5), 5)
      expect(isOn(over)).toBe(false)
      // Nobody has had breakfast on that day.
      const left = portionsOf(start.town!) - takes(start).usual
      expect(portionsOf(over.town!)).toBe(left)
      const next = until(before(atTime(over, 24 * 60 + 8 * 60)), isOn)
      expect(portionsOf(next.town!)).toBeLessThan(left)
    })

    it("uses up one portion a day for each, together with breakfast, whoever sets that out", () => {
      const morning = after(
        atTime(begun(players), 24 * 60 + HELP_THEMSELVES - 1),
        1,
      )
      const had = portionsOf(morning.town!)
      const { thin } = forBreakfast(headsOf(morning).length, true)
      const alone = until(
        morning,
        ({ town }) => town?.breakfast?.set !== undefined,
      )
      const evening = (state: WholeState) =>
        portionsOf(until(before(state), isOn).town!)
      expect(evening(alone)).toBe(had - headsOf(morning).length)
      // With a thin one it is only dinner that takes as much as ever.
      const town = withEaten(morning.town!, thin, headsOf(morning), 3)
      const { usual } = takes(morning)
      expect(evening({ ...morning, town })).toBe(had - thin - usual)
    })

    it("takes no more than before on the day on which the kitchen gets done", () => {
      const start = begun(players)
      const evening = withTown(start, {
        stock: { ...start.town!.stock, food: 9 },
      })
      const day = 24 * 60 + HELP_THEMSELVES - 1
      const morning = {
        ...after(atTime({ ...evening, kitchen: null }, day), 1),
      }
      const fed = until(
        morning,
        ({ town }) => town?.breakfast?.set !== undefined,
      )
      const { kitchen } = start
      const opensOn = dayOf(timeOf(fed, config), config)
      const done = { ...fed, kitchen: { ...kitchen!, opensOn } }
      const heads = headsOf(done).length
      expect(portionsOf(done.town!)).toBe(portionsOf(morning.town!) - heads)
      const first = until(before(done), isOn)
      expect(portionsOf(first.town!)).toBe(portionsOf(done.town!))
    })

    it("is soup if there is too little left for the usual one", () => {
      const start = before(begun(players))
      const heads = headsOf(start)
      const { soup, usual } = takes(start)
      const dinnerWith = (left: number) => {
        const { town } = withTown(noFood(start), { opened: left })
        const day = dayOf(timeOf(start, config), config)
        return until(
          { ...start, town: withHad(town!, "food", 0, heads, day) },
          isOn,
        )
      }
      const enough = dinnerWith(usual)
      expect(dishOf(enough.dinner!)).toBe("usual")
      expect(portionsOf(enough.town!)).toBe(0)
      const few = dinnerWith(usual - 1)
      expect(dishOf(few.dinner!)).toBe("soup")
      expect(portionsOf(few.town!)).toBe(usual - 1 - soup)
      expect(dishOf(dinnerWith(0).dinner!)).toBe("soup")
    })

    it("has guests ring for small things again, from the first that somebody saw", () => {
      const first = until(before(begun(players)), isOn)
      expect(before(begun(players)).town!.luxuries).toBeUndefined()
      expect(first.town!.luxuries).toBe(true)
    })

    it("needs a kitchen, and food", () => {
      expect(isOn(pastIt(begun(players, 5, false)))).toBe(false)
      expect(isOn(pastIt(noFood(begun(players))))).toBe(false)
      expect(isOn(pastIt(begun(players)))).toBe(true)
    })

    it("is there late too, for food that somebody comes home with", () => {
      const late = after(atTime(noFood(begun(players)), DINNER.latest - 30), 1)
      expect(isOn(late)).toBe(false)
      const { stock } = late.town!
      const home = withTown(late, { stock: { ...stock, food: 1 } })
      expect(isOn(after(home, 3))).toBe(true)
      const night = atTime(home, DINNER.latest + 5)
      expect(isOn(after(night, 3))).toBe(false)
    })

    it("is the first only once, and only if somebody is there to see it", () => {
      const all = Object.fromEntries(
        players.map((id) => [id, { ...NO_INPUT, away: "briefly" as const }]),
      )
      const start = before(begun(players))
      const alone = after(atTime(start, DINNER.at + 5), 3, all)
      expect(isOn(alone)).toBe(false)
      const home = after(alone, 2)
      expect(home.dinner?.isFirst).toBe(true)
      const missed = after(atTime(start, DINNER.waits + 1), 3, all)
      expect(isOn(missed)).toBe(true)
      expect(missed.dinner?.isFirst).toBeUndefined()
      const second = until(before(atTime(home, 24 * 60 + 8 * 60)), isOn)
      expect(second.dinner?.isFirst).toBeUndefined()
      const again = until(before(atTime(missed, 24 * 60 + 8 * 60)), isOn)
      expect(again.dinner?.isFirst).toBe(true)
    })

    it("has the first wait for who rests to be up again", () => {
      const rests = withTown(atTime(begun(players), DINNER.at - 60), {
        rests: players,
      })
      const first = until(rests, isOn)
      expect(first.town!.rests).toEqual([])
      expect(first.dinner?.isFirst).toBe(true)
    })

    it("isn't brought to a guest whom an event has elsewhere", () => {
      const start = before(begun(players))
      const { teller, ...town } = start.town!
      const who = teller!
      const ill = lodgerIn(start)
      const at = { x: 0, y: 0 }
      const wentOut = {
        ...{ who, at },
        does: "isOut" as const,
        since: start.step,
      }
      const guests = start.guests.map((guest) =>
        guest.id === who ? { ...guest, plan: "out" as const } : guest,
      )
      const state = withIll({ ...start, guests, town }, ill)
      const events = { ...state.town!.events, wentOut }
      const out = withTown(state, { events })
      const later = after(until(out, isOn), 100)
      const fed = later.guests.filter(hasDined).map(({ id }) => id)
      expect(fed).toContain(ill)
      expect(fed).not.toContain(who)
    })

    it("is brought to who is ill, who stays in bed", () => {
      const start = before(begun(players))
      const who = lodgerIn(start)
      const first = until(withIll(start, who), isOn)
      const guestAt = (state: WholeState) =>
        state.guests.find(({ id }) => id === who)!
      const later = after(first, 100)
      expect(guestAt(later).place).toEqual(guestAt(first).place)
      expect(hasDined(guestAt(later))).toBe(true)
    })
  },
)

describe("what a day takes of the food, for each number of people", () => {
  const all = Array.from({ length: 12 }, (_, i) => i + 1)
  const day = (heads: number) => {
    const { proper, thin } = forBreakfast(heads, true)
    const { soup, usual, feast } = forDinner(heads)
    return {
      least: thin + soup,
      ...{ soup: proper + soup, usual: proper + usual, feast: proper + feast },
    }
  }

  it("is what it is without a kitchen, if dinner is the usual one", () => {
    for (const heads of all)
      expect(day(heads).usual).toBe(forBreakfast(heads, false).proper)
  })

  it("is less with soup, and more with a feast", () => {
    for (const heads of all.filter((each) => each > 1)) {
      const { least, soup, usual, feast } = day(heads)
      expect(soup).toBeLessThan(usual)
      expect(usual - soup).toBeGreaterThanOrEqual(Math.floor(usual / 4))
      expect(feast - usual).toBeGreaterThanOrEqual(Math.floor(usual / 2))
      expect(feast).toBeGreaterThan(usual)
      expect(least).toBeLessThanOrEqual(soup)
      expect(least).toBeGreaterThan(0)
    }
  })
})
