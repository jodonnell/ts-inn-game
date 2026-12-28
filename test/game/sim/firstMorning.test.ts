import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { firstMorning } from "@/src/game/sim/firstMorning"
import { TANK } from "@/src/game/sim/generator"
import { hasNoFood, isDry } from "@/src/game/sim/supplies"
import { homeHudOf } from "@/src/game/ui/homeHud"
import { createGame } from "@/src/sim/createGame"
import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import { isKitchenOpen } from "@/src/sim/kitchen"
import { isPowerOut } from "@/src/sim/power"
import { projectsAtFirst } from "@/src/sim/projects"
import { innWorld } from "@/src/sim/rooms"
import { spellsOn } from "@/src/shared/sim/weather"
import { isOut } from "@/src/game/sim/people"
import { after, withAt } from "./days"

/* The first morning, which the opening leads to, and whoever skips it begins in. */

describe.each([[["ann"]], [["ann", "bob"]]])(
  "the first morning of %j",
  (all) => {
    const morning = firstMorning(innWorld, { seed: 5, players: all })
    const today = dayOf(timeOf(morning, TOWN_CONFIG), TOWN_CONFIG)

    it("is a whole game, as everybody gets up", () => {
      expect(stateOf(morning, innWorld)).not.toBeNull()
      expect(minutesIntoDay(timeOf(morning, TOWN_CONFIG), TOWN_CONFIG)).toBe(
        TOWN_CONFIG.bedtime.wakeAt,
      )
      expect(morning.players.map(({ id }) => id)).toEqual(all)
      expect(morning.players.every(({ inBed }) => inBed === undefined)).toBe(
        true,
      )
    })

    it("has the same rooms as any new game", () => {
      const { closedRooms } = createGame(innWorld, { seed: 5, players: all })
      expect(morning.closedRooms).toEqual(closedRooms)
    })

    it("has the kitchen and the rooms that are boarded up still to be built", () => {
      expect(Object.keys(morning.projects ?? {})).toEqual(
        projectsAtFirst(innWorld),
      )
      expect(isKitchenOpen(morning, TOWN_CONFIG)).toBe(false)
    })

    it("has one guest, who has a room and its key, and checks out that day", () => {
      expect(morning.guests).toHaveLength(1)
      const [{ id, room, checksOut }] = morning.guests
      expect(checksOut).toBe(today)
      expect(morning.keys[room!]).toEqual({ kind: "guest", id })
      const others = Object.entries(morning.keys).filter(
        ([key]) => key !== room,
      )
      expect(others.every(([, holder]) => holder === "rack")).toBe(true)
    })

    it("has two days of food and of water, and that day is seen to", () => {
      const later = after(morning, 100)
      expect(later.town!.stock).toMatchObject({ food: 2, water: 2 })
      expect(isDry(later, TOWN_CONFIG)).toBe(false)
      expect(hasNoFood(later, TOWN_CONFIG)).toBe(false)
    })

    it("has light, by what was in the small can", () => {
      expect(isPowerOut(morning)).toBe(false)
      expect(morning.town!.tank).toBe(TANK.small)
    })

    it("is dry on that day and the night before, and then has weather of its own", () => {
      const { weather } = morning
      expect(spellsOn(weather!, today - 1)).toEqual([])
      expect(spellsOn(weather!, today)).toEqual([])
      const later = Array.from({ length: 30 }, (_, i) => today + 1 + i)
      expect(later.some((day) => spellsOn(weather!, day).length > 0)).toBe(true)
    })

    it("lets each go out alone, with the other still at the inn", () => {
      for (const id of all) {
        const out = after(withAt(morning, innWorld.wayOut!, id), 2)
        expect(all.filter((each) => isOut(out, each))).toEqual([id])
        expect(out.town!.night!.first).toBeUndefined()
      }
    })

    it("goes on as any other day, with nobody hurt", () => {
      const later = after(morning, 400)
      expect(stateOf(later, innWorld)).not.toBeNull()
      expect(homeHudOf(innWorld, later, "ann")!.slip).toEqual([])
    })
  },
)
