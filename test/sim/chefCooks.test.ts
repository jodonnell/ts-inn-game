import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { ordersIn } from "@/src/sim/breakfast"
import { stateOf } from "@/src/sim/check"
import { stepsIn, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { cookedOn, isHot, trayIdsOf, traysLeft } from "@/src/sim/cooking"
import { CHEF } from "@/src/sim/hiring"
import { interactionsOf } from "@/src/sim/interaction"
import { isOnPass, passOf } from "@/src/sim/pass"
import { COURSES } from "@/src/sim/recipes"
import { innWorld as world } from "@/src/sim/rooms"
import { isOrderOn } from "@/src/sim/serving"
import type { Course, Dish, GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { middleOf } from "@/src/sim/world"
import { HUNGRY, inn, KITCHEN, MORNING } from "./breakfastTime"
import { DAY, HOUR, NO_TROUBLE } from "./saturday"
import { PRESS } from "./states"

/* How the chef works off the orders of a morning: see chefsWork.ts. */

const MIDNIGHT = MORNING * DAY
type Wish = readonly [Dish, number]

/** A morning before the chef comes, on which guests want these, each by an hour. */
const ordered = (
  wishes: readonly Wish[],
  change: Partial<GameState> = {},
): GameState => {
  const start = inn(
    MIDNIGHT + CONFIG.chef.comes - 5,
    { decided: MORNING },
    {
      rooms: Object.keys(world.guestRooms).slice(0, wishes.length),
      players: { ann: world.rooms.lobby.markers.desk },
    },
  )
  expect(start.guests).toHaveLength(wishes.length)
  return {
    ...start,
    troubles: { ...NO_TROUBLE.troubles, day: MORNING },
    chef: { hired: [MORNING] },
    guests: start.guests.map((guest, i) => ({
      ...guest,
      breakfast: { what: wishes[i][0], by: MIDNIGHT + wishes[i][1] * HOUR },
    })),
    ...change,
  }
}

const orderOf = (state: GameState, guest: string) =>
  ordersIn(state).find((each) => each.guest === guest)
/** The trays that are ready on the pass, with whose they are. */
const readyIn = (state: GameState) =>
  Object.entries(state.trays).flatMap(([id, tray]) => {
    const order = tray.for === undefined ? null : orderOf(state, tray.for)
    return order && isOnPass(world, tray, CONFIG) && isOrderOn(order, tray)
      ? [{ id, tray, order }]
      : []
  })

/** Hands each its breakfast as soon as they are up for it, and takes the tray to the sink. */
const served = (state: GameState): GameState => {
  const now = timeOf(state, CONFIG)
  const [first] = readyIn(state).filter(
    ({ order }) => now >= order.by - CONFIG.breakfast.wakesBefore,
  )
  if (!first) return state
  const { [first.id]: _, ...trays } = state.trays
  void _
  const { sink = 0 } = state.kitchen!
  return {
    ...{ ...state, trays },
    kitchen: { ...state.kitchen!, sink: sink + 1 },
    guests: state.guests.map((guest) => {
      if (guest.id !== first.order.guest) return guest
      const { breakfast, ...fed } = guest
      void breakfast
      return fed
    }),
  }
}

type Played = Readonly<{
  states: readonly GameState[]
  /** Each tray as it was first ready, in this order. */
  ready: readonly (ReturnType<typeof readyIn>[number] & { at: GameState })[]
}>
const play = (
  start: GameState,
  until: number,
  between: (state: GameState) => GameState = (state) => state,
): Played => {
  const states = [start]
  const ready: Played["ready"][number][] = []
  while (timeOf(states.at(-1)!, CONFIG) < MIDNIGHT + until * HOUR) {
    const next = tick(world, between(states.at(-1)!), {}, HUNGRY)
    states.push(next)
    for (const each of readyIn(next))
      if (!ready.some(({ order }) => order.guest === each.order.guest))
        ready.push({ ...each, at: next })
  }
  return { states, ready }
}
/** How often something was begun. */
const begunIn = (states: readonly GameState[], course: Course) =>
  states.filter(
    ({ kitchen }, i) =>
      kitchen?.[course] !== undefined &&
      states[i - 1]?.kitchen?.[course] !== kitchen[course],
  ).length
const allTrays = ({ trays, kitchen }: GameState) =>
  traysLeft({ trays, kitchen }, CONFIG) +
  Object.keys(trays).length +
  Object.keys(kitchen?.eaten ?? {}).length +
  (kitchen?.sink ?? 0) +
  (kitchen?.rack ?? 0)

const WISHES: readonly Wish[] = [
  ["eggs", 8.75],
  ["toast", 7],
  ["both", 8],
]
const alone = play(ordered(WISHES), 7.95)

describe("a morning of orders", () => {
  it("has each on the pass before it is due, what is due first ahead", () => {
    const { ready } = play(ordered(WISHES), 8.7)
    expect(ready.map(({ order }) => order.what)).toEqual([
      ...["toast", "both", "eggs"],
    ])
    for (const { at, order, tray } of ready) {
      expect(timeOf(at, CONFIG)).toBeLessThan(order.by - 15)
      expect(COURSES.every((course) => tray[course] !== "burnt")).toBe(true)
      const due = at.step + stepsIn(order.by - timeOf(at, CONFIG), CONFIG)
      expect(isHot(tray, due - 1, CONFIG)).toBe(true)
    }
  })

  it("has him make nothing twice", () => {
    const { states } = play(ordered(WISHES), 8.7)
    expect(begunIn(states, "toast")).toBe(2)
    expect(begunIn(states, "eggs")).toBe(2)
  })

  it("lets a player pick up what is ready, and says still whose it is", () => {
    const state = alone.states.at(-1)!
    const [{ id, order, tray }] = readyIn(state)
    const pass = passOf(world)!
    const place = {
      x: middleOf(
        tray.kind === "floor"
          ? { ...tray, ...CONFIG.breakfast.traySize }
          : pass,
      ).x,
      y: pass.y - CONFIG.playerHalfSize - 1,
    }
    const [ann] = state.players
    const there = { ...state, players: [{ ...ann, place }] }
    const { tap } = interactionsOf(world, there, there.players[0], CONFIG)
    expect(tap).toMatchObject({ kind: "pickUp", id })
    const next = tick(
      ...([world, there] as const),
      ...([{ ann: PRESS }, HUNGRY] as const),
    )
    expect(next.trays[id]).toMatchObject({ by: "ann", for: order.guest })
  })

  it("is right in every state, and saved wherever he is", () => {
    for (const state of alone.states.filter((_, i) => i % 41 === 0)) {
      expect(stateOf(state, world)).toBe(state)
      expect(readSave(writeSave(state))).toEqual({ ok: true, state })
      expect(allTrays(state)).toBe(trayIdsOf(CONFIG).length)
    }
  })
})

describe("a morning of more orders than there are trays", () => {
  const many: readonly Wish[] = [
    ["both", 7.25],
    ["toast", 7.5],
    ["both", 7.5],
    ["eggs", 8.25],
  ]
  const { states, ready } = play(ordered(many), 11.5, served)

  it("is served hot to all of them, as he washes up in between", () => {
    expect(ready).toHaveLength(many.length)
    for (const { at, order } of ready)
      expect(timeOf(at, CONFIG)).toBeLessThan(order.by)
  })

  it("never has anything burn, and all trays are clean on the shelf when he goes", () => {
    for (const state of states)
      for (const course of COURSES)
        expect(cookedOn(state, course, CONFIG)).not.toBe("burnt")
    const last = states.at(-1)!
    expect(last.chef?.here).toBeUndefined()
    expect(traysLeft(last, CONFIG)).toBe(CONFIG.breakfast.trays)
    expect(JSON.stringify(last.trays)).not.toContain(CHEF)
  })
})

it("begins nothing that there is nothing left for", () => {
  const start = ordered([
    ["both", 7.25],
    ["toast", 7.75],
  ])
  const kitchen = { ...start.kitchen!, left: { eggs: 0 } }
  const { states, ready } = play({ ...start, kitchen }, 7.6)
  expect(ready.map(({ order }) => order.what)).toEqual(["toast"])
  expect(begunIn(states, "eggs")).toBe(0)
  expect(begunIn(states, "toast")).toBe(1)
})

describe("the chef and a player in one kitchen", () => {
  const minutesAgo = (state: GameState, minutes: number) =>
    state.step - stepsIn(minutes, CONFIG)
  const carried = (by: string) => ({ kind: "carried", by }) as const
  const [{ takes, burnsAfter }] = CONFIG.recipes.eggs.steps
  /** The first morning after he has come in, with nobody waiting for anything. */
  const idle = play(ordered([]), 6.2).states.at(-1)!
  /** The same with orders, as he hasn't begun on any. */
  const busy = play(ordered([["eggs", 8]]), 6.2).states.at(-1)!
  const lastOf = (start: GameState, until: number) =>
    play(start, until).states.at(-1)!

  it("puts what a player has begun on a tray, and doesn't begin another", () => {
    const eggs = minutesAgo(busy, 0)
    const start = { ...busy, kitchen: { ...busy.kitchen!, eggs } }
    const { states, ready } = play(start, 7.9)
    // Only those of the player
    expect(begunIn(states, "eggs")).toBe(1)
    expect(ready).toHaveLength(1)
  })

  it("doesn't make what a player has on a tray in hand", () => {
    const since = busy.step
    const trays = {
      "breakfast-tray-1": { ...carried("ann"), eggs: "good", since },
    } as const
    const { states } = play({ ...busy, trays }, 7.9)
    expect(begunIn(states, "eggs")).toBe(0)
  })

  it("makes it anew if that was left standing somewhere and got cold", () => {
    const { x, y } = world.rooms.lobby.markers.desk
    const trays = {
      "breakfast-tray-1": {
        ...({ kind: "floor", x, y } as const),
        ...({ eggs: "good", since: busy.step } as const),
      },
    } as const
    const { states, ready } = play({ ...busy, trays }, 7.9)
    expect(begunIn(states, "eggs")).toBe(1)
    expect(ready).toHaveLength(1)
  })

  it("takes the pan to the trash and back if somebody has let eggs burn", () => {
    const eggs = minutesAgo(idle, takes + burnsAfter! + 1)
    const start = { ...idle, kitchen: { ...idle.kitchen!, eggs } }
    const { states } = play(start, 6.7)
    expect(states.some(({ trays }) => trays.pan?.eggs === "burnt")).toBe(true)
    expect(states.at(-1)!.trays).toEqual({})
    expect(states.at(-1)!.kitchen).toEqual(idle.kitchen)
  })

  it("leaves a player's eggs alone that nobody has ordered", () => {
    const eggs = minutesAgo(idle, takes + 1)
    const start = { ...idle, kitchen: { ...idle.kitchen!, eggs } }
    expect(lastOf(start, 6.4).kitchen?.eggs).toBe(eggs)
  })

  it("never burns his own, also if nobody wants them any more", () => {
    const { states } = play(busy, 7)
    const cooking = states.find(({ kitchen }) => kitchen?.eggs !== undefined)!
    const guests = cooking.guests.map(({ breakfast: _, ...guest }) => {
      void _
      return guest
    })
    const last = (trays: GameState["trays"]) => {
      const all = play({ ...cooking, guests, trays }, 8).states
      for (const state of all)
        expect(cookedOn(state, "eggs", CONFIG)).not.toBe("burnt")
      return all.at(-1)!
    }
    expect(last({}).trays).toEqual({})
    // With no tray left he has to eat them.
    const inHand = Object.fromEntries(
      trayIdsOf(CONFIG).map((id, i) => [id, carried(`player-${i}`)]),
    )
    expect(last(inHand).kitchen?.eggs).toBeUndefined()
  })

  it("washes up what is left on the floor of the kitchen", () => {
    const { x, y } = world.rooms[KITCHEN].markers.entrance
    const tray = { kind: "floor", x, y, used: true } as const
    const last = lastOf({ ...idle, trays: { "breakfast-tray-2": tray } }, 6.8)
    expect(traysLeft(last, CONFIG)).toBe(CONFIG.breakfast.trays)
  })

  it("goes at noon with empty hands, though a tray is still out", () => {
    const eaten = {
      "breakfast-tray-1": { room: "room-2", until: MIDNIGHT + 6.5 * HOUR },
    }
    const start = { ...idle, kitchen: { ...idle.kitchen!, eaten } }
    const { states } = play(start, 12.5)
    const { comes, goes } = CONFIG.chef
    expect(comes).toBeLessThan(goes)
    const before = states.find(
      (state) => timeOf(state, CONFIG) >= MIDNIGHT + goes - 5,
    )
    expect(before?.chef?.here?.sits).toBe(true)
    expect(states.at(-1)!.chef?.here).toBeUndefined()
  })
})
