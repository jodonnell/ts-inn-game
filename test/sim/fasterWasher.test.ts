import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG, type InnItemId } from "@/src/sim/config"
import { isRunning, shareDoneOf, tapLaundry } from "@/src/sim/laundry"
import { WOKEN_BY_NOISE } from "@/src/sim/singing"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Load } from "@/src/sim/state"
import { happinessOf, stayOf } from "@/src/sim/stays"
import { middleOf } from "@/src/sim/world"
import { asleepWith, roomsBy, wait, wakingBy } from "./racket"
import { minutesOf } from "./saturday"

/*
 * The faster washer, which is louder too: see laundry.ts and racket.ts.
 */

const { washes, loud } = CONFIG.innShop.fasterWasher
const WASHER = middleOf(
  world.rooms["supply-closet"].furniture.find(({ kind }) => kind === "washer")!,
)
const { near, far } = roomsBy(WASHER, loud.withinTiles)
const OWNED = ["fasterWasher"] as const

/** With sheets that are in it for so many more minutes, or none. */
const washing = (
  innOwns: readonly InnItemId[] = OWNED,
  minutes: number | null = washes,
): GameState => {
  const night = asleepWith(innOwns)
  const until = Math.floor(minutesOf(night)) + (minutes ?? 0)
  const washer: Load | null =
    minutes === null ? null : { sheets: 1, towels: 0, until }
  return { ...night, laundry: { ...night.laundry, washer } }
}
/** What it costs somebody in this room to be woken: more with a hangover. */
const costIn = ({ guests }: GameState, room: string) => {
  const { heardWasher, hungover } = CONFIG.stars
  const guest = guests.find((each) => each.room === room)!
  return heardWasher + (guest.hungover ? hungover : 0)
}
const happinessIn = ({ guests }: GameState, room: string) =>
  happinessOf(guests.find((each) => each.room === room)!)
const wokenIn = ({ guests }: GameState) =>
  guests
    .filter(({ heardWasher }) => heardWasher)
    .map(({ room }) => room)
    .sort()
const ALWAYS = wakingBy("fasterWasher", 100)

describe("the faster washer", () => {
  it("washes in half the time, and the old one doesn't", () => {
    expect(washes * 2).toBe(CONFIG.linen.washes)
    const lasts = (innOwns: readonly InnItemId[]) => {
      const night = asleepWith(innOwns, {
        linen: { "linen-1": { kind: "carried", by: "ann", is: "used" } },
      })
      const tap = { kind: "washLinen", machine: "washer" } as const
      const ann = { id: "ann", place: WASHER }
      const put = tapLaundry(world, night, tap, ann, CONFIG)
      expect(isRunning(put, "washer", CONFIG)).toBe(true)
      return put.laundry.washer!.until - Math.floor(minutesOf(night))
    }
    expect(lasts(OWNED)).toBeLessThanOrEqual(washes + 1)
    expect(lasts(OWNED)).toBeGreaterThanOrEqual(washes)
    expect(lasts([])).toBeGreaterThanOrEqual(CONFIG.linen.washes)
  })

  it("is half done after half of its own time", () => {
    const half = washing(OWNED, washes / 2)
    expect(shareDoneOf(half, "washer", CONFIG)).toBeCloseTo(0.5, 1)
  })

  it("wakes who sleeps near it while it runs, and nobody further away", () => {
    expect(near.length).toBeGreaterThan(0)
    expect(far.length).toBeGreaterThan(0)
    const start = washing()
    const after = wait(start, loud.every, ALWAYS)
    expect(wokenIn(after)).toEqual(near)
    for (const guest of after.guests) {
      if (!near.includes(guest.room!)) continue
      expect(guest.doing).toMatchObject({ upset: expect.any(Number) as number })
      expect(WOKEN_BY_NOISE).toContain(guest.says?.line)
      const [room, cost] = [guest.room!, costIn(start, guest.room!)]
      expect(cost).toBeLessThan(0)
      expect(happinessOf(guest)).toBe(happinessIn(start, room) + cost)
      expect(stayOf(guest)?.reasons).toContain("heardWasher")
    }
    expect(stateOf(after, world)).toBe(after)
    expect(readSave(writeSave(after))).toEqual({ ok: true, state: after })
  })

  it.each<[string, GameState]>([
    ["the old one", washing([])],
    ["it while it is empty", washing(OWNED, null)],
    ["it once it is done", washing(OWNED, 0)],
  ])("lets everybody sleep through %s", (_, start) => {
    const after = wait(start, loud.every, ALWAYS)
    expect(wokenIn(after)).toEqual([])
    // Nor is anything drawn for it.
    expect(after.random).toBe(start.random)
  })

  it("costs them once, however often it wakes them", () => {
    const start = washing(OWNED, 4 * washes)
    const twice = wait(start, 3 * loud.every, ALWAYS)
    for (const room of near)
      expect(happinessIn(twice, room)).toBe(
        happinessIn(start, room) + costIn(start, room),
      )
  })

  it("wakes only some, and is a matter of chance", () => {
    const { percent, every } = loud
    expect(percent).toBeGreaterThan(0)
    // How likely one is to sleep through all of a wash
    const sleeps = (1 - percent / 100) ** Math.floor(washes / every)
    expect(sleeps).toBeGreaterThan(0.3)
    expect(sleeps).toBeLessThan(0.8)
    expect(stepsIn(every, CONFIG)).toBeGreaterThan(1)
  })
})
