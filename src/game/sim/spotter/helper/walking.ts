import { isVital, neededIn, seenIn } from "@/src/game/sim/spotter/scouting"
import { DRONE, isDown } from "@/src/game/sim/spotter/drone"
import { isLocked } from "@/src/game/sim/spotter/lock"
import { isHidden, THROWS } from "@/src/game/sim/spotter/smoke"
import type { SpotterState } from "@/src/game/sim/spotter/state"
import { isInItsWay } from "@/src/game/sim/spotter/car"
import { crewIn } from "@/src/game/sim/spotter/crew"
import { isUnaware } from "@/src/outside/combat/sim/raid/moods"
import { isSeen, lookOf } from "@/src/outside/combat/sim/raid/sight"
import { RAID_YARD } from "@/src/outside/combat/sim/raid/step"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import {
  along,
  farBetween,
  meets,
  TURN,
  wayOf,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import { wayRound } from "@/src/outside/combat/sim/yard/paths"
import type { Fighter, Foe } from "@/src/outside/combat/sim/yard/state"
import { arenaOf } from "@/src/outside/town/sim/arenaOf"
import { outdoorsLeft } from "@/src/outside/town/sim/clock"
import { blockAt, worldAreas } from "@/src/outside/town/sim/map/twisted"
import { whatIn } from "@/src/outside/town/sim/packing"
import type { LootId, Spot, TownMap } from "@/src/outside/town/sim/place"
import {
  hasRoomFor,
  isEmptied,
  spotBeside,
} from "@/src/outside/town/sim/searching"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { NO_INPUT } from "@/src/shared/sim/input"
import { middleOf, type Point } from "@/src/shared/sim/places"
import { farHome, unread } from "./homeward"
import { hidingFrom, isComing } from "./patrol"
import type { Order, Says } from "./state"
import { stillWanted } from "./wanted"

/*
 * A helper who walks while the player flies. They go where they are sent, and else for what the
 * pilot has found, as if they had been told. If there is neither they wait, as they know no better. Of who hunts they
 * see no more than a player would, and they come home in time.
 */

const TILE = 3200
const { radius } = RAID_YARD.fighter
/** So near is there: somewhere, and at something to search. */
const [THERE, BESIDE] = [1.5 * TILE, 0.8 * TILE]
/** So near to the door they stand before it. */
const AT_DOOR = 5 * TILE
/** Where they were sent they search what is no further than this from it. */
const AROUND = 9 * TILE
/** They shoot at who is so near, and back away from who is nearer. */
const [SHOOTS, BACKS] = [9 * TILE, 4 * TILE]
/** They walk rather than run with one so near who hears. */
const HUSH = 14 * TILE
/** How many steps they try to get at something before they let it be. */
const TRIES = 260
/** They stand still for so many steps, and then go aside for so many. */
const [STUCK, ASIDE] = [30, 25]
/** How many steps a tile takes them, with all that is in the way, and what they keep over. */
const [EACH_TILE, SPARE] = [7.5, 500]
/**
 * What only the drone sees they go round, if it is so near to it and low, as if they were told: so
 * far from a trap, and from the slow one. They mind a trap from a bit further.
 */
const [SHOWS, ROUND, FLEES] = [12 * TILE, 1.2 * TILE, 6 * TILE]
const MINDS = 4 * TILE
/** They look for a way past in turns of this, up to half a turn. */
const [BIT, BITS] = [TURN / 64, 32]
/** With no way past for so many steps they dare to go right through for so many. */
const [LINGERS, DARES] = [100, 60]
/**
 * They get out of the light of the car once it has no further to go than this, and right out of its way if it
 * is so near.
 */
const [HIDES, SEES] = [28 * TILE, 14 * TILE]
/** With somebody out of it who is so near they go home, whatever they were at. */
const RUNS = 30 * TILE
/** With somebody after them who is so near they throw smoke, and stay in it while anybody is about. */
const [CLOSE, ABOUT] = [6 * TILE, 9 * TILE]
/** They aim no better than this. */
const OFF = 60

/** One of each that somebody could ask for */
const ANY: readonly LootId[] = [
  ...(["medicine", "battery", "tins", "wood"] as const),
  ...(["metal", "littleFuel", "coffee"] as const),
]

/** Where one can stand to search something. */
const besideOf = (map: TownMap, { x, y, width, height }: Spot): Point => {
  const { things } = arenaOf("street", 0, map.id)
  const by = radius + 100
  const [midX, midY] = [Math.round(x + width / 2), Math.round(y + height / 2)]
  const all = [
    { x: midX, y: y + height + by },
    { x: x + width + by, y: midY },
    { x: x - by, y: midY },
    { x: midX, y: y - by },
  ]
  const isFree = (at: Point) =>
    meets(at, { ...at, x: at.x + 1 }, things, radius) === null
  // Not in between it and another thing, where they would only just fit in
  const isWide = (at: Point) => {
    const out = along(wayTo({ x: midX, y: midY }, at), TILE)
    const from = { x: at.x + out.x, y: at.y + out.y }
    return meets(from, at, things, radius) === null
  }
  return (
    all.find((at) => isFree(at) && isWide(at)) ?? all.find(isFree) ?? all[0]
  )
}

/** What the drone shows them of what they can't see, and how far they keep from it. */
const shownBy = ({ hunt }: SpotterState) => {
  const { drone, traps, slow } = hunt
  if (drone.up > DRONE.reachesFrom || isDown(drone)) return []
  const all = [
    ...traps
      .filter(({ shut }) => shut === undefined)
      .map((at) => ({ at, by: ROUND })),
    ...(slow ? [{ at: slow, by: FLEES }] : []),
  ]
  return all.filter(({ at }) => farBetween(at, drone) < SHOWS)
}

/** Which way they go round something. */
type Side = 1 | -1
/** That way, or past what is in it: on the side given, if there is a way on that. */
const pastThose = (
  own: Point,
  way: number,
  state: SpotterState,
  side: Side | null,
): Readonly<{ way: number; side: Side | null }> => {
  const those = shownBy(state)
    .map(({ at, by }) => ({ by, far: farBetween(own, at), to: wayTo(own, at) }))
    .filter(({ by, far }) => far < Math.max(by, MINDS))
  if (those.length === 0) return { way, side: null }
  const isPast = (to: number) =>
    those.every((each) => {
      // From -half a turn to half a turn
      const off = Math.abs(wayOf(to - each.to + TURN / 2) - TURN / 2)
      if (off >= TURN / 4) return true
      const beside = each.far * Math.sin((off / TURN) * 2 * Math.PI)
      return each.far > each.by && beside >= each.by
    })
  if (isPast(way)) return { way, side }
  const { things } = arenaOf("street", 0, state.yard.map)
  const isOpen = (to: number) => {
    const by = along(to, TILE)
    const next = { x: own.x + by.x, y: own.y + by.y }
    return isPast(to) && meets(own, next, things, radius) === null
  }
  const sides: readonly Side[] = side === -1 ? [-1, 1] : [1, -1]
  const found = sides.flatMap((each) => {
    const bits = Array.from({ length: BITS }, (_, i) => i + 1)
    const bit = bits.find((many) => isOpen(wayOf(way + each * many * BIT)))
    return bit ? [{ bit, side: each, way: wayOf(way + each * bit * BIT) }] : []
  })
  const [first] = side
    ? found
    : found.toSorted((one, other) => one.bit - other.bit)
  return first ?? { way, side }
}

/** Where they were sent, as part of its place: that may be elsewhere later. */
type Sent = Readonly<{ block: number; by: Point; isThere: boolean }>

export const createWalker = (id: string) => {
  /** What they are done with, by its id. */
  let done = new Set<string>()
  let sent: Sent | "home" | null = null
  let goesFor: string | null = null
  let tried = 0
  /** It was time to go home, and stays so however near to it they get. */
  let isLate = false
  let stood: Readonly<{ at: Point; steps: number }> = {
    ...{ at: { x: 0, y: 0 }, steps: 0 },
  }
  let aside = 0
  let side: Side | null = null
  let lingers = { x: 0, y: 0, steps: 0 }
  let says: Says = { line: "waits" }

  const cornerOf = (state: SpotterState, block: number): Point =>
    block < 0 ? { x: 0, y: 0 } : worldAreas(state.yard.map)[block]
  const sentTo = (state: SpotterState, { block, by }: Sent): Point => {
    const corner = cornerOf(state, block)
    return { x: corner.x + by.x, y: corner.y + by.y }
  }

  /** What to search next, if anything: near where they were sent, or of what the pilot knows. */
  const nextSpot = (state: SpotterState, own: Fighter): Spot | undefined => {
    const night = state.town!.night!
    const { map } = state.yard
    const { spots } = mapOf(map)
    const isOpen = ({ id: spot }: Spot) =>
      !done.has(spot) && !isEmptied(night, spot)
    const before = spots.find((spot) => spot.id === goesFor)
    if (before && isOpen(before)) return before
    const left = spots.filter(
      (spot) => isOpen(spot) && blockAt(map, middleOf(spot)) !== 0,
    )
    const nearest = (all: readonly Spot[]) =>
      all.toSorted(
        (one, other) =>
          farBetween(own, middleOf(one)) - farBetween(own, middleOf(other)),
      )[0]
    // They leave what they know to have nothing for them.
    const isWorth = (spot: Spot) => {
      const seen = seenIn(state, spot.id)
      return !seen?.isDone || stillWanted(state, id, seen.what).length > 0
    }
    if (sent && sent !== "home") {
      const to = sentTo(state, sent)
      return nearest(
        left.filter(
          (spot) => farBetween(middleOf(spot), to) < AROUND && isWorth(spot),
        ),
      )
    }
    const told = left.filter(
      (spot) => stillWanted(state, id, neededIn(state, spot.id)).length > 0,
    )
    const vital = told.filter((spot) =>
      stillWanted(state, id, neededIn(state, spot.id)).some(isVital),
    )
    return nearest(vital) ?? nearest(told)
  }

  /** They have all that they came for. */
  const isLaden = (state: SpotterState) =>
    stillWanted(state, id, ANY).length === 0
  const mustGo = (state: SpotterState, own: Fighter, home: Point) =>
    outdoorsLeft(state.town!.night!, id) <
    (farHome(state, own, home) / TILE) * EACH_TILE + SPARE

  /** Where to now, and what for. */
  const goalOf = (
    state: SpotterState,
    own: Fighter,
  ): Readonly<{ at: Point; spot?: Spot; says: Says }> => {
    const { map } = state.yard
    const town = mapOf(map)
    const home = middleOf(town.home.door)
    const [board] = unread(state, own)
    const isWaiting = isLocked(state) && farBetween(own, home) < AT_DOOR
    const goesHome: Readonly<{ at: Point; says: Says }> = board
      ? { at: board.at, says: { line: "painted", block: board.block } }
      : { at: home, says: { line: isWaiting ? "locked" : "comesHome" } }
    if (isHunted(state, own)) return { at: home, says: { line: "runs" } }
    isLate ||= mustGo(state, own, home)
    if (sent === "home" || isLate) return goesHome
    if (sent && !sent.isThere) {
      const at = sentTo(state, sent)
      if (farBetween(own, at) >= THERE && tried < TRIES)
        return { at, says: { line: "goes", at, block: sent.block } }
      sent = { ...sent, isThere: true }
      tried = 0
    }
    if (!sent && isLaden(state)) return goesHome
    const spot = nextSpot(state, own)
    if (goesFor !== (spot?.id ?? null)) tried = 0
    goesFor = spot?.id ?? null
    if (spot) {
      const block = blockAt(map, middleOf(spot))
      const [what] = stillWanted(state, id, neededIn(state, spot.id))
      const line = what ? "fetches" : "searches"
      const says = { line, block, ...(what && { what }) } as const
      return { at: besideOf(town, spot), spot, says }
    }
    // There is nothing more where they were sent.
    sent = null
    return { at: own, says: { line: "waits" } }
  }

  /** At what is open before them: they take what they want, and leave the rest. */
  const searching = (state: SpotterState, open: string): string | null => {
    const night = state.town!.night!
    const all = night.lies[open] ?? []
    const shown = night.uncovered[open]?.shown ?? 0
    const seen = all.slice(0, shown).filter((each) => each !== null)
    const wanted = stillWanted(state, id, seen)
    const what = wanted.find(isVital) ?? wanted[0]
    if (what !== undefined) {
      if (hasRoomFor(night, id, what)) return `take ${all.indexOf(what)}`
      const other = whatIn(night.packs[id]).findIndex((each) => !isVital(each))
      if (isVital(what) && other >= 0) return `drop ${other}`
    }
    if (shown < all.length) return null
    done.add(open)
    return "leave"
  }

  /** Whether the car has seen them, or somebody who got out of it is about. */
  const isHunted = ({ yard, hunt: { car } }: SpotterState, own: Fighter) =>
    (car?.stops !== undefined &&
      car.stops.out === undefined &&
      farBetween(car, own) < RUNS) ||
    crewIn(yard).some(([, foe]) => farBetween(foe, own) < RUNS)

  const input = (state: SpotterState): FightingInput => {
    const { yard, step } = state
    const night = state.town!.night!
    const own = yard.fighters[id]
    const { car } = state.hunt
    const isAfter = Object.values(yard.foes).some(
      ({ mind }) => mind?.mood === "chases",
    )
    if (isHunted(state, own)) says = { line: "runs" }
    if (car && !isAfter && isComing(car, own, HIDES)) {
      says = { line: "hides" }
      const to = hidingFrom(yard.map, own)
      if (!to) return { ...NO_INPUT, fight: { aim: wayTo(own, car) } }
      const way = wayRound(arenaOf("street", 0, yard.map), own, to, radius)
      return { ...NO_INPUT, runs: true, fight: { aim: way, way } }
    }
    // Once somebody is out it stands, and there is worse to run from.
    if (car && car.stops?.out === undefined && isInItsWay(car, own, SEES)) {
      says = { line: "hides" }
      // To the side of the lane that they are on already
      const to =
        car.from.x === car.to.x
          ? { x: own.x + (own.x < car.x ? -TILE : TILE), y: own.y }
          : { x: own.x, y: own.y + (own.y < car.y ? -TILE : TILE) }
      const way = wayTo(own, to)
      return { ...NO_INPUT, runs: true, fight: { aim: way, way } }
    }
    const foes = Object.values(yard.foes)
    const isIn = (most: number) => (foe: Foe) => farBetween(own, foe) < most
    if (isHidden(state) && foes.some(isIn(ABOUT))) return NO_INPUT
    const isCaught =
      crewIn(yard).some(([, foe]) => isIn(RUNS / 2)(foe)) ||
      foes.some((foe) => foe.mind?.mood === "chases" && isIn(CLOSE)(foe))
    if (isCaught && !state.hunt.smoke && state.refuge.made?.smokes)
      return { ...NO_INPUT, choice: THROWS }
    const map = mapOf(yard.map)
    const arena = arenaOf("street", 0, yard.map)
    const look = lookOf(own.stands ?? null, step)
    const [threat] = Object.values(yard.foes)
      .filter((foe) => !isUnaware(foe) && isSeen(arena, own, look, foe))
      .toSorted((one, other) => farBetween(own, one) - farBetween(own, other))
    const isOpenTo =
      threat && meets(own, threat, arena.stops ?? arena.things) === null
    if (isOpenTo && own.rounds > 0 && farBetween(own, threat) < SHOOTS) {
      const isNear = farBetween(own, threat) < BACKS
      const isRushing = threat.does === "runs" || threat.does === "warns"
      const off = chance(yard.seed, `${id} off`, step >> 2, 2 * OFF + 1) - OFF
      return {
        ...NO_INPUT,
        fight: {
          aim: wayOf(wayTo(own, threat) + off),
          ...(step + 1 >= own.ready &&
            own.pulls === undefined && { fires: true as const }),
          ...(isNear && { way: wayTo(threat, own) }),
          ...(isNear && isRushing && { rolls: true as const }),
        },
      }
    }
    const isChased = isAfter || says.line === "runs"
    const goal = goalOf(state, own)
    says = goal.says
    const { spot } = goal
    const open = night.searches[id]?.spot
    if (open !== undefined && !isChased)
      return { ...NO_INPUT, choice: searching(state, open) }
    const isBeside =
      spot !== undefined && spotBeside(map, night, own)?.id === spot.id
    if (isBeside && !isChased && farBetween(own, goal.at) < BESIDE)
      // Not held down: it has to be pressed anew each time.
      return { ...NO_INPUT, interactPressed: step % 2 === 0 }
    // Whoever waits only runs from who is after them, and that is home.
    const isWaiting = goal.says.line === "waits"
    const { slow } = state.hunt
    const isAtFeet = shownBy(state).some(
      ({ at, by }) => at === slow && farBetween(own, at) < by,
    )
    if (isWaiting && isAtFeet && slow) {
      const way = wayTo(slow, own)
      return { ...NO_INPUT, fight: { aim: way, way } }
    }
    if (isWaiting && !isChased) {
      const looks = wayOf(own.aim + TURN / 160)
      return { ...NO_INPUT, fight: { aim: looks } }
    }
    // Something else is nearer from there: right up to it, then.
    const isAtIt = spot !== undefined && farBetween(own, goal.at) < BESIDE
    const flees = isWaiting ? middleOf(map.home.door) : goal.at
    const at = isAtIt ? middleOf(spot) : flees
    if (isAtIt) tried += 1
    if (farBetween(own, stood.at) < 300)
      stood = { at: stood.at, steps: stood.steps + 1 }
    else stood = { at: { x: own.x, y: own.y }, steps: 0 }
    if (stood.steps > STUCK) {
      stood = { ...stood, steps: 0 }
      aside = ASIDE
      side = side === null ? null : side === 1 ? -1 : 1
      tried += 2 * STUCK
    }
    if (spot && tried > TRIES) done.add(spot.id)
    const straight = isAtIt ? wayTo(own, at) : wayRound(arena, own, at, radius)
    const isHere = side !== null && farBetween(own, lingers) < THERE
    lingers = isHere
      ? { ...lingers, steps: lingers.steps + 1 }
      : { x: own.x, y: own.y, steps: 0 }
    const isDaring = lingers.steps % (LINGERS + DARES) >= LINGERS
    const past = pastThose(own, straight, state, side)
    const way = isDaring ? straight : past.way
    side = past.side
    const turned = aside > 0 ? wayOf(way + TURN / 4) : way
    aside = Math.max(0, aside - 1)
    const isHush = Object.values(yard.foes).some(
      (foe) => foe.mind?.senses === "hears" && farBetween(foe, own) < HUSH,
    )
    return {
      ...NO_INPUT,
      ...((isChased || !isHush) && { runs: true as const }),
      fight: {
        ...{ aim: turned, way: turned },
        ...(own.rounds < 2 && !isChased && { reloads: true as const }),
      },
    }
  }

  return {
    input,
    says: (): Says => says,
    send(order: Order, state: SpotterState) {
      goesFor = null
      tried = 0
      isLate = false
      if (order === "home") {
        says = { line: "comesHome" }
        return void (sent = "home")
      }
      const block = blockAt(state.yard.map, order)
      const corner = cornerOf(state, block)
      const by = { x: order.x - corner.x, y: order.y - corner.y }
      sent = { block, by, isThere: false }
    },
    /** For the next trip. */
    forget() {
      done = new Set()
      sent = goesFor = null
      tried = aside = 0
      isLate = false
      side = null
      says = { line: "waits" }
    },
  }
}
