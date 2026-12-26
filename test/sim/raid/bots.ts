import type { PlayerInput } from "@/src/sim/input"
import { heardFrom } from "@/src/sim/raid/hearing"
import { kitOf } from "@/src/sim/raid/kit"
import { isUnaware } from "@/src/sim/raid/moods"
import { RAID } from "@/src/sim/raid/numbers"
import { firstOuting } from "@/src/sim/raid/outing"
import { isSeen, lookOf } from "@/src/sim/raid/sight"
import { RAID_YARD, stepRaid } from "@/src/sim/raid/step"
import type { Point } from "@/src/sim/world"
import { arenaOf } from "@/src/sim/yard/arena"
import { chance } from "@/src/sim/yard/chance"
import { isUp } from "@/src/sim/yard/fighters"
import {
  farBetween,
  meets,
  turned,
  wayOf,
  wayTo,
} from "@/src/sim/yard/geometry"
import { TURN } from "@/src/sim/yard/geometry"
import { wayRound } from "@/src/sim/yard/paths"
import type { Fighter, Foe, Yard } from "@/src/sim/yard/state"
import { doing, TILE } from "../yard/play"

/*
 * Bots that go out, get what they are there for and go home. They know no more than what a
 * player sees and hears, a fifth of a second late, and don't aim quite right either.
 */

const ARENA = arenaOf("raid")
const LATE = 4
const OFF = 60

/** What a bot goes by: whom it sees, whom it hears, and where it is headed. */
type Known = Readonly<{
  yard: Yard
  own: Fighter
  id: string
  step: number
  seen: readonly Foe[]
  heard: readonly Point[]
  goal: Point
}>
/** Which way it goes, or none once it is there. */
const wayOn = ({ own, goal }: Known) =>
  farBetween(own, goal) < TILE / 2
    ? null
    : wayRound(ARENA, own, goal, RAID_YARD.fighter.radius)

export type Bot = (known: Known) => PlayerInput

const ways = Array.from({ length: 16 }, (_, i) => (i * TURN) / 16)
const nearestOf = <T extends Point>(from: Point, all: readonly T[]) =>
  all.reduce<T | null>(
    (best, each) =>
      !best || farBetween(from, each) < farBetween(from, best) ? each : best,
    null,
  )

const isClear = (from: Point, to: Point, wide = 0) =>
  meets(from, to, ARENA.stops ?? ARENA.things, wide) === null

/** Away from who is near and from what flies, but not into a wall. */
const awayFrom = ({ own, seen, yard }: Known): number => {
  let [best, least] = [0, Infinity]
  for (const way of ways) {
    const at = {
      x: own.x + Math.cos((way / TURN) * 2 * Math.PI) * 2.2 * TILE,
      y: own.y + Math.sin((way / TURN) * 2 * Math.PI) * 2.2 * TILE,
    }
    let bad = meets(own, at, ARENA.things, RAID_YARD.fighter.radius) ? 30 : 0
    for (const foe of seen) {
      const far = farBetween(at, foe) / TILE
      bad += 8 / (0.3 + far * far)
      if (
        (foe.does === "warns" || foe.does === "runs") &&
        Math.abs(turned(foe.way, wayTo(foe, at))) < TURN / 14
      )
        bad += 9
    }
    for (const spit of Object.values(yard.spits))
      if (Math.abs(turned(spit.way, wayTo(spit, at))) < TURN / 18) bad += 5
    for (const puddle of Object.values(yard.puddles))
      if (farBetween(at, puddle) < 1.1 * TILE) bad += 12
    if (bad < least) [best, least] = [way, bad]
  }
  return best
}

const isInDanger = ({ own, seen, yard }: Known) =>
  seen.some(
    (foe) =>
      (foe.does === "runs" && farBetween(foe, own) < 2.7 * TILE) ||
      (!isUnaware(foe) && farBetween(foe, own) < 1.2 * TILE),
  ) ||
  Object.values(yard.spits).some(
    (spit) =>
      farBetween(spit, own) < 1.9 * TILE &&
      Math.abs(turned(spit.way, wayTo(spit, own))) < TURN / 9,
  )

const aimAt = ({ own, id, yard, step }: Known, foe: Point) => {
  const off = chance(yard.seed, `${id} off`, step >> 2, 2 * OFF + 1) - OFF
  return wayOf(wayTo(own, foe) + off)
}

/** Walks slowly, looks about, lets those lie who sleep and shoots at whoever comes. */
export const careful: Bot = (known) => {
  const { own, seen, heard, step } = known
  const awake = seen.filter((foe) => !isUnaware(foe) && isClear(own, foe))
  const foe = nearestOf(own, awake)
  const isWading = Object.values(known.yard.puddles).some(
    (puddle) => farBetween(own, puddle) < 1.1 * TILE,
  )
  // It walks round who hides behind their luggage, and shoots once it is behind them.
  if (foe?.kind === "hider") {
    const isOpen =
      Math.abs(turned(foe.way, wayTo(foe, own))) > RAID_YARD.foes.hider.covers
    const isNear = farBetween(own, foe) < 2.6 * TILE
    const by = isNear ? TURN / 4 : TURN / 9
    return doing({
      ...{ aim: aimAt(known, foe), way: wayOf(wayTo(own, foe) + by) },
      ...(isOpen && { shoots: true }),
      ...(foe.does === "runs" && isInDanger(known) && { rolls: true }),
      ...(!isOpen && own.rounds < 5 && { reloads: true }),
    })
  }
  if (foe)
    return doing({
      aim: aimAt(known, foe),
      shoots: true,
      ...((isWading || farBetween(own, foe) < 6 * TILE) && {
        way: awayFrom(known),
      }),
      ...(isInDanger(known) && { rolls: true }),
    })
  if (isWading) return doing({ aim: own.aim, way: awayFrom(known) })
  const on = wayOn(known)
  const way = on ?? own.aim
  // Who is right in the way gets the first shot, from as near as is good.
  const asleep = nearestOf(
    own,
    seen.filter((each) => isClear(own, each)),
  )
  if (
    asleep &&
    farBetween(own, asleep) < 6 * TILE &&
    Math.abs(turned(way, wayTo(own, asleep))) < TURN / 5
  )
    return doing({ aim: aimAt(known, asleep), shoots: true })
  if (own.binds !== undefined) return doing({ aim: own.aim })
  if (own.loads === undefined && own.rounds < 6)
    return doing({ aim: way, reloads: true })
  if (own.hearts < RAID_YARD.fighter.hearts - 1 && kitOf(own).bandages > 0)
    return doing({ aim: way, binds: true })
  // It turns to what it hears now and then, and stops to look ahead.
  const near = nearestOf(own, heard)
  const beat = step % 90
  if (near && beat < 26) return doing({ aim: wayTo(own, near) })
  if (beat < 14) return doing({ aim: way })
  const looks = Math.round(Math.sin(step / 9) * (TURN / 11))
  return doing({ aim: wayOf(way + looks), ...(on !== null && { way }) })
}

/** Runs through, and shoots at everything that it sees. */
export const hasty: Bot = (known) => {
  const { own, seen } = known
  const on = wayOn(known)
  const way = on ?? own.aim
  const goes = on !== null && { way }
  const foe = nearestOf(
    own,
    seen.filter((each) => isClear(own, each)),
  )
  return doing(
    foe
      ? { aim: aimAt(known, foe), shoots: true, ...goes }
      : { aim: way, ...goes },
    { runs: true },
  )
}

export type Outcome = Readonly<{
  won: boolean
  seconds: number
  /** Hearts that it had when it was over */
  hearts: number
  lost: number
  /** How many of those came from whom one had neither seen nor heard before. */
  unforeseen: number
}>

/** What is known before something hits: seen or heard within a few seconds, and not just then. */
const [SOONEST, OLDEST] = [8, 120]

export const goOut = (
  bot: Bot,
  seed: number,
  { most = 20 * 240, what = "trophy", searches = 120 } = {},
): Outcome => {
  const id = "bot"
  let yard = firstOuting({ seed, players: [id], step: 0 })
  const past: Yard[] = []
  /** The first and the last time that each was seen or heard, without a long break. */
  const notes = new Map<string, readonly [number, number]>()
  let [lost, unforeseen, step] = [0, 0, 0]
  const home = ARENA.starts[0]
  // In the town one searches for things, which takes a while on the spot.
  const place = yard.raid!.lies[what]
  let searched = 0
  for (; step < most; step += 1) {
    if (yard.phase.kind !== "fight") break
    past.push(yard)
    if (past.length > LATE) past.shift()
    const [late] = past
    const own = yard.fighters[id]
    const look = lookOf(own.stands ?? null, step)
    const seen = Object.entries(late.foes).filter(([, foe]) =>
      isSeen(ARENA, own, look, foe),
    )
    const heard = heardFrom(ARENA, late, step, own)
    for (const who of [
      ...seen.map(([who]) => who),
      ...heard.map((h) => h.id),
    ]) {
      const [first, last] = notes.get(who) ?? [step, step]
      notes.set(who, [step - last > OLDEST ? step : first, step])
    }
    if (farBetween(own, place) < RAID.lies.reach) searched += 1
    const isBack = searched >= searches
    if (isBack && farBetween(own, home) < 2 * TILE) break
    const known: Known = {
      ...{ yard: late, own, id, step, seen: seen.map(([, foe]) => foe) },
      heard: heard.map(({ at }) => at),
      goal: isBack ? home : place,
    }
    const input = isUp(own) ? bot(known) : doing()
    const next = stepRaid(ARENA, yard, step, { [id]: input })
    const less = own.hearts - next.fighters[id].hearts
    if (less > 0) {
      lost += less
      const [by] = Object.keys(yard.foes).sort(
        (one, other) =>
          farBetween(yard.foes[one], own) - farBetween(yard.foes[other], own),
      )
      const note = notes.get(by)
      if (!note || step - note[0] < SOONEST || step - note[1] > OLDEST)
        unforeseen += less
    }
    yard = next
  }
  const { hearts } = yard.fighters[id]
  return {
    ...{ seconds: step / 20, hearts, lost, unforeseen },
    won: yard.phase.kind !== "lost" && searched >= searches,
  }
}
