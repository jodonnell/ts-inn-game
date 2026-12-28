import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/sim/check"
import { CONFIG, type Config } from "@/src/sim/config"
import { cleanersIn, CHEF, LYLE } from "@/src/sim/hiring"
import { SALLY } from "@/src/sim/housework"
import { carriedBy } from "@/src/sim/litter"
import type { AtInn, LivingIn } from "@/src/sim/livingIn"
import { innWorld as world } from "@/src/sim/rooms"
import { wagesOf } from "@/src/sim/money"
import { seatWith } from "@/src/sim/seats"
import { waresFor } from "@/src/sim/shop"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { isInStreet } from "@/src/sim/world"
import { isFullyClean } from "@/src/sim/faults"
import { DAY, HOUR, minutesOf, QUIET_DAYS } from "./saturday"
import { emptyInn, withMess } from "./sallysDay"

/* Who works at the inn and lives there, rather than being hired: the inn is told of them for each step. */

const livingIn = (...residentStaff: Config["residentStaff"]): Config => ({
  ...QUIET_DAYS,
  residentStaff,
})
const day = CONFIG.maid.firstDay
const start = day * DAY + 9 * HOUR
const { beside } = seatWith(world, world.seats[0].id)!
const works: AtInn = { place: beside, until: start + 8 * HOUR }

/** So many steps, in each of which the inn is told this of them, or that they don't work. */
const play = (
  state: GameState & LivingIn,
  who: string,
  steps: number,
  config: Config,
  told: (now: GameState) => AtInn | undefined = () => works,
): readonly GameState[] => {
  const all: GameState[] = [state]
  for (let i = 0; i < steps; i += 1) {
    const at = told(all.at(-1)!)
    const { atInn: _, ...next } = tick(
      ...([
        world,
        { ...all.at(-1)!, ...(at && { atInn: { [who]: at } }) },
      ] as const),
      ...([{}, config] as const),
    ) as GameState & LivingIn
    void _
    all.push(next)
  }
  return all
}

describe("Sally, who lives in", () => {
  const config = livingIn(SALLY)
  const inn = withMess(emptyInn(day, 9 * HOUR), ["room-2"])
  const until = (isSo: (state: GameState) => boolean) => {
    let now: GameState = inn
    for (let i = 0; i < 6000 && !isSo(now); i += 1)
      now = play(now, SALLY, 1, config).at(-1)!
    expect(isSo(now)).toBe(true)
    return now
  }

  it("never comes in from the street, whatever the hour", () => {
    const all = play(inn, SALLY, 2500, config, () => undefined)
    expect(minutesOf(all.at(-1)!)).toBeGreaterThan(
      day * DAY + CONFIG.maid.comes.to,
    )
    expect(all.some(({ maid }) => maid.here)).toBe(false)
  })

  it("begins from where she is, and makes up a room as ever", () => {
    const [, first] = play(inn, SALLY, 1, config)
    expect(first.maid.here!.place).toEqual(beside)
    const done = until((state) => isFullyClean(world, state, "room-2"))
    expect(stateOf(done, world)).toBe(done)
  })

  it("stops at once where she is as she can't work any more, and puts down what she has", () => {
    const held = until((state) => carriedBy(state, SALLY) !== undefined)
    const all = play(held, SALLY, 60, config, () => undefined)
    expect(all.at(-1)!.maid.here).toBeUndefined()
    expect(carriedBy(all.at(-1)!, SALLY)).toBeUndefined()
    for (const state of all) expect(stateOf(state, world)).toBe(state)
    expect(
      all.some(({ maid }) => maid.here && isInStreet(world, maid.here.place)),
    ).toBe(false)
  })

  it("finishes the room she is on once her time is over, and is off from there", () => {
    const busy = until(
      ({ maid }) =>
        maid.here?.room !== undefined && carriedBy(inn, SALLY) === undefined,
    )
    const over = { ...works, until: Math.floor(minutesOf(busy)) }
    const all = play(busy, SALLY, 6000, config, () => over)
    const last = all.at(-1)!
    expect(last.maid.here).toBeUndefined()
    expect(isFullyClean(world, last, "room-2")).toBe(true)
    const there = all.findLast(({ maid }) => maid.here)!
    expect(isInStreet(world, there.maid.here!.place)).toBe(false)
  })

  it("stands still for as long as somebody talks to her", () => {
    const busy = until(({ maid }) => maid.here?.room !== undefined)
    const all = play(busy, SALLY, 40, config, () => ({ ...works, waits: true }))
    expect(all.at(-1)!.maid.here).toEqual(busy.maid.here)
  })
})

describe("what they cost", () => {
  const evening: GameState = {
    ...emptyInn(day, 20 * HOUR),
    kitchen: { opensOn: day },
  }
  const wings = Object.fromEntries(
    Object.keys(world.wings!).map((wing) => [wing, { opensOn: day }]),
  )
  const all = [SALLY, LYLE, CHEF, ...cleanersIn(CONFIG)] as const
  const forHire = (config: Config) =>
    waresFor(world, { ...evening, wings }, evening.players[0], config).flatMap(
      (ware) =>
        ware.kind === "hire"
          ? [ware.hand]
          : ware.kind === "extra"
            ? [SALLY]
            : [],
    )

  it("is nothing, and the shop has none of them, but all who are hired", () => {
    expect(new Set(forHire(CONFIG))).toEqual(new Set(all))
    for (const who of all) {
      const others = all.filter((each) => each !== who)
      expect(new Set(forHire(livingIn(who)))).toEqual(new Set(others))
    }
    expect(forHire(livingIn(...all))).toEqual([])
  })

  it("has Sally paid only if she is hired", () => {
    const { due } = wagesOf(evening, day, CONFIG)
    expect(due).toBe(CONFIG.maid.wage)
    expect(wagesOf(evening, day, livingIn(SALLY)).due).toBe(0)
  })
})
