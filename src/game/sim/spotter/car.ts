import { chance } from "@/src/outside/combat/sim/yard/chance"
import { isOpen } from "@/src/outside/combat/sim/raid/ground"
import { isBefore } from "@/src/outside/combat/sim/raid/sight"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { isSafe, isUp } from "@/src/outside/combat/sim/yard/fighters"
import {
  along,
  farBetween,
  turned,
  wayOf,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import { hurtNow } from "@/src/outside/combat/sim/yard/hurting"
import { RAID_YARD } from "@/src/outside/combat/sim/raid/step"
import { CROSSINGS, WORLD } from "@/src/outside/town/sim/map/twisted"
import type { Point } from "@/src/shared/sim/places"
import { crewIn, gotIn, gotOut, isCrew, isOut } from "./crew"
import { drawnTo } from "./hunters"
import { HUNT } from "./numbers"
import { walkerOf } from "./seats"
import { isHidden } from "./smoke"
import type { Car, Hunt, SpotterState, TwistedYard } from "./state"

/*
 * A car that comes now and then, and goes slowly from crossing to crossing as if it looked for somebody. It
 * is about the part of the town that the walker is in, but has no better idea of where that is: it sees by
 * its headlights, and stops for whoever is in them. Then two get out: see crew.ts. After a while, or once they
 * are back, it goes out of the town again.
 */

const { car: DRIVE } = HUNT
const TILE = 3200

/** Where the lanes are, across the way that they go. */
const ACROSS = [...new Set(CROSSINGS.map(({ x }) => x))]
/** It comes out of the trees there, and is gone among them. */
const ENDS: readonly Point[] = [4 * TILE, (WORLD - 4) * TILE].flatMap((end) =>
  ACROSS.flatMap((at) => [
    { x: at, y: end },
    { x: end, y: at },
  ]),
)
/** From one crossing to the next */
const PITCH = ACROSS[1] - ACROSS[0]

const isSame = (one: Point, other: Point) =>
  one.x === other.x && one.y === other.y
const isEnd = (at: Point) => ENDS.some((each) => isSame(each, at))

/** Where one gets from there along a lane without coming by another crossing. */
const nextTo = (at: Point): readonly Point[] =>
  [...CROSSINGS, ...ENDS].filter((each) => {
    const far = farBetween(each, at)
    return far > 0 && far <= (isEnd(each) ? PITCH / 2 : PITCH)
  })

/** Where it comes, far enough from the walker for them to hear it long before it is there. */
const comes = (seed: number, walker: Point, now: number): Car => {
  const far = (at: Point) => farBetween(at, walker)
  const ends = ENDS.filter((each) => far(each) > DRIVE.tells)
    .toSorted((one, other) => far(one) - far(other))
    .slice(0, DRIVE.ends)
  const from = ends[chance(seed, "car comes", now, ends.length)]
  const [to] = nextTo(from)
  return { ...from, way: wayTo(from, to), from, to, came: now }
}

/** Where it goes once it is at the crossing that it goes to. It never turns round. */
const goesOn = (
  { from, to, came, leaves }: Car,
  seed: number,
  walker: Point,
  now: number,
): Point => {
  const all = nextTo(to).filter((each) => !isSame(each, from))
  const draws = (some: readonly Point[]) =>
    some[chance(seed, "car turns", now, some.length)]
  if (leaves !== undefined || now - came > DRIVE.looks) {
    const out = all.filter(isEnd)
    if (out.length > 0) return draws(out)
    // Those at the edge of the town have a way out.
    return draws(all.filter((each) => nextTo(each).some(isEnd)))
  }
  const crossings = all.filter((each) => !isEnd(each))
  if (chance(seed, "car strays", now, 100) < DRIVE.strays)
    return draws(crossings)
  const far = (at: Point) => farBetween(at, walker)
  const about = crossings.filter((each) => far(each) < DRIVE.about)
  if (about.length > 0) return draws(about)
  return crossings.toSorted((one, other) => far(one) - far(other))[0]
}

/** So much nearer to where it goes, or null once it is gone among the trees. */
const driven = (
  before: Car,
  seed: number,
  walker: Point,
  now: number,
): Car | null => {
  let car = before
  const left = farBetween(car.from, car.to) - farBetween(car.from, car)
  if (isEnd(car.to) && left <= 0) return null
  if (!isEnd(car.to) && left < DRIVE.turns.from) {
    const to = goesOn(car, seed, walker, now)
    car = { ...car, from: car.to, to }
  }
  const { from, to } = car
  // On the middle of the lane, a bit before it
  const isUpright = from.x === to.x
  const on = Math.sign(to.x - from.x + to.y - from.y) * DRIVE.turns.ahead
  const goal = isUpright
    ? { x: from.x, y: car.y + on }
    : { x: car.x + on, y: from.y }
  const off = turned(car.way, wayTo(car, goal))
  const { most, slow } = DRIVE.turns
  const way = wayOf(car.way + Math.max(-most, Math.min(most, off)))
  const goes = along(way, Math.abs(off) > most ? slow : DRIVE.speed)
  return { ...car, way, x: car.x + goes.x, y: car.y + goes.y }
}

/** How far before it a place is, and how far to its side. */
const seenFrom = (car: Car, at: Point) => {
  const turn = turned(car.way, wayTo(car, at))
  const by = along(turn, farBetween(car, at))
  return { ahead: by.x, aside: by.y }
}

/** Whether it still comes towards there, from so near, and would hit who stays. */
export const isInItsWay = (car: Car, at: Point, within: number): boolean => {
  const { ahead, aside } = seenFrom(car, at)
  return ahead > 0 && ahead < within && Math.abs(aside) < DRIVE.near * 1.5
}

/** Whether its light is on that place, with nothing in between. */
export const isLit = (
  { hunt: { car }, yard }: Pick<SpotterState, "hunt" | "yard">,
  at: Point,
): boolean =>
  car !== null &&
  isBefore({ ...car, aim: car.stops?.aim ?? car.way }, DRIVE.sees, at) &&
  isOpen(arenasOf(mapOf(yard.map)).ways, car, at)

/** The same car, with what it makes of who is in its light now. */
const looking = (state: SpotterState, car: Car, now: number): Car => {
  if (car.leaves !== undefined) return car
  const walker = state.yard.fighters[walkerOf(state)]
  const isSeen =
    isUp(walker) &&
    !isHidden(state) &&
    isLit({ yard: state.yard, hunt: { ...state.hunt, car } }, walker)
  const { near, far, forgets } = DRIVE.sure
  const { sure = 0, ...rest } = car
  const share = farBetween(car, walker) / DRIVE.sees.far
  const is = isSeen
    ? Math.round(sure + near + (far - near) * share)
    : Math.max(0, sure - forgets)
  if (is < 100) return is > 0 ? { ...rest, sure: is } : rest
  const at = { x: walker.x, y: walker.y }
  return { ...rest, stops: { since: now, at, aim: car.way } }
}

/** It brakes and stands, and its lights go after whom it has seen. */
const standing = (state: SpotterState, car: Car, now: number): Car => {
  const stops = car.stops!
  const { brakes, lights } = DRIVE.stops
  const share = Math.max(0, 1 - (now - stops.since) / brakes)
  const goes = along(car.way, Math.round(DRIVE.speed * share))
  const walker = state.yard.fighters[walkerOf(state)]
  const next = { ...car, x: car.x + goes.x, y: car.y + goes.y }
  const hunt = { ...state.hunt, car: next }
  const isSeen = !isHidden(state) && isLit({ ...state, hunt }, walker)
  const at = isSeen ? { x: walker.x, y: walker.y } : stops.at
  const off = turned(car.way, wayTo(next, at))
  const aim = wayOf(car.way + Math.max(-lights, Math.min(lights, off)))
  return { ...next, stops: { ...stops, at, aim } }
}

/** When the first one comes on a trip that begins now. */
export const firstCar = (seed: number, now: number): number =>
  now + DRIVE.comes.least + chance(seed, "first car", now, DRIVE.comes.more)

/** What it does to who is in its way, and who hears it. */
const passing = (
  before: TwistedYard,
  car: Car,
  id: string,
  now: number,
): TwistedYard => {
  const { near, heard } = DRIVE
  let yard = before
  if ((now - car.came) % HUNT.calls === 0)
    yard = drawnTo(yard, car, now, {
      ...{ heard, isFirst: false, senses: ["hears"] },
    })
  const all = Object.entries(yard.foes)
  // Its own have only just got out, or in.
  const left = all.filter(
    ([each, foe]) => isCrew(each) || farBetween(foe, car) >= near,
  )
  if (left.length < all.length)
    yard = { ...yard, foes: Object.fromEntries(left) }
  const walker = yard.fighters[id]
  // One can run into the back of it, as slow as it is.
  const isHit =
    isUp(walker) &&
    farBetween(walker, car) < near &&
    seenFrom(car, walker).ahead >= 0
  if (!isHit || isSafe(walker, now, RAID_YARD)) return yard
  const fighters = { ...yard.fighters, [id]: hurtNow(walker, now) }
  return { ...yard, fighters }
}

/** Those in it get out after a beat, and it drives on once nobody of them is out there any more. */
const waiting = (
  state: SpotterState,
  before: Car,
  now: number,
): Readonly<{ yard: TwistedYard; car: Car }> => {
  const id = walkerOf(state)
  const stood = standing(state, before, now)
  const took = now - stood.stops!.since
  const { brakes, beat } = DRIVE.stops
  if (took < beat)
    return {
      yard: took < brakes ? passing(state.yard, stood, id, now) : state.yard,
      car: stood,
    }
  const walker = state.yard.fighters[id]
  if (!isOut(stood.stops) && isUp(walker))
    return {
      yard: gotOut(state.yard, stood, walker, now),
      car: { ...stood, stops: { ...stood.stops!, out: now, saw: now } },
    }
  const { yard, stops } = gotIn(state.yard, stood, now)
  if (crewIn(yard).length > 0) return { yard, car: { ...stood, stops } }
  const { stops: _, ...car } = stood
  void _
  return { yard, car: { ...car, leaves: now } }
}

/** One more step of it, if there is one, or it comes now. */
export const stepCar = (
  state: SpotterState,
  yard: TwistedYard,
  now: number,
): Readonly<{ yard: TwistedYard }> & Pick<Hunt, "car" | "carFrom"> => {
  const { hunt } = state
  const { carFrom } = hunt
  const id = walkerOf(state)
  const walker = yard.fighters[id]
  if (!hunt.car) {
    const isDue = now >= carFrom && isUp(walker)
    return { yard, carFrom, car: isDue ? comes(yard.seed, walker, now) : null }
  }
  if (hunt.car.stops) {
    return { ...waiting({ ...state, yard }, hunt.car, now), carFrom }
  }
  const gone = driven(hunt.car, yard.seed, walker, now)
  const car = gone && looking({ ...state, yard }, gone, now)
  if (!car) {
    const { least, more } = DRIVE.rests
    const from = now + least + chance(yard.seed, "car", now, more)
    return { yard, car: null, carFrom: from }
  }
  return { yard: passing(yard, car, id, now), car, carFrom }
}
