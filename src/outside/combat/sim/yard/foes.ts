import type { Point } from "@/src/shared/sim/places"
import type { Arena } from "./arena"
import { chance } from "./chance"
import { isUp } from "./fighters"
import { along, farBetween, meets, slide, TURN, wayOf, wayTo } from "./geometry"
import type { Numbers } from "./numbers"
import { isClear, wayRound } from "./paths"
import type { Fighter, Foe, Spit, Yard } from "./state"

/*
 * The guests who never checked out. Those who run shamble closer, give a sign, and then run
 * straight on. Those who spit keep their distance, and spit after a sign of their own. The
 * last one can do either.
 */

export type Surroundings = Readonly<{
  arena: Arena
  seed: number
  now: number
  numbers: Numbers
}>

/** Who is nearest of those who are up, or null if nobody is. */
export const nearest = (
  fighters: Yard["fighters"],
  from: Point,
): Fighter | null => {
  let best: Fighter | null = null
  let least = Infinity
  for (const id in fighters) {
    const fighter = fighters[id]
    if (!isUp(fighter)) continue
    const far = farBetween(from, fighter)
    if (far < least) [best, least] = [fighter, far]
  }
  return best
}

const begin = (foe: Foe, does: Foe["does"], now: number): Foe => ({
  ...foe,
  ...{ does, since: now },
})

/** They have done what they were about to, and are out of breath. */
const rest = (foe: Foe, { seed, now, numbers }: Surroundings, id: string) => {
  const { rests, waits } = numbers.foes[foe.kind]
  const later = chance(seed, id, now, Math.ceil(waits / 2))
  return { ...begin(foe, "rests", now), ready: now + rests + waits + later }
}

/** What the last one does next. */
const trickOf = (
  foe: Foe,
  id: string,
  { seed, now, numbers }: Surroundings,
): Foe["trick"] => {
  const isAngry = foe.left * 2 <= numbers.foes.last.left
  const drawn = chance(seed, id, now, isAngry ? 3 : 2)
  return (["run", "fan", "ring"] as const)[drawn]
}

/** Where somebody will be by the time that acid is there, half of the times. */
const aimedAt = (
  from: Point,
  goal: Fighter,
  id: string,
  { seed, now, numbers }: Surroundings,
) => {
  if (!goal.goes || chance(seed, `${id} leads`, now, 2) === 0)
    return wayTo(from, goal)
  const steps = farBetween(from, goal) / numbers.spit.speed
  const by = along(goal.way, numbers.fighter.speed * steps * 0.8)
  return wayTo(from, { x: goal.x + by.x, y: goal.y + by.y })
}

/** What leaves their mouth now. */
const spitsOf = (
  foe: Foe,
  id: string,
  { now, numbers }: Surroundings,
): Readonly<Record<string, Spit>> => {
  const { radius } = numbers.foes[foe.kind]
  const one = (way: number): Spit => {
    const by = along(way, radius)
    return { x: foe.x + by.x, y: foe.y + by.y, way: wayOf(way), since: now }
  }
  if (foe.kind === "spitter") return { [`${id}-${now}`]: one(foe.way) }
  if (foe.kind === "glazed") {
    const by = along(foe.way, numbers.bullet.muzzle)
    const at = { x: foe.x + by.x, y: foe.y + by.y }
    return {
      [`${id}-${now}`]: { ...one(foe.way), ...at, is: "bullet" },
    }
  }
  const { fan, opens, ring } = numbers.foes.last
  const [many, all] =
    foe.trick === "fan"
      ? [fan, (opens * fan) / (fan - 1)]
      : ([ring, TURN] as const)
  const first = foe.trick === "fan" ? foe.way - opens / 2 : foe.way
  return Object.fromEntries(
    Array.from({ length: many }, (_, i) => [
      `${id}-${now}-${i}`,
      one(Math.round(first + (all * i) / many)),
    ]),
  )
}

/** They walk where they want to be: closer, away, or round who they are after. */
const wander = (
  foe: Foe,
  goal: Fighter,
  id: string,
  { arena, seed, now, numbers }: Surroundings,
): Foe => {
  const { radius, speed } = numbers.foes[foe.kind]
  const goes = (way: number): Foe => ({
    ...{ ...foe, way: wayTo(foe, goal) },
    ...slide(arena, foe, along(way, speed), radius),
  })
  const round = wayRound(arena, foe, goal, radius)
  const kind = numbers.foes[foe.kind]
  if (!("near" in kind)) return { ...goes(round), way: round }
  const { near, far } = kind
  const away = farBetween(foe, goal)
  if (away > far || !isClear(arena, foe, goal, radius)) return goes(round)
  // Every two seconds they may turn round.
  const side = chance(seed, id, Math.floor(now / 40), 2) ? 1 : -1
  // A quarter of a turn to the side, or away and a little to the side
  return goes(
    away < near
      ? round + TURN / 2 + (side * TURN) / 8
      : round + (side * TURN) / 4,
  )
}

/** Whether acid or a bullet comes after what they are about to do. */
export const isSpitting = ({ kind, trick }: Foe) =>
  kind === "spitter" || kind === "glazed" || trick === "fan" || trick === "ring"

/** Whether they can begin what they are here for. */
const isReady = (
  foe: Foe,
  goal: Fighter,
  { arena, now, numbers }: Surroundings,
) => {
  if (now < foe.ready) return false
  const kind = numbers.foes[foe.kind]
  if ("shootsFrom" in kind) {
    // Over what is low, as others shoot at them.
    const stops = arena.stops ?? arena.things
    return (
      farBetween(foe, goal) <= kind.shootsFrom &&
      meets(foe, goal, stops, numbers.bullet.radius) === null
    )
  }
  const from =
    "runsFrom" in kind ? kind.runsFrom : numbers.foes.spitter.far * 1.2
  const { radius } = foe.kind === "spitter" ? numbers.spit : numbers.foes.runner
  // Who is slimmer than a runner gets to somebody in a corner, and strikes there too.
  const wide = foe.kind === "spitter" ? radius : Math.min(radius, kind.radius)
  return farBetween(foe, goal) <= from && isClear(arena, foe, goal, wide)
}

export type Acted = Readonly<{ foe: Foe; spits?: Yard["spits"] }>

/** What somebody does in a step who is after somebody. */
export const act = (
  foe: Foe,
  id: string,
  goal: Fighter | null,
  around: Surroundings,
): Acted => {
  const { arena, now, numbers } = around
  const kind = numbers.foes[foe.kind]
  const took = now - foe.since
  if (foe.does === "comes")
    return {
      foe: took < numbers.foes.comes ? foe : begin(foe, "walks", now),
    }
  if (foe.does === "rests")
    return { foe: took < kind.rests ? foe : begin(foe, "walks", now) }
  if (foe.does === "runs") {
    const { run } = "run" in kind ? kind : numbers.foes.runner
    const by = along(foe.way, run.speed)
    const to = slide(arena, foe, by, kind.radius)
    const isStopped = to.x !== foe.x + by.x || to.y !== foe.y + by.y
    const ran = { ...foe, ...to }
    if (!isStopped && took < run.steps) return { foe: ran }
    return { foe: rest(ran, around, id) }
  }
  if (foe.does === "walks") {
    if (!goal) return { foe }
    if (!isReady(foe, goal, around))
      return { foe: wander(foe, goal, id, around) }
    const way = wayTo(foe, goal)
    const warns = { ...begin(foe, "warns", now), way }
    if (foe.kind !== "last") return { foe: warns }
    return { foe: { ...warns, trick: trickOf(foe, id, around) } }
  }
  if (took < kind.warns) {
    if (!goal || took >= kind.warns - kind.fixed) return { foe }
    const isRun = !isSpitting(foe)
    return {
      foe: {
        ...foe,
        way:
          isRun || foe.kind === "glazed"
            ? wayTo(foe, goal)
            : aimedAt(foe, goal, id, around),
      },
    }
  }
  if (!isSpitting(foe)) return { foe: begin(foe, "runs", now) }
  return { foe: rest(foe, around, id), spits: spitsOf(foe, id, around) }
}

/** What still pushes them, for as long as it is worth it. */
export const pushed = (
  foe: Foe,
  { arena, numbers }: Pick<Surroundings, "arena" | "numbers">,
): Foe => {
  const { push, ...rest } = foe
  if (!push) return foe
  const moved = {
    ...rest,
    ...slide(arena, foe, push, numbers.foes[foe.kind].radius),
  }
  const { left, least } = numbers.push
  const [x, y] = [push.x, push.y].map(
    (each) => Math.round((each * left) / 100) + 0,
  )
  return Math.hypot(x, y) < least ? moved : { ...moved, push: { x, y } }
}

/** How fast those who stand in each other come apart. */
const APART = 260

/** Those who stand in each other go apart. Who runs isn't held up. */
export const apart = (
  foes: Record<string, Foe>,
  { arena, numbers }: Pick<Surroundings, "arena" | "numbers">,
): Record<string, Foe> => {
  const all = Object.values(foes)
  const next: Record<string, Foe> = {}
  let i = -1
  for (const id in foes) {
    i += 1
    const foe = all[i]
    if (foe.does === "runs") {
      next[id] = foe
      continue
    }
    const { radius } = numbers.foes[foe.kind]
    let [x, y] = [0, 0]
    for (let j = 0; j < all.length; j += 1) {
      if (j === i) continue
      const other = all[j]
      const least = (radius + numbers.foes[other.kind].radius) * 0.95
      const [dx, dy] = [foe.x - other.x, foe.y - other.y]
      if (Math.abs(dx) >= least || Math.abs(dy) >= least) continue
      const far = Math.hypot(dx, dy)
      if (far >= least) continue
      const share = Math.min(APART, (least - far) / 2)
      // Two in the very same place go apart by which came first.
      x += far === 0 ? (i < j ? -share : share) : (dx / far) * share
      y += far === 0 ? 0 : (dy / far) * share
    }
    next[id] =
      x === 0 && y === 0
        ? foe
        : {
            ...foe,
            ...slide(
              ...([arena, foe] as const),
              { x: Math.round(x) + 0, y: Math.round(y) + 0 },
              radius,
            ),
          }
  }
  return next
}

/** All of them after a step, and what they have spat in it. */
export const stepFoes = (
  yard: Pick<Yard, "foes" | "fighters" | "spits">,
  around: Surroundings,
): Pick<Yard, "foes" | "spits"> => {
  const acted: Record<string, Foe> = {}
  let { spits } = yard
  for (const id in yard.foes) {
    const foe = yard.foes[id]
    const did = act(foe, id, nearest(yard.fighters, foe), around)
    acted[id] = pushed(did.foe, around)
    if (did.spits) spits = { ...spits, ...did.spits }
  }
  return { foes: apart(acted, around), spits }
}

/**
 * Whether somebody hurts who touches them: not as they climb in, or are out of breath. Who
 * hunts does so only as they lunge, for one touch is enough.
 */
export const isHarmful = ({ kind, does }: Foe) =>
  kind === "clay"
    ? does === "runs"
    : kind !== "glazed" && does !== "comes" && does !== "rests"
