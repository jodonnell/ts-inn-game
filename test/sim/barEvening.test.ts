import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT } from "@/src/shared/sim/input"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import {
  AT_DOOR,
  BAR,
  BEHIND,
  closes,
  evening,
  opens,
  QUIET,
  ROOMS,
  waiting,
} from "./barNight"
import { frozenTick } from "./frozen"
import { DAY, HOUR, minutesOf } from "./saturday"
import { roomAt } from "@/src/sim/world"

/*
 * Who comes down to the bar in the evening, and goes up again. What is made there is in
 * barDrinks.test.ts.
 */

const seats = world.barSeats!
const inBar = ({ guests }: GameState) =>
  guests.filter(({ place }) => roomAt(world, place) === BAR)
const atSeats = ({ guests }: GameState) =>
  guests.filter(
    ({ plan, seat }) => plan === "sit" && seats.some(({ id }) => id === seat),
  )
const comeDown = ({ guests }: GameState) =>
  guests.filter(({ seat }) => seats.some(({ id }) => id === seat))

/** Every so many states from one until so many minutes of the clock. */
const play = (start: GameState, until: number, config = QUIET) => {
  const states = [start]
  let state = start
  for (let i = 1; minutesOf(state) < until; i += 1) {
    state = tick(world, state, {}, config)
    if (i % 25 === 0) states.push(state)
  }
  return states
}

describe("guests who come down to the bar", () => {
  // Until the first ones have come, and waited in vain
  const states = play(evening(), opens + 2 * HOUR + CONFIG.bar.patience.tended)

  it("sit down on seats of their own, one after another, and order", () => {
    const most = states.reduce((a, b) =>
      atSeats(b).length > atSeats(a).length ? b : a,
    )
    expect(atSeats(most).length).toBeGreaterThan(1)
    const taken = comeDown(most).map(({ seat }) => seat)
    expect(new Set(taken).size).toBe(taken.length)
    const [guest] = atSeats(most)
    expect(["whiskey", "beer", "cocktail"]).toContain(guest.bar!.wants)
    const firstOf = (count: number) =>
      states.findIndex((state) => comeDown(state).length >= count)
    expect(firstOf(1)).toBeGreaterThan(0)
    expect(firstOf(2)).toBeGreaterThan(firstOf(1))
  })

  it("are as a save may have them, all the way", () => {
    for (const state of states) expect(stateOf(state, world)).toBe(state)
  })

  it("go back up to their rooms if nobody brings them anything, and mind nothing", () => {
    // Who is bitten by the goose there has a reason of their own to go.
    const isSpared = ({ id }: { id: string }) =>
      !states.at(-1)!.guests.find((guest) => guest.id === id)!.gooseBit
    const first = states.flatMap(atSeats).find(isSpared)!
    const later = states.at(-1)!.guests.find(({ id }) => id === first.id)!
    const { patience } = CONFIG.bar
    const { since } = states
      .flatMap(atSeats)
      .find(({ id, bar }) => id === first.id && bar?.since !== undefined)!.bar!
    const left = states.find(({ guests }) =>
      guests.some(({ id, plan }) => id === first.id && plan === "goUp"),
    )!
    const waited = ((left.step - since!) * DAY) / CONFIG.stepsPerDay
    expect(waited).toBeGreaterThanOrEqual(patience.tended)
    expect(later.unanswered).toBe(first.unanswered)
  })
})

describe("who comes to the bar", () => {
  const comes = (start: GameState, hours = 2) =>
    play(start, minutesOf(start) + hours * HOUR).some(
      (state) => comeDown(state).length > 0,
    )

  it("is nobody before it opens, once it is closed, or if it isn't bought", () => {
    const early = evening({ minutes: opens - 2 * HOUR })
    expect(play(early, opens - 1).some((state) => comeDown(state).length)).toBe(
      false,
    )
    expect(comes(evening({ minutes: closes }), 1)).toBe(false)
    const { bar: _, ...without } = evening()
    void _
    const unbought = {
      ...without,
      innOwns: without.innOwns.filter((id) => id !== "bar"),
      players: [{ id: "ann", place: world.playerStarts[0] }],
    }
    expect(comes(unbought)).toBe(false)
    expect(comes(evening({ opensOn: 1, players: { ann: world.desk } }))).toBe(
      false,
    )
  })

  it("is nobody who would only get there as it closes", () => {
    const late = evening({ minutes: closes - CONFIG.bar.lastComes })
    expect(comes(late, 1)).toBe(false)
    const inTime = evening({ minutes: closes - CONFIG.bar.lastComes - HOUR })
    const states = play(inTime, closes)
    expect(states.some((state) => atSeats(state).length > 0)).toBe(true)
    const before = states.filter((state) => minutesOf(state) < closes - 1)
    const [on] = before.flatMap(comeDown).slice(-1)
    expect(["sit", "goUp"]).toContain(on.plan)
  })

  it("is nobody who works tomorrow, sleeps, or has a hangover", () => {
    // The first day is a Friday, so that they are up early only from Monday on.
    const onSunday = 2
    const minutes = onSunday * DAY + opens
    const who = (change: Parameters<typeof evening>[0]) =>
      evening({ minutes, ...change })
    const days = { decided: onSunday, checksOut: onSunday + 5 }
    expect(comes(who({ change: days }))).toBe(true)
    expect(comes(who({ change: { ...days, purpose: "work" } }))).toBe(false)
    const { tired } = evening().guests[0]
    const asleep = {
      ...({ abed: true, doing: "sleeping" } as const),
      tired: { ...tired, level: 50_000, at: minutes, isFalling: true },
    }
    expect(comes(who({ change: { ...days, ...asleep } }), 0.5)).toBe(false)
  })

  it("is also who came only today, and has made no plans", () => {
    const start = evening()
    const guests = start.guests.map(({ decided: _, ...guest }) => {
      void _
      return guest
    })
    expect(comes({ ...start, guests })).toBe(true)
  })

  it("is who waits for a towel only if somebody is there for them", () => {
    const wants = { what: "towel", since: opens } as const
    const withWish = (place: typeof BEHIND) =>
      evening({
        ...{ rooms: ROOMS.slice(0, 1), players: { ann: place } },
        change: { wants },
      })
    expect(comes(withWish(BEHIND))).toBe(true)
    expect(comes(withWish(world.desk))).toBe(false)
  })

  it("is nobody who still waits for the supper they have ordered", () => {
    const start = evening({ rooms: ROOMS.slice(0, 1) })
    const today = Math.floor(opens / DAY)
    const by = today * DAY + CONFIG.supper.last
    const supper: GameState = {
      ...start,
      ...{ innOwns: [...start.innOwns, "kitchen"] },
      kitchen: { opensOn: 0, menu: { soup: 0 } },
      guests: start.guests.map((guest) => ({
        ...guest,
        breakfast: { what: ["soup"], by },
      })),
    }
    expect(stateOf(supper, world)).toBe(supper)
    expect(comes(start)).toBe(true)
    expect(comes(supper)).toBe(false)
  })

  it("is nobody while all players sleep", () => {
    const start = evening({ minutes: opens + 3 * HOUR })
    const asleep = {
      ...start,
      players: start.players.map((player) => ({ ...player, inBed: 0 })),
    }
    const next = Array.from({ length: 20 }).reduce<GameState>(
      (state) => tick(world, state, {}, QUIET),
      asleep,
    )
    expect(comeDown(next)).toEqual([])
  })

  it("is more people if somebody tends it", () => {
    const count = (place: typeof BEHIND) =>
      new Set(
        play(evening({ players: { ann: place } }), opens + HOUR).flatMap(
          (state) => comeDown(state).map(({ id }) => id),
        ),
      ).size
    expect(count(AT_DOOR)).toBeGreaterThan(count(world.desk))
  })
})

describe("who sits in the bar", () => {
  const goesUp = (start: GameState, steps: number) => {
    let state = start
    for (let i = 0; i < steps; i += 1)
      state = frozenTick(world, state, {}, QUIET)
    return state.guests[0].plan === "goUp"
  }

  it("goes up as it closes, and as players are all asleep", () => {
    const sits = (minutes: number) => waiting(evening({ minutes }))
    expect(goesUp(sits(closes - 5), 2)).toBe(false)
    expect(goesUp(sits(closes), 2)).toBe(true)
    const late = sits(opens + 4 * HOUR)
    const players = late.players.map((player) => ({ ...player, inBed: 0 }))
    expect(goesUp({ ...late, players }, 2)).toBe(true)
  })

  it("waits less long for a bar with nobody there", () => {
    const { tended, untended } = CONFIG.bar.patience
    const waited = (minutes: number, place: typeof BEHIND) => {
      const start = evening({ players: { ann: place }, minutes: opens + HOUR })
      const since = start.step - Math.ceil((minutes * CONFIG.stepsPerDay) / DAY)
      return goesUp(waiting(start, 0, { since }), 2)
    }
    expect(waited(untended + 1, world.desk)).toBe(true)
    expect(waited(untended + 1, BEHIND)).toBe(false)
    expect(waited(tended + 1, BEHIND)).toBe(true)
  })

  it("is back in their room before it is time for bed", () => {
    const states = play(evening(), closes + HOUR)
    expect(inBar(states.at(-1)!)).toEqual([])
    for (const { plan, bar } of states.at(-1)!.guests) {
      expect(plan).toBe("stay")
      expect(bar?.wants).toBeUndefined()
    }
  })
})

describe("what drink does", () => {
  const { drunkFrom, most } = CONFIG.bar
  /** Somebody who has just drunk up, and may have had enough. */
  const had = (count: number, more: object = {}, minutes = opens + 5 * HOUR) =>
    waiting(evening({ minutes }), 0, {
      ...{ wants: undefined, since: undefined },
      ...{ had: count, most: count, ...more },
    })
  const until = (
    start: GameState,
    isSo: (state: GameState) => boolean,
    mostSteps = 4000,
  ) => {
    let state = start
    for (let i = 0; !isSo(state); i += 1) {
      if (i > mostSteps) throw new Error("It never came to that")
      state = tick(world, state, {}, QUIET)
    }
    return state
  }
  const first = ({ guests }: GameState) => guests[0]
  const clean = (state: GameState): GameState => ({
    ...state,
    guests: state.guests.map(({ bar, ...guest }) => ({
      ...guest,
      ...(bar && { bar: JSON.parse(JSON.stringify(bar)) as typeof bar }),
    })),
  })

  it("has who had many sing on their way up, and be hung over in the morning", () => {
    const start = clean(had(drunkFrom))
    const sings = until(start, (state) => first(state).tipsy !== undefined)
    expect(first(sings).plan).toBe("goUp")
    expect(stateOf(sings, world)).toBe(sings)
    const sung = until(sings, (state) => first(state).says?.line === "singsOn")
    expect(stateOf(sung, world)).toBe(sung)
    const home = until(sung, (state) => first(state).plan === "stay")
    expect(first(home).tipsy).toBeUndefined()
    const next = until(home, (state) => first(state).hungover === true, 9000)
    expect(minutesOf(next)).toBeGreaterThanOrEqual(DAY)
    expect(first(next).bar).toBeUndefined()
    expect(stateOf(next, world)).toBe(next)
  })

  it("does nothing to who had few", () => {
    const start = clean(had(drunkFrom - 1))
    const home = until(start, (state) => first(state).plan === "stay")
    expect(first(home).tipsy).toBeUndefined()
    const next = until(home, (state) => !first(state).bar, 9000)
    expect(minutesOf(next)).toBeGreaterThanOrEqual(DAY)
    expect(first(next).hungover).toBeUndefined()
  })

  describe("until somebody says that it was the last one", () => {
    const beside = (state: GameState): GameState => ({
      ...state,
      players: [
        {
          ...state.players[0],
          place: { x: first(state).place.x, y: BEHIND.y },
        },
      ],
    })
    const tap = (state: GameState) =>
      frozenTick(
        ...([world, state] as const),
        { ann: { ...NO_INPUT, interactPressed: true } },
        QUIET,
      )
    const wantsMore = beside(
      waiting(evening({ minutes: opens + HOUR }), 0, { had: 1, most: most.to }),
    )
    const tapOf = (state: GameState) =>
      interactionsOf(world, state, state.players[0], QUIET).tap

    it("has them grumble, and go up", () => {
      expect(tapOf(wantsMore)).toEqual({
        ...{ kind: "lastOne", guest: first(wantsMore).id },
      })
      const told = tap(wantsMore)
      expect(told.players[0].said?.choice).toBe("lastOne")
      expect(first(told).says?.line).toBe("barCutOff")
      expect(first(told).bar?.wants).toBeUndefined()
      expect(stateOf(told, world)).toBe(told)
      const goes = until(told, (state) => first(state).plan === "goUp", 5)
      expect(first(goes).unanswered).toBe(first(wantsMore).unanswered)
    })

    it("lets them drink up what they have first", () => {
      const now = minutesOf(wantsMore)
      const visit = { had: 1, most: most.to, until: now + 20 }
      const drinks = clean(
        beside(
          waiting(evening({ minutes: now }), 0, {
            ...{ wants: undefined, since: undefined, ...visit },
          }),
        ),
      )
      const told = tap(drinks)
      expect(first(told).bar?.until).toBe(now + 20)
      const goes = until(told, (state) => first(state).plan === "goUp")
      expect(minutesOf(goes)).toBeGreaterThanOrEqual(now + 20)
      expect(tapOf(told)?.kind).not.toBe("lastOne")
    })

    it("isn't for who hasn't had any", () => {
      const fresh = beside(waiting(evening({ minutes: opens + HOUR })))
      expect(tapOf(fresh)?.kind).not.toBe("lastOne")
    })
  })
})
