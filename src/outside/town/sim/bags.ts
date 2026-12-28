import type { Point } from "@/src/shared/sim/places"
import {
  gunOf,
  hasRounds,
  NO_ROUNDS,
  roundsOf,
  type Rounds,
} from "@/src/outside/combat/sim/raid/kit"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { along, farBetween, TURN } from "@/src/outside/combat/sim/yard/geometry"
import type {
  Fighter,
  Foe,
  FoeKind,
  HunterKind,
  Yard,
} from "@/src/outside/combat/sim/yard/state"
import { byWorth } from "./gives"
import { hunterOf } from "./hunters"
import { NIGHT } from "./numbers"
import { putAll, whatIn, type Pack } from "./packing"
import { nearestTo } from "./reachable"
import type { LootId, TownMap } from "./place"
import type { Bag, Night } from "./state"

/*
 * What somebody had with them who didn't come home by themselves: it lies in a bag where that
 * was, on the next night that anybody goes out, and never again. Some of those who hunt keep
 * it, and one of them has the owner's hat on.
 */

/** More of them would be too much for a bag. */
const MOST_FOES = 2

/** The bags as they lie there on a night. */
export const laidOut = (map: TownMap, bags: readonly Bag[]): readonly Bag[] =>
  bags.map((bag) => ({ ...bag, ...nearestTo(map, bag) }))

/** Who keeps a bag: hunters, also on the first night after there were others. */
const keeperOf = (kind: FoeKind): HunterKind =>
  kind === "glazed" || kind === "spitter" || kind === "caller"
    ? "glazed"
    : "clay"

/** Who keeps each of them, and who has the hat. None of them are at the inn's door. */
export const foesAbout = (
  map: TownMap,
  bags: readonly Bag[],
  seed: number,
  step: number,
): Readonly<{ foes: Record<string, Foe>; hats: Record<string, string> }> => {
  const foes: Record<string, Foe> = {}
  const hats: Record<string, string> = {}
  const [door] = map.home.starts
  const isApart = (at: Point) => farBetween(at, door) > NIGHT.hunters.door
  bags.forEach((bag, at) => {
    const kinds =
      bag.foes.length > 0 ? bag.foes.map(keeperOf) : ["glazed" as const]
    const first = chance(seed, "about", at, TURN)
    kinds.slice(0, MOST_FOES).forEach((kind, i) => {
      const id = `bag-${at}-${i}`
      const by = along(
        (first + Math.round((i * TURN) / kinds.length)) % TURN,
        NIGHT.bag.about,
      )
      const about = { x: Math.round(bag.x + by.x), y: Math.round(bag.y + by.y) }
      const place = nearestTo(map, about, isApart)
      const foe = hunterOf(
        kind,
        place,
        chance(seed, `${id} looks`, 0, TURN),
        step,
      )
      const { x, y } = isApart(bag) ? bag : place
      foes[id] = {
        ...foe,
        mind: { ...foe.mind!, x, y, wanders: NIGHT.bag.about },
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

/** With each better gun out of a bag in the place of a worse one of its kind, and that in the bag. */
const withBetter = (
  pack: Pack,
  what: readonly LootId[],
): Readonly<{ pack: Pack; what: readonly LootId[] }> => {
  let [own, others] = [pack, what]
  what.forEach((each, i) => {
    const gun = gunOf(each)
    if (!gun) return
    const at = own.findIndex(({ what }) => gunOf(what)?.kind === gun.kind)
    const mine = own[at] && gunOf(own[at].what)!
    if (!mine || mine.steps >= gun.steps) return
    others = others.with(i, own[at].what)
    own = own.with(at, { ...own[at], what: each })
  })
  return { pack: own, what: others }
}

/**
 * The night once somebody has taken up a bag: with all that fits, the best of it first. The
 * rounds in it always do. It is the very same night if there is nothing to be had.
 */
export const takingUp = (
  night: Night,
  id: string,
  i: number,
): Readonly<{ night: Night; rounds: Rounds }> => {
  const { rounds = NO_ROUNDS, ...bag } = night.bags[i]
  const better = withBetter(night.packs[id], bag.what.toSorted(byWorth))
  const { what } = better
  const { pack, put } = putAll(better.pack, night.places, what)
  const left = what.filter((_, at) => !put.includes(at))
  const isSame = better.pack === night.packs[id] && put.length === 0
  if (isSame && !hasRounds(rounds)) return { night, rounds }
  const bags = night.bags.flatMap((each, at) =>
    at !== i ? [each] : left.length > 0 ? [{ ...bag, what: left }] : [],
  )
  return {
    night: { ...night, packs: { ...night.packs, [id]: pack }, bags },
    rounds,
  }
}
