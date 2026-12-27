import { describe, expect, it } from "vitest"
import { stepArrivals } from "@/src/sim/arrivals"
import { stateOf } from "@/src/sim/check"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import { CONFIG, type Config } from "@/src/sim/config"
import { stepShouts } from "@/src/sim/outage"
import {
  cutPower,
  cutSince,
  isOutOfFuel,
  isPowerOut,
  runDry,
} from "@/src/sim/power"
import { jobsIn } from "@/src/sim/jobs"
import { createGame, type GameState } from "@/src/sim/state"
import { middleOf, roomAt } from "@/src/sim/world"
import { stepWeather } from "@/src/sim/weather"
import { quietInn as world } from "../quietInn"
import { gameWith, IN_LOBBY } from "../ui/inn"
import { at } from "./saturday"

/* The power while there is nothing left to make it from: see the generator of the town. */

const lit = createGame(world, { seed: 1, players: ["ann"] })
const inHall = roomAt(world, middleOf(world.fuseBox!))
const fusesOf = (state: GameState) =>
  jobsIn(world, state, inHall, CONFIG).filter(({ type }) => type === "fuses")

describe("the power without fuel", () => {
  const dry = runDry(lit)

  it("is out, and no work on the fuse box brings it back", () => {
    expect(isOutOfFuel(lit)).toBe(false)
    expect(isPowerOut(dry) && isOutOfFuel(dry)).toBe(true)
    expect(isOutOfFuel(cutPower(lit))).toBe(false)
    expect(fusesOf(cutPower(lit))).toHaveLength(1)
    expect(fusesOf(dry)).toEqual([])
    expect(stateOf(dry, world)).not.toBeNull()
  })

  it("is out since when it was, however it came to that", () => {
    const struck = cutPower(lit)
    const later = runDry({ ...struck, step: struck.step + 100 })
    expect(isOutOfFuel(later)).toBe(true)
    expect(cutSince(later.power)).toBe(struck.step)
    expect(runDry(later)).toBe(later)
  })

  it("isn't put back by dry weather, as it is after lightning", () => {
    // A day without rain
    const sunny = at(lit, CONFIG.weather[0].from + MINUTES_PER_DAY)
    const struck = { ...cutPower(sunny), playFrom: 0 }
    expect(isPowerOut(stepWeather(struck, CONFIG))).toBe(false)
    const without = runDry({ ...sunny, playFrom: 0 })
    expect(stepWeather(without, CONFIG).power).toBe(without.power)
    const lights = { ...without, lightsBackAt: 0 }
    expect(isOutOfFuel(stepWeather(lights, CONFIG))).toBe(true)
  })

  it("leaves the sign out front dark, so that nobody comes in to ask for a room", () => {
    const NONE: Config = {
      ...CONFIG,
      arrivals: { ...CONFIG.arrivals, desperatePercent: 0 },
    }
    const early = { ...lit, guests: [], mud: [] }
    const due = at(early, early.arrivals.due[0] + 1)
    expect(stepArrivals(world, due, NONE).guests).toHaveLength(1)
    expect(stepArrivals(world, runDry(due), NONE).guests).toEqual([])
  })

  it("has nobody shout about the fuse box, which has nothing to do with it", () => {
    const { firstShout, shoutEvery } = CONFIG.power
    const inn = gameWith({ ann: { place: IN_LOBBY } }, {})
    const lines = (state: GameState) =>
      Array.from({ length: 30 }, (_, turn) => {
        const step = cutSince(state.power)! + firstShout + turn * shoutEvery
        return stepShouts(world, { ...state, step }, CONFIG).flatMap(
          ({ says }) => (says ? [says.line] : []),
        )
      }).flat()
    expect(lines(cutPower(inn))).toContain("tryTheFuseBox")
    expect(lines(runDry(inn))).not.toContain("tryTheFuseBox")
    expect(lines(runDry(inn))).toContain("cannotSeeMyHand")
  })
})
