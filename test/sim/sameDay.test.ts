import { describe, expect, it } from "vitest"
import { timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { startHotWater } from "@/src/sim/hotWater"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { startPriscilla } from "@/src/sim/priscilla"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Player } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { saidAside } from "@/src/sim/aside"
import { saysSoothing } from "@/src/sim/fedUp"
import { bringSnow, stepSnow } from "@/src/sim/snowballs"
import { saysInSnow } from "@/src/sim/snowTaps"
import { sendToddler } from "@/src/sim/toddler"
import { stagedEvening } from "./stagedEvening"
import { NINE, stormyMorning, untilStormy } from "./stormyDay"

/*
 * Two events come on most later days: here is what one does so that the other goes on, and
 * which are kept apart, as both want the same guests.
 */

const { SECOND, evening } = {
  SECOND: CONFIG.stepsPerSecond,
  evening: stagedEvening(world, { seed: 1, players: ["ann"] }),
}

const after = (start: GameState, seconds: number) => {
  let state = start
  for (let i = 0; i < seconds * SECOND; i += 1) state = tick(world, state, {})
  return state
}
const withRingOf = (id: string): GameState => ({
  ...evening,
  ring: { by: id, since: evening.step, work: 0 },
})
/** Whose room is as good as any other for it, but for a ring down its drain. */
const herOf = (state: GameState) =>
  startPriscilla(world, state, CONFIG).priscilla?.guest

it("lets nobody ask for a shower who is on her feet to give her things away", () => {
  const at = Math.floor(timeOf(evening, CONFIG))
  const short: GameState = {
    ...startHotWater(world, evening),
    troubles: { ...evening.troubles, due: [{ id: "hot-water", at }] },
  }
  const begun = startPriscilla(world, short, CONFIG)
  const { guest } = begun.priscilla!
  const later = after(begun, 8)
  expect(Object.keys(later.keepsakes).length).toBeGreaterThan(0)
  expect(later.guests.find(({ id }) => id === guest)?.shower).toBeUndefined()
  // The others do.
  expect(later.guests.some(({ shower }) => shower)).toBe(true)
})

it("has who lost a ring down the drain neither give things away nor look after a toddler", () => {
  const her = herOf(evening)!
  expect(herOf(withRingOf(her))).toBeDefined()
  expect(herOf(withRingOf(her))).not.toBe(her)
  const homeIn = (state: GameState) =>
    sendToddler(world, state, CONFIG).toddler?.home
  const home = homeIn(evening)
  const guard = evening.guests.find(({ room }) => room === home)!
  expect(homeIn(withRingOf(guard.id))).toBeDefined()
  expect(homeIn(withRingOf(guard.id))).not.toBe(home)
})

it("has nobody who only comes in for shelter be Priscilla", () => {
  const start = stormyMorning({ due: [NINE + 1] })
  const due = [{ id: "priscilla", at: NINE + 9 * 60 }]
  const comes = untilStormy(
    { ...start, troubles: { ...start.troubles, due } },
    ({ guests }) => guests.some(({ shelters }) => shelters),
  ).at(-1)!
  const stranger = comes.guests.find(({ shelters }) => shelters)!
  expect(stranger.look).not.toBe(CONFIG.keepsakes.look)
})

it("leaves who only came in for shelter alone while the hot water is short", () => {
  const at = NINE + 60
  const start = stormyMorning({ due: [NINE + 1] })
  const comes = untilStormy(start, ({ guests }) =>
    guests.some(({ shelters, plan }) => shelters && plan === "sit"),
  ).at(-1)!
  const due = [{ id: "hot-water", at }]
  const short = untilStormy(
    { ...comes, troubles: { ...comes.troubles, due } },
    (state) => timeOf(state, CONFIG) > at + 5,
  ).at(-1)!
  const stranger = short.guests.find(({ shelters }) => shelters)!
  expect(stranger.plan).toBe("sit")
  expect(stranger.busyUntil).toBeUndefined()
})

describe("what is said aside", () => {
  const [ann] = evening.players
  const since = evening.step
  const answered = { choice: "offerRoom5", since } as const
  const talk = {
    ...({ guest: evening.guests[0].id, line: "assigned" } as const),
    since: since + CONFIG.replySteps,
  } as const
  const inTalk: Player = { ...ann, talk, said: answered }
  const says = [
    ["by who throws snow", saysInSnow, { kind: "throwSnow", fighter: "a" }],
    ["by who soothes somebody", (each: Player) => saysSoothing(each, since)],
    ["by anybody else", (each: Player) => saidAside(each, "brr", since + 1)],
  ] as const

  it.each(says)(
    "isn't said in the place of an answer in a talk: %s",
    (...row) => {
      const [, say, tap] = row
      const speak = say as (
        player: Player,
        tap?: unknown,
        since?: number,
      ) => Player
      expect(speak(inTalk, tap, since + 1).said).toBe(answered)
      expect(speak(ann, tap, since + 1).said).toMatchObject({
        since: since + 1,
      })
    },
  )

  it("isn't by who is hit by a snowball, whose save would be refused", () => {
    const start = bringSnow(world, evening, CONFIG)
    const { place } = ann
    const ball = {
      ...{ by: "neighbor-1", from: place, to: place },
      ...{ since: start.step, lands: start.step + 1 },
    }
    const hit = (player: Player) =>
      stepSnow(
        world,
        {
          ...{ ...start, step: start.step + 1, players: [player] },
          snowFight: { ...start.snowFight!, balls: [ball] },
        },
        CONFIG,
      ).players[0]
    expect(hit(ann).said?.choice).toBe("brr")
    expect(hit(inTalk).said).toEqual(answered)
  })
})

describe("events that want the same guests at the same hour", () => {
  it.each([
    ["seance", "hot-water"],
    ["seance", "priscilla"],
  ])("are never on one day: %s and %s", (one, other) => {
    const [a, b] = [one, other].map((id) =>
      LATER_EVENTS.find((each) => each.id === id)!,
    )
    expect(
      [a.notWith?.includes(b.id), b.notWith?.includes(a.id)].some(Boolean),
    ).toBe(true)
  })
})
