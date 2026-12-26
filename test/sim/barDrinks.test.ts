import { describe, expect, it } from "vitest"
import { barStationsIn, type Station } from "@/src/sim/barStations"
import { cleanGlasses } from "@/src/sim/barWork"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { moneyOf } from "@/src/sim/money"
import { isSpill } from "@/src/sim/mud"
import { innWorld as world } from "@/src/sim/rooms"
import type { Seat } from "@/src/sim/seats"
import type { Bar, Drink, GameState } from "@/src/sim/state"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { AT_DOOR, BAR, BEHIND, evening, QUIET, waiting } from "./barNight"
import { frozenTick } from "./frozen"
import { DAY } from "./saturday"

/*
 * What a player does in the bar: makes drinks, hands them over for money, and sees to the
 * glasses.
 */

const { bar: numbers } = CONFIG
const { drinks, tap } = numbers
const PRESS: PlayerInput = {
  ...NO_INPUT,
  ...{ interactPressed: true, interactHeld: true },
}
const HOLD: PlayerInput = { ...NO_INPUT, interactHeld: true }

/** Behind the counter, right at one of the things there. */
const at = (station: Station): Place => {
  const area = barStationsIn(world).find(({ id }) => id === station)!
  return { x: middleOf(area).x, y: BEHIND.y }
}
const step = (state: GameState, input: PlayerInput = NO_INPUT) =>
  frozenTick(world, state, { ann: input }, QUIET)
/** After holding interact for so many steps, and letting go. */
const held = (state: GameState, steps: number) => {
  let next = step(state, PRESS)
  for (let i = 1; i < steps; i += 1) next = step(next, HOLD)
  return step(next)
}
const tapped = (state: GameState) =>
  step(step(state, { ...NO_INPUT, interactPressed: true }))
const alone = (place: Place, bar: Partial<Bar> = {}): GameState => {
  const state = evening({ rooms: [], players: { ann: place } })
  return { ...state, bar: { ...state.bar!, ...bar } }
}
const inHand = ({ bar }: GameState) =>
  Object.values(bar!.glasses ?? {}).filter(({ at }) => at.kind === "carried")
const canDo = (state: GameState) =>
  interactionsOf(world, state, state.players[0], QUIET)
const carrying = (drink?: Drink, more: object = {}, id = "glass-1") => ({
  [id]: {
    ...(drink && { drink }),
    ...more,
    at: { kind: "carried", by: "ann" } as const,
  },
})

describe("making a drink", () => {
  it.each(["whiskey", "cocktail"] as const)(
    "is done after a while of holding on: %s",
    (drink) => {
      const start = alone(at(drink))
      expect(canDo(start).hold?.type).toBe(drink)
      expect(inHand(held(start, drinks[drink].workSteps - 1))).toEqual([])
      const made = held(start, drinks[drink].workSteps)
      expect(inHand(made)).toMatchObject([{ drink }])
      expect(cleanGlasses(made.bar!, CONFIG)).toBe(numbers.glasses - 1)
      expect(stateOf(made, world)).toBe(made)
    },
  )

  it("makes one for each press, and no more than two hands hold", () => {
    const start = alone(at("whiskey"))
    const { workSteps } = drinks.whiskey
    const one = held(start, 3 * workSteps)
    expect(inHand(one)).toHaveLength(1)
    const two = held(one, workSteps)
    expect(inHand(two)).toHaveLength(numbers.hands)
    expect(canDo(two).hold).toBeNull()
  })

  it("takes a clean glass", () => {
    const used = Object.fromEntries(
      Array.from({ length: numbers.glasses }, (_, i) => [
        `glass-${i + 1}`,
        { at: { kind: "sink" } as const },
      ]),
    )
    expect(canDo(alone(at("whiskey"), { glasses: used })).hold).toBeNull()
  })

  it("is for who has nothing else in hand", () => {
    const start = alone(at("whiskey"))
    const cups = { "cup-1": { kind: "carried", by: "ann" } } as const
    const busy = { ...start, cups }
    expect(canDo(busy).hold?.type).not.toBe("whiskey")
  })
})

describe("a beer", () => {
  const start = alone(at("beer"))
  const spills = ({ mud }: GameState) => mud.filter(isSpill).length

  it("is full if the tap is let go in time", () => {
    for (const steps of [drinks.beer.workSteps, tap.over - 1]) {
      const poured = held(start, steps)
      expect(inHand(poured)).toEqual([
        { drink: "beer", at: { kind: "carried", by: "ann" } },
      ])
      expect(spills(poured)).toBe(0)
    }
  })

  it("is half a glass if it is let go too soon, and none at once", () => {
    expect(inHand(held(start, drinks.beer.workSteps - 1))).toMatchObject([
      { drink: "beer", half: true },
    ])
    const none = held(start, tap.least - 1)
    expect(inHand(none)).toEqual([])
    expect(cleanGlasses(none.bar!, CONFIG)).toBe(numbers.glasses)
  })

  it("runs over if it is let go too late, which is mopped before anything else", () => {
    for (const steps of [tap.over, tap.stops + 20]) {
      const poured = held(start, steps)
      expect(inHand(poured)).toEqual([
        { drink: "beer", at: { kind: "carried", by: "ann" } },
      ])
      expect(spills(poured)).toBe(1)
      const { hold } = canDo(poured)
      expect(hold?.type).toBe("puddle")
      const mopped = held(poured, CONFIG.mudWorkSteps)
      expect(spills(mopped)).toBe(0)
      expect(stateOf(poured, world)).toBe(poured)
    }
  })
})

describe("handing a drink over", () => {
  const { stools, chairs } = {
    stools: world.barSeats!.filter(({ kind }) => kind === "stool"),
    chairs: world.barSeats!.filter(({ kind }) => kind === "barchair"),
  }
  const overCounter = ({ down }: Seat): Place => ({ x: down.x, y: BEHIND.y })
  /** Somebody at a seat who waits, and ann with this in hand. */
  const served = ({
    seat = stools[1],
    place = overCounter(seat),
    waited = 0,
    drink = "whiskey" as Drink,
    glass = {},
    visit = {},
  } = {}) => {
    const start = evening({ players: { ann: place }, minutes: 19 * 60 })
    const since = start.step - Math.ceil((waited * CONFIG.stepsPerDay) / DAY)
    const waits = waiting(start, 0, { wants: "whiskey", since, ...visit }, seat)
    const before: GameState = {
      ...waits,
      bar: { ...waits.bar!, next: 23 * 60, glasses: carrying(drink, glass) },
    }
    return { before, after: tapped(before) }
  }
  const paid = ({ before, after }: ReturnType<typeof served>) =>
    moneyOf(after) - moneyOf(before)

  it("works over the counter, and beside a table", () => {
    for (const seat of [...stools, ...chairs]) {
      const place = seat.kind === "stool" ? overCounter(seat) : seat.beside
      const { after } = served({ seat, place })
      const { bar } = after.guests[0]
      expect(bar).toMatchObject({ had: 1 })
      expect(bar?.wants).toBeUndefined()
      expect(after.bar!.glasses!["glass-1"].at).toEqual({
        ...{ kind: "seat", seat: seat.id },
      })
      expect(stateOf(after, world)).toBe(after)
    }
  })

  it("is paid at once, with a tip for who is quick", () => {
    const { price } = drinks.whiskey
    const [quick, fair] = numbers.tips
    const slow = paid(served({ waited: fair.within + 5 }))
    expect(slow).toBe(price)
    const soon = paid(served({ waited: fair.within - 5 }))
    expect(soon).toBeGreaterThan(slow)
    expect(paid(served({ waited: quick.within - 5 }))).toBeGreaterThan(soon)
  })

  it("brings half as much for half a glass, and no tip", () => {
    const visit = { wants: "beer" as const }
    const half = served({ drink: "beer", glass: { half: true }, visit })
    expect(paid(half)).toBe(drinks.beer.price / 2)
  })

  it("brings a better tip from who has had some", () => {
    const visit = { had: numbers.loud.from - 1 }
    expect(paid(served({ visit }))).toBeGreaterThan(paid(served()))
  })

  it("has them say what they think of it", () => {
    const line = (made: ReturnType<typeof served>) =>
      made.after.guests[0].says?.line
    expect(line(served())).toBe("barCheers")
    const loud = served({ visit: { had: numbers.loud.from - 1 } })
    expect(line(loud)).toBe("barLoud")
    const drunk = served({ visit: { had: numbers.drunkFrom - 1 } })
    expect(line(drunk)).toBe("barDrunk")
    const visit = { wants: "beer" as const }
    const half = served({ drink: "beer", glass: { half: true }, visit })
    expect(line(half)).toBe("barHalf")
  })

  it("is for who has ordered that, and nobody else", () => {
    const { before, after } = served({ drink: "cocktail" })
    expect(canDo(before).tap?.kind).not.toBe("serveDrink")
    expect(after.guests[0].bar?.had).toBeUndefined()
    expect(moneyOf(after)).toBe(moneyOf(before))
  })

  it("has them drink, and leaves the empty glass at their seat", () => {
    let { after: state } = served()
    const { until } = state.guests[0].bar!
    expect(until).toBeDefined()
    while (state.guests[0].bar?.until !== undefined) state = step(state)
    state = step(state)
    const glass = state.bar!.glasses!["glass-1"]
    expect(glass.at.kind).toBe("seat")
    expect(glass.drink).toBeUndefined()
    const { ann } = { ann: canDo(state).tap }
    expect(ann).toEqual({ kind: "clearGlass", glass: "glass-1" })
    expect(inHand(tapped(state))).toHaveLength(1)
  })
})

describe("the glasses", () => {
  const dirty = (count: number) =>
    Object.fromEntries(
      Array.from({ length: count }, (_, i) => [
        `glass-${i + 1}`,
        { at: { kind: "sink" } as const },
      ]),
    )

  it("go in the sink with a tap, whatever is in them", () => {
    const start = alone(at("glasses"), { glasses: carrying("beer") })
    expect(canDo(start).tap).toEqual({ kind: "toBarSink" })
    const put = tapped(start)
    expect(put.bar!.glasses).toEqual(dirty(1))
  })

  it("are washed there one after another by holding on", () => {
    const start = alone(at("glasses"), { glasses: dirty(3) })
    expect(canDo(start).hold?.type).toBe("glasses")
    const washed = held(start, 2 * numbers.washSteps)
    expect(cleanGlasses(washed.bar!, CONFIG)).toBe(numbers.glasses - 1)
    const all = held(start, 4 * numbers.washSteps)
    expect(cleanGlasses(all.bar!, CONFIG)).toBe(numbers.glasses)
    expect(canDo(all).hold).toBeNull()
  })

  it("are washed out of the hand as well", () => {
    const start = alone(at("glasses"), { glasses: carrying() })
    const washed = held(start, CONFIG.tapSteps + numbers.washSteps)
    expect(cleanGlasses(washed.bar!, CONFIG)).toBe(numbers.glasses)
  })

  it("stay in the bar, whoever leaves it", () => {
    const start = alone(AT_DOOR, { glasses: carrying("whiskey") })
    expect(roomAt(world, AT_DOOR)).toBe(BAR)
    const kept = step(start)
    expect(inHand(kept)).toHaveLength(1)
    const gone = {
      ...start,
      players: [{ ...start.players[0], place: world.desk }],
    }
    expect(step(gone).bar!.glasses).toEqual(dirty(1))
    const left = frozenTick(
      ...([world, start] as const),
      { ann: { ...NO_INPUT, away: "forGood" } },
      QUIET,
    )
    expect(step(left).bar!.glasses).toEqual(dirty(1))
  })
})
