import { describe, expect, it } from "vitest"
import { paidFor } from "@/src/sim/barWork"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { moneyOf } from "@/src/sim/money"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Glass } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { emptyEvening, townIn, townRules, waitingFromTown } from "./townNight"

/* People from the town are served, pay and are told to stop as guests of the inn are. */

const rules = townRules({})
const [seat] = world.barSeats!
/** Across the counter from who waits. */
const start = emptyEvening({
  minutes: CONFIG.bar.opens + 60,
  players: {
    ann: { x: seat.down.x, y: world.rooms[world.bar!].markers.behind.y },
  },
})
const withGlass = (state: GameState, glass: Glass): GameState => ({
  ...state,
  bar: { ...state.bar!, glasses: { "glass-1": glass } },
})
const inHand = { at: { kind: "carried", by: "ann" } } as const
const step = (state: GameState, taps = false) =>
  tick(world, state, { ann: { ...NO_INPUT, interactPressed: taps } }, rules)
const tapOf = (state: GameState) =>
  interactionsOf(world, state, state.players[0], rules).tap
const whoIn = (state: GameState) => townIn(state)[0]

describe("somebody from the town who waits for a drink", () => {
  const waits = withGlass(waitingFromTown({}, start), {
    ...{ drink: "whiskey", ...inHand },
  })
  const served = step(step(waits, true))

  it("is served, and pays at once, with a tip", () => {
    expect(tapOf(waits)).toMatchObject({
      ...{ kind: "serveDrink", guest: whoIn(waits).id },
    })
    expect(whoIn(served).bar).toMatchObject({ had: 1 })
    expect(whoIn(served).bar.wants).toBeUndefined()
    expect(whoIn(served).says?.line).toBe("barCheers")
    expect(moneyOf(served) - moneyOf(waits)).toBe(
      paidFor({ drink: "whiskey" }, 0, 1, CONFIG),
    )
    expect(stateOf(served, world)).toBe(served)
  })

  it("has the glass before them until they have drunk up", () => {
    const at = { kind: "seat", seat: seat.id }
    expect(served.bar!.glasses).toEqual({ "glass-1": { drink: "whiskey", at } })
    const { until } = whoIn(served).bar
    expect(until).toBeDefined()
    const { town } = served.bar!
    const people = [
      { ...whoIn(served), bar: { ...whoIn(served).bar, until: 0 } },
    ]
    const over = step(
      step({ ...served, bar: { ...served.bar!, town: { ...town!, people } } }),
    )
    expect(over.bar!.glasses).toEqual({ "glass-1": { at } })
  })

  it("is told that it was the last one, and grumbles, and then goes", () => {
    const had = waitingFromTown({ bar: { ...whoIn(waits).bar, had: 1 } }, start)
    expect(tapOf(had)).toMatchObject({ kind: "lastOne" })
    const told = step(had, true)
    expect(told.players[0].said?.choice).toBe("lastOne")
    const after = step(told)
    expect(whoIn(after)).toMatchObject({
      ...{ does: "rises", says: { line: "barCutOff" } },
    })
    expect(stateOf(after, world)).toBe(after)
  })
})
