import { houseAt } from "@/src/outside/combat/sim/raid/ground"
import { isSeen, lookOf } from "@/src/outside/combat/sim/raid/sight"
import { RAID_YARD } from "@/src/outside/combat/sim/raid/step"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { farBetween, wayTo } from "@/src/outside/combat/sim/yard/geometry"
import type { Numbers } from "@/src/outside/combat/sim/yard/numbers"
import { isClear } from "@/src/outside/combat/sim/yard/paths"
import type { Fighter, Yard } from "@/src/outside/combat/sim/yard/state"
import { gotUp } from "@/src/outside/combat/sim/yard/waves"
import type { Point, Rect } from "@/src/shared/sim/places"
import { arenasOf } from "./arenas"
import { hunterOf } from "./hunters"
import { NIGHT } from "./numbers"
import { TILE, type LootId, type TownMap } from "./place"
import { reachableIn } from "./reachable"
import type { Night } from "./state"
import type { Street } from "./stepStreet"

/*
 * The first trip of all, on which one learns how it goes out there by having to: one car close
 * to the door has fuel, and one enemy comes while it runs out of it. They give a long sign
 * before they lunge. Nobody else is about, there is no hurry, and whoever falls gets up again
 * right there. It is all in one small place: before the door and round the car. It is over once somebody comes in with the fuel.
 */

const { first: FEEL } = NIGHT
const { clay } = RAID_YARD.foes

/** Of the same shape, but with any numbers. */
type Wide<T> = T extends number ? number : { [Key in keyof T]: Wide<T[Key]> }
const slowly: Wide<typeof clay> = { ...clay, ...FEEL.lunge }

/** The usual numbers, but whoever lunges does so slowly. */
export const FIRST_YARD: Numbers = {
  ...RAID_YARD,
  foes: { ...RAID_YARD.foes, clay: slowly as typeof clay },
}

/** The car that has some on it: the nearest to the inn's door. */
export const firstCar = ({ cars = [], home }: TownMap): Night["cars"] => {
  const [door] = home.starts
  const [nearest] = cars.toSorted(
    (one, other) => farBetween(one.cap, door) - farBetween(other.cap, door),
  )
  return nearest ? { [nearest.id]: 0 } : {}
}

const areas = new WeakMap<TownMap, Rect>()
/** Where one can go on it: right before the door and round the car, and no further. */
export const firstArea = (map: TownMap): Rect => {
  const before = areas.get(map)
  if (before) return before
  const near = Object.keys(firstCar(map) ?? {})
  const all: readonly Rect[] = [
    ...map.home.starts.map((at) => ({ ...at, width: 0, height: 0 })),
    ...(map.cars ?? []).filter(({ id }) => near.includes(id)),
  ]
  const x = Math.min(...all.map((each) => each.x)) - FEEL.around
  const y = Math.min(...all.map((each) => each.y)) - FEEL.around
  const right = Math.max(...all.map((each) => each.x + each.width))
  const bottom = Math.max(...all.map((each) => each.y + each.height))
  const area = {
    ...{ x, y, width: right + FEEL.around - x },
    height: bottom + FEEL.around - y,
  }
  areas.set(map, area)
  return area
}

const nearestIn = ({ x, y, width, height }: Rect, at: Point): Point => ({
  x: Math.max(x, Math.min(x + width, at.x)),
  y: Math.max(y, Math.min(y + height, at.y)),
})

/** With nobody any further off than they may be. */
export const keptNear = (map: TownMap, yard: Yard): Yard => {
  const area = firstArea(map)
  const kept = Object.entries(yard.fighters).flatMap(([id, fighter]) => {
    const { x, y } = nearestIn(area, fighter)
    return x === fighter.x && y === fighter.y
      ? []
      : [[id, { ...fighter, x, y }] as const]
  })
  return kept.length === 0
    ? yard
    : {
        ...yard,
        fighters: { ...yard.fighters, ...Object.fromEntries(kept) },
      }
}

/** Whether somebody stands at the edge of that, and would go on. */
export const isAtEdge = (map: TownMap, at: Point): boolean => {
  const { x, y, width, height } = firstArea(map)
  const left = Math.min(at.x - x, x + width - at.x, at.y - y, y + height - at.y)
  return left < TILE / 4
}

const FUEL: readonly LootId[] = ["fuel", "littleFuel"]
export const hasFuel = ({ packs }: Pick<Night, "packs">, id: string) =>
  (packs[id] ?? []).some(({ what }) => FUEL.includes(what))

/** Whether anybody who is there has fuel with them. */
export const isFuelThere = (
  { fighters }: Pick<Yard, "fighters">,
  night: Pick<Night, "packs">,
) =>
  Object.keys(fighters).some((id) => !fighters[id].away && hasFuel(night, id))

/** With fuel in the car again if all of it is gone with who had it, or was put away. */
const withFuel = (map: TownMap, { yard, night }: Street): Street =>
  Object.keys(night.cars ?? {}).length > 0 || isFuelThere(yard, night)
    ? { yard, night }
    : { yard, night: { ...night, cars: firstCar(map) } }

/** Whether so much has run out of a car, or is in a backpack, that somebody has heard it. */
const isTime = (night: Night) =>
  Object.values(night.cars ?? {}).some((ran) => ran >= FEEL.comesAfter) ||
  Object.keys(night.packs).some((id) => hasFuel(night, id))

/** Where the enemy comes: not far off, but where nobody sees them yet. */
const placeFor = (
  map: TownMap,
  { seed, fighters }: Pick<Yard, "seed" | "fighters">,
  whom: Fighter,
  now: number,
): Point | null => {
  const { ways } = arenasOf(map)
  const all = Object.values(fighters)
  const places = reachableIn(map).filter((at) => {
    const far = farBetween(at, whom)
    return (
      far >= FEEL.near &&
      far <= FEEL.far &&
      all.every((each) => farBetween(at, each) >= FEEL.near) &&
      !houseAt(ways, at) &&
      isClear(ways, at, at, clay.radius)
    )
  })
  const hidden = places.filter(
    (at) =>
      !all.some((each) =>
        isSeen(ways, each, lookOf(each.stands ?? null, now), at),
      ),
  )
  // Over open ground, for them to be seen before they are there.
  const open = hidden.filter((at) => isClear(ways, at, whom, clay.radius))
  const from = [open, hidden, places].find(({ length }) => length > 0) ?? []
  return (
    from[chance(seed, "first where", now, Math.max(1, from.length))] ?? null
  )
}

/** With the one enemy, who knows where somebody is, once it is time for them. */
const withEnemy = (map: TownMap, { yard, night }: Street, now: number) => {
  if (night.first!.came !== undefined || !isTime(night)) return { yard, night }
  const up = Object.values(yard.fighters).filter(isUp)
  const whom = up[chance(yard.seed, "first whom", now, Math.max(1, up.length))]
  const at = whom && placeFor(map, yard, whom, now)
  if (!at) return { yard, night }
  const foe = hunterOf("clay", at, wayTo(at, whom), now)
  const goes = { ...foe.mind!, mood: "looks" as const, at: pointOf(whom) }
  return {
    yard: { ...yard, foes: { ...yard.foes, first: { ...foe, mind: goes } } },
    night: { ...night, first: { came: now } },
  }
}
const pointOf = ({ x, y }: Point): Point => ({ x, y })

/** With all up again who have lain there for long enough. Whoever felled them lets them. */
const withUp = (yard: Yard, now: number): Yard => {
  const rises = ({ down }: Fighter) =>
    down !== undefined && now - down.since >= FEEL.lies
  if (!Object.values(yard.fighters).some(rises)) return yard
  return {
    ...yard,
    fighters: Object.fromEntries(
      Object.entries(yard.fighters).map(([id, fighter]) => [
        id,
        rises(fighter)
          ? gotUp(fighter, fighter.gear?.hearts ?? 1, now)
          : fighter,
      ]),
    ),
    foes: Object.fromEntries(
      Object.entries(yard.foes).map(([id, foe]) => [
        id,
        { ...foe, does: "rests" as const, since: now, ready: now + FEEL.lets },
      ]),
    ),
  }
}

/** What is different on the first trip after a step. It is never lost. */
export const stepFirst = (
  map: TownMap,
  { yard, night }: Street,
  before: Yard["phase"],
  now: number,
): Street => {
  if (!night.first) return { yard, night }
  const goesOn = yard.phase.kind === "lost" ? { ...yard, phase: before } : yard
  return withEnemy(
    map,
    withFuel(map, { yard: withUp(goesOn, now), night }),
    now,
  )
}
