import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { VISITOR } from "@/src/sim/ending"
import { NO_INPUT } from "@/src/shared/sim/input"
import { eveningBill, moneyOf } from "@/src/sim/money"
import { reservedIn } from "@/src/sim/morningPlan"
import { isPowerOut } from "@/src/sim/power"
import { askedOf, pageOf } from "@/src/sim/report"
import { innWorld as world } from "@/src/sim/rooms"
import { secondDay } from "@/src/sim/secondDay"
import { itemsIn } from "@/src/sim/shop"
import { createGame, type GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"

const begin = (seed: number, ...players: readonly string[]) =>
  secondDay(world, { seed, players })
const alone = begin(1, "ann")
const together = begin(1, "ann", "bob")

/** Everybody closes each page as soon as they can, and does nothing else. */
const step = (state: GameState): GameState =>
  tick(
    ...([world, state] as const),
    Object.fromEntries(
      state.players.map(({ id }) => {
        const asked = askedOf(world, state, id)
        const [choice] = asked && isReading(state, id) ? asked.choices : []
        return [id, choice ? { ...NO_INPUT, choice } : NO_INPUT]
      }),
    ),
  )
const isReading = ({ players }: GameState, id: string) =>
  players.some((each) => each.id === id && pageOf(each) !== null)
/** It fails for good if that takes more than a day and a half. */
const playUntil = (
  from: GameState,
  isSo: (state: GameState) => boolean,
): GameState => {
  let state = from
  while (!isSo(state)) {
    state = step(state)
    if (state.step > from.step + 1.5 * CONFIG.stepsPerDay)
      throw new Error("It never comes to that")
  }
  return state
}
const isUp = ({ players }: GameState) =>
  players.every(({ inBed }) => inBed === undefined)

describe.each([
  ["alone", alone],
  ["together", together],
])("a game that begins on the second day, %s", (_, begun) => {
  it("begins with the report on the first", () => {
    expect(todayOf(begun, CONFIG)).toBe(0)
    expect(begun.players.map(pageOf)).toEqual(begun.players.map(() => "report"))
    expect(stateOf(begun, world)).toBe(begun)
  })

  it("leaves something to spend in the shop once the bank is paid", () => {
    const { due } = eveningBill(begun, 0, CONFIG)
    expect(due).toBeGreaterThan(0)
    const shop = playUntil(begun, ({ players }) =>
      players.every((each) => pageOf(each) === "shop"),
    )
    expect(moneyOf(shop)).toBe(moneyOf(begun) - due)
    const wares = askedOf(world, playUntil(shop, canBuy), "ann")?.choices ?? []
    expect(
      wares.some((id) => itemsIn(CONFIG).some((each) => each === id)),
    ).toBe(true)
  })

  it("goes on through the night to the morning of the second", () => {
    const morning = playUntil(begun, isUp)
    expect(todayOf(morning, CONFIG)).toBe(1)
    expect(stateOf(morning, world)).toBe(morning)
  })
})
const canBuy = (state: GameState) =>
  (askedOf(world, state, "ann")?.choices.length ?? 0) > 0

describe("the inn as it was left on the first day", () => {
  const fresh = createGame(world, { seed: 1, players: ["ann"] })
  const { guests, keys, payments } = alone

  it("has been paid by those who checked out, and they are gone", () => {
    const leaves = fresh.guests
      .filter(({ wasHere, checksOut }) => wasHere && checksOut <= 0)
      .map(({ id }) => id)
    expect(leaves).not.toEqual([])
    expect(payments.map(({ guest }) => guest)).toEqual(leaves)
    for (const id of leaves)
      expect(guests.map((guest) => guest.id)).not.toContain(id)
    expect(payments.every(({ amount }) => amount > 0)).toBe(true)
  })

  it("has a guest in each room, who has its key", () => {
    const { room: reserved } = reservedIn(world)!
    expect(keys[reserved]).toEqual({ kind: "guest", id: VISITOR })
    for (const { id, room } of guests)
      expect(keys[room!]).toEqual({ kind: "guest", id })
    // Both who slept there and who came on the day
    expect(new Set(guests.map(({ wasHere }) => wasHere === true)).size).toBe(2)
    expect(Object.values(keys)).not.toContain("rack")
  })

  it("is rid of what went wrong on that day", () => {
    const { goose, mice, power, wind, litter, mud } = alone
    expect(goose).toBe("gone")
    expect(new Set(Object.values(mice))).toEqual(new Set(["gone"]))
    expect(isPowerOut(alone)).toBe(false)
    expect(power).not.toBeNull()
    expect(wind?.over).toBeLessThan(alone.step)
    expect(mud).toEqual([])
    expect(Object.values(litter).map(({ kind }) => kind)).not.toContain("floor")
  })

  it("is still run down, but for what two get round to", () => {
    const mended = Object.keys(alone.boards)
    const broken = Object.values(world.rooms).flatMap(
      ({ boards = [] }) => boards,
    )
    expect(mended.length).toBeGreaterThan(0)
    expect(mended.length).toBeLessThan(broken.length / 2)
    expect(Object.keys(alone.webs).length).toBeGreaterThan(0)
  })
})

it("is another game with each seed, and the same with one", () => {
  expect(begin(1, "ann")).toEqual(alone)
  const others = [2, 3, 4].map((seed) => begin(seed, "ann"))
  const untilOf = ({ guests }: GameState) =>
    guests.map(({ checksOut, tired }) => [checksOut, tired])
  const all = [alone, ...others]
  expect(
    new Set(all.map((each) => JSON.stringify(untilOf(each)))).size,
  ).toBeGreaterThan(1)
  expect(new Set(all.map(({ random }) => random)).size).toBe(all.length)
  for (const each of others) expect(stateOf(each, world)).toBe(each)
})

it("goes on for days as any game does, with the rooms closed by the storm", () => {
  const LAST = 4
  let state = together
  for (let day = 1; day <= LAST; day += 1) {
    state = playUntil(state, isUp)
    expect(todayOf(state, CONFIG)).toBe(day)
    expect(stateOf(state, world)).toBe(state)
    state = playUntil(state, (each) => !isUp(each))
    expect(stateOf(state, world)).toBe(state)
  }
  const closes = Object.entries(world.guestRooms).flatMap(
    ([room, { closesOn }]) =>
      closesOn !== undefined && closesOn < LAST ? [room] : [],
  )
  expect(closes).not.toEqual([])
  expect(Object.keys(state.stormHit)).toEqual(expect.arrayContaining(closes))
}, 60_000)
