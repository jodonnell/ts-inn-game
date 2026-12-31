import type { Point } from "@/src/shared/sim/places"
import { isUp } from "../yard/fighters"
import { nearest, type Surroundings } from "../yard/foes"
import { farBetween } from "../yard/geometry"
import type { Fighter, Foe, Yard } from "../yard/state"
import { isOpen } from "./ground"
import type { Carried, Noise } from "./noises"
import { RAID } from "./numbers"
import { isBefore } from "./sight"
import type { Mind, Mood } from "./state"

/*
 * What those who are out there get to know in a step: whom they see, what they hear, and what
 * they make of it. What they do about it is in minds.ts.
 */

const { foes: FEEL } = RAID

export type Known = Foe & Readonly<{ mind: Mind }>
export type Around = Surroundings &
  Readonly<{ noises: readonly Noise[]; carried: Carried }>

export const into = (mind: Mind, mood: Mood, now: number, at?: Point): Mind => {
  const { x, y, hunts, senses, sits, sure, saw } = mind
  // Who hunts keeps nothing any more once they have noticed somebody.
  const isOff = hunts && mood !== "hunts" && mood !== "listens"
  return {
    ...{ x, y, wanders: isOff ? 0 : mind.wanders, mood, since: now },
    ...(hunts && { hunts }),
    ...(senses && { senses }),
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
  { arena, numbers: { edge } }: Around,
): Fighter | null => {
  if (isAsleep(foe)) return null
  let best: Fighter | null = null
  let least = Infinity
  const isChasing = foe.mind.mood === "chases"
  const sight = edge
    ? { ...FEEL.sight, far: (FEEL.sight.far * edge.far) / 100 }
    : FEEL.sight
  const eyes = { x: foe.x, y: foe.y, aim: foe.way }
  for (const id in fighters) {
    const fighter = fighters[id]
    if (!isUp(fighter) || fighter.hidden) continue
    const far = farBetween(foe, fighter)
    if (far >= least || far > FEEL.loses) continue
    if (!isChasing && !isBefore(eyes, sight, fighter)) continue
    if (isOpen(arena, foe, fighter)) [best, least] = [fighter, far]
  }
  return best
}

/** Whom they notice who only hear or smell: they know at once where that is. */
const feltBy = (
  foe: Known,
  fighters: Yard["fighters"],
  { arena, noises }: Around,
): Fighter | null => {
  const { senses, mood } = foe.mind
  let best: Fighter | null = null
  let least = Infinity
  for (const id in fighters) {
    const fighter = fighters[id]
    if (!isUp(fighter) || fighter.hidden) continue
    const far = farBetween(foe, fighter)
    if (far >= least) continue
    const isMade = ({ x, y, far: loud }: Noise) =>
      x === fighter.x && y === fighter.y && far < loud
    const isNoticed =
      // Whoever is right beside them they run into.
      far <= FEEL.sight.near ||
      (senses === "smells"
        ? far <= FEEL.smells * (mood === "chases" ? 2 : 1)
        : far <= FEEL.hears && noises.some(isMade))
    if (isNoticed && isOpen(arena, foe, fighter)) [best, least] = [fighter, far]
  }
  return best
}

/** The noise that they hear best, if any. */
const heardBy = (
  foe: Known,
  { arena, noises, numbers: { edge } }: Around,
): Noise | null => {
  let best: Noise | null = null
  let most = 0
  const share =
    ((isAsleep(foe) ? FEEL.asleep : 100) * (edge ? edge.far : 100)) / 100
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
const sureOf = (
  foe: Known,
  seen: Fighter | null,
  { numbers: { edge } }: Around,
): number => {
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
  const soon = edge ? edge.soon / 100 : 1
  const more = Math.round((gets * by * soon) / 100)
  return Math.min(100, sure + Math.max(1, more))
}

const withSure = (mind: Mind, sure: number): Mind => {
  if (sure === (mind.sure ?? 0)) return mind
  const { sure: _, ...rest } = mind
  void _
  return sure > 0 ? { ...rest, sure } : rest
}

/** Whether they are at nothing that a noise would keep them from. */
const isIdle = ({ mood }: Mind) =>
  mood === "dozes" || mood === "wanders" || mood === "hunts"

/** What they make of what they see, hear and feel in a step. */
export const minding = (
  foe: Known,
  fighters: Yard["fighters"],
  around: Around,
): Mind => {
  const { now } = around
  const { senses } = foe.mind
  const isBlind = senses === "hears" || senses === "smells"
  const seen = (isBlind ? feltBy : seenBy)(foe, fighters, around)
  const sure = isBlind && seen ? 100 : sureOf(foe, seen, around)
  const mind = withSure(foe.mind, sure)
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
  const isDeaf = senses === "sees" || senses === "smells"
  const heard = isDeaf ? null : heardBy(foe, around)
  if (heard) {
    if (heard.calls) return into(mind, "seeks", now, heard.calls)
    if (isIdle(mind)) return into(mind, "listens", now, heard)
    if (mood === "listens") return { ...mind, at: { x: heard.x, y: heard.y } }
    return into(mind, mood, now, heard)
  }
  if (seen && mind.sure! >= FEEL.wonders) {
    if (isIdle(mind)) return into(mind, "listens", now, seen)
    if (mood === "listens") return { ...mind, at: { x: seen.x, y: seen.y } }
    return into(mind, mood, now, seen)
  }
  return mind
}
