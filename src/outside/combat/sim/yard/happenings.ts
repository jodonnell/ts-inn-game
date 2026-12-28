import type { Point } from "@/src/shared/sim/places"
import { stepsOf } from "../raid/kit"
import { isHunter } from "../raid/moods"
import { YARD } from "./numbers"
import { spitAt } from "./spits"
import type { Fighter, FoeKind, Shot, Yard } from "./state"

/** Something in a fight to be seen and heard. Places are where it was. */
export type Happening =
  | (Point &
      Readonly<{
        kind: "shot"
        by: string
        way: number
        /** What it came out of, if that wasn't the pistol. */
        arm?: Shot["arm"]
        /** How many steps that was bettered by, if any. */
        steps?: number
      }>)
  /** They pull the trigger of something empty, stab with a knife, begin to bandage themselves, or are done with it. */
  | (Point &
      Readonly<{
        kind: "click" | "swing" | "bind" | "bound"
        id: string
        steps?: number
      }>)
  /** Somebody has taken what lay there: see raid/finds.ts. */
  /** A shot met what stands there. */
  | (Point & Readonly<{ kind: "knock"; way: number }>)
  | (Point & Readonly<{ kind: "hit"; id: string; what: FoeKind; way: number }>)
  | (Point &
      Readonly<{ kind: "burst"; id: string; what: FoeKind; way: number }>)
  | (Point &
      Readonly<{ kind: "comes" | "warns" | "runs"; id: string; what: FoeKind }>)
  | (Point & Readonly<{ kind: "spit" | "splash" }>)
  /** One of those who hunt shoots. */
  | (Point & Readonly<{ kind: "bang"; way: number }>)
  | (Point &
      Readonly<{
        kind: "roll" | "hurt" | "down" | "up" | "reload" | "loaded"
        id: string
        /** How many steps what they load was bettered by, if any. */
        steps?: number
      }>)
  | Readonly<{ kind: "wave" | "breath" | "lost" | "won" | "again" }>

/** The same thing told of twice within so many steps is one: see `createYardWatch`. */
const SAME = 6

/** Whether there is more in what they hold than before. */
const isMore = (before: Fighter, after: Fighter) =>
  after.rounds > before.rounds ||
  after.found?.kit.arms.some(({ kind, loaded }) =>
    before.found?.kit.arms.some(
      (arm) => arm.kind === kind && loaded > arm.loaded,
    ),
  )

const last = <T>(all: readonly T[]) => all.at(-1)

/** Which way whoever was hit now is pushed: that of the shot that ended nearest to them. */
const wayOfHit = (yard: Yard, { x, y }: Point, now: number) =>
  last(
    Object.values(yard.shots)
      .filter(({ over }) => over?.on === "foe" && Math.abs(over.at - now) < 3)
      .toSorted(
        (one, other) =>
          Math.hypot(other.x - x, other.y - y) -
          Math.hypot(one.x - x, one.y - y),
      ),
  )?.way ?? 0

/** Red and blue ones. */
const allHearts = ({ hearts, blue }: Fighter) => hearts + (blue?.left ?? 0)

/**
 * Tells what has happened since the yard was looked at last. A window that foresees a fight
 * works the same steps out again and again, each time a little differently, and may even go
 * back one: nothing is told of twice for that.
 */
export const createYardWatch = () => {
  let before: Yard | null = null
  /** What is known of by now, and when each was told of. */
  let known = new Set<string>()
  let toldAt = new Map<string, number>()
  let lefts = new Map<string, number>()

  const isNew = (key: string) => {
    if (known.has(key)) return false
    known.add(key)
    return true
  }
  /** Of what can happen over and over: once within a while. */
  const isNews = (key: string, at: number) => {
    const told = toldAt.get(key)
    if (told !== undefined && Math.abs(at - told) <= SAME) return false
    toldAt.set(key, at)
    return true
  }

  const look = (yard: Yard, now: number): Happening[] => {
    const told: Happening[] = []
    const was = before ?? yard
    for (const [id, fighter] of Object.entries(yard.fighters)) {
      const { x, y, rolls, hurt, loads, down } = fighter
      const old = was.fighters[id] ?? fighter
      const tell = (
        kind:
          | ("roll" | "hurt" | "down" | "up" | "reload" | "loaded")
          | ("click" | "swing" | "bind" | "bound"),
      ) => {
        const isOfArm = kind === "swing" || kind === "reload"
        const steps = isOfArm ? stepsOf(fighter) : 0
        told.push({ kind, id, x, y, ...(steps > 0 && { steps }) })
      }
      if (rolls !== undefined && isNews(`roll ${id}`, rolls)) tell("roll")
      // Who gets up is spared as if they had been hurt.
      const isLess = down !== undefined || allHearts(fighter) < allHearts(old)
      if (hurt !== undefined && isLess && isNews(`hurt ${id}`, hurt))
        tell("hurt")
      if (down && isNews(`down ${id}`, down.since)) tell("down")
      if (!down && old.down && isNews(`up ${id}`, now)) tell("up")
      if (loads !== undefined && isNews(`reload ${id}`, loads)) tell("reload")
      const { clicks, swings, binds } = fighter
      if (clicks !== undefined && clicks !== old.clicks)
        if (isNews(`click ${id}`, clicks)) tell("click")
      if (swings !== undefined && swings !== old.swings)
        if (isNews(`swing ${id}`, swings)) tell("swing")
      if (binds !== undefined && isNews(`bind ${id}`, binds)) tell("bind")
      if (old.binds !== undefined && fighter.hearts > old.hearts)
        if (isNews(`bound ${id}`, now)) tell("bound")
      if (
        loads === undefined &&
        old.loads !== undefined &&
        isMore(old, fighter)
      )
        if (isNews(`loaded ${id}`, now)) tell("loaded")
    }
    for (const [id, shot] of Object.entries(yard.shots)) {
      const { by, x, y, way, over, arm, steps } = shot
      // Of many that leave at once only the first one is told of.
      const isFirst = !id.slice(by.length + 1).includes("-")
      if (isFirst && isNew(`shot ${id}`))
        told.push({
          ...{ kind: "shot", by, x, y, way },
          ...(arm && { arm }),
          ...(steps && { steps }),
        })
      if (over?.on !== "thing" || !isNew(`knock ${id}`)) continue
      const turn = (way / 4096) * 2 * Math.PI
      const [dx, dy] = [Math.cos(turn), Math.sin(turn)]
      told.push({
        ...{ kind: "knock", way },
        x: Math.round(x + dx * over.far),
        y: Math.round(y + dy * over.far),
      })
    }
    for (const [id, foe] of Object.entries(yard.foes)) {
      const { x, y, kind: what, does, since, left } = foe
      const place = { x, y, id, what }
      if (isNew(`foe ${id}`)) told.push({ kind: "comes", ...place })
      if (left < (lefts.get(id) ?? left))
        told.push({ kind: "hit", ...place, way: wayOfHit(yard, foe, now) })
      lefts.set(id, Math.min(left, lefts.get(id) ?? left))
      if (does === "warns" && isNews(`warns ${id}`, since))
        told.push({ kind: "warns", ...place })
      if (does === "runs" && isNews(`runs ${id}`, since))
        told.push({ kind: "runs", ...place })
    }
    for (const [id, foe] of Object.entries(was.foes)) {
      // Those who hunt also go without that, once they are far from everybody.
      const isGone = isHunter(foe.kind) && yard.burst <= was.burst
      if (yard.foes[id] || isGone || !isNew(`burst ${id}`)) continue
      const { x, y, kind: what } = foe
      const way = wayOfHit(yard, foe, now)
      told.push({ kind: "burst", id, what, x, y, way })
    }
    for (const [id, { x, y, way, is }] of Object.entries(yard.spits))
      if (isNew(`spit ${id}`))
        told.push(is ? { kind: "bang", x, y, way } : { kind: "spit", x, y })
    for (const [id, spit] of Object.entries(was.spits)) {
      if (!spit.is || yard.spits[id] || !isNew(`knock ${id}`)) continue
      const isMet = Object.values(yard.fighters).some(
        ({ hurt }) => hurt !== undefined && now - hurt < SAME,
      )
      const { x, y } = spitAt(spit, now, YARD)
      const { speed, range } = YARD.bullet
      const isOut = (now - spit.since) * speed >= range
      if (!isMet && !isOut) told.push({ kind: "knock", way: spit.way, x, y })
    }
    for (const [id, { x, y }] of Object.entries(yard.puddles))
      if (isNew(`splash ${id}`)) told.push({ kind: "splash", x, y })
    const { kind, since } = yard.phase
    if (isNew(`${kind} ${yard.wave}`) && since >= was.phase.since)
      told.push({ kind: kind === "fight" ? "wave" : kind })
    return told
  }

  return (yard: Yard, now: number): Happening[] => {
    const isAnew = before !== null && before.seed !== yard.seed
    if (isAnew || !before) {
      known = new Set()
      toldAt = new Map()
      lefts = new Map()
      before = yard
      // All that is there already is no news.
      look(yard, now)
      return isAnew ? [{ kind: "again" }] : []
    }
    const told = look(yard, now)
    before = yard
    return told
  }
}
export type YardWatch = ReturnType<typeof createYardWatch>
