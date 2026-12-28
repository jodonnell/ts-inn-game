import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG as CONFIG } from "@/src/game/sim/config"
import { eventInTown } from "@/src/game/sim/events/tryOut"
import { burnsInADay, isAtGenerator } from "@/src/game/sim/generator"
import type { WholeState } from "@/src/game/sim/state"
import { todayOf } from "@/src/sim/clock"
import { moneyOf } from "@/src/sim/money"
import { innWorld } from "@/src/sim/rooms"
import { findRoom } from "@/src/sim/world"
import { after, minuteOf, pressing, until, withAt, withTown } from "./days"

/* A guest who gets fuel out of the generator by night. */

const press = { ann: pressing }
const hoseOf = (state: WholeState) => state.town?.events?.hose
const thiefOf = (state: WholeState, who = hoseOf(state)!.who) =>
  state.guests.find(({ id }) => id === who)!
const tankOf = (state: WholeState) => state.town!.tank

// Out of the way, where nobody hears them.
const begins = until(
  eventInTown(innWorld, { seed: 5, players: ["ann"], event: "hose" }),
  (state) => hoseOf(state) !== undefined,
)
const siphons = until(begins, (state) => hoseOf(state)!.does === "siphons")
const caught = after(
  withAt(after(siphons, 200), thiefOf(siphons).place),
  1,
  press,
)
const heardOut = (state: WholeState): WholeState => {
  let now = state
  for (let i = 0; i < 6 && now.town!.events?.talks?.ann; i += 1)
    now = after(now, 1, press)
  return now
}

describe("a guest with a hose", () => {
  it("is a guest with a room, and none whom the town has do something else", () => {
    const { patient, teller } = begins.town!
    const who = thiefOf(begins)
    expect(who.room).not.toBeNull()
    expect([patient!.id, teller]).not.toContain(who.id)
  })

  it("goes to the generator by night, and gets half a day's fuel at most", () => {
    expect(minuteOf(siphons)).toBeGreaterThan(22 * 60)
    expect(isAtGenerator(innWorld, thiefOf(siphons).place, CONFIG)).toBe(true)
    expect(stateOf(siphons, innWorld)).not.toBeNull()
    const done = until(siphons, (state) => hoseOf(state)!.does === "back")
    const took = tankOf(siphons) - tankOf(done)
    expect(took).toBeGreaterThan(0)
    expect(took).toBeLessThanOrEqual(burnsInADay(siphons) / 2)
    expect(hoseOf(done)!.took).toBe(took)
  })

  it("leaves drops on the way to their door, which dry the next day", () => {
    const back = until(siphons, (state) => hoseOf(state)!.does === "hides")
    const rooms = hoseOf(back)!.drops.map((each) => findRoom(innWorld, each))
    const { room } = thiefOf(back)
    expect(rooms[0]).toBe(findRoom(innWorld, thiefOf(siphons).place))
    expect(new Set(rooms).size).toBeGreaterThan(1)
    expect(findRoom(innWorld, thiefOf(back).place)).toBe(room)
    expect(stateOf(back, innWorld)).not.toBeNull()
    const slept = after(back, 100)
    expect(stateOf(slept, innWorld)).not.toBeNull()
    const dry = until(
      { ...back, step: back.step + 14 * 60 * 12.5 },
      (state) => hoseOf(state) === undefined,
    )
    expect(dry.town!.tank).toBeGreaterThan(0)
  })

  it("stands still while somebody has words with them", () => {
    expect(caught.town!.events!.talks!.ann.line).toBe("hoseCaught")
    const later = after(caught, 100)
    expect(tankOf(later)).toBe(tankOf(caught))
    expect(thiefOf(later).place).toEqual(thiefOf(caught).place)
  })

  it("pays for it if one hears them out", () => {
    const paid = heardOut(caught)
    expect(moneyOf(paid)).toBeGreaterThan(moneyOf(caught))
    expect(tankOf(paid)).toBe(tankOf(caught))
    const who = hoseOf(paid)!.who
    const home = until(paid, (state) => hoseOf(state) === undefined)
    expect(findRoom(innWorld, thiefOf(home, who).place)).toBe(
      thiefOf(home, who).room,
    )
  })

  it("puts it back if one walks off, and leaves the next day", () => {
    const off = after(withAt(caught, innWorld.desk), 2)
    expect(tankOf(off)).toBe(tankOf(siphons))
    expect(thiefOf(off).checksOut).toBe(todayOf(off, CONFIG) + 1)
    expect(moneyOf(off)).toBe(moneyOf(caught))
  })

  it("can still be asked for the money the next day, or let be", () => {
    const back = until(siphons, (state) => hoseOf(state)!.does === "hides")
    const { who } = hoseOf(back)!
    const next = after({ ...back, step: back.step + 9 * 60 * 12.5 }, 1)
    expect(next.town!.events!.note?.id).toBe("hoseLess")
    const { abed: _, ...up } = thiefOf(next)
    void _
    const tired = { ...up.tired, isFalling: false }
    const { doing: __, ...awake } = { ...up, tired }
    void __
    const morning = {
      ...next,
      guests: next.guests.map((each) => (each.id === who ? awake : each)),
    }
    const asked = after(withAt(morning, awake.place), 1, press)
    expect(asked.town!.events!.talks?.ann.line).toBe("hoseFound")
    const paid = heardOut(asked)
    expect(moneyOf(paid)).toBeGreaterThan(moneyOf(asked))
    expect(hoseOf(paid)).toBeUndefined()
    const off = after(withAt(asked, innWorld.desk), 2)
    expect(hoseOf(off)).toBeUndefined()
    expect(moneyOf(off)).toBe(moneyOf(asked))
  })

  it("gets as far while all sleep, at whatever pace the night goes by", () => {
    const day = todayOf(begins, CONFIG)
    const players = begins.players.map((each) => ({ ...each, inBed: day }))
    const asleep = until(
      { ...begins, players },
      (state) => hoseOf(state)?.does === "hides",
    )
    const took = hoseOf(until(siphons, (s) => hoseOf(s)!.does === "back"))!.took
    expect(hoseOf(asleep)!.took).toBe(took)
    expect(hoseOf(asleep)!.drops.length).toBeGreaterThan(3)
  })

  it("doesn't begin with too little in the generator", () => {
    const poor = withTown(
      eventInTown(innWorld, { seed: 5, players: ["ann"], event: "hose" }),
      { tank: 100 },
    )
    const later = after(poor, 600)
    expect(hoseOf(later)).toBeUndefined()
  })
})
