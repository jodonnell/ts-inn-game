import type { FightingInput } from "@/src/outside/combat/sim/yard/input"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { isSafe, isUp } from "@/src/outside/combat/sim/yard/fighters"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { hurtNow } from "@/src/outside/combat/sim/yard/hurting"
import { RAID_YARD } from "@/src/outside/combat/sim/raid/step"
import { CROSSINGS } from "@/src/outside/town/sim/map/twisted"
import type { Point } from "@/src/shared/sim/places"
import { drawnTo } from "./hunters"
import { HUNT } from "./numbers"
import { walkerOf } from "./seats"
import type { Hunt, SpotterState, Trap, TwistedYard } from "./state"

/*
 * What is out there that only the drone's camera shows, so that the pilot has to say so:
 * - traps on the lanes, which hold whoever walks into them, and are heard
 * - the slow one, who always knows where the walker is, and goes there through all that is in the way
 */

const FINE = 1000

/** The lanes from one crossing to the next, each by its two ends. */
const LANES = CROSSINGS.flatMap((from) =>
  CROSSINGS.filter(
    (to) =>
      (to.x === from.x && to.y > from.y) || (to.y === from.y && to.x > from.x),
  )
    .toSorted((one, other) => farBetween(from, one) - farBetween(from, other))
    // The next one each way
    .filter(
      (to, i, all) =>
        all.findIndex((each) => (each.x === from.x) === (to.x === from.x)) ===
        i,
    )
    .map((to) => [from, to] as const),
)

/** Where they lie on this trip: somewhere along the lanes, but not where one comes out. */
export const laidTraps = (
  seed: number,
  now: number,
  walker: Point,
): readonly Trap[] => {
  const { many, aside, clear } = HUNT.traps
  const all: Trap[] = []
  for (let i = 0; all.length < many; i += 1) {
    const by = (what: string, most: number) =>
      chance(seed, `trap ${what} ${i}`, now, most)
    // Each lane in its turn, for them to be all over the town
    const [from, to] = LANES[i % LANES.length]
    const along = by("along", FINE) / FINE
    const off = Math.round((by("off", FINE) / FINE - 0.5) * 2 * aside)
    const isUpright = from.x === to.x
    const at = {
      x: Math.round(from.x + (to.x - from.x) * along) + (isUpright ? off : 0),
      y: Math.round(from.y + (to.y - from.y) * along) + (isUpright ? 0 : off),
    }
    if (farBetween(at, walker) > clear) all.push(at)
  }
  return all
}

const isShutBy = ({ shut }: Trap, now: number) =>
  shut !== undefined && now - shut < HUNT.traps.holds
/** Whether the walker is in one now. */
export const isHeld = ({ hunt, step }: SpotterState): boolean =>
  hunt.traps.some((each) => isShutBy(each, step))

/** What the walker does, of which nothing takes them away from there while they are held. */
export const heldInput = (input: FightingInput): FightingInput => {
  const { fight, runs: _, ...rest } = input
  void _
  const { way: __, rolls: ___, ...still } = fight ?? { aim: 0 }
  void [__, ___]
  return { ...rest, moveX: 0, moveY: 0, ...(fight && { fight: still }) }
}

type After = Readonly<{
  yard: TwistedYard
  hunt: Pick<Hunt, "traps" | "slow" | "slowFrom">
}>

const steppedInto = (
  yard: TwistedYard,
  traps: Hunt["traps"],
  now: number,
  id: string,
): Readonly<{ yard: TwistedYard; traps: Hunt["traps"] }> => {
  const walker = yard.fighters[id]
  const { near, heard } = HUNT.traps
  const at = isUp(walker)
    ? traps.findIndex(
        (each) => each.shut === undefined && farBetween(each, walker) < near,
      )
    : -1
  if (at < 0) return { yard, traps }
  const { rolls: _, ...stands } = walker
  void _
  const fighters = { ...yard.fighters, [id]: stands }
  return {
    traps: traps.map((each, i) => (i === at ? { ...each, shut: now } : each)),
    yard: drawnTo({ ...yard, fighters }, walker, now, {
      ...{ heard, isFirst: false, senses: ["hears"] },
    }),
  }
}

/** The slow one, a step nearer, or somewhere far away once it is time. */
const comesOn = (
  { slow, slowFrom }: Hunt,
  walker: Point,
  seed: number,
  now: number,
): Point | null => {
  if (!slow) {
    if (now < slowFrom) return null
    const far = CROSSINGS.filter((each) => farBetween(each, walker) > HUNT.far)
    return far[chance(seed, "slow comes", now, far.length)]
  }
  const left = farBetween(slow, walker)
  const share = left === 0 ? 0 : Math.min(1, HUNT.slow.speed / left)
  return {
    x: Math.round(slow.x + (walker.x - slow.x) * share),
    y: Math.round(slow.y + (walker.y - slow.y) * share),
  }
}

/** One more step of all that. */
export const withUnseen = (
  state: SpotterState,
  before: TwistedYard,
  now: number,
): After => {
  const { hunt } = state
  const id = walkerOf(state)
  const { yard, traps } = steppedInto(before, hunt.traps, now, id)
  const walker = yard.fighters[id]
  const { slowFrom } = hunt
  if (!isUp(walker)) return { yard, hunt: { traps, slow: hunt.slow, slowFrom } }
  const slow = comesOn(hunt, walker, yard.seed, now)
  const isThere = slow !== null && farBetween(slow, walker) < HUNT.slow.near
  if (!isThere || isSafe(walker, now, RAID_YARD))
    return { yard, hunt: { traps, slow, slowFrom } }
  const fighters = { ...yard.fighters, [id]: hurtNow(walker, now) }
  return {
    yard: { ...yard, fighters },
    hunt: { traps, slow: null, slowFrom: now + HUNT.slow.rests },
  }
}
