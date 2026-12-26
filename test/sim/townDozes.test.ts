import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { TOWN_LINES } from "@/src/sim/townspeople"
import {
  emptyEvening,
  last,
  minuteOf,
  playUntil,
  townIn,
  townRules,
  waitingFromTown,
} from "./townNight"

/* Now and then somebody who is drunk falls asleep in their seat, and has to be sent home. */

const { drunkFrom, closes, opens } = CONFIG.bar
const always = townRules({
  dozes: 100,
  come: { ...CONFIG.bar.town.come, most: 0 },
})
const [seat] = world.barSeats!
const start = emptyEvening({
  minutes: opens + 60,
  players: {
    ann: { x: seat.down.x, y: world.rooms[world.bar!].markers.behind.y },
  },
})
const had = (count: number, rules = always) =>
  tick(
    world,
    waitingFromTown({ bar: { day: 1, most: count, had: count } }, start),
    {},
    rules,
  )
const who = (state: GameState) => townIn(state)[0]

describe("somebody from the town who has had too much", () => {
  const dozes = had(drunkFrom)

  it("may fall asleep where they sit, which nobody does who is sober", () => {
    expect(who(dozes)).toMatchObject({ does: "sits", bar: { asleep: true } })
    expect(who(dozes).says?.line).toBe(TOWN_LINES.snores)
    expect(stateOf(dozes, world)).toBe(dozes)
    expect(who(had(1)).does).toBe("rises")
    expect(who(had(drunkFrom, townRules({ dozes: 0 }))).does).toBe("rises")
  })

  it("is woken and sent home with a tap", () => {
    const tap = interactionsOf(world, dozes, dozes.players[0], always).tap
    expect(tap).toEqual({ kind: "sendHome", guest: who(dozes).id })
    const input = { ann: { ...NO_INPUT, interactPressed: true } }
    const told = tick(world, tick(world, dozes, input, always), {}, always)
    expect(told.players[0].said?.choice).toBe("timeToGoHome")
    expect(who(told).says?.line).toBe(TOWN_LINES.woken)
    expect(who(told).does).toBe("rises")
    expect(who(told).bar.asleep).toBeUndefined()
    expect(stateOf(told, world)).toBe(told)
  })

  it("sleeps on until it is time to go, and is out by the time the bar closes", () => {
    const night = playUntil(
      dozes,
      (state) => townIn(state).length === 0,
      always,
    )
    const awake = night.find((state) => who(state)?.does === "rises")!
    expect(minuteOf(awake)).toBeGreaterThanOrEqual(
      closes - CONFIG.bar.town.homeBefore,
    )
    expect(minuteOf(last(night))).toBeLessThanOrEqual(closes)
    const { town } = last(night).bar!
    expect(town!.pleased).toBe(1)
  })
})
