import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE } from "@/src/sim/dialogue"
import { interactionsOf } from "@/src/sim/interaction"
import { isRunning } from "@/src/sim/laundry"
import { SHOUTS } from "@/src/sim/outage"
import { stayingIn } from "@/src/sim/outings"
import { cutPower, isPowerOut } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { type GameState, type Guest } from "@/src/sim/state"
import { middleOf, roomAt, type Place } from "@/src/sim/world"
import { dusted } from "../dusted"
import { quietInn as world } from "../quietInn"
import { innWith, NOW, run, workAt } from "./chores"
import { minutesOf, NOBODY_COMES } from "./saturday"
import { asleepSince, atEase, awakeSince, onlyResting, outOfBed } from "./tired"
import { isSaidBy } from "@/src/sim/speech"
import { busyMorning } from "./busyMorning"

/*
 * What goes on while the power is out: see outage.ts.
 */

const SECOND = CONFIG.stepsPerSecond
const { workSteps, shoutEvery, firstShout } = CONFIG.power
const box = world.fuseBox!
const BY_BOX: Place = {
  x: middleOf(box).x,
  y: box.y + box.height + CONFIG.playerHalfSize + 1,
}

/** Everybody who sleeps in the inn at first, but up by now, and with nowhere to go. */
const awake = busyMorning(innWorld, { seed: 1, players: [] })
  .guests.filter(({ plan }) => plan === "stay")
  .map(({ busyUntil: _, craving: __, ...guest }): Guest => {
    void [_, __]
    return {
      ...{
        ...stayingIn(onlyResting(outOfBed(guest)), 0),
        restless: { ...atEase.restless, at: NOW },
      },
      ...awakeSince(NOW),
      ...{ doing: "reading", checksOut: 5, busyUntil: 10 ** 6 },
    }
  })
const inn = (change: Partial<GameState> = {}) =>
  innWith(
    { ann: BY_BOX },
    { ...dusted(world), ...NOBODY_COMES, guests: awake, ...change },
  )
const wait = (state: GameState, steps: number) => {
  const states = [state]
  for (let i = 0; i < steps; i += 1)
    states.push(run(states.at(-1)!, 1, () => ({})))
  return states
}
/** Everything that is shouted about it in these states, and by whom. */
const shoutedIn = (states: readonly GameState[]) => {
  const all = states.flatMap(({ guests }) =>
    guests.flatMap(({ id, says }) =>
      says && SHOUTS.some((line) => line === says.line)
        ? [{ id, ...says }]
        : [],
    ),
  )
  return [...new Map(all.map((each) => [each.since, each])).values()]
}
const LONG = firstShout + (SHOUTS.length + 1) * shoutEvery

describe("guests in their rooms", () => {
  it("shout now and then while the power is out, each something else, for all to hear", () => {
    const out = cutPower(inn())
    const states = wait(out, LONG)
    const shouts = shoutedIn(states)
    expect(shouts[0].line).toBe(SHOUTS[0])
    expect(new Set(shouts.map(({ line }) => line)).size).toBeGreaterThan(5)
    expect(new Set(shouts.map(({ id }) => id)).size).toBe(awake.length)
    for (const { line } of shouts) expect(DIALOGUE[line].isShouted).toBe(true)
    // One at a time
    for (const { guests, step } of states) {
      const now = guests.filter(
        ({ says }) => says && !isSaidBy(says, step, CONFIG),
      )
      expect(now.length).toBeLessThanOrEqual(1)
    }
  })

  it("stay in there, and give no star less for it", () => {
    const out = cutPower(inn())
    const after = wait(out, LONG).at(-1)!
    for (const guest of awake) {
      const now = after.guests.find(({ id }) => id === guest.id)!
      expect(now.plan).toBe("stay")
      expect(roomAt(world, now.place)).toBe(guest.room)
      expect(now.disturbed ?? now.woken).toBeUndefined()
    }
  })

  it("say nothing of it while it is on, nor once it is back", () => {
    expect(shoutedIn(wait(inn(), LONG))).toEqual([])
    const back = workAt(cutPower(inn()), ["ann"], workSteps)
    expect(isPowerOut(back)).toBe(false)
    const over = wait(back, 5 * SECOND).at(-1)!
    expect(shoutedIn(wait(over, LONG))).toEqual([])
    expect(shoutedIn([over])).toEqual([])
  })

  it("sleep through it, and those who are out know nothing of it", () => {
    const [sleeper, { doing: _, ...away }] = awake
    void _
    const guests: Guest[] = [
      { ...sleeper, ...asleepSince(NOW) },
      {
        ...{ ...away, plan: "out", place: world.wayOut! },
        busyUntil: NOW + 10 ** 5,
      },
    ]
    const states = wait(cutPower(inn({ guests })), LONG)
    expect(shoutedIn(states)).toEqual([])
    expect(states.at(-1)!.guests[0].doing).toBe("sleeping")
  })

  it("don't break off what they say to a player for it", () => {
    const [guest] = awake
    const from = cutPower(inn({ guests: [guest] }))
    const talk = { guest: guest.id, line: "asksForTowel", since: from.step }
    const [ann] = from.players
    const onPhone = {
      ...from,
      players: [{ ...ann, place: middleOf(world.phone!), talk } as typeof ann],
    }
    const talking = wait(onPhone, LONG).filter(({ players }) => players[0].talk)
    expect(talking.length).toBeGreaterThan(firstShout + 2 * shoutEvery)
    expect(shoutedIn(talking)).toEqual([])
  })
})

describe("guests who are downstairs", () => {
  const [inRoom] = awake
  const atDesk: Guest = {
    ...busyMorning(world, { seed: 1, players: [] }).guests[0],
    ...{ id: "waits", plan: "wait", place: world.desk },
  }
  const linesOf = (id: string, shouts: ReturnType<typeof shoutedIn>) =>
    shouts.filter((each) => each.id === id).map(({ line }) => line)

  it("shout as well, in turns with those in their rooms", () => {
    const out = cutPower(inn({ guests: [inRoom, atDesk] }))
    const shouts = shoutedIn(wait(out, 3 * shoutEvery))
    for (const { id } of [inRoom, atDesk])
      expect(linesOf(id, shouts).length).toBeGreaterThan(0)
  })

  it("say nothing of beds, and those in their rooms nothing of a crowd", () => {
    const [up, down] = [inRoom, atDesk].map((guest) =>
      linesOf(
        guest.id,
        shoutedIn(wait(cutPower(inn({ guests: [guest] })), LONG)),
      ),
    )
    expect(up).toContain("stubbedMyToe")
    expect(up).not.toContain("whoseHandIsThis")
    expect(down).toContain("whoseHandIsThis")
    expect(down).not.toContain("stubbedMyToe")
    // Something else each time, for as long as anybody takes to mend it
    expect(new Set(up.slice(0, 7)).size).toBe(7)
  })
})

describe("the washer and the dryer", () => {
  const LEFT = 20
  const load = (until: number) => ({ sheets: 1, towels: 1, until })
  const washing = () => {
    const state = inn({ guests: [] })
    const until = Math.floor(minutesOf(state)) + LEFT
    return {
      ...state,
      laundry: { ...state.laundry, washer: load(until), dryer: load(NOW - 5) },
    }
  }
  const minutes = (count: number) =>
    Math.ceil((count * CONFIG.stepsPerDay) / (24 * 60))
  const isOn = (state: GameState) => isRunning(state, "washer", CONFIG)

  it("stand still while the power is out, and go on for as long as was left", () => {
    const from = washing()
    expect(isOn(from)).toBe(true)
    expect(isOn(wait(from, minutes(LEFT + 1)).at(-1)!)).toBe(false)
    const dark = wait(cutPower(from), minutes(5 * LEFT)).at(-1)!
    expect(isOn(dark)).toBe(true)
    const back = workAt(dark, ["ann"], workSteps)
    expect(isPowerOut(back)).toBe(false)
    expect(isOn(wait(back, minutes(LEFT - 2)).at(-1)!)).toBe(true)
    expect(isOn(wait(back, minutes(LEFT + 1)).at(-1)!)).toBe(false)
    expect(stateOf(back, world)).not.toBeNull()
  })

  it("give back what was done before, and wash what is put in only later", () => {
    const dryer = world.rooms["supply-closet"].furniture.find(
      ({ kind }) => kind === "dryer",
    )!
    const place = {
      x: middleOf(dryer).x,
      y: dryer.y + dryer.height + CONFIG.playerHalfSize + 1,
    }
    const dark = wait(cutPower(washing()), SECOND).at(-1)!
    const there: GameState = { ...dark, players: [{ id: "ann", place }] }
    const tapOf = (state: GameState) =>
      interactionsOf(world, state, state.players[0], CONFIG).tap
    expect(tapOf(there)).toMatchObject({ kind: "takeDry" })
    const wet: GameState = {
      ...there,
      laundry: { ...there.laundry, dryer: null },
      linen: { "linen-1": { kind: "carried", by: "ann", is: "wet" } },
    }
    expect(tapOf(wet)).toMatchObject({ kind: "dryLinen" })
    const put = run(workAt(wet, ["ann"], 1), 1, () => ({}))
    expect(put.laundry.dryer).not.toBeNull()
    const later = wait(put, minutes(2 * CONFIG.linen.dries)).at(-1)!
    expect(isRunning(later, "dryer", CONFIG)).toBe(true)
    expect(stateOf(later, world)).not.toBeNull()
  })
})
