import { describe, expect, it } from "vitest"
import { stateOf } from "@/src/game/sim/check"
import { TOWN_CONFIG } from "@/src/game/sim/config"
import { firstMorning } from "@/src/game/sim/firstMorning"
import { openingInTown } from "@/src/game/sim/opening"
import { THINGS, thingsIn } from "@/src/game/sim/openingActs"
import type { OpeningPart, WholeState } from "@/src/game/sim/state"
import { tick } from "@/src/game/sim/tick"
import { arenaOf } from "@/src/outside/town/sim/arenaOf"
import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import {
  farBetween,
  TURN,
  wayOf,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import { TILE } from "@/src/outside/town/sim/place"
import { whatIn } from "@/src/outside/town/sim/packing"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { middleOf } from "@/src/shared/sim/places"
import { momentOf } from "@/src/shared/sim/state"
import { generatorIn } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { sharp } from "../../outside/town/sim/raidBots"
import { doing } from "../../outside/combat/sim/yard/play"
import { goAndPress, walkTo } from "./openingBot"

/* The whole opening, from the bed to the first morning, played by those who know the way. */

/** The one with fuel: see firstTrip.ts. */
const [CAR] = TOWN.cars!.toSorted(
  (one, other) =>
    farBetween(one.cap, middleOf(TOWN.home.door)) -
    farBetween(other.cap, middleOf(TOWN.home.door)),
)

/** What somebody does out there: to the car, siphons, sees to the enemy, and goes home. */
const outside = (state: WholeState, id: string): FightingInput => {
  const { yard, town } = state
  const night = town!.night!
  const own = yard!.fighters[id]
  const { cap, ...car } = CAR
  const beside = {
    x: cap.x + Math.sign(cap.x - car.x - car.width / 2) * 0.55 * TILE,
    y: cap.y,
  }
  const seen = Object.values(yard!.foes)
  const hasFuel = Object.values(night.packs).some((pack) =>
    whatIn(pack).includes("littleFuel"),
  )
  const [before] = TOWN.home.starts
  const door = middleOf(TOWN.home.door)
  if (hasFuel && seen.length === 0 && farBetween(own, before) < 1.5 * TILE)
    return doing({ aim: own.aim, way: wayTo(own, door) })
  const goal = hasFuel ? before : beside
  const isThere = farBetween(own, beside) < TILE / 2
  if (!hasFuel && isThere && seen.length === 0)
    return { ...NO_INPUT, interactHeld: true }
  const input = sharp({
    ...{ arena: arenaOf("street", 0), yard: yard!, own, id, goal },
    ...{ step: momentOf(state), seen, heard: [] },
  })
  // Caught at a corner of something, it goes to the side of that.
  const { fight } = input
  const isStuck =
    fight?.way !== undefined &&
    own.stands !== undefined &&
    momentOf(state) - own.stands > 4
  return isStuck
    ? { ...input, fight: { ...fight, way: wayOf(fight.way! + TURN / 4) } }
    : input
}

/** What each does who knows the way: of two, the first does it all, and the other comes along. */
const inputFor = (state: WholeState, id: string, isFirst: boolean) => {
  if (state.yard) return outside(state, id)
  const { at, took } = state.town!.opening!
  const { area } = generatorIn(innWorld)!
  if (at === "seeks") {
    const [next] = thingsIn(innWorld, state)
    if (took.length === THINGS.length)
      return walkTo(state, id, innWorld.wayOut!)
    return isFirst ? goAndPress(state, id, next.place) : NO_INPUT
  }
  if (!isFirst) return NO_INPUT
  if (at === "pours") return goAndPress(state, id, middleOf(area))
  if (at === "lights")
    return goAndPress(state, id, middleOf(innWorld.vacancy!.switch))
  return NO_INPUT
}

const played = (players: readonly string[], seed: number) => {
  let state = openingInTown(innWorld, { seed, players })
  const from = momentOf(state)
  const began: Partial<Record<OpeningPart | "out", number>> = {}
  for (let i = 0; i < 20 * 400; i += 1) {
    const { opening } = state.town!
    if (!opening) return { state, began, steps: momentOf(state) - from }
    began[state.yard ? "out" : opening.at] ??= momentOf(state) - from
    if (i % 200 === 0) expect(stateOf(state, innWorld)).not.toBeNull()
    const inputs: Inputs = Object.fromEntries(
      players.map((id, each) => [id, inputFor(state, id, each === 0)]),
    )
    state = tick(innWorld, state, inputs)
  }
  throw new Error(`It is never over: ${JSON.stringify(began)}`)
}

describe.each([[["ann"]], [["ann", "bob"]]])("the opening for %j", (all) => {
  const { state, began } = played(all, 5)

  it("goes through all of its parts, one after another", () => {
    const order = ["wakes", "seeks", "out", "pours", "lights", "title"] as const
    const times = order.map((part) => began[part]!)
    expect(times).toEqual(times.toSorted((one, other) => one - other))
  })

  it("comes to the title in less than four minutes", () => {
    const seconds = began.title! / TOWN_CONFIG.stepsPerSecond
    expect(seconds).toBeLessThan(4 * 60)
  })

  it("ends in the first morning, as for who has skipped it", () => {
    const morning = firstMorning(innWorld, { seed: 5, players: all })
    expect({ ...state, ahead: undefined }).toEqual(morning)
  })
})
