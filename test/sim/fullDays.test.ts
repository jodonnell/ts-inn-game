import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { NO_EXTRAS } from "@/src/sim/extras"
import { NO_INPUT } from "@/src/shared/sim/input"
import { moneyOf, payEvening, wagesOf } from "@/src/sim/money"
import { askedOf } from "@/src/sim/report"
import type { GameState } from "@/src/sim/state"
import { interactionsOf } from "@/src/sim/interaction"
import { isSaidBy } from "@/src/sim/speech"
import { isFullyClean } from "@/src/sim/faults"
import { SALLY } from "@/src/sim/housework"
import { carriedBy } from "@/src/sim/litter"
import { tick } from "@/src/sim/tick"
import { middleOf, roomAt } from "@/src/sim/world"
import { heardAt } from "@/src/sim/hearing"
import { PRESS } from "./states"
import { innWorld } from "@/src/sim/rooms"
import { quietInn as inn } from "../quietInn"
import { frozenTick } from "./frozen"
import { emptyInn, playUntil, withMess } from "./sallysDay"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"

const { wage, firstDay, comes, goes } = CONFIG.maid
const { fullDays } = CONFIG.maid.extras
/** What a full day costs. */
const fullWage = wage + fullDays.perDay
/** The state with her hours changing on these days. */
const changingOn = (...fullDays: readonly number[]) => ({
  extras: { ...NO_EXTRAS, fullDays },
})

/** The evening of a day, with this much money and nothing paid for yet. */
const evening = (
  day: number,
  money: number,
  change: Partial<GameState> = {},
): GameState => ({
  ...at(fridayNight(inn), (day + 1) * DAY + 10),
  payments: [
    {
      ...{ guest: "pat", room: "room-1", stars: 4 },
      ...{ amount: money, fullPrice: money },
      ...{ reasons: [], paidAt: 0 },
    },
  ],
  ...change,
})

describe("what Sally is paid for full days", () => {
  const [on, off, again] = [firstDay + 1, firstDay + 3, firstDay + 4]
  const days = Array.from({ length: again + 2 - firstDay }, (_, i) => i)
  const wages = [wage, fullWage, fullWage, wage, fullWage]
  const billOn = (day: number, change: Partial<GameState> = {}) =>
    wagesOf(
      evening(day, 0, { ...changingOn(on, off, again), ...change }),
      day,
      CONFIG,
    )

  it("is more for each, from the first of them until they are taken back", () => {
    expect(fullWage).toBeGreaterThan(wage)
    for (const i of days.slice(0, wages.length))
      expect(billOn(firstDay + i).today).toBe(wages[i])
  })

  it("adds up over days of both kinds on which nobody closes the bill", () => {
    let due = 0
    for (const [i, today] of wages.entries()) {
      expect(billOn(firstDay + i)).toMatchObject({
        ...{ today, before: due, due: due + today },
      })
      due += today
    }
  })

  it("is what each day cost, however much of it is paid and when", () => {
    const all = wages.reduce((sum, each) => sum + each, 0)
    let spent = { mortgage: 0, shop: 0, wages: 0 }
    let given = 0
    for (const [i, today] of wages.entries()) {
      // Too little on some evenings, and more than enough on the last
      given += i === wages.length - 1 ? 100_000 : today / 2
      const day = firstDay + i
      const state = evening(
        day,
        given + spent.mortgage,
        changingOn(on, off, again),
      )
      spent = payEvening({ ...state, spent }, day, CONFIG).spent
    }
    expect(spent.wages).toBe(all)
  })

  it("never changes for a day that is over", () => {
    const day = off - 1
    const before = billOn(day, changingOn(on))
    expect(billOn(day)).toEqual(before)
  })
})

const IN_HALLWAY = innWorld.rooms.hallway.markers["room-2-door"]
const { markers } = inn.rooms["manager-room"]
const IDS = ["ann", "bob"]
const FULL = { ...NO_INPUT, choice: "fullDays" }
const SHORT = { ...NO_INPUT, choice: "end:fullDays" }
type Presses = Parameters<typeof frozenTick>[2]

const step = (state: GameState, inputs: Presses = {}) => {
  const next = frozenTick(inn, state, inputs)
  expect(stateOf(next, inn)).toBe(next)
  return next
}

/** All of these in the shop on the evening of a day. */
const shopping = (
  day: number,
  ids: readonly string[] = ["ann"],
  change: Partial<GameState> = {},
): GameState => {
  const places = [markers["by-bed"], markers["by-daybed"]]
  return evening(day, 0, {
    players: ids.map((id, index) => ({
      ...{ id, place: places[index], inBed: day, page: "shop", reads: 0 },
    })),
    ...change,
  })
}
const choicesOf = (state: GameState, id = "ann") =>
  askedOf(inn, state, id)?.choices ?? []
/** Once they can press something again. */
const rested = (start: GameState, id = "ann") => {
  let state = start
  while (choicesOf(state, id).length === 0) state = step(state)
  return state
}
const wageOn = (state: GameState, day: number) =>
  wagesOf({ ...state, payments: [] }, day, CONFIG).today

describe("Sally's full days in the shop", () => {
  it("are on offer from the evening of her first day on", () => {
    const early = shopping(firstDay - 1)
    expect(choicesOf(early)).not.toContain("fullDays")
    expect(step(early, { ann: FULL }).extras.fullDays).toEqual([])
    expect(choicesOf(shopping(firstDay))).toContain("fullDays")
  })

  it.each([[["ann"]], [IDS]])(
    "cost %j nothing as they are agreed on, and more on each day from the next on",
    (ids) => {
      const start = shopping(firstDay, ids)
      const agreed = step(start, { [ids.at(-1)!]: FULL })
      expect(moneyOf(agreed)).toBe(moneyOf(start))
      expect(wageOn(agreed, firstDay)).toBe(wage)
      for (const later of [1, 2, 5])
        expect(wageOn(agreed, firstDay + later)).toBe(fullWage)
    },
  )

  it("can be taken back in the same place, by either, from the next day on", () => {
    const day = firstDay + 1
    const start = shopping(day, IDS, changingOn(day))
    for (const id of IDS) {
      expect(choicesOf(start, id)).toContain("end:fullDays")
      expect(choicesOf(start, id)).not.toContain("fullDays")
      const back = step(start, { [id]: SHORT })
      expect(wageOn(back, day)).toBe(fullWage)
      expect(wageOn(back, day + 1)).toBe(wage)
      expect(choicesOf(rested(back))).toContain("fullDays")
    }
  })

  it("can be taken back on the evening on which they were agreed on, as if nothing had been", () => {
    const start = shopping(firstDay, IDS)
    const agreed = rested(step(start, { ann: FULL }), "bob")
    const back = step(agreed, { bob: SHORT })
    expect(back.extras.fullDays).toEqual(start.extras.fullDays)
  })

  it("are agreed on, or taken back, once by two who press at the same moment", () => {
    const both = step(shopping(firstDay, IDS), { ann: FULL, bob: FULL })
    expect(both.extras.fullDays).toEqual([firstDay + 1])
    const day = firstDay + 1
    const start = shopping(day, IDS, changingOn(day))
    const back = step(start, { ann: SHORT, bob: SHORT })
    expect(back.extras.fullDays).toEqual([day, day + 1])
  })

  it("go by what there is to press, if one agrees as the other takes back", () => {
    const day = firstDay + 1
    for (const [ann, bob] of [
      [FULL, SHORT],
      [SHORT, FULL],
    ]) {
      const none = step(shopping(day, IDS), { ann, bob })
      expect(wageOn(none, day + 1)).toBe(fullWage)
      const full = shopping(day, IDS, changingOn(day))
      expect(wageOn(step(full, { ann, bob }), day + 1)).toBe(wage)
    }
  })

  it("hold back all in the shop for a moment", () => {
    const agreed = step(shopping(firstDay, IDS), { ann: FULL })
    for (const id of IDS) expect(choicesOf(agreed, id)).toEqual([])
    expect(step(agreed, { bob: SHORT }).extras.fullDays).toEqual(
      agreed.extras.fullDays,
    )
  })

  it("are agreed on without who is away", () => {
    const agreed = step(shopping(firstDay, IDS), {
      ...{ ann: FULL, bob: { ...NO_INPUT, away: "briefly" as const } },
    })
    expect(wageOn(agreed, firstDay + 1)).toBe(fullWage)
  })
})

describe("Sally's hours", () => {
  const isHere = ({ maid }: GameState) => maid.here !== undefined
  const day = firstDay + 1
  const seeds = [1, 2, 3, 4]
  /** A day from before anybody gets up, with these hours agreed on. */
  const dayFrom = (changes: readonly number[], seed: number) =>
    playUntil(
      { ...emptyInn(day, 5 * HOUR, seed), ...changingOn(...changes) },
      day * DAY + 20 * HOUR,
    )
  /** When she comes and goes on it, in minutes after midnight. */
  const timesIn = (states: readonly GameState[]) => {
    const there = states.filter(isHere).map(minutesOf)
    return [there[0] - day * DAY, there.at(-1)! - day * DAY]
  }
  const full = seeds.map((seed) => timesIn(dayFrom([day], seed)))
  const short = seeds.map((seed) => timesIn(dayFrom([], seed)))

  it("are much longer on a full day, though she is late and leaves early", () => {
    for (const [i, [came, went]] of full.entries()) {
      expect(came).toBeGreaterThan(7 * HOUR)
      expect(came).toBeGreaterThanOrEqual(fullDays.comes.from)
      expect(came).toBeLessThan(fullDays.comes.to + 1)
      expect(went).toBeGreaterThanOrEqual(fullDays.goes.from)
      expect(went).toBeLessThan(19 * HOUR)
      expect(went - came).toBeGreaterThan(1.5 * (short[i][1] - short[i][0]))
    }
    expect(new Set(full.map(([came]) => came)).size).toBeGreaterThan(1)
  })

  it("are the short ones again once it is taken back", () => {
    expect(timesIn(dayFrom([day - 1, day], 1))).toEqual(short[0])
    for (const [came, went] of short) {
      expect(came).toBeGreaterThanOrEqual(comes.from)
      expect(went).toBeLessThan(goes.to + 30)
    }
  })

  it("draw as many random numbers on either kind of day", () => {
    const [one, other] = [[day], []].map((hours) =>
      dayFrom(hours, 1).find(({ maid }) => maid.shift !== undefined)!,
    )
    expect(one.maid.random).toBe(other.maid.random)
    expect(one.random).toBe(other.random)
  })

  it.each<[string, number, readonly number[], typeof FULL, number]>([
    ["agreed on", firstDay, [], FULL, fullWage],
    ["taken back", firstDay + 1, [firstDay + 1], SHORT, wage],
  ])(
    "go with her pay also if they are %s on a page that is still open as the next day begins",
    (_, before, hours, press, pay) => {
      const day = before + 1
      const evening = shopping(before, IDS, changingOn(...hours))
      const late = at(evening, day * DAY + CONFIG.newDay + 5)
      // The other is up again, so that the night doesn't go by.
      const [ann, { id, place }] = late.players
      const start = step({ ...late, players: [ann, { id, place }] })
      let state = step(start, { ann: press })
      while (state.maid.shift === undefined) state = step(state)
      const { from } = state.maid.shift
      const { from: least, to: most } = pay === wage ? comes : fullDays.comes
      expect(from - day * DAY).toBeGreaterThanOrEqual(least)
      expect(from - day * DAY).toBeLessThan(most)
      expect(wageOn(state, day)).toBe(pay)
    },
  )
})

describe("Sally's work on a full day", () => {
  const day = firstDay + 1
  const ROOMS = Object.keys(innWorld.guestRooms)
  const morning = withMess(emptyInn(day, 5 * HOUR), ROOMS)
  const dayOf = (...changes: readonly number[]) =>
    playUntil({ ...morning, ...changingOn(...changes) }, (day + 1) * DAY)
  const cleanIn = (state: GameState) =>
    ROOMS.filter((room) => isFullyClean(innWorld, state, room)).length
  const full = dayOf(day)

  it("gets more rooms done than on a short one", () => {
    expect(cleanIn(full.at(-1)!)).toBeGreaterThan(cleanIn(dayOf().at(-1)!))
  })

  it("is over by the morning, with nothing in hand, also if players go to bed before that", () => {
    const evening = full.findLast(
      (state) =>
        state.maid.here !== undefined &&
        minutesOf(state) >= day * DAY + CONFIG.bedtime.from,
    )
    const busy = evening ?? full.findLast(({ maid }) => maid.here?.busy)!
    const place = innWorld.rooms["manager-room"].markers["by-bed"]
    let state: GameState = {
      ...busy,
      players: [{ id: "ann", place, inBed: day }],
    }
    while (state.players[0].inBed !== undefined) {
      state = tick(innWorld, state, {})
      expect(stateOf(state, innWorld)).toBe(state)
    }
    expect(state.maid.here).toBeUndefined()
    expect(carriedBy(state, SALLY)).toBeUndefined()
    expect(Object.values(state.doors)).not.toContain(true)
  })
})

describe("what Sally says of other hours", () => {
  const day = firstDay + 2
  const OF_FULL = "worksFullDays"
  const OF_SHORT = "worksShortDays"
  const saysOf = ({ maid }: GameState) => maid.here?.says
  const LOBBY = roomAt(innWorld, innWorld.desk)
  const inLobby = { id: "ann", place: innWorld.desk }
  const upstairs = { id: "bob", place: IN_HALLWAY }
  /** A day on which there is a room to do, for her to come in. */
  const dayWith = (
    changes: readonly number[],
    players: GameState["players"],
  ) => {
    const early = emptyInn(day, 5 * HOUR)
    const start = {
      ...withMess(early, ["room-1"]),
      ...changingOn(...changes),
      players,
    }
    const states: GameState[] = [start]
    // Who is away stays so.
    const inputs = Object.fromEntries(
      players.flatMap(({ id, away }) =>
        away ? [[id, { ...NO_INPUT, away: "briefly" as const }]] : [],
      ),
    )
    while (minutesOf(states.at(-1)!) < day * DAY + 12 * HOUR)
      states.push(tick(innWorld, states.at(-1)!, inputs))
    return states
  }
  /** All that she says on it, each once. */
  const saidIn = (states: readonly GameState[]) => [
    ...new Set(states.flatMap((state) => saysOf(state)?.line ?? [])),
  ]
  const met = dayWith([day], [inLobby, upstairs])

  it.each([
    ["given", [day], OF_FULL],
    ["back from", [day - 1, day], OF_SHORT],
  ] as const)(
    "is said once, to who is in the lobby as she comes in: %s full days",
    (_, changes, line) => {
      const states = dayWith(changes, [upstairs, inLobby])
      const first = states.find(saysOf)!
      expect(roomAt(innWorld, first.maid.here!.place)).toBe(LOBBY)
      expect(saidIn(states)).toEqual([line])
      const since = states.flatMap((state) => saysOf(state)?.since ?? [])
      expect(new Set(since).size).toBe(1)
      expect(stateOf(first, innWorld)).toBe(first)
      // In words, and not only as a murmur, also behind the desk
      const { place } = first.maid.here!
      const { desk, counter } = innWorld
      for (const listener of [desk, middleOf(counter!.behind)])
        expect(
          heardAt(innWorld, {}, listener, place, CONFIG, line),
        ).toBeGreaterThan(0.9)
    },
  )

  it("has her stop for it, and get on with her work", () => {
    const first = met.findIndex(saysOf)
    const { place } = met[first].maid.here!
    const [next, ...later] = met.slice(first + 1)
    expect(next.maid.here!.place).toEqual(place)
    expect(later.some(({ maid }) => maid.here?.busy)).toBe(true)
  })

  it("isn't said on days without a change", () => {
    for (const hours of [[], [day - 1], [day - 2, day - 1]])
      expect(saidIn(dayWith(hours, [inLobby]))).toEqual([])
  })

  it.each<[string, GameState["players"][number]]>([
    ["upstairs", upstairs],
    ["away", { ...inLobby, away: true }],
  ])("waits until she is spoken to, with everybody %s", (_, player) => {
    const states = dayWith([day], [player])
    expect(saidIn(states)).toEqual([])
    const isByHer = (state: GameState) =>
      interactionsOf(innWorld, state, state.players[0], CONFIG).tap?.kind ===
      "chat"
    const beside = (state: GameState, ids: readonly string[]): GameState => ({
      ...state,
      players: ids.map((id) => ({ id, place: state.maid.here!.place })),
    })
    const there = states.find(
      (state) => state.maid.here && isByHer(beside(state, ["ann"])),
    )!
    // Both speak to her in the same step.
    const press = { ann: PRESS, bob: PRESS }
    for (const ids of [["ann"], IDS]) {
      const told = frozenTick(innWorld, beside(there, ids), press)
      expect(saysOf(told)?.line).toBe(OF_FULL)
      expect(stateOf(told, innWorld)).toBe(told)
      let state = told
      const says = saysOf(told)!
      const isOver = () => isSaidBy(says, state.step, CONFIG)
      while (!isOver() || !isByHer(beside(state, ids)))
        state = tick(innWorld, state, {})
      const again = frozenTick(innWorld, beside(state, ids), press)
      expect(saysOf(again)?.since).toBeGreaterThan(saysOf(told)!.since)
      expect(saysOf(again)?.line).not.toBe(OF_FULL)
    }
  })

  it("is left unsaid of what is taken back before she knows of it", () => {
    const start = shopping(firstDay, IDS)
    const agreed = rested(step(start, { ann: FULL }), "bob")
    const back = step(agreed, { bob: SHORT })
    const morning = (firstDay + 1) * DAY + 7 * HOUR
    const { maid } = step(at({ ...back, players: [inLobby] }, morning))
    expect(maid.shift).toBeDefined()
    expect(maid.tells).toBeUndefined()
  })
})
