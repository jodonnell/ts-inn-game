import { houseAt } from "@/src/outside/combat/sim/raid/ground"
import { huntingAt } from "@/src/outside/combat/sim/raid/hunting"
import { isHunter } from "@/src/outside/combat/sim/raid/moods"
import { isSeen, lookOf } from "@/src/outside/combat/sim/raid/sight"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { farBetween, wayTo } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import { isClear } from "@/src/outside/combat/sim/yard/paths"
import type {
  Fighter,
  Foe,
  HunterKind,
  Yard,
} from "@/src/outside/combat/sim/yard/state"
import type { Point } from "@/src/shared/sim/places"
import { arenasOf } from "./arenas"
import { NIGHT } from "./numbers"
import type { TownMap } from "./place"
import { reachableIn } from "./reachable"
import type { Night } from "./state"

/*
 * Who hunts through the town at night: some of them are about at any moment. New ones come
 * where nobody looks, and whoever is left far behind makes room for one nearer by. How they
 * look for somebody is in raid/hunting.ts.
 */

const { hunters: FEEL } = NIGHT

const known = new WeakMap<TownMap, readonly Point[]>()
/** Where they can come: outdoors, and where there is room for them. Worked out once for a map. */
const placesIn = (map: TownMap): readonly Point[] => {
  const before = known.get(map)
  if (before) return before
  const { ways } = arenasOf(map)
  const radius = Math.max(YARD.foes.clay.radius, YARD.foes.glazed.radius)
  const all = reachableIn(map).filter(
    (at) => !houseAt(ways, at) && isClear(ways, at, at, radius),
  )
  known.set(map, all)
  return all
}

/** Whether any of them sees a place, or would with a few steps or a turn. */
const isInSight = (
  map: TownMap,
  fighters: readonly Fighter[],
  at: Point,
  now: number,
) => {
  const { ways } = arenasOf(map)
  return fighters.some((fighter) => {
    const { near, half, far } = lookOf(fighter.stands ?? null, now)
    const { margin } = FEEL
    const look = {
      ...{ near: near + margin.far, far: far + margin.far },
      half: half + margin.half,
    }
    return isSeen(ways, fighter, look, at)
  })
}

/** How far from players somebody comes. */
type Ring = Readonly<{ near: number; far: number }>

/** Where somebody comes who hunts, or null if there is no such place now. */
const placeFor = (
  map: TownMap,
  { seed, fighters }: Pick<Yard, "seed" | "fighters">,
  id: string,
  now: number,
  { near, far }: Ring,
): Point | null => {
  const all = Object.values(fighters)
  const [door] = map.home.starts
  const isApart = (at: Point) =>
    farBetween(at, door) > FEEL.door &&
    all.every((each) => farBetween(at, each) >= near)
  const apart = placesIn(map).filter(isApart)
  const up = all.filter(isUp)
  const whom = up[chance(seed, `${id} whom`, now, Math.max(1, up.length))]
  const about = apart.filter((at) => whom && farBetween(at, whom) <= far)
  const places = about.length > 0 ? about : apart
  for (let i = 0; i < FEEL.tries && places.length > 0; i += 1) {
    const at = places[chance(seed, `${id} where ${i}`, now, places.length)]
    if (!isInSight(map, all, at, now)) return at
  }
  return null
}

export const hunterOf = (
  kind: HunterKind,
  at: Point,
  way: number,
  now: number,
): Foe => ({
  ...{ x: at.x, y: at.y, kind, does: "walks", since: now, ready: now, way },
  ...{ left: YARD.foes[kind].left, mind: huntingAt(at, now) },
})

export type Hunt = Readonly<{
  foes: Yard["foes"]
  hunters: NonNullable<Night["hunters"]>
}>

/** With one more of them, if there is a place for them. */
const withOne = (
  map: TownMap,
  yard: Pick<Yard, "seed" | "fighters">,
  { foes, hunters }: Hunt,
  { began, now, ring }: Readonly<{ began: number; now: number; ring: Ring }>,
): Hunt => {
  const { came } = hunters
  const id = `hunter-${came}`
  const at = placeFor(map, yard, id, now, ring)
  if (!at) return { foes, hunters }
  const { first, more, most } = FEEL.quick
  const quick = Math.min(most, first + Math.floor((now - began) / more))
  const kind =
    chance(yard.seed, `${id} kind`, 0, 100) < quick ? "clay" : "glazed"
  const [one] = Object.values(yard.fighters)
  return {
    foes: { ...foes, [id]: hunterOf(kind, at, wayTo(at, one), now) },
    hunters: { came: came + 1 },
  }
}

/** So many are to be about by then. */
const wantedBy = (players: number, took: number) => {
  const at = players > 1 ? 1 : 0
  return Math.min(FEEL.most[at], FEEL.first[at] + Math.floor(took / FEEL.more))
}

const manyIn = (foes: Yard["foes"]) => {
  let many = 0
  for (const id in foes) if (isHunter(foes[id].kind)) many += 1
  return many
}

/** Who hunts as a night begins, besides those who are there already. */
export const firstHunters = (
  map: TownMap,
  yard: Pick<Yard, "seed" | "fighters" | "foes">,
  step: number,
): Hunt => {
  let hunt: Hunt = { foes: yard.foes, hunters: { came: 0 } }
  const wanted = wantedBy(Object.keys(yard.fighters).length, 0)
  const ring = FEEL.begins
  for (let i = manyIn(yard.foes); i < wanted; i += 1)
    hunt = withOne(map, yard, hunt, { began: step, now: step, ring })
  return hunt
}

/** Whoever is too far behind, unless they keep something. */
const isLeft = (
  map: TownMap,
  foe: Foe,
  fighters: readonly Fighter[],
  now: number,
) =>
  isHunter(foe.kind) &&
  foe.mind?.mood === "hunts" &&
  foe.mind.wanders === 0 &&
  fighters.every((each) => farBetween(each, foe) > FEEL.left) &&
  !isInSight(map, fighters, foe, now)

/** Who hunts after a step: some are gone, and others come. */
export const stepHunters = (
  map: TownMap,
  yard: Yard,
  { hunters, began }: Pick<Night, "hunters" | "began">,
  now: number,
): Readonly<{ yard: Yard; hunters?: Night["hunters"] }> => {
  if (!hunters) return { yard }
  const fighters = Object.values(yard.fighters)
  const gone = Object.keys(yard.foes).filter((id) =>
    isLeft(map, yard.foes[id], fighters, now),
  )
  const foes =
    gone.length === 0
      ? yard.foes
      : Object.fromEntries(
          Object.entries(yard.foes).filter(([id]) => !gone.includes(id)),
        )
  const many = manyIn(foes)
  const same = { yard: foes === yard.foes ? yard : { ...yard, foes }, hunters }
  if (many >= wantedBy(fighters.length, now - began))
    return hunters.since === undefined
      ? same
      : { ...same, hunters: { came: hunters.came } }
  const { since = now, came } = hunters
  // Who was only left behind is replaced at once, and so is anybody if few are about.
  const isSoon = many < FEEL.least || gone.length > 0
  if (!isSoon && now - since < FEEL.every)
    return { ...same, hunters: { came, since } }
  let hunt: Hunt = { foes, hunters: { came, since } }
  const times = { began, now, ring: { near: FEEL.near, far: FEEL.far } }
  for (let i = many; i < Math.max(FEEL.least, many + 1); i += 1)
    hunt = withOne(map, yard, hunt, times)
  // The others who are missing haven't to wait any longer for that.
  const waits = isSoon && many + 1 < wantedBy(fighters.length, now - began)
  return {
    yard: { ...yard, foes: hunt.foes },
    hunters: { came: hunt.hunters.came, ...(waits && { since }) },
  }
}
