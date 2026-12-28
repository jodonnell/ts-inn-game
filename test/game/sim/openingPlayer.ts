import { THINGS, thingsIn } from "@/src/game/sim/openingActs"
import type { WholeState } from "@/src/game/sim/state"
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
import { NO_INPUT } from "@/src/shared/sim/input"
import { middleOf } from "@/src/shared/sim/places"
import { momentOf } from "@/src/shared/sim/state"
import { generatorIn } from "@/src/sim/power"
import { innWorld } from "@/src/sim/rooms"
import { sharp } from "../../outside/town/sim/raidBots"
import { doing } from "../../outside/combat/sim/yard/play"
import { goAndPress, walkTo } from "./openingBot"

/* Players who know their way through the whole opening. */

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
export const inputFor = (state: WholeState, id: string, isFirst: boolean) => {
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
