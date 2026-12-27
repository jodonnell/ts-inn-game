import type { Point } from "@/src/shared/sim/places"
import { chance } from "../yard/chance"
import { isUp } from "../yard/fighters"
import {
  act,
  apart,
  nearest,
  pushed,
  type Acted,
  type Surroundings,
} from "../yard/foes"
import {
  along,
  farBetween,
  slide,
  TURN,
  turned,
  wayOf,
  wayTo,
} from "../yard/geometry"
import { isClear, wayRound } from "../yard/paths"
import type { Fighter, Foe, Yard } from "../yard/state"
import { isOpen } from "./ground"
import type { Noise } from "./noises"
import { RAID } from "./numbers"
import { isBefore } from "./sight"
import type { Mind, Mood } from "./state"

/*
 * What those who are out there know, and what they do about it. They see by a cone and hear
 * by distance, as players do. Until they are sure of somebody they doze, wander, listen, and
 * go to look. Whoever they chase they go for as in the yard, and once they have lost them,
 * they go to where that was, look about, and give it up.
 */

const { foes: FEEL } = RAID
const TILE = 3200
/** So near is as good as there. */
const THERE = 0.8 * TILE

/** Somebody who is at home there, and knows of nobody yet. */
export const mindAt = (
  { x, y, wanders, sits }: Point & Pick<Mind, "wanders" | "sits">,
  now: number,
): Mind => ({
  ...{ x, y, wanders, mood: "dozes", since: now },
  ...(sits && { sits }),
})

type Known = Foe & Readonly<{ mind: Mind }>
type Around = Surroundings & Readonly<{ noises: readonly Noise[] }>

const into = (mind: Mind, mood: Mood, now: number, at?: Point): Mind => {
  const { x, y, wanders, sits, sure, saw } = mind
  return {
    ...{ x, y, wanders, mood, since: now },
    // They get up as soon as they do more than listen.
    ...(sits && mood === "listens" && { sits }),
    ...(sure !== undefined && { sure }),
    ...(saw !== undefined && { saw }),
    ...(at && { at: { x: at.x, y: at.y } }),
  }
}

const isAsleep = ({ mind }: Known) =>
  mind.sits === "asleep" && mind.mood === "dozes"

/** Whom they see: all round while they are after them, and else only before them. */
const seenBy = (
  foe: Known,
  fighters: Yard["fighters"],
  { arena }: Around,
): Fighter | null => {
  if (isAsleep(foe)) return null
  let best: Fighter | null = null
  let least = Infinity
  const isChasing = foe.mind.mood === "chases"
  const eyes = { x: foe.x, y: foe.y, aim: foe.way }
  for (const id in fighters) {
    const fighter = fighters[id]
    if (!isUp(fighter)) continue
    const far = farBetween(foe, fighter)
    if (far >= least || far > FEEL.loses) continue
    if (!isChasing && !isBefore(eyes, FEEL.sight, fighter)) continue
    if (isOpen(arena, foe, fighter)) [best, least] = [fighter, far]
  }
  return best
}

/** The noise that they hear best, if any. */
const heardBy = (foe: Known, { arena, noises }: Around): Noise | null => {
  let best: Noise | null = null
  let most = 0
  const share = isAsleep(foe) ? FEEL.asleep : 100
  for (const noise of noises) {
    const loud = (noise.far * share) / 100
    const far = farBetween(foe, noise)
    if (far >= loud) continue
    const reaches = isOpen(arena, noise, foe)
      ? loud
      : (loud * FEEL.muffled) / 100
    if (reaches - far > most) [best, most] = [noise, reaches - far]
  }
  return best
}

/** How sure they are after a step in which they saw somebody, or nobody. */
const sureOf = (foe: Known, seen: Fighter | null): number => {
  const { sure = 0, mood, sits } = foe.mind
  if (!seen) return Math.max(0, sure - FEEL.forgets)
  const { near, far } = FEEL.sight
  const away = farBetween(foe, seen)
  if (away <= near) return 100
  const share = Math.min(1, (away - near) / (far - near))
  const gets = FEEL.sureNear + (FEEL.sureFar - FEEL.sureNear) * share
  const by = sits
    ? FEEL.sitting
    : mood === "dozes"
      ? FEEL.dozing
      : mood === "looks" || mood === "seeks"
        ? FEEL.looking
        : 100
  return Math.min(100, sure + Math.max(1, Math.round((gets * by) / 100)))
}

const withSure = (mind: Mind, sure: number): Mind => {
  if (sure === (mind.sure ?? 0)) return mind
  const { sure: _, ...rest } = mind
  void _
  return sure > 0 ? { ...rest, sure } : rest
}

/** What they make of what they see, hear and feel in a step. */
const minding = (
  foe: Known,
  fighters: Yard["fighters"],
  around: Around,
): Mind => {
  const { now } = around
  const seen = seenBy(foe, fighters, around)
  const mind = withSure(foe.mind, sureOf(foe, seen))
  const { mood } = mind
  if (seen && (mood === "chases" || mind.sure === 100)) {
    const { x, y } = seen
    const chases = mood === "chases" ? mind : into(mind, "chases", now)
    return { ...chases, at: { x, y }, saw: now }
  }
  if (mood === "chases")
    return now - mind.saw! <= FEEL.knows
      ? mind
      : into(mind, "seeks", now, mind.at)
  if (foe.hit === now) {
    const by = nearest(fighters, foe)
    if (by) return into(mind, "seeks", now, by)
  }
  const heard = heardBy(foe, around)
  if (heard) {
    if (heard.calls) return into(mind, "seeks", now, heard.calls)
    if (mood === "dozes" || mood === "wanders")
      return into(mind, "listens", now, heard)
    if (mood === "listens") return { ...mind, at: { x: heard.x, y: heard.y } }
    return into(mind, mood, now, heard)
  }
  if (seen && mind.sure! >= FEEL.wonders) {
    if (mood === "dozes" || mood === "wanders")
      return into(mind, "listens", now, seen)
    if (mood === "listens") return { ...mind, at: { x: seen.x, y: seen.y } }
    return into(mind, mood, now, seen)
  }
  return mind
}

/** They turn, a little in each step. */
const turning = <T extends Foe>(foe: T, to: number): T => {
  const by = turned(foe.way, to)
  if (by === 0) return foe
  const { turns } = FEEL
  return {
    ...foe,
    way: wayOf(foe.way + Math.max(-turns, Math.min(turns, by))),
  }
}

const walks = <T extends Foe>(
  foe: T,
  to: Point,
  speed: number,
  { arena, numbers }: Around,
  way = wayTo(foe, to),
): T => {
  const { radius } = numbers.foes[foe.kind]
  const by = along(way, Math.min(speed, Math.ceil(farBetween(foe, to))))
  return { ...turning(foe, way), ...slide(arena, foe, by, radius) }
}
const walksRound = <T extends Foe>(
  foe: T,
  to: Point,
  speed: number,
  around: Around,
): T => {
  const { arena, numbers } = around
  const { radius } = numbers.foes[foe.kind]
  return walks(foe, to, speed, around, wayRound(arena, foe, to, radius))
}

/** They look this way and that. */
const lookingAbout = <T extends Foe>(foe: T, id: string, around: Around): T => {
  const { seed, now } = around
  const slot = Math.floor(now / 16)
  return turning(foe, chance(seed, `${id} looks`, slot, TURN))
}

/** Who sits there awake, or is busy, looks aside now and then, from the way that they sit. */
const stirring = (foe: Known, id: string, { seed, now }: Around): Known => {
  const { every, aside } = FEEL.stirs
  const { sits, since } = foe.mind
  const took = now - since
  if (sits === "asleep" || took % every !== 0) return foe
  const by = (each: number) =>
    each > 0 && chance(seed, `${id} stirs`, each, 3) === 0
      ? chance(seed, `${id} aside`, each, 2 * aside + 1) - aside
      : 0
  const [was, is] = [took / every - 1, took / every].map(by)
  return was === is ? foe : { ...foe, way: wayOf(foe.way + is - was) }
}

/** Where they wander to, from when they set out until they are there. */
const goalOf = (
  { mind }: Known,
  id: string,
  { seed }: Pick<Around, "seed">,
): Point => {
  const by = along(
    chance(seed, `${id} way`, mind.since, TURN),
    chance(seed, `${id} far`, mind.since, mind.wanders + 1),
  )
  return { x: mind.x + by.x, y: mind.y + by.y }
}

/** What they do who aren't after anybody whom they see. */
const calmly = (foe: Known, id: string, around: Around): Known => {
  const { arena, seed, now, numbers } = around
  const { mind } = foe
  const took = now - mind.since
  const isHome = farBetween(foe, mind) <= mind.wanders + THERE
  const goesOn = (mood: Mood, at?: Point): Known => ({
    ...foe,
    mind: into(mind, mood, now, at),
  })
  if (mind.mood === "dozes") {
    if (!isHome) return goesOn("wanders")
    if (mind.sits) return stirring(foe, id, around)
    if (mind.wanders === 0) return foe
    const longer = chance(seed, `${id} dozes`, mind.since, FEEL.longer)
    return took < FEEL.dozes + longer ? foe : goesOn("wanders")
  }
  if (mind.mood === "wanders") {
    if (!isHome) return walksRound(foe, mind, FEEL.goesHome, around)
    const goal = goalOf(foe, id, around)
    const { radius } = numbers.foes[foe.kind]
    if (
      farBetween(foe, goal) < THERE / 2 ||
      took > FEEL.most ||
      !isClear(arena, foe, goal, radius)
    )
      return goesOn("dozes")
    return walks(foe, goal, FEEL.wanders, around)
  }
  const { at = mind } = mind
  if (mind.mood === "listens")
    return took < FEEL.listens
      ? turning(foe, wayTo(foe, at))
      : goesOn("looks", at)
  if (mind.there !== undefined) {
    const lasts = mind.mood === "seeks" ? FEEL.seeksAbout : FEEL.looksAbout
    return now - mind.there < lasts
      ? lookingAbout(foe, id, around)
      : goesOn("wanders")
  }
  if (farBetween(foe, at) < THERE || took > FEEL.most)
    return { ...foe, mind: { ...mind, there: now } }
  const isEager = mind.mood === "seeks"
  return walksRound(foe, at, isEager ? FEEL.seeks : FEEL.looks, around)
}

/** Whoever is hit as they draw their breath calls nobody. */
const outOfBreath = (foe: Known, { now, numbers }: Around): Known => {
  if (foe.kind !== "caller" || foe.does !== "warns" || foe.hit !== now)
    return foe
  const { rests, waits } = numbers.foes.caller
  return {
    ...{ ...foe, does: "rests", since: now },
    ready: now + rests + Math.round(waits / 3),
  }
}

/** Whoever is behind their luggage turns slowly, whatever they are at. */
const heavily = (before: Foe, foe: Foe, { numbers }: Around): Foe => {
  if (foe.kind !== "hider") return foe
  const { turns } = numbers.foes.hider
  const by = turned(before.way, foe.way)
  if (Math.abs(by) <= turns) return foe
  return { ...foe, way: wayOf(before.way + Math.sign(by) * turns) }
}

/** Somebody who runs, as they are by the time that what is meant for them gets there. */
const aheadOf = (foe: Known, goal: Fighter, { numbers }: Around): Fighter => {
  if (!goal.runs || foe.does !== "warns") return goal
  const kind = numbers.foes[foe.kind]
  const flies = "run" in kind && kind.run.speed > 0 ? kind.run.speed : null
  const takes =
    kind.fixed + farBetween(foe, goal) / (flies ?? numbers.spit.speed)
  const { speed } = numbers.fighter
  const runs = (speed * RAID.paces.runs) / 100
  const by = along(goal.way, runs * Math.min(FEEL.foresees, takes))
  return { ...goal, x: goal.x + by.x, y: goal.y + by.y }
}

/** Whether they are too far from somebody for all that they do. With luggage nobody hurries. */
const isFarFrom = (foe: Known, goal: Point, { now, numbers }: Around) => {
  if (foe.does !== "walks" || foe.kind === "hider" || now < foe.ready)
    return false
  const kind = numbers.foes[foe.kind]
  const near = "far" in kind ? kind.far : "runsFrom" in kind ? kind.runsFrom : 0
  return farBetween(foe, goal) > near
}

const stepOne = (
  before: Known,
  id: string,
  fighters: Yard["fighters"],
  around: Around,
): Acted => {
  const { now } = around
  const mind = minding(before, fighters, around)
  const isNew = mind.mood === "chases" && before.mind.mood !== "chases"
  const foe: Known = {
    ...{ ...outOfBreath(before, around), mind },
    ...(isNew && { ready: Math.max(before.ready, now + FEEL.gasps) }),
  }
  if (mind.mood === "chases") {
    const isThere = mind.saw === now
    const goal = isThere
      ? Object.values(fighters).find(
          ({ x, y }) => x === mind.at!.x && y === mind.at!.y,
        )!
      : null
    if (goal && isFarFrom(foe, goal, around))
      return { foe: walksRound(foe, goal, FEEL.hurries, around) }
    if (goal || foe.does !== "walks")
      return act(foe, id, goal && aheadOf(foe, goal, around), around)
    return { foe: walksRound(foe, mind.at!, FEEL.seeks, around) }
  }
  // Whatever they were about to do they do first.
  if (foe.does !== "walks") return act(foe, id, null, around)
  return { foe: calmly(foe, id, around) }
}

/** All of them after a step in which these noises were made, and what they have spat in it. */
export const stepMinds = (
  yard: Pick<Yard, "foes" | "fighters" | "spits">,
  noises: readonly Noise[],
  surroundings: Surroundings,
): Pick<Yard, "foes" | "spits"> => {
  const around: Around = { ...surroundings, noises }
  const foes: Record<string, Foe> = {}
  let { spits } = yard
  for (const id in yard.foes) {
    const foe = yard.foes[id]
    const did = foe.mind
      ? stepOne(foe as Known, id, yard.fighters, around)
      : act(foe, id, nearest(yard.fighters, foe), around)
    foes[id] = pushed(heavily(foe, did.foe, around), around)
    if (did.spits) spits = { ...spits, ...did.spits }
  }
  return { foes: apart(foes, around), spits }
}
