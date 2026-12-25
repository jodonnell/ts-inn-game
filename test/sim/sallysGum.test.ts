import { describe, expect, it } from "vitest"
import { readSave, writeSave } from "@/src/save/format"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import {
  changeExtra,
  endIdOf,
  NO_EXTRAS,
  wageOn,
  wagesUntil,
} from "@/src/sim/extras"
import { GUM, grumble, GRUMBLES, OF_EXTRAS } from "@/src/sim/grumbling"
import { innWorld as world } from "@/src/sim/rooms"
import { waresFor } from "@/src/sim/shop"
import type { GameState } from "@/src/sim/state"
import { emptyInn, playUntil, withMess } from "./sallysDay"
import { DAY, HOUR, minutesOf } from "./saturday"

/*
 * Gum for Sally, by the day, so that she smokes for less long: see extras.ts and maid.ts.
 */

const { firstDay, wage, smokes, extras } = CONFIG.maid
const { perDay, smokesPercent } = extras.gum
const day = firstDay + 1
const GIVEN: GameState["extras"] = { ...NO_EXTRAS, gum: [day] }

/** Every state of a day on which she has a room to do, from before she comes. */
const wholeDay = (extras: GameState["extras"], seed = 1) => {
  const start = withMess(emptyInn(day, 9 * HOUR, seed), ["room-1"])
  const player = { id: "ann", place: world.desk }
  return playUntil(
    { ...start, extras, players: [player] },
    day * DAY + 16 * HOUR,
  )
}
/** For how many minutes she smokes each time that she does. */
const breaksIn = (states: readonly GameState[]) => {
  const all = new Map<number, number>()
  for (const state of states) {
    const until = state.maid.here?.smokes
    if (typeof until === "number" && !all.has(until))
      all.set(until, until - minutesOf(state))
  }
  return [...all.values()]
}

describe("a day with gum for Sally", () => {
  it("costs more, from the next one on, until it is taken back", () => {
    const agreed = {
      extras: changeExtra({ extras: NO_EXTRAS }, "gum", day - 1),
    }
    expect(agreed.extras).toEqual(GIVEN)
    expect(wageOn(agreed, day - 1, CONFIG)).toBe(wage)
    expect(wageOn(agreed, day, CONFIG)).toBe(wage + perDay)
    const back = { extras: changeExtra(agreed, "gum", day) }
    expect(wageOn(back, day + 1, CONFIG)).toBe(wage)
    expect(
      wagesUntil(back, day + 1, CONFIG) -
        wagesUntil({ extras: NO_EXTRAS }, day + 1, CONFIG),
    ).toBe(perDay)
  })

  it("has her smoke half as long", () => {
    expect(smokesPercent).toBe(50)
    const [without, withGum] = [NO_EXTRAS, GIVEN].map((extras) =>
      [1, 2, 3].flatMap((seed) => breaksIn(wholeDay(extras, seed))),
    )
    expect(without.length).toBeGreaterThan(0)
    expect(withGum.length).toBeGreaterThan(0)
    for (const minutes of without)
      expect(minutes).toBeGreaterThanOrEqual(smokes.from - 1)
    for (const minutes of withGum)
      expect(minutes).toBeLessThanOrEqual((smokes.to * smokesPercent) / 100)
  })

  it("has her complain of it as she comes in, and of losing it", () => {
    const linesIn = (extras: GameState["extras"]) =>
      new Set(wholeDay(extras).map(({ maid }) => maid.here?.says?.line))
    expect(linesIn(GIVEN)).toContain(OF_EXTRAS.gum.given)
    const back = { ...NO_EXTRAS, gum: [day - 1, day] }
    expect(linesIn(back)).toContain(OF_EXTRAS.gum.taken)
    expect(linesIn(NO_EXTRAS)).not.toContain(OF_EXTRAS.gum.given)
  })

  it("has her complain of it to who speaks to her too, now and then", () => {
    const states = wholeDay(GIVEN)
    const at = states.find(
      ({ maid }) => maid.here && !maid.tells && maid.here.room !== undefined,
    )!
    const saidAt = (extras: GameState["extras"]) =>
      new Set(
        Array.from({ length: 12 }, (_, i) => {
          const state = { ...at, extras, step: at.step + i }
          return grumble(state, state.maid, CONFIG).here?.says?.line
        }),
      )
    const said = saidAt(GIVEN)
    for (const line of GUM) expect(said).toContain(line)
    for (const line of GUM) expect(saidAt(NO_EXTRAS)).not.toContain(line)
    expect([...GRUMBLES.working].some((line) => said.has(line))).toBe(true)
  })

  it("can be saved, and is refused for a day that is still to come", () => {
    const state = wholeDay(GIVEN).find(({ maid }) => maid.here)!
    expect(stateOf(state, world)).toBe(state)
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
    const read = (gum: unknown) =>
      stateOf({ ...state, extras: { ...NO_EXTRAS, gum } } as GameState, world)
    expect(read([day, day + 1])).not.toBeNull()
    expect(read([day + 2])).toBeNull()
    expect(read("x")).toBeNull()
  })
})

it("is in the shop, to be agreed on and taken back", () => {
  const evening = emptyInn(day - 1, 22 * HOUR)
  const ann = { id: "ann", place: world.desk, inBed: day - 1 }
  const idsWith = (extras: GameState["extras"]) =>
    waresFor(world, { ...evening, extras }, ann, CONFIG).map(({ id }) => id)
  expect(idsWith(NO_EXTRAS)).toContain("gum")
  expect(idsWith(GIVEN)).toContain(endIdOf("gum"))
  expect(idsWith(GIVEN)).not.toContain("gum")
})
