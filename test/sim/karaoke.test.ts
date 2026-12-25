import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { moneyOf } from "@/src/sim/money"
import { dayReportOf } from "@/src/sim/report"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { stayOf } from "@/src/sim/stays"
import { spotOf } from "@/src/sim/upgradeSpots"
import { middleOf } from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { asleepWith, roomsBy } from "./racket"
import { at, DAY, HOUR } from "./saturday"
import { asleepSince } from "./tired"

/*
 * The karaoke machine in the lobby: see karaoke.ts and racket.ts.
 */

const { from, until, takes, loud, price } = CONFIG.innShop.karaoke
const { near, far } = roomsBy(
  middleOf(spotOf(world, "karaoke")!.area),
  loud.withinTiles,
)
const OWNED = ["karaoke"] as const
/** On Saturday, before anybody has sung */
const EARLY = DAY + from - 1

/** At this time, with everybody asleep for an hour or so, and staying for days. */
const sleeping = (
  minutes: number,
  innOwns: GameState["innOwns"] = OWNED,
): GameState => {
  const night = asleepWith(innOwns)
  const day = Math.floor(minutes / DAY)
  const guests = night.guests.map((guest): Guest => {
    const { hungover: _, alarm: __, ...rested } = guest
    void [_, __]
    return {
      ...{ ...rested, checksOut: day + 3, decided: day, purpose: "rest" },
      ...asleepSince(minutes - HOUR),
    }
  })
  return {
    ...at({ ...night, guests }, minutes),
    maid: { ...night.maid, day },
    phone: { ...night.phone, day, calls: [] },
  }
}
const play = (
  start: GameState,
  minutes: number,
  config: Config = CONFIG,
): GameState => {
  let state = start
  for (let i = 0; i < stepsIn(minutes, config); i += 1)
    state = frozenTick(world, state, {}, config)
  expect(stateOf(state, world, config)).toBe(state)
  return state
}
const wokenIn = ({ guests }: GameState) =>
  guests
    .flatMap(({ room, heardKaraoke }) => (heardKaraoke ? [room!] : []))
    .sort()

describe("the karaoke machine", () => {
  it("earns money in each hour of the evening, and nothing before or after", () => {
    const evening = play(sleeping(EARLY), until - from + 2)
    const hours = (until - from) / HOUR
    expect(hours).toBeGreaterThan(1)
    expect(moneyOf(evening)).toBe(hours * takes)
    expect(dayReportOf(world, evening, 1, CONFIG).taken).toBe(hours * takes)
    expect(moneyOf(play(evening, HOUR + 1))).toBe(hours * takes)
    expect(moneyOf(play(sleeping(EARLY - 3 * HOUR), 2 * HOUR))).toBe(0)
    // It pays off in a few days, as all else that earns.
    expect(price / (hours * takes)).toBeGreaterThan(2)
    expect(price / (hours * takes)).toBeLessThan(5)
  })

  it("wakes everybody near the lobby, and nobody at the end of the hallway", () => {
    expect(near.length).toBeGreaterThan(0)
    expect(far.length).toBeGreaterThan(0)
    const evening = play(sleeping(EARLY), loud.every + 2)
    expect(wokenIn(evening)).toEqual(near)
    const guest = evening.guests.find(({ room }) => room === near[0])!
    expect(CONFIG.stars.heardKaraoke).toBeLessThan(0)
    expect(stayOf(guest)?.reasons).toContain("heardKaraoke")
    expect(readSave(writeSave(evening))).toEqual({ ok: true, state: evening })
  })

  it("lets them sleep once it is over", () => {
    const night = play(sleeping(DAY + until + 1), 2 * loud.every)
    expect(wokenIn(night)).toEqual([])
  })

  it("is silent on the evening of the first day, on which it is bought at the earliest", () => {
    const first = play(sleeping(from - 1), loud.every + HOUR)
    expect(wokenIn(first)).toEqual([])
    expect(moneyOf(first)).toBe(0)
  })

  it("does neither in an inn without it, nor in an empty one", () => {
    const without = play(sleeping(EARLY, []), loud.every + HOUR)
    expect(wokenIn(without)).toEqual([])
    expect(moneyOf(without)).toBe(0)
    const start = sleeping(EARLY)
    const keys = Object.fromEntries(
      Object.keys(start.keys).map((room) => [room, "rack" as const]),
    )
    const empty = play({ ...start, guests: [], keys }, HOUR + 2)
    expect(moneyOf(empty)).toBe(0)
  })
})
