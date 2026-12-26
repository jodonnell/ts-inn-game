import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_EXTRAS } from "@/src/sim/extras"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { NOBODY_MADE_ANY, OF_EXTRAS } from "@/src/sim/grumbling"
import { isSaidBy } from "@/src/sim/speech"
import type { LineId } from "@/src/sim/dialogue"
import { OPEN } from "./breakfastTime"
import { HOLD, PRESS } from "./states"
import { moneyOf, wagesOf } from "@/src/sim/money"
import { askedOf } from "@/src/sim/report"
import type { GameState } from "@/src/sim/state"
import { innWorld as world } from "@/src/sim/rooms"
import { lengthOfWay, walkToGoal } from "@/src/sim/strolling"
import { tick } from "@/src/sim/tick"
import { interactionsOf } from "@/src/sim/interaction"
import { createGame } from "@/src/sim/createGame"
import { heardAt } from "@/src/sim/hearing"
import { isInReach } from "@/src/sim/reach"
import { carriedBy } from "@/src/sim/litter"
import { SALLY } from "@/src/sim/housework"
import {
  suiteOf,
  distance,
  findRoom,
  isOn,
  middleOf,
  roomAt,
  type Point,
} from "@/src/sim/world"
import { quietInn as inn } from "../quietInn"
import { frozenTick } from "./frozen"
import { cupsIn, MACHINE, withCups } from "./coffeeTime"
import { emptyInn, withMess } from "./sallysDay"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"

const { wage, firstDay } = CONFIG.maid
const { fullDays, coffeeBreaks } = CONFIG.maid.extras
const IDS = ["ann", "bob"]

describe("Sally's coffee in the shop", () => {
  const { markers } = inn.rooms["manager-room"]
  const COFFEE = { ...NO_INPUT, choice: "coffeeBreaks" }
  const NONE = { ...NO_INPUT, choice: "end:coffeeBreaks" }
  const FULL = { ...NO_INPUT, choice: "fullDays" }
  type Presses = Parameters<typeof frozenTick>[2]

  const step = (state: GameState, inputs: Presses = {}) => {
    const next = frozenTick(inn, state, inputs)
    expect(stateOf(next, inn)).toBe(next)
    return next
  }
  /** Both in the shop on the evening of a day, without any money. */
  const shopping = (
    day: number,
    extras: Partial<GameState["extras"]> = {},
  ): GameState => ({
    ...at(fridayNight(inn), (day + 1) * DAY + 10),
    payments: [],
    extras: { ...NO_EXTRAS, ...extras },
    players: IDS.map((id, i) => ({
      ...{ id, place: [markers["by-bed"], markers["by-daybed"]][i] },
      ...{ inBed: day, page: "shop", reads: 0 },
    })),
  })
  const choicesOf = (state: GameState, id = "ann") =>
    askedOf(inn, state, id)?.choices ?? []
  const wageOn = (state: GameState, day: number) =>
    wagesOf(state, day, CONFIG).today

  it("is on offer beside her full days, from the evening of her first day on", () => {
    expect(choicesOf(shopping(firstDay - 1))).not.toContain("coffeeBreaks")
    const choices = choicesOf(shopping(firstDay))
    expect(choices).toContain("coffeeBreaks")
    expect(choices).toContain("fullDays")
  })

  it("costs nothing there, but more on every day from the next on", () => {
    const start = shopping(firstDay)
    const agreed = step(start, { bob: COFFEE })
    expect(moneyOf(agreed)).toBe(moneyOf(start))
    expect(wageOn(agreed, firstDay)).toBe(wage)
    for (const later of [1, 2, 5])
      expect(wageOn(agreed, firstDay + later)).toBe(wage + coffeeBreaks.perDay)
  })

  it("is paid on top of her full days, and agreed on by one as the other agrees on those", () => {
    const both = step(shopping(firstDay), { ann: COFFEE, bob: FULL })
    expect(wageOn(both, firstDay + 1)).toBe(
      wage + coffeeBreaks.perDay + fullDays.perDay,
    )
  })

  it("is taken back by itself, once by two who press at the same moment", () => {
    const day = firstDay + 1
    const start = shopping(day, { fullDays: [day], coffeeBreaks: [day] })
    const back = step(start, { ann: NONE, bob: NONE })
    expect(back.extras.coffeeBreaks).toEqual([day, day + 1])
    expect(wageOn(back, day + 1)).toBe(wage + fullDays.perDay)
  })
})

const day = firstDay + 2
const ROOMS = Object.keys(world.guestRooms)
type Here = NonNullable<GameState["maid"]["here"]>
const hereIn = ({ maid }: GameState) => maid.here

/** Every state from one until something is so, for some hours at most. */
const until = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  hours = 12,
): readonly GameState[] => {
  const states = [start]
  while (!isSo(states.at(-1)!)) {
    if (minutesOf(states.at(-1)!) > minutesOf(start) + hours * HOUR)
      throw new Error("It never came to that")
    states.push(tick(world, states.at(-1)!, {}))
  }
  return states
}

describe("Sally once she has had a coffee", () => {
  const noon = day * DAY + 12 * HOUR
  const NO_CUP = { had: false, until: noon + 5 * HOUR }
  const CUP = { had: true, until: noon + 5 * HOUR }
  /** Sally at work in the hallway at noon, with a coffee or without. */
  const atWork = (coffee: Here["coffee"], change: Partial<GameState>) => {
    const place = world.guestRooms[ROOMS[0]].hallwayEntrance
    const here: Here = { place, coffee }
    const state: GameState = {
      ...emptyInn(day, 12 * HOUR),
      extras: { ...NO_EXTRAS, coffeeBreaks: [day] },
      ...change,
    }
    const shift = { from: noon - HOUR, until: noon + 5 * HOUR }
    return { ...state, maid: { ...state.maid, day, shift, here } }
  }
  const faster = (100 + coffeeBreaks.percentFaster) / 100
  const far = world.guestRooms[ROOMS.at(-1)!].hallwayEntrance
  const mud = (at: { x: number; y: number }) => [
    { ...CONFIG.mudPatch, id: "mud", ...at, work: 0 },
  ]
  /** How far she comes in some steps on her way to mud at the far end. */
  const wayIn = (start: GameState, steps: number) => {
    let state = start
    for (let i = 0; i < steps; i += 1) state = tick(world, state, {})
    return Math.abs(hereIn(state)!.place.x - hereIn(start)!.place.x)
  }

  it("walks half as fast again", () => {
    expect(coffeeBreaks.percentFaster).toBe(50)
    const [slow, quick] = [NO_CUP, CUP].map((coffee) =>
      wayIn(atWork(coffee, { mud: mud(far) }), 20),
    )
    expect(slow).toBeGreaterThan(0)
    expect(quick / slow).toBeCloseTo(faster, 1)
  })

  it("is as slow as ever once it has worn off", () => {
    const change = { mud: mud(far) }
    // Far from the lobby she doesn't go for another at once.
    const [over, slow] = [{ ...CUP, until: noon }, NO_CUP].map((coffee) => {
      const start = atWork(coffee, change)
      const place = world.guestRooms["room-3"].hallwayEntrance
      const here = { ...start.maid.here, place }
      return wayIn({ ...start, maid: { ...start.maid, here } }, 20)
    })
    expect(over).toBe(slow)
  })

  const [room] = ROOMS
  const [bed] = world.rooms[room].fixtures
  const thing = Object.keys(emptyInn(day, 12 * HOUR).litter).find((id) =>
    world.rooms[room].litter.some((each) => each.id === id),
  )!
  const spot = middleOf(world.rooms[room].floors[0])
  const base = emptyInn(day, 12 * HOUR)
  it.each<[string, string, Partial<GameState>]>([
    ["mops", "mud", { mud: mud(world.guestRooms[room].hallwayEntrance) }],
    [
      "makes a bed",
      bed.id,
      {
        fixtures: { ...base.fixtures, [bed.id]: { done: false, work: 0 } },
      },
    ],
    [
      "picks something up",
      thing,
      { litter: { ...base.litter, [thing]: { kind: "floor", ...spot } } },
    ],
  ])("%s half as fast again", (_, id, change) => {
    const stepsFor = (coffee: Here["coffee"]) => {
      const isBusy = (state: GameState) => hereIn(state)?.busy?.id === id
      const begins = until(atWork(coffee, change), isBusy).at(-1)!
      return until(begins, (state) => !isBusy(state)).length
    }
    const [slow, quick] = [stepsFor(NO_CUP), stepsFor(CUP)]
    expect(slow).toBeGreaterThan(20)
    expect(Math.abs(slow / faster - quick)).toBeLessThanOrEqual(1)
  })
})

/** Her coffee, and full days too or not, both agreed on for this day. */
const agreed = (isFull = false): Pick<GameState, "extras"> => ({
  extras: { coffeeBreaks: [day], fullDays: isFull ? [day] : [] },
})
const early = (seed = 1) => ({ ...emptyInn(day, 5 * HOUR, seed), players: [] })
/** With somebody behind the desk, and somebody upstairs. */
const PLAYERS = [
  { id: "ann", place: world.desk },
  { id: "bob", place: world.guestRooms[ROOMS[2]].hallwayEntrance },
]
type Next = (state: GameState) => GameState
/** All of a day from before she comes, with something done to each state of it. */
const wholeDay = (start: GameState, change: Next = (state) => state) => {
  const states = [change({ ...start, players: PLAYERS })]
  while (minutesOf(states.at(-1)!) < day * DAY + 26 * HOUR) {
    const next = change(tick(world, states.at(-1)!, {}))
    states.push(next)
  }
  return states
}
const { holds } = CONFIG.coffee
const refilled: Next = (state) => withCups(state, holds)
const isAtMachine = (state: GameState) => hereIn(state)?.busy?.id === MACHINE
/** The states in which she has just got there. */
const visitsIn = (states: readonly GameState[]) =>
  states.filter((state, i) => isAtMachine(state) && !isAtMachine(states[i - 1]))
/** Those in which she has just taken a cup. */
const cupsHad = (states: readonly GameState[]) =>
  states.filter((state, i) => {
    const [was, is] = [states[i - 1], state].map(
      (each) => each && hereIn(each)?.coffee,
    )
    return is?.had && is.until !== was?.until
  })
const machine = world.rooms[roomAt(world, world.desk)].fixtures.find(
  ({ id }) => id === MACHINE,
)!

describe("Sally's way to the coffee machine", () => {
  const start = withMess(withCups({ ...early(), ...agreed(true) }, 1), ROOMS)
  const once = wholeDay(start)
  const always = [1, 2].map((seed) =>
    wholeDay(withMess({ ...early(seed), ...agreed(true) }, ROOMS), refilled),
  )

  it("is what she does first as she comes in, for a cup that is gone then", () => {
    const first = once.findIndex((state) => hereIn(state)?.busy)
    expect(isAtMachine(once[first])).toBe(true)
    expect(isInReach(hereIn(once[first])!.place, machine, CONFIG)).toBe(true)
    const [had] = cupsHad(once)
    expect(cupsIn(once[once.indexOf(had) - 1])).toBe(1)
    expect(cupsIn(had)).toBe(0)
  })

  it("takes her there again once it has worn off, and not before", () => {
    for (const states of always) {
      const had = cupsHad(states).map(minutesOf)
      expect(had.length).toBeGreaterThan(1)
      for (const [i, at] of had.entries())
        if (i > 0)
          expect(at - had[i - 1]).toBeGreaterThanOrEqual(coffeeBreaks.lasts)
    }
  })

  it("leaves nothing half done, nor in hand, and no cigarette", () => {
    for (const states of always)
      for (const [i, state] of states.entries()) {
        if (!isAtMachine(state) || isAtMachine(states[i - 1])) continue
        expect(carriedBy(state, SALLY)).toBeUndefined()
        // Whatever she was busy with last, she isn't again as if it had not been done.
        const last = states.slice(0, i).findLast((each) => hereIn(each)?.busy)
        const then = states
          .slice(i)
          .find((each) => hereIn(each)?.busy && !isAtMachine(each))
        const [was, is] = [last, then].map((each) => each && hereIn(each)?.busy)
        expect(is && was?.id === is.id && is.steps < was.steps).toBeFalsy()
        const smoked = states
          .slice(0, i)
          .findLast((each) => typeof hereIn(each)?.smokes === "number")
        if (smoked)
          expect(minutesOf(state)).toBeGreaterThanOrEqual(
            hereIn(smoked)!.smokes as number,
          )
      }
  })

  it("isn't taken any more shortly before she goes", () => {
    for (const states of always) {
      const { until } = states.find(({ maid }) => maid.shift)!.maid.shift!
      for (const state of cupsHad(states))
        expect(minutesOf(state)).toBeLessThan(until - CONFIG.maid.windsDown + 5)
    }
  })

  it("is soon over", () => {
    const minutes = (states: readonly GameState[]) =>
      states.filter(isAtMachine).length / visitsIn(states).length
    for (const states of always)
      expect(minutes(states)).toBeLessThan(5 * CONFIG.stepsPerSecond)
  })

  it("isn't taken without coffee being agreed on", () => {
    for (const extras of [[], [day - 1, day], [day + 1]]) {
      const change = { extras: { ...NO_EXTRAS, coffeeBreaks: extras } }
      const states = wholeDay(withMess({ ...early(), ...change }, ROOMS))
      expect(states.some(isAtMachine)).toBe(false)
      expect(states.some((state) => hereIn(state)?.coffee)).toBe(false)
      expect(cupsIn(states.find(({ maid }) => maid.here)!)).toBe(holds)
    }
  })

  it("is only through states that others take", () => {
    for (const states of [once, ...always])
      for (const state of states)
        if (hereIn(state)) expect(stateOf(state, world)).toBe(state)
    const [there] = visitsIn(once)
    expect(frozenTick(world, there).maid).toEqual(tick(world, there, {}).maid)
  })
})

const isOneOf = (lines: readonly LineId[], state: GameState) =>
  lines.some((line) => line === hereIn(state)?.says?.line)
const { stepsPerSecond } = CONFIG

describe("an empty coffee machine", () => {
  const empty: Next = (state) => withCups(state, 0)
  const start = withMess({ ...early(), ...agreed(true) }, ROOMS)
  const none = wholeDay(start, empty)
  const visits = visitsIn(none)

  it("has her say so in front of it, once each time", () => {
    expect(visits.length).toBeGreaterThan(0)
    for (const visit of visits) {
      expect(isInReach(hereIn(visit)!.place, machine, CONFIG)).toBe(true)
      const during = none
        .slice(none.indexOf(visit))
        .findIndex((state) => !isAtMachine(state))
      const states = none.slice(none.indexOf(visit)).slice(0, during)
      const said = states.filter((state) => isOneOf(NOBODY_MADE_ANY, state))
      expect(
        new Set(said.map((state) => hereIn(state)!.says!.since)).size,
      ).toBe(1)
      // To its end
      const last = states.at(-1)!
      expect(isSaidBy(hereIn(last)!.says!, last.step + 1, CONFIG)).toBe(true)
      expect(states.length).toBeLessThan(6 * stepsPerSecond)
    }
  })

  it("is something she says in words that reach the desk", () => {
    const { place } = hereIn(visits[0])!
    for (const line of NOBODY_MADE_ANY)
      for (const at of [world.desk, middleOf(world.counter!.behind)])
        expect(heardAt(world, {}, at, place, CONFIG, line)).toBeGreaterThan(0.9)
  })

  it("has her get on with her work, as slow as ever", () => {
    expect(cupsHad(none)).toEqual([])
    const after = none.slice(none.indexOf(visits[0]))
    const works = after.find(
      (state) => hereIn(state)?.busy && !isAtMachine(state),
    )
    expect(works).toBeDefined()
    const far = none.slice(1).map((state, i) => {
      const [was, is] = [none[i], state].map((each) => hereIn(each)?.place)
      return was && is ? Math.hypot(is.x - was.x, is.y - was.y) : 0
    })
    expect(Math.max(...far)).toBeLessThan(CONFIG.maid.speed + 2)
  })

  it("costs her no way there again, as she sees from the lobby that it is still empty", () => {
    expect(visits).toHaveLength(1)
  })

  it("is seen to have some again as she comes by a good while later", () => {
    const [visit] = visits
    const made = none[none.indexOf(visit) + 30 * stepsPerSecond]
    const states = until(withCups(made, holds), (state) => isAtMachine(state))
    const again = minutesOf(states.at(-1)!) - minutesOf(visit)
    expect(again).toBeGreaterThanOrEqual(coffeeBreaks.looksAgain)
    expect(cupsHad(states)).toHaveLength(1)
  })

  it("gives her a cup if some is made while she still stands there", () => {
    const [visit] = visits
    const later = none[none.indexOf(visit) + stepsPerSecond]
    expect(isAtMachine(later)).toBe(true)
    const next = tick(world, withCups(later, 2), {})
    expect(hereIn(next)?.coffee?.had).toBe(true)
    expect(cupsIn(next)).toBe(1)
  })

  /** Somebody at the machine who works at it as these say, as she gets there. */
  const worked = (isWorking: (step: number) => boolean) => {
    const [visit] = visits
    // They have begun just before she gets there.
    const from = none.indexOf(visit) - stepsPerSecond
    const place = world.coffee!.beside
    const inputs = (state: GameState): Inputs =>
      isWorking(state.step) ? { ann: isNew ? PRESS : HOLD } : {}
    let isNew = true
    const states: GameState[] = [
      { ...none[from], players: [{ id: "ann", place }, PLAYERS[1]] },
    ]
    while (states.length < 60 * stepsPerSecond) {
      const now = states.at(-1)!
      const next = tick(world, now, inputs(now))
      isNew = !isWorking(now.step)
      states.push(next)
    }
    return states
  }

  it("is waited for as a player makes some", () => {
    const states = worked(() => true)
    const [had] = cupsHad(states)
    expect(had).toBeDefined()
    expect(states.some((state) => isOneOf(NOBODY_MADE_ANY, state))).toBe(false)
    expect(cupsIn(had)).toBe(holds - 1)
  })

  it("isn't waited for long as a player only plays about with it", () => {
    // Two steps of work, and two in which it is lost again
    const states = worked((step) => step % 4 < 2)
    expect(cupsHad(states)).toEqual([])
    const there = states.filter(isAtMachine).length
    expect(there).toBeGreaterThan(0)
    expect(there).toBeLessThan(15 * stepsPerSecond)
  })
})

describe("the last cup", () => {
  const start = withMess({ ...early(), ...agreed() }, ROOMS)
  const one: Next = (state) => withCups(state, 1)
  const states = wholeDay(start, one)
  const before = states[states.indexOf(cupsHad(states)[0]) - 1]

  it("goes to a player who pours it in the same step", () => {
    // Anywhere that they are nearer to it than to her
    const { x, y, width } = machine
    const off = CONFIG.playerHalfSize + 1
    const place = [0, 1, 2, 3, 4]
      .map((i) => ({ x: x - off + (i * (width + off)) / 4, y: y - off }))
      .find((place) => {
        const ann = { id: "ann", place }
        const there = { ...before, players: [ann] }
        const { tap } = interactionsOf(world, there, ann, CONFIG)
        return tap?.kind === "pourCoffee"
      })!
    const poured = tick(
      world,
      { ...before, players: [{ id: "ann", place }, PLAYERS[1]] },
      { ann: PRESS },
    )
    expect(carriedBy(poured, "ann")).toBeDefined()
    expect(cupsIn(poured)).toBe(0)
    expect(hereIn(poured)?.coffee?.had).not.toBe(true)
  })

  it("can be poured by a player while she stands there, who is no nearer to them", () => {
    const [visit] = visitsIn(states)
    const place = world.coffee!.beside
    const beside = withCups({ ...visit, players: [{ id: "ann", place }] }, 1)
    const { tap } = interactionsOf(world, beside, beside.players[0], CONFIG)
    expect(tap?.kind).toBe("pourCoffee")
  })

  it("goes to a guest who fills a cup in the same step", () => {
    const [guest] = createGame(world, { seed: 1, players: ["ann"] }).guests
    const comes: GameState = {
      ...before,
      guests: [
        {
          ...{
            ...guest,
            wet: false,
            plan: "atMachine",
            place: world.coffee!.beside,
          },
          seat: world.seats[0].id,
        },
      ],
    }
    const served = tick(world, comes, {})
    expect(served.guests[0].cup).toBeDefined()
    expect(cupsIn(served)).toBe(0)
    // She waits until they are done there, and then finds it empty.
    const told = until(served, (state) => isOneOf(NOBODY_MADE_ANY, state), 1)
    expect(
      told.slice(0, -1).every(({ guests }) => guests[0].plan === "atMachine"),
    ).toBe(true)
    expect(hereIn(told.at(-1)!)?.place).not.toEqual(world.coffee!.beside)
  })

  it("goes to her if nobody else takes it", () => {
    const taken = frozenTick(world, before)
    expect(cupsIn(taken)).toBe(0)
    expect(hereIn(taken)?.coffee?.had).toBe(true)
    expect(taken.cups).toEqual(before.cups)
  })
})

describe("what Sally says of her coffee", () => {
  const { given, taken } = OF_EXTRAS.coffeeBreaks
  /** All that she says of it and of her hours, in order, each once. */
  const toldIn = (
    extras: GameState["extras"],
    change: Partial<GameState> = {},
  ) => {
    const all = Object.values(OF_EXTRAS).flatMap((each) => [
      ...[each.given, each.taken],
    ])
    const start = withMess({ ...early(), ...change, extras }, [ROOMS[0]])
    const said = wholeDay(start).flatMap((state) =>
      isOneOf(all, state) ? [hereIn(state)!.says!] : [],
    )
    return [...new Set(said.map(({ since }) => since))].map(
      (since) => said.find((each) => each.since === since)!.line,
    )
  }

  it("is said to who is in the lobby on the morning after it is agreed on, or taken back", () => {
    expect(toldIn({ ...NO_EXTRAS, coffeeBreaks: [day] })).toEqual([given])
    expect(toldIn({ ...NO_EXTRAS, coffeeBreaks: [day - 1, day] })).toEqual([
      taken,
    ])
    expect(toldIn({ ...NO_EXTRAS, coffeeBreaks: [day - 1] })).toEqual([])
  })

  it("comes after what she says of her hours, if both have changed", () => {
    const both = toldIn({ fullDays: [day - 1, day], coffeeBreaks: [day] })
    expect(both).toEqual([OF_EXTRAS.fullDays.taken, given])
  })

  it("isn't forgotten if she met nobody, and something else has changed since", () => {
    const { maid } = early()
    const tells = ["coffeeBreaks"] as const
    const extras = { fullDays: [day], coffeeBreaks: [day - 1] }
    expect(toldIn(extras, { maid: { ...maid, day: day - 1, tells } })).toEqual([
      ...[OF_EXTRAS.fullDays.given, given],
    ])
  })
})

describe("Sally once her coffee has worn off at work", () => {
  const noon = day * DAY + 12 * HOUR
  const PAST = { had: true, until: noon - 1 }
  const far = world.guestRooms[ROOMS.at(-1)!].hallwayEntrance
  const mudAt = (id: string, place: Point) => ({
    ...{ ...CONFIG.mudPatch, id, work: 0 },
    x: place.x - Math.round(CONFIG.mudPatch.width / 2),
    y: place.y - Math.round(CONFIG.mudPatch.height / 2),
  })
  /** Sally somewhere at noon, with coffee in the machine and this to do. */
  const atNoon = (
    place: Here["place"],
    change: Partial<GameState>,
    here: Partial<Here> = {},
  ): GameState => {
    const empty = { ...emptyInn(day, 12 * HOUR), ...agreed(), players: [] }
    const shift = { from: noon - HOUR, until: noon + 5 * HOUR }
    const maid = {
      ...{ ...empty.maid, day, shift },
      here: { place, coffee: PAST, ...here },
    }
    return { ...withCups(empty, holds), ...change, maid }
  }

  /** Where a room has nothing on its floor, some tiles apart. */
  const spotsIn = (room: string, tiles: number) => {
    const { walls, furniture, fixtures } = world.rooms[room]
    const solid = [...walls, ...furniture, ...fixtures]
    const gap = tiles * CONFIG.unitsPerTile
    return world.rooms[room].floors
      .flatMap(({ x, y, width, height }) =>
        Array.from({ length: Math.ceil(width / gap) }, (_, i) =>
          Array.from({ length: Math.ceil(height / gap) }, (_, j) => ({
            x: x + Math.round((i + 0.5) * gap),
            y: y + Math.round((j + 0.5) * gap),
          })),
        ).flat(),
      )
      .filter(
        (spot) =>
          findRoom(world, spot) === room &&
          !solid.some((thing) => isOn(spot, thing)),
      )
  }
  /** How many minutes she takes for something, with coffee agreed on or not. */
  const minutesFor = (
    start: GameState,
    isDone: (state: GameState) => boolean,
  ) => {
    const [without, withIt] = [{ extras: NO_EXTRAS }, {}].map(
      (change) =>
        minutesOf(until({ ...start, ...change }, isDone, 5).at(-1)!) - noon,
    )
    return { without, withIt }
  }

  it.each(ROOMS)("picks up what lies towards the machine in %s", (room) => {
    const { beside } = world.coffee!
    const spots = spotsIn(room, 1).toSorted(
      (one, other) => distance(one, beside) - distance(other, beside),
    )
    const [{ id }] = world.rooms[room].litter
    const { litter } = emptyInn(day, 12 * HOUR)
    const { hallwayEntrance } = world.guestRooms[room]
    for (const spot of spots.slice(0, spots.length / 3)) {
      const start = atNoon(hallwayEntrance, {
        litter: { ...litter, [id]: { kind: "floor", ...spot } },
      })
      const isDone = (state: GameState) => state.litter[id].kind !== "floor"
      const { without, withIt } = minutesFor(start, isDone)
      // At most a way to the machine and back more
      expect(withIt, `${spot.x}, ${spot.y}`).toBeLessThan(without + HOUR)
    }
  })

  /** All that can be bought is there. */
  const ALL_OPEN = { ...OPEN, bar: { opensOn: 0 } }
  /** Only players go down to the cellar. */
  const ALL = Object.keys(world.rooms).filter((room) => room !== world.cellar)

  it.each(ALL)("mops anywhere in %s", (room) => {
    const suite = suiteOf(world, room) ?? ROOMS[0]
    const { hallwayEntrance } = world.guestRooms[suite]
    for (const spot of spotsIn(room, 3)) {
      const mud = [mudAt("mud", spot)]
      const start = atNoon(hallwayEntrance, { ...ALL_OPEN, mud })
      const isDone = ({ mud }: GameState) => mud.length === 0
      const { without, withIt } = minutesFor(start, isDone)
      expect(withIt, `${spot.x}, ${spot.y}`).toBeLessThan(without + HOUR)
    }
  })

  const { beside } = world.coffee!
  const noDoor = { through: undefined }
  /** Near enough to the machine to go for a cup, out in the hallway. */
  const nearby = spotsIn("hallway", 1).find(
    (place) =>
      lengthOfWay(world, { place, through: undefined }, beside, CONFIG) <
      (coffeeBreaks.withinTiles - 1) * CONFIG.unitsPerTile,
  )!
  const isBusy = (state: GameState) => hereIn(state)?.busy !== undefined
  /** What she is busy with first from here on. */
  const firstOf = (start: GameState) =>
    hereIn(until(start, isBusy).at(-1)!)?.busy?.id

  it("never has further to walk to the machine after a step there, from anywhere", () => {
    // As she sets out by how far it is, and must never turn round for it.
    const start = atNoon(beside, ALL_OPEN)
    for (const room of ALL)
      for (const spot of spotsIn(room, 3)) {
        let her: Pick<Here, "place" | "through"> = { place: spot }
        let { doors } = start
        let left = lengthOfWay(world, { ...noDoor, ...her }, beside, CONFIG)
        // As many as it takes, and a few for each door
        let steps = Math.ceil(left / CONFIG.guestSpeed) + 5 * stepsPerSecond
        while (left > 0) {
          expect((steps -= 1)).toBeGreaterThan(0)
          const { place, through, ...next } = walkToGoal(
            ...([world, { ...start, doors }, { ...noDoor, ...her }] as const),
            ...([beside, CONFIG] as const),
          )
          const now = lengthOfWay(world, { place, through }, beside, CONFIG)
          // Places are in whole units.
          expect(now).toBeLessThanOrEqual(left + 2)
          her = { place, through }
          doors = next.doors
          left = now
        }
      }
  })

  it("goes for another first from nearby, but not from far off", () => {
    const from = (place: Point) =>
      firstOf(atNoon(place, { mud: [mudAt("mud", place)] }))
    expect(from(nearby)).toBe(MACHINE)
    expect(from(far)).toBe("mud")
  })

  it("makes no way from outside the lobby for one if she has found none before", () => {
    const start = atNoon(
      nearby,
      { mud: [mudAt("mud", nearby)] },
      { coffee: { ...PAST, had: false } },
    )
    expect(firstOf(start)).toBe("mud")
  })

  it("finishes the task that she is on, right next to the machine too", () => {
    const start = atNoon(
      beside,
      { mud: [mudAt("mud", beside)] },
      { coffee: { had: true, until: noon + 2 } },
    )
    const states = until(start, isAtMachine)
    const wornOff = states.filter((state) => minutesOf(state) >= noon + 2)
    expect(hereIn(wornOff[0])?.busy?.id).toBe("mud")
    const begun = states.findIndex(isBusy)
    const over = states.findIndex(({ mud }) => mud.length === 0)
    expect(over).toBeGreaterThan(states.indexOf(wornOff[0]))
    expect(states.slice(begun, over).every(isBusy)).toBe(true)
  })

  it("brings away first what she has in her hands", () => {
    const [{ id }] = world.rooms[ROOMS[0]].litter.filter((each) =>
      each.id.endsWith("tray"),
    )
    const { litter } = emptyInn(day, 12 * HOUR)
    const start = atNoon(beside, {
      litter: { ...litter, [id]: { kind: "carried", by: SALLY } },
    })
    expect(carriedBy(start, SALLY)).toBeDefined()
    const states = until(start, isAtMachine)
    expect(carriedBy(states.at(-1)!, SALLY)).toBeUndefined()
  })

  it("takes her time to drink it", () => {
    const states = until(atNoon(beside, {}), isAtMachine)
    const done = until(states.at(-1)!, (state) => !isAtMachine(state))
    const drinks = done.filter(
      (state) => isAtMachine(state) && hereIn(state)?.coffee !== PAST,
    )
    expect(hereIn(drinks[0])?.coffee?.had).toBe(true)
    const { drinkSteps } = coffeeBreaks
    expect(Math.abs(drinks.length - drinkSteps)).toBeLessThanOrEqual(1)
  })

  it("waits for a guest at the machine, though there is enough for both", () => {
    const [guest] = createGame(world, { seed: 1, players: ["ann"] }).guests
    const seat = world.seats[0].id
    const comes: GameState["guests"][number] = {
      ...{ ...guest, wet: false, plan: "atMachine", place: beside, seat },
    }
    const { busy: _, ...idle } = hereIn(
      until(atNoon(beside, {}), isAtMachine).at(-1)!,
    )!
    void _
    const start = atNoon(idle.place, { guests: [comes] })
    const states = until(
      start,
      (state) => hereIn(state)?.coffee?.until !== PAST.until,
    )
    expect(cupsIn(states[0])).toBeGreaterThan(1)
    const isThere = ({ guests }: GameState) => guests[0].plan === "atMachine"
    expect(states.filter(isAtMachine).length).toBeGreaterThan(1)
    expect(states.slice(0, -1).every(isThere)).toBe(true)
    expect(hereIn(states.at(-1)!)?.coffee?.had).toBe(true)
  })

  it("doesn't wait for ever for somebody who never gets it made", () => {
    const { waitSteps } = coffeeBreaks
    const ann = { id: "ann", place: beside }
    const workOf = ({ fixtures }: GameState) => fixtures[MACHINE].work
    const { fixtures, ...rest } = atNoon(beside, { players: [ann] })
    const begun = { done: false, work: CONFIG.stepsPerSecond }
    const states: GameState[] = [
      { ...rest, fixtures: { ...fixtures, [MACHINE]: begun } },
    ]
    // For each step of work they let go of it for one.
    for (let i = 0; i < 5 * waitSteps; i += 1)
      states.push(tick(world, states[i], i % 2 === 0 ? { ann: PRESS } : {}))
    const from = states.findIndex(isAtMachine)
    const gaveUp = states.findIndex((each) => isOneOf(NOBODY_MADE_ANY, each))
    expect(from).toBeGreaterThan(-1)
    expect(gaveUp).toBeGreaterThan(from)
    const waits = states.slice(from, gaveUp + 1)
    expect(waits.every((each) => workOf(each) > 0)).toBe(true)
    expect(Math.abs(gaveUp - from - waitSteps)).toBeLessThanOrEqual(1)
    expect(states.slice(gaveUp).some((each) => !isAtMachine(each))).toBe(true)
  })
})
