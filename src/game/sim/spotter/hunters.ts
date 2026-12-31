import { huntingAt } from "@/src/outside/combat/sim/raid/hunting"
import { into } from "@/src/outside/combat/sim/raid/noticing"
import type { Sense } from "@/src/outside/combat/sim/raid/state"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { farBetween, wayTo } from "@/src/outside/combat/sim/yard/geometry"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Foe, FoeKind } from "@/src/outside/combat/sim/yard/state"
import {
  BLOCKS,
  CROSSINGS,
  inSlotBy,
  isWoods,
  toWorld,
} from "@/src/outside/town/sim/map/twisted"
import type { Point } from "@/src/shared/sim/places"
import type { Refuge } from "@/src/game/sim/refuge/state"
import { HUNT } from "./numbers"
import { isAsNear, standBy } from "./standing"
import type { TwistedYard } from "./state"

/*
 * Who hunts the walker. Each has but one sense and a part of the world of its own, where it prowls
 * about the part of the town that the walker is in, without any better idea of where that is:
 * - the nose, in the woods: see scent.ts
 * - the ears, from one place of the town to another
 * - the eyes, along the lanes
 */

type Hunter = Readonly<{
  kind: FoeKind
  senses: Sense
}>
export const HUNTERS = {
  nose: { kind: "clay", senses: "smells" },
  ears: { kind: "runner", senses: "hears" },
  eyes: { kind: "glazed", senses: "sees" },
} as const satisfies Record<string, Hunter>
export type HunterId = keyof typeof HUNTERS
export const HUNTER_IDS = Object.keys(HUNTERS) as readonly HunterId[]

/** From one crossing to the next, and a bit more */
const NEXT = 45 * 3200
/** So near is there. */
const THERE = 2 * 3200
const TRIES = 16
const FINE = 1000

/** Somewhere among the firs, no further than one slot from there. */
const woodsBy = (
  { map, seed }: TwistedYard,
  from: Point,
  what: string,
  now: number,
  isFine: (at: Point) => boolean,
): Point | undefined => {
  for (let i = 0; i < TRIES; i += 1) {
    const by = (each: string, most: number) =>
      chance(seed, `${what} ${each} ${i}`, now, most)
    const side = by("side", 3) - 1
    const at = inSlotBy(from, by("way", 2) === 0 ? [side, 0] : [0, side], {
      ...{ x: by("x", FINE) / FINE, y: by("y", FINE) / FINE },
    })
    if (isWoods(map, at) && isFine(at)) return at
  }
}

/** Where such a one goes to next from there. */
const goalOf = (
  yard: TwistedYard,
  id: HunterId,
  from: Point,
  now: number,
): Point => {
  const [walker] = Object.values(yard.fighters)
  const far = farBetween(from, walker)
  const isAbout = (at: Point) =>
    farBetween(at, walker) < Math.max(HUNT.about, far)
  if (id === "nose") return woodsBy(yard, from, id, now, isAbout) ?? from
  const all =
    id === "eyes"
      ? CROSSINGS.filter((each) => farBetween(each, from) < NEXT)
      : BLOCKS.map(({ enter }, i) => toWorld(yard.map, i, enter))
  const others = all.filter(
    (each) => farBetween(each, from) > NEXT / 4 && isAbout(each),
  )
  if (others.length > 0)
    return others[chance(yard.seed, `${id} goes`, now, others.length)]
  // None is near enough to the walker, or to them: whichever they get to first.
  const [next] = (id === "eyes" ? CROSSINGS : all)
    .filter((each) => farBetween(each, from) > THERE)
    .toSorted((one, other) => farBetween(one, from) - farBetween(other, from))
  return next ?? from
}

/** Those who know of nobody have somewhere to go, and look about once they are as near to it as they get. */
export const roaming = (yard: TwistedYard, now: number): TwistedYard => {
  const foes = { ...yard.foes }
  for (const id of HUNTER_IDS) {
    const foe = foes[id]
    if (foe?.mind?.mood !== "hunts") continue
    const { at, there, keen } = foe.mind
    if (at) {
      // Whoever goes for the drone has it in reach by then.
      const near = keen ? HUNT.hits : THERE
      if (there === undefined && isAsNear(yard.map, foe, at, near))
        foes[id] = { ...foe, mind: { ...foe.mind, there: now } }
      continue
    }
    const goal = goalOf(yard, id, foe, now)
    foes[id] = { ...foe, mind: into(foe.mind, "hunts", now, goal) }
  }
  return { ...yard, foes }
}

export const hunterAt = (
  id: HunterId,
  at: Point,
  way: number,
  now: number,
): Foe => {
  const { kind, senses } = HUNTERS[id]
  return {
    ...{ x: at.x, y: at.y, kind, way, does: "walks", since: now, ready: now },
    ...{ left: YARD.foes[kind].left, mind: { ...huntingAt(at, now), senses } },
  }
}

/** Whether this one is about by now. The later the day, the sooner it comes. */
export const isDue = (
  { day, since }: Pick<Refuge, "day" | "since">,
  id: HunterId,
  now: number,
): boolean => {
  const { comes, sooner } = HUNT
  const by = Math.max(comes.nose, comes[id] * sooner ** (day - 1))
  return now - since > by
}

/** All who hunt by now, again if somebody got rid of them: each comes far from the walker. */
export const withHunters = (
  yard: TwistedYard,
  refuge: Pick<Refuge, "day" | "since">,
  now: number,
): TwistedYard => {
  const missing = HUNTER_IDS.filter(
    (id) => !yard.foes[id] && isDue(refuge, id, now),
  )
  if (missing.length === 0) return yard
  const [walker] = Object.values(yard.fighters)
  const isFar = (at: Point) => farBetween(at, walker) > HUNT.far
  const crossings = CROSSINGS.filter(isFar)
  const foes = { ...yard.foes }
  for (const id of missing) {
    const by =
      crossings[chance(yard.seed, `${id} comes`, now, crossings.length)]
    const goal = id === "eyes" ? by : goalOf(yard, id, by, now)
    const at = standBy(yard.map, isFar(goal) ? goal : by)
    foes[id] = hunterAt(id, at, wayTo(at, walker), now)
  }
  return { ...yard, foes }
}

/** Has them go and see what is there, if they notice it by a sense that they have. */
export const drawnTo = (
  yard: TwistedYard,
  at: Point,
  now: number,
  {
    heard,
    isFirst,
    senses,
  }: Readonly<{ heard: number; isFirst: boolean; senses: readonly Sense[] }>,
): TwistedYard => {
  const drawn = Object.entries(yard.foes).flatMap(([id, foe]) => {
    const { mind } = foe
    if (!mind?.senses || !senses.includes(mind.senses)) return []
    if (farBetween(foe, at) > heard) return []
    if (!isFirst && mind.mood !== "hunts") return []
    return [[id, { ...foe, mind: into(mind, "hunts", now, at) }] as const]
  })
  return drawn.length === 0
    ? yard
    : { ...yard, foes: { ...yard.foes, ...Object.fromEntries(drawn) } }
}
