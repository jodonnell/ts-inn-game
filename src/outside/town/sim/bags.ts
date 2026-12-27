import type { Point } from "@/src/shared/sim/places"
import {
  hasRounds,
  NO_ROUNDS,
  roundsOf,
  type Rounds,
} from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { mindAt } from "@/src/outside/combat/sim/raid/minds"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { along, farBetween, TURN } from "@/src/outside/combat/sim/yard/geometry"
import { nearby } from "@/src/outside/combat/sim/yard/nearby"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type {
  Fighter,
  Foe,
  FoeKind,
  Yard,
} from "@/src/outside/combat/sim/yard/state"
import { byWorth } from "./gives"
import { NIGHT } from "./numbers"
import { putAll, whatIn } from "./packing"
import type { TownMap } from "./place"
import type { Bag, Night } from "./state"

/*
 * What somebody had with them who didn't come home by themselves: it lies in a bag where that
 * was, on the next night that anybody goes out, and never again. Those who got them are still
 * about, and one of them has the owner's hat on.
 */

/** How large the squares are of which one knows whether one gets there. */
const SQUARE = 1600
/** More of them would be too much for a bag. */
const MOST_FOES = 3

const RADIUS = YARD.fighter.radius
/** Whether somebody can stand there. */
const isFreeAt = ({ things }: TownMap, { x, y }: Point): boolean =>
  !nearby(
    things,
    ...([x - RADIUS, y - RADIUS, x + RADIUS, y + RADIUS] as const),
  ).some(
    (thing) =>
      Math.hypot(
        Math.max(thing.x - x, 0, x - thing.x - thing.width),
        Math.max(thing.y - y, 0, y - thing.y - thing.height),
      ) < RADIUS,
  )

const known = new WeakMap<TownMap, readonly Point[]>()

/** The middles of all squares that one can walk to from the inn, worked out once for a map. */
export const reachableIn = (map: TownMap): readonly Point[] => {
  const before = known.get(map)
  if (before) return before
  const across = Math.floor(map.size.width / SQUARE)
  const down = Math.floor(map.size.height / SQUARE)
  const middle = (i: number): Point => ({
    x: ((i % across) + 0.5) * SQUARE,
    y: (Math.floor(i / across) + 0.5) * SQUARE,
  })
  const isFree = (i: number) => isFreeAt(map, middle(i))
  const [start] = map.home.starts
  const first =
    Math.floor(start.y / SQUARE) * across + Math.floor(start.x / SQUARE)
  const been = new Set([first])
  // A set is walked through with what is added meanwhile.
  for (const i of been) {
    const x = i % across
    const next = [
      ...(x > 0 ? [i - 1] : []),
      ...(x < across - 1 ? [i + 1] : []),
      ...[i - across, i + across],
    ]
    for (const each of next)
      if (each >= 0 && each < across * down && !been.has(each) && isFree(each))
        been.add(each)
  }
  const all = [...been].map(middle)
  known.set(map, all)
  return all
}

/** The nearest place to this one that somebody can get to. */
const nearestTo = (map: TownMap, { x, y }: Point): Point => {
  let best = map.home.starts[0]
  let least = Infinity
  for (const each of reachableIn(map)) {
    const far = farBetween(each, { x, y })
    if (far < least) [best, least] = [each, far]
  }
  const isThere = least < SQUARE && isFreeAt(map, { x, y })
  return isThere ? { x, y } : best
}

/** The bags as they lie there on a night. */
export const laidOut = (map: TownMap, bags: readonly Bag[]): readonly Bag[] =>
  bags.map((bag) => ({ ...bag, ...nearestTo(map, bag) }))

/** Who is about each of them, and who has the hat. */
export const foesAbout = (
  map: TownMap,
  bags: readonly Bag[],
  seed: number,
  step: number,
): Readonly<{ foes: Record<string, Foe>; hats: Record<string, string> }> => {
  const foes: Record<string, Foe> = {}
  const hats: Record<string, string> = {}
  bags.forEach((bag, at) => {
    const kinds: readonly FoeKind[] =
      bag.foes.length > 0 ? bag.foes : ["runner"]
    const first = chance(seed, "about", at, TURN)
    kinds.forEach((kind, i) => {
      const id = `bag-${at}-${i}`
      const by = along(
        (first + Math.round((i * TURN) / kinds.length)) % TURN,
        NIGHT.bag.about,
      )
      const place = nearestTo(map, {
        x: Math.round(bag.x + by.x),
        y: Math.round(bag.y + by.y),
      })
      foes[id] = {
        ...{ ...place, kind, does: "walks", since: step, ready: step },
        way: chance(seed, `${id} looks`, 0, TURN),
        left: YARD.foes[kind].left,
        mind: mindAt({ x: bag.x, y: bag.y, wanders: NIGHT.bag.about }, step),
      }
      if (i === 0) hats[id] = bag.owner
    })
  })
  return { foes, hats }
}

/** What stays out there of a night, with who stood around it. */
export const leftBehind = (
  { fighters, foes }: Pick<Yard, "fighters" | "foes">,
  packs: Night["packs"],
  isIn: (id: string) => boolean,
): readonly Bag[] =>
  Object.entries(packs).flatMap(([owner, pack]) => {
    const what = whatIn(pack)
    const fighter = fighters[owner]
    if (!fighter || isIn(owner)) return []
    const { cartridges, ...others } = roundsOf(fighter)
    // They go out with some again, which can't lie there too.
    const more = Math.max(0, cartridges - RAID.pistol.starts)
    const rounds = { ...others, cartridges: more }
    if (what.length === 0 && !hasRounds(rounds)) return []
    const { x, y } = fighter
    const about = Object.values(foes)
      .filter(({ kind }) => kind !== "last")
      .map(({ kind, ...foe }) => ({ kind, far: farBetween(foe, fighter) }))
      .filter(({ far }) => far < NIGHT.bag.got)
      .toSorted((one, other) => one.far - other.far)
      .map(({ kind }) => kind)
    return [
      {
        ...{ x, y, owner, what, foes: about.slice(0, MOST_FOES) },
        ...(hasRounds(rounds) && { rounds }),
      },
    ]
  })

/** The bag that somebody can take up from where they are, by its number, or null. */
export const bagBeside = (
  { bags }: Pick<Night, "bags">,
  fighter: Fighter | undefined,
): number | null => {
  if (!fighter || !isUp(fighter)) return null
  let best: number | null = null
  let least: number = NIGHT.bag.reach
  bags.forEach((bag, i) => {
    const far = farBetween(bag, fighter)
    if (far < least) [best, least] = [i, far]
  })
  return best
}

/**
 * The night once somebody has taken up a bag: with all that fits, the best of it first. The
 * rounds in it always do.
 */
export const takingUp = (
  night: Night,
  id: string,
  i: number,
): Readonly<{ night: Night; rounds: Rounds }> => {
  const { rounds = NO_ROUNDS, ...bag } = night.bags[i]
  const what = bag.what.toSorted(byWorth)
  const { pack, put } = putAll(night.packs[id], night.places, what)
  const left = what.filter((_, at) => !put.includes(at))
  if (left.length === what.length && !hasRounds(rounds))
    return { night, rounds }
  const bags = night.bags.flatMap((each, at) =>
    at !== i ? [each] : left.length > 0 ? [{ ...bag, what: left }] : [],
  )
  return {
    night: { ...night, packs: { ...night.packs, [id]: pack }, bags },
    rounds,
  }
}
