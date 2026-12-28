import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as config } from "@/src/game/sim/config"
import { comeIn, goOut } from "@/src/game/sim/leaving"
import { behindDesk, withShopOpen } from "@/src/game/sim/shopByDay"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { WING_TRIALS } from "@/src/game/sim/tryWing"
import type { WholeState } from "@/src/game/sim/state"
import { homeHudOf } from "@/src/game/ui/homeHud"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { dayOf, timeOf } from "@/src/sim/clock"
import { LYLE } from "@/src/sim/hiring"
import { moneyOf } from "@/src/sim/money"
import { askedOf, pageOf } from "@/src/sim/report"
import { innWorld as world } from "@/src/sim/rooms"
import { waresFor } from "@/src/sim/shop"
import { worldOf } from "@/src/sim/wings"
import { roomAt } from "@/src/sim/world"
import { createHud } from "@/src/ui/hud"
import { after, atTime, begun, pressing, until, withAt } from "./days"

/* The shop in a game with a town, which is open at any hour, at the desk. */

const RICH = 500
const counter = behindDesk(world, config)!
const today = (state: WholeState) => dayOf(timeOf(state, config), config)
/** Somebody behind the desk, with nobody there to talk to, and money. */
const there = (players: readonly string[], minute = 11 * 60) => {
  const state = atTime(withAt(begun(players), counter), minute)
  return {
    ...state,
    guests: state.guests.filter(({ place }) =>
      Object.hasOwn(world.guestRooms, roomAt(world, place)),
    ),
    earned: { inAll: RICH, day: today(state), onDay: 0 },
  }
}
const shopOf = (state: WholeState, id = "ann") =>
  pageOf(state.players.find((each) => each.id === id)!)
const opened = (players: readonly string[], minute?: number) =>
  after(there(players, minute), 1, { ann: pressing })
/** Once something can be picked there. */
const ready = (players: readonly string[]) =>
  after(opened(players), config.closeSteps + 1)
const says = (choice: string): Inputs => ({
  ann: { ...NO_INPUT, choice },
})

describe.each([{ players: ["ann"] }, { players: ["ann", "bob"] }])(
  "the shop by day for $players",
  ({ players }) => {
    it("opens at the desk at any hour, and says so before", () => {
      for (const hour of [9, 14, 21]) {
        const before = there(players, hour * 60)
        const prompt = homeHudOf(world, before, "ann")!.prompt
        expect(prompt).toEqual({ kind: "openShop" })
        const open = opened(players, hour * 60)
        expect(shopOf(open)).toBe("shop")
        expect(homeHudOf(world, open, "ann")!.prompt).toBeNull()
        // The slip would lie over it.
        expect(homeHudOf(world, before, "ann")!.isReading).toBe(false)
        expect(homeHudOf(world, open, "ann")!.isReading).toBe(true)
      }
      const sent = withShopOpen(begun(players), "ann", config)
      expect(shopOf(sent)).toBe("shop")
      expect(stateOf(JSON.parse(JSON.stringify(sent)), world)).not.toBeNull()
      const away = withAt(there(players), {
        ...counter,
        x: counter.x + 3 * config.unitsPerTile,
      })
      expect(shopOf(after(away, 1, { ann: pressing }))).toBeNull()
    })

    it("sells for the day that it is, and stays open", () => {
      const open = ready(players)
      const asked = askedOf(world, open, "ann", config)!
      expect(asked.choices[0]).toBe("closeShop")
      expect(asked.choices).toContain("runningShoes")
      const next = after(open, 1, says("runningShoes"))
      expect(next.players[0].owns).toContain("runningShoes")
      expect(moneyOf(next)).toBeLessThan(moneyOf(open))
      expect(shopOf(next)).toBe("shop")
      // Whoever is hired by day begins on the next.
      const hired = after(open, 1, says(LYLE))
      expect(hired.handyman?.hired).toEqual([today(open) + 1])
    })

    it("closes with its key, and for who walks off, but not for who turns a page", () => {
      const open = ready(players)
      expect(shopOf(after(open, 1, says("closeShop")))).toBeNull()
      const turns = { ann: { ...NO_INPUT, moveX: 1, moveY: -1 } as const }
      expect(shopOf(after(open, 3, turns))).toBe("shop")
      const walks = { ann: { ...NO_INPUT, moveX: -1, moveY: -1 } as const }
      const left = after(open, 3, walks)
      expect(shopOf(left)).toBeNull()
      expect(left.players[0].place).not.toEqual(open.players[0].place)
    })

    it("closes for who is gone, and as they fall asleep", () => {
      const open = ready(players)
      const gone = { ann: { ...NO_INPUT, away: "briefly" as const } }
      expect(shopOf(after(open, 1, gone))).toBeNull()
      const late = after(atTime(open, 24 * 60 - 1), 1)
      expect(shopOf(late)).toBe("shop")
      const asleep = until(late, ({ players: [ann] }) => ann.page === undefined)
      const slept = until(
        asleep,
        ({ players: [ann] }) => ann.inBed !== undefined,
      )
      expect(slept.players[0].inBed).toBeDefined()
    })

    it("lets time go on", () => {
      const open = ready(players)
      expect(after(open, 100).step).toBe(open.step + 100)
    })

    it("shows no word of the evening, nor of what others are at", () => {
      const state = ready(players)
      const frame = { previous: state, current: state, alpha: 0 }
      const pictures = {
        latest: () => ({ frame }),
        watch: () => () => {},
      } as unknown as Parameters<typeof createHud>[1]
      const hud = createHud(world, pictures, "ann")()!
      expect(hud.shop).toMatchObject({ close: "closeShop", owes: 0 })
      expect(hud.report).toBeNull()
      expect(hud.others).toBeNull()
    })
  },
)

it("has who is hired there paid as somebody goes to bed, and Sally for nothing", () => {
  const start = there(["ann"], 22 * 60)
  const day = today(start)
  const paid = (state: WholeState) => {
    const bed = { ...state.players[0], inBed: day, reads: 0 }
    const next = after({ ...state, players: [bed] }, 1)
    expect(after(next, 5).spent.wages).toBe(next.spent.wages)
    return next.spent.wages - state.spent.wages
  }
  expect(paid(start)).toBe(0)
  const { handyman: hired } = after(ready(["ann"]), 1, says(LYLE))
  const handyman = { ...hired!, hired: [day] }
  expect(paid({ ...start, handyman })).toBe(config.handyman.perDay)
})

it("has them paid as well as all come home only at night, or fall", () => {
  const start = there(["ann"], 11 * 60)
  const { handyman: hired } = after(ready(["ann"]), 1, says(LYLE))
  const handyman = { ...hired!, hired: [today(start)] }
  const wagesAt = (minute: number, how: "home" | "down") => {
    const at = atTime({ ...start, handyman }, minute)
    const out = goOut(at, at.town!)
    const home = comeIn(world, out, ["ann"], how, config)
    return home.spent.wages - start.spent.wages
  }
  expect(wagesAt(24 * 60 + 60, "home")).toBe(config.handyman.perDay)
  expect(wagesAt(23 * 60, "down")).toBe(config.handyman.perDay)
  // The day isn't over yet.
  expect(wagesAt(20 * 60, "home")).toBe(0)
  expect(wagesAt(12 * 60, "down")).toBe(0)
})

it("has neither a wing nor a floor in it, also where nothing is left to build", () => {
  const options = { seed: 5, players: ["ann"] }
  const wing = WING_TRIALS["town-wing-open"](world, options)
  const event = eventInTown(world, { ...options, event: "hose" })
  for (const state of [begun(), wing, event]) {
    const inn = worldOf(world, state)
    const evening = { ...state.players[0], inBed: 9 }
    const kinds = waresFor(inn, state, evening, config).map(({ kind }) => kind)
    expect(kinds.length).toBeGreaterThan(0)
    expect(kinds).not.toContain("wing")
  }
})
