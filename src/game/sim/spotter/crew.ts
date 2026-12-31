import { huntingAt } from "@/src/outside/combat/sim/raid/hunting"
import { into } from "@/src/outside/combat/sim/raid/noticing"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import {
  along,
  farBetween,
  TURN,
  wayTo,
} from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Foe, FoeKind } from "@/src/outside/combat/sim/yard/state"
import type { Night } from "@/src/outside/town/sim/state"
import type { Point } from "@/src/shared/sim/places"
import { isLured } from "./gadgets"
import { HUNT } from "./numbers"
import { standBy } from "./standing"
import type { Car, SpotterState, TwistedYard } from "./state"

/*
 * The two who get out of the car for whom it has seen. They hunt by sight, look about for a while where they
 * have lost somebody, and then go back to it. They always go back in the end, whatever they see.
 */

const { crew: FEEL } = HUNT.car
const KINDS = {
  "crew-1": "runner",
  "crew-2": "glazed",
} as const satisfies Record<string, FoeKind>
export type CrewId = keyof typeof KINDS
export const CREW_IDS = Object.keys(KINDS) as readonly CrewId[]
export const isCrew = (id: string): id is CrewId => id in KINDS

/** Those who are out now. */
export const crewIn = ({
  foes,
}: Pick<TwistedYard, "foes">): readonly (readonly [CrewId, Foe])[] =>
  CREW_IDS.flatMap((id) => (foes[id] ? [[id, foes[id]] as const] : []))

type Stops = NonNullable<Car["stops"]>
type Out = Stops & Readonly<{ out: number; saw: number }>
export const isOut = (stops: Stops | undefined): stops is Out =>
  stops?.out !== undefined && stops.saw !== undefined

/** Where one gets out on that side: right beside it, or further back with somebody or something in the way. */
const besideOf = (
  { map }: TwistedYard,
  car: Car,
  side: 1 | -1,
  walker: Point,
): Point => {
  const across = along(car.way + (side * TURN) / 4, FEEL.side)
  const all = FEEL.back.map((far) => {
    const by = along(car.way, -far)
    const at = { x: car.x + across.x + by.x, y: car.y + across.y + by.y }
    return { at, to: standBy(map, at) }
  })
  const isFar = ({ to }: (typeof all)[number]) =>
    farBetween(to, walker) > FEEL.clear
  const found =
    all.find((each) => each.at === each.to && isFar(each)) ?? all.find(isFar)
  return (found ?? all.at(-1)!).to
}

/** With both of them beside it, on their way to where it has seen somebody. */
export const gotOut = (
  yard: TwistedYard,
  car: Car,
  walker: Point,
  now: number,
): TwistedYard => {
  const { at } = car.stops!
  const foes = { ...yard.foes }
  for (const [i, id] of CREW_IDS.entries()) {
    const kind = KINDS[id]
    const place = besideOf(yard, car, i === 0 ? 1 : -1, walker)
    const mind = { ...huntingAt(place, now), senses: "sees" as const }
    foes[id] = {
      ...{ x: place.x, y: place.y, kind, way: wayTo(place, at) },
      ...{ does: "walks", since: now, ready: now, left: YARD.foes[kind].left },
      mind: into(mind, "seeks", now, at),
    }
  }
  return { ...yard, foes }
}

/** They have been out for long enough, whatever they see. */
const isLate = ({ out }: Out, now: number) => now - out > FEEL.most
const isGoingBack = (stops: Out, now: number) =>
  isLate(stops, now) || now - stops.saw > FEEL.looks

/** Where one of them goes who sees nobody. */
const ledOne = (
  state: SpotterState,
  yard: TwistedYard,
  car: Car & Readonly<{ stops: Out }>,
  id: CrewId,
  now: number,
): Foe => {
  const foe = yard.foes[id]
  const mind = foe.mind!
  const isBound = (at: Point | undefined) =>
    at !== undefined && farBetween(at, car) < FEEL.gets / 2
  if (isLate(car.stops, now)) {
    const { sure: _, saw: __, ...rest } = mind
    void [_, __]
    return mind.mood === "hunts" && isBound(mind.at)
      ? { ...foe, mind: rest }
      : { ...foe, mind: { ...into(rest, "hunts", now, car), keen: true } }
  }
  if (mind.mood !== "hunts") return foe
  if (isGoingBack(car.stops, now)) {
    // The drone, or what it has set off, comes first.
    if (isBound(mind.at) || mind.keen || isLured(state, foe)) return foe
    return { ...foe, mind: into(mind, "hunts", now, car) }
  }
  if (mind.at) return foe
  const by = along(
    chance(yard.seed, `${id} looks`, now, TURN),
    chance(yard.seed, `${id} goes`, now, FEEL.about),
  )
  const at = standBy(yard.map, { x: foe.x + by.x, y: foe.y + by.y })
  return { ...foe, mind: into(mind, "hunts", now, at) }
}

/** They look about where they are, or go back to the car, if they see nobody. */
export const crewLed = (
  state: SpotterState,
  yard: TwistedYard,
): TwistedYard => {
  const { car } = state.hunt
  if (!car || !isOut(car.stops)) return yard
  const led = crewIn(yard).map(([id]) => [
    ...([
      id,
      ledOne(state, yard, { ...car, stops: car.stops as Out }, id, state.step),
    ] as const),
  ])
  return { ...yard, foes: { ...yard.foes, ...Object.fromEntries(led) } }
}

/** After a step of theirs: without who has got in, and with when one of them saw the walker last. */
export const gotIn = (
  yard: TwistedYard,
  car: Car,
  now: number,
): Readonly<{ yard: TwistedYard; stops: Stops }> => {
  const { stops } = car
  if (!isOut(stops)) return { yard, stops: stops! }
  const all = crewIn(yard)
  const isSeeing = all.some(([, { mind }]) => mind?.mood === "chases")
  const isOver = now - stops.out > FEEL.most + FEEL.last
  const isIn = (foe: Foe) =>
    isOver ||
    (isGoingBack(stops, now) &&
      foe.mind?.mood === "hunts" &&
      farBetween(foe, car) < FEEL.gets)
  const back = all.filter(([, foe]) => isIn(foe)).map(([id]) => id as string)
  const left = Object.entries(yard.foes).filter(([id]) => !back.includes(id))
  return {
    yard: back.length ? { ...yard, foes: Object.fromEntries(left) } : yard,
    stops: isSeeing ? { ...stops, saw: now } : stops,
  }
}

/** Nothing is to be had from them. */
export const withoutLoot = (night: Night): Night =>
  night.drops && Object.keys(night.drops).some(isCrew)
    ? {
        ...night,
        drops: Object.fromEntries(
          Object.entries(night.drops).filter(([id]) => !isCrew(id)),
        ),
      }
    : night
