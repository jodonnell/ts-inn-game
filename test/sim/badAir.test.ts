import { describe, expect, it } from "vitest"
import { ACCUSED, FEELS, stepBadAir, WANTS_OUT } from "@/src/sim/badAir"
import { stateOf } from "@/src/sim/check"
import { dayOf, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { DIALOGUE, type LineId } from "@/src/sim/dialogue"
import { stayingIn } from "@/src/sim/outings"
import { innWorld } from "@/src/sim/rooms"
import type { GameState, Guest } from "@/src/sim/state"
import { reasonsOf, starsOf } from "@/src/sim/stays"
import { busyMorning } from "./busyMorning"
import { asleepSince, awakeSince, outOfBed } from "./tired"

/* What guests make of bad air, of which the inn is only told how bad it is. */

const morning = busyMorning(innWorld, { seed: 1, players: ["ann"] })
const NOW = timeOf(morning, CONFIG)
const TODAY = dayOf(NOW, CONFIG)
const awake = morning.guests
  .filter(({ plan }) => plan === "stay")
  .map((guest): Guest => ({
    ...stayingIn(outOfBed(guest), 0),
    ...awakeSince(NOW),
    ...{ doing: "reading", checksOut: TODAY + 5 },
  }))
const inn: GameState = { ...morning, guests: awake }

type Bad = 1 | 2 | 3
/** So many steps of only this rule. */
const wait = (state: GameState, badAir: Bad | undefined, steps: number) => {
  const all = [state]
  for (let i = 0; i < steps; i += 1) {
    const now = { ...all.at(-1)!, step: all.at(-1)!.step + 1 }
    all.push({
      ...now,
      ...stepBadAir(innWorld, { ...now, ...(badAir && { badAir }) }, CONFIG),
    })
  }
  return all
}
const LONG = 6 * CONFIG.badAir.speaksEvery
const saidIn = (states: readonly GameState[], lines: readonly LineId[]) => [
  ...new Set(
    states.flatMap(({ guests }) =>
      guests.flatMap(({ id, says }) =>
        says && lines.includes(says.line) ? [`${id} ${says.line}`] : [],
      ),
    ),
  ),
]
const ALL = [...FEELS, ...ACCUSED.flat(), ...WANTS_OUT]

describe("good air", () => {
  it("changes nothing at all", () => {
    expect(stepBadAir(innWorld, inn, CONFIG)).toEqual({})
  })
})

describe("air that gets bad", () => {
  it("makes all who are in dizzy at once, and nobody who is out", () => {
    const [one, ...others] = awake
    const { doing: _, ...gone } = one
    void _
    const out: Guest = { ...gone, plan: "out", place: innWorld.wayOut! }
    const { guests } = wait({ ...inn, guests: [out, ...others] }, 1, 1).at(-1)!
    expect(guests.map(({ dizzy }) => dizzy === true)).toEqual([
      false,
      ...others.map(() => true),
    ])
  })

  it("is over with it, and nobody minds what was only that", () => {
    const later = wait(wait(inn, 1, LONG).at(-1)!, undefined, 1).at(-1)!
    for (const guest of later.guests) {
      expect(guest.dizzy).toBeUndefined()
      expect(reasonsOf(guest, CONFIG)).not.toContain("badAir")
    }
  })

  it("has them say so now and then, who are awake", () => {
    const said = saidIn(wait(inn, 1, LONG), ALL)
    expect(said.length).toBeGreaterThan(2)
    expect(saidIn(wait(inn, 1, LONG), FEELS)).toEqual(said)
    const asleep = awake.map((each) => ({ ...each, ...asleepSince(NOW) }))
    expect(saidIn(wait({ ...inn, guests: asleep }, 1, LONG), ALL)).toEqual([])
  })
})

describe("worse air", () => {
  const states = wait(inn, 2, LONG)

  it("sets them against each other: one shouts, and another shouts back", () => {
    const accusers = saidIn(
      states,
      ACCUSED.map(([line]) => line),
    )
    const replies = saidIn(
      states,
      ACCUSED.map(([, line]) => line),
    )
    expect(accusers.length).toBeGreaterThan(1)
    expect(replies.length).toBeGreaterThan(1)
    for (const line of ACCUSED.flat())
      expect(DIALOGUE[line].isShouted).toBe(true)
    // Never by one alone
    const [one] = awake
    const alone = wait({ ...inn, guests: [one] }, 2, LONG)
    expect(saidIn(alone, ACCUSED.flat())).toEqual([])
    expect(saidIn(alone, FEELS).length).toBeGreaterThan(0)
  })

  it("is minded for good, and costs stars", () => {
    const later = wait(states.at(-1)!, undefined, 1).at(-1)!
    later.guests.forEach((guest, i) => {
      expect(reasonsOf(guest, CONFIG)).toContain("badAir")
      expect(starsOf(guest, CONFIG)).toBeLessThan(starsOf(awake[i], CONFIG))
    })
  })

  it("has nobody leave early yet", () => {
    for (const { checksOut } of states.at(-1)!.guests)
      expect(checksOut).toBe(TODAY + 5)
  })
})

describe("the worst of it", () => {
  const states = wait(inn, 3, LONG)

  it("has all of them leave the next day, and say so", () => {
    for (const { checksOut } of states[1].guests)
      expect(checksOut).toBe(TODAY + 1)
    expect(saidIn(states, WANTS_OUT).length).toBeGreaterThan(0)
  })

  it("keeps nobody for longer who leaves today", () => {
    const guests = awake.map((each) => ({ ...each, checksOut: TODAY }))
    for (const { checksOut } of wait({ ...inn, guests }, 3, 1).at(-1)!.guests)
      expect(checksOut).toBe(TODAY)
  })

  it("can be sent to a friend's window", () => {
    expect(stateOf(states.at(-1)!, innWorld)).not.toBeNull()
  })
})
