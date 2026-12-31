import type { PilotInput } from "@/src/game/sim/spotter/input"
import { GOOD_FOR } from "@/src/game/sim/refuge/numbers"
import { restsFor } from "@/src/game/sim/spotter/gadgets"
import { codeChoice, codeOf } from "@/src/game/sim/spotter/lock"
import { HUNT } from "@/src/game/sim/spotter/numbers"
import { GADGETS, gadgetAt, KINDS } from "@/src/game/sim/spotter/places"
import {
  inReach,
  isVital,
  neededIn,
  seenIn,
} from "@/src/game/sim/spotter/scouting"
import { walkerOf } from "@/src/game/sim/spotter/seats"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import type { Sense } from "@/src/outside/combat/sim/raid/state"
import {
  along,
  farBetween,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import { gadgetBy } from "@/src/game/sim/spotter/drone"
import type { Foe } from "@/src/outside/combat/sim/yard/state"
import { outdoorsLeft } from "@/src/outside/town/sim/clock"
import { whatIn } from "@/src/outside/town/sim/packing"
import { blockAt } from "@/src/outside/town/sim/map/twisted"
import type { Spot } from "@/src/outside/town/sim/place"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { NO_INPUT, type Direction } from "@/src/shared/sim/input"
import { middleOf, type Point } from "@/src/shared/sim/places"
import { farHome, unread } from "./homeward"
import { isJustOut, saysOfCar } from "./patrol"
import type { Says } from "./state"
import { stillWanted } from "./wanted"

/*
 * A helper who flies the drone while the player walks. They look into what is near the walker,
 * draw away who gets close, and say what a friend would. They know what any pilot sees, and
 * everything of it is worked out anew from that in each step.
 */

const TILE = 3200
/** Somebody that near is drawn away, and that near the walker is told. */
const [MINDS, WARNS] = [22 * TILE, 14 * TILE]
/** What is set off so near to the walker would draw them there. */
const TOO_NEAR = 10 * TILE
/** So near to the walker they are told of a trap, and of the slow one. */
const [AT_FEET, COMES] = [5 * TILE, 14 * TILE]
/** How many steps a tile takes on the way home, and what they keep over. */
const [EACH_TILE, SPARE] = [7.5, 600]
/** How high it flies: where it isn't noticed, or right where it is. */
const [HIGH, LOW] = [430, 380]
/** So near is as good as there, along each axis. */
const THERE = 1.2 * TILE
/** Of two things they name that which is nearer, but all that isn't vital as if it were so many times as far. */
const PASSES = 2.5
/** They give the code at one of every so many steps. */
const THINKS = 160
/** It asks for something every so many steps. */
const ASKS = 4

const walkerIn = (state: SpotterState) => state.yard.fighters[walkerOf(state)]
/** Who hunts, from the nearest to the walker on, no further than that. */
const near = (state: SpotterState, most: number): readonly Foe[] => {
  const walker = walkerIn(state)
  return Object.values(state.yard.foes)
    .filter((foe) => farBetween(foe, walker) < most)
    .toSorted(
      (one, other) => farBetween(one, walker) - farBetween(other, walker),
    )
}
const isAfter = ({ mind }: Foe) => mind?.mood === "chases"
/** Whether this one is on the way to the walker. */
const isOn = (state: SpotterState, foe: Foe) =>
  isAfter(foe) || (foe.mind?.senses === "smells" && state.hunt.trails !== null)

/** What would draw this one away from the walker, the nearest to the drone. */
const lureFor = (state: SpotterState, foe: Foe): Point | undefined => {
  const { hunt, yard } = state
  const walker = walkerIn(state)
  return GADGETS.map((gadget, i) => ({ gadget, at: gadgetAt(yard.map, i) }))
    .filter(({ gadget, at }) => {
      const kind = KINDS[gadget.kind]
      const senses: readonly Sense[] = kind.for
      return (
        restsFor(state, gadget) === 0 &&
        foe.mind?.senses !== undefined &&
        senses.includes(foe.mind.senses) &&
        farBetween(at, walker) > TOO_NEAR &&
        farBetween(at, foe) < kind.heard
      )
    })
    .toSorted(
      (one, other) =>
        farBetween(one.at, hunt.drone) - farBetween(other.at, hunt.drone),
    )[0]?.at
}

/** Beside who follows the drone, on the side away from the walker. */
const baitFor = (state: SpotterState, foe: Foe): Point => {
  const walker = walkerIn(state)
  const far = farBetween(foe, walker) || 1
  const isNoticed = farBetween(foe, state.hunt.drone) < HUNT.bait.heard / 2
  const by = (isNoticed ? 9 : 3) * TILE
  return {
    x: foe.x + ((foe.x - walker.x) / far) * by,
    y: foe.y + ((foe.y - walker.y) / far) * by,
  }
}

/** What to look into next: near the drone and near the walker. */
const nextSpot = (state: SpotterState): Spot | undefined => {
  const { yard, hunt } = state
  const { spots } = mapOf(yard.map)
  const looksInto = spots.find(({ id }) => id === hunt.scouts)
  if (looksInto) return looksInto
  const walker = walkerIn(state)
  const far = (spot: Spot) =>
    farBetween(middleOf(spot), hunt.drone) +
    0.7 * farBetween(middleOf(spot), walker)
  return spots
    .filter(
      (spot) =>
        !seenIn(state, spot.id)?.isDone &&
        blockAt(yard.map, middleOf(spot)) > 0,
    )
    .toSorted((one, other) => far(one) - far(other))[0]
}

/** Over that, or a bit past it with something to set off that is nearer to the drone. */
const overOf = (state: SpotterState, at: Point): Point => {
  const { drone } = state.hunt
  const gadget = gadgetBy(state.yard.map, drone)
  if (!gadget) return at
  const beside = gadgetAt(state.yard.map, GADGETS.indexOf(gadget))
  if (farBetween(beside, drone) > farBetween(at, drone)) return at
  const by = along(wayTo(beside, at), 2 * TILE)
  return { x: at.x + by.x, y: at.y + by.y }
}

const flownTo = (
  { hunt: { drone }, step }: SpotterState,
  to: Point,
  high: number,
  isAsking: boolean,
): PilotInput => {
  const towards = (by: number): Direction =>
    Math.abs(by) <= THERE ? 0 : by > 0 ? 1 : -1
  const up = high - drone.up
  return {
    ...NO_INPUT,
    ...{ moveX: towards(to.x - drone.x), moveY: towards(to.y - drone.y) },
    interactPressed: isAsking && step % ASKS === 0,
    ...(Math.abs(up) > 20 && { climbs: up > 0 ? (1 as const) : (-1 as const) }),
  }
}

export const flies = (state: SpotterState): PilotInput => {
  const choice = codeNow(state)
  return choice === null ? flight(state) : { ...flight(state), choice }
}

const flight = (state: SpotterState): PilotInput => {
  const reached = inReach(state)
  const [first] = near(state, MINDS)
  const danger = near(state, MINDS).find((foe) => isOn(state, foe))
  const lure = danger && lureFor(state, danger)
  if (lure) return flownTo(state, lure, HIGH, reached?.gadget !== undefined)
  const baited = first && !isOn(state, first) && first.mind?.senses !== "smells"
  if (baited) return flownTo(state, baitFor(state, first), LOW, false)
  const spot = nextSpot(state)
  if (spot)
    return flownTo(
      ...([state, overOf(state, middleOf(spot)), HIGH] as const),
      // Whatever is nearest there is as good.
      state.hunt.scouts === null && reached?.spot !== undefined,
    )
  return flownTo(state, walkerIn(state), HIGH, false)
}

const pointOf = ({ x, y }: Point): Point => ({ x, y })
/** What of what only the drone sees the walker is told, if anything of it is near. */
const unseenBy = ({ hunt, yard, players }: SpotterState): Says | null => {
  const walker = yard.fighters[walkerOf({ players })]
  const [trap] = hunt.traps
    .filter(
      (each) => each.shut === undefined && farBetween(each, walker) < AT_FEET,
    )
    .toSorted(
      (one, other) => farBetween(one, walker) - farBetween(other, walker),
    )
  if (trap) return { line: "trap", at: pointOf(trap) }
  const { slow } = hunt
  return slow && farBetween(slow, walker) < COMES
    ? { line: "slow", at: pointOf(slow) }
    : null
}

/** Whether they have something to bring home, or no more air than that takes, by all that has to be read yet. */
const isTimeForHome = (state: SpotterState, home: Point) => {
  const { night } = state.town!
  const id = walkerOf(state)
  const way = (farHome(state, walkerIn(state), home) / TILE) * EACH_TILE
  return outdoorsLeft(night!, id) < way + SPARE
}
const hasFound = (state: SpotterState) =>
  whatIn(state.town!.night!.packs[walkerOf(state)] ?? []).some(
    (each) => GOOD_FOR[each] !== undefined,
  )

/** They make the code of what was read to them, which takes them a while. */
const codeNow = ({ hunt: { lock }, step }: SpotterState): string | null =>
  lock &&
  !lock.isOpen &&
  step % THINKS === 0 &&
  lock.boards.every(({ isRead }) => isRead)
    ? codeChoice(codeOf(lock))
    : null

/** What the walker is told now: first who is near, then where there is what somebody needs. */
export const saysOfFlight = (state: SpotterState): Says => {
  const ofCar = saysOfCar(state, walkerIn(state))
  const [first] = near(state, WARNS)
  // Whoever has got out and is after them already is said to be, like all others.
  const isKnown =
    ofCar?.line === "out" && first && isAfter(first) && !isJustOut(state)
  if (ofCar && !isKnown) return ofCar
  const unseen = unseenBy(state)
  if (unseen && !(first && isAfter(first))) return unseen
  if (first) {
    const line = isAfter(first) ? "after" : "near"
    const isLost =
      line === "near" &&
      first.mind?.senses === "smells" &&
      state.hunt.trails === null
    if (!isLost) return { line, at: { x: first.x, y: first.y } }
  }
  const walker = walkerIn(state)
  const home = middleOf(mapOf(state.yard.map).home.door)
  const [board] = unread(state, walker)
  const goHome: Says = board
    ? { line: "painted", ...board }
    : { line: "home", at: home }
  if (isTimeForHome(state, home)) return goHome
  const [found] = mapOf(state.yard.map)
    .spots.flatMap((spot) => {
      const needed = stillWanted(
        ...([state, walkerOf(state), neededIn(state, spot.id)] as const),
      )
      const what = needed.find(isVital) ?? needed[0]
      const at = middleOf(spot)
      return what === undefined
        ? []
        : [
            {
              what,
              at,
              far: farBetween(at, walker) * (isVital(what) ? 1 : PASSES),
            },
          ]
    })
    .toSorted((one, other) => one.far - other.far)
  if (!found) return hasFound(state) ? goHome : { line: "looks" }
  const { what, at } = found
  return { line: "found", what, at, block: blockAt(state.yard.map, at) }
}
