import type { Point } from "@/src/shared/sim/places"
import { chance } from "../yard/chance"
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
import { isClear } from "../yard/paths"
import type { Fighter, Foe, Yard } from "../yard/state"
import type { Carried, Noise } from "./noises"
import { hunting } from "./hunting"
import { into, minding, type Around, type Known } from "./noticing"
import { isHunter } from "./moods"
import { RAID } from "./numbers"
import type { Mind, Mood } from "./state"
import { lookingAbout, turning, walks, walksRound } from "./walking"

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

/** How fast they are after somebody who isn't near enough yet, */
const hurriesOf = ({ kind }: Known) =>
  isHunter(kind) ? RAID.hunters.chases[kind] : FEEL.hurries
/** and to where they saw them last. */
const seeksOf = ({ kind }: Known) =>
  isHunter(kind) ? RAID.hunters.chases[kind] : FEEL.seeks
/** and to where they have heard something. */
const looksOf = ({ kind }: Known) =>
  isHunter(kind) ? RAID.hunters.hunts[kind] : FEEL.looks

/** What they do who aren't after anybody whom they see. */
const calmly = (
  foe: Known,
  id: string,
  fighters: Yard["fighters"],
  around: Around,
): Known => {
  const { arena, seed, now, numbers } = around
  const { mind } = foe
  const took = now - mind.since
  const isHome = farBetween(foe, mind) <= mind.wanders + THERE
  const goesOn = (mood: Mood, at?: Point): Known => ({
    ...foe,
    mind: into(mind, mood, now, at),
  })
  if (mind.mood === "hunts") return hunting(foe, id, fighters, around)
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
    return took < (mind.hunts ? RAID.hunters : FEEL).listens
      ? turning(foe, wayTo(foe, at))
      : goesOn("looks", at)
  if (mind.there !== undefined) {
    const { seeksAbout, looksAbout } = FEEL
    const lasts = mind.hunts
      ? RAID.hunters.looksAbout
      : mind.mood === "seeks"
        ? seeksAbout
        : looksAbout
    return now - mind.there < lasts
      ? lookingAbout(foe, id, around)
      : goesOn(mind.hunts ? "hunts" : "wanders")
  }
  if (farBetween(foe, at) < THERE || took > FEEL.most)
    return { ...foe, mind: { ...mind, there: now } }
  const speed = mind.mood === "seeks" ? seeksOf(foe) : looksOf(foe)
  return walksRound(foe, at, speed, around)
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

/** Somebody who goes on, as they are by the time that a bullet is there: for some of all shots. */
const beforeShot = (
  foe: Known,
  id: string,
  goal: Fighter,
  { seed, numbers }: Around,
): Fighter => {
  const { leads } = RAID.hunters
  if (!goal.goes || chance(seed, `${id} leads`, foe.since, 100) >= leads)
    return goal
  const { walks, runs } = RAID.paces
  const { gear, runs: isQuick } = goal
  const speed = gear?.speed ?? numbers.fighter.speed
  const goes = (speed * (isQuick ? runs : walks)) / 100
  // Whoever goes away is further off by then, so it is worked out twice.
  let to: Point = goal
  for (let i = 0; i < 2; i += 1) {
    const flies = farBetween(foe, to) / numbers.bullet.speed
    const by = along(goal.way, goes * (numbers.foes.glazed.fixed + 1 + flies))
    to = { x: goal.x + by.x, y: goal.y + by.y }
  }
  return { ...goal, ...to }
}

/** Somebody who runs, as they are by the time that what is meant for them gets there. */
const aheadOf = (
  foe: Known,
  id: string,
  goal: Fighter,
  around: Around,
): Fighter => {
  if (foe.kind === "glazed" && foe.does === "warns")
    return beforeShot(foe, id, goal, around)
  const { numbers } = around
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
  if (foe.does !== "walks" || foe.kind === "hider") return false
  if (now < foe.ready && foe.kind !== "clay") return false
  const kind = numbers.foes[foe.kind]
  const near = "far" in kind ? kind.far : "runsFrom" in kind ? kind.runsFrom : 0
  return farBetween(foe, goal) > near
}

/** Who is about to lunge goes on after them as they give the sign, up to so near. */
const stalking = (foe: Known, goal: Fighter | null, around: Around): Known => {
  if (foe.kind !== "clay" || foe.does !== "warns" || !goal) return foe
  const { arena, numbers } = around
  const { stalks, radius } = numbers.foes.clay
  const far = Math.round(farBetween(foe, goal) - stalks.near)
  if (far <= 0) return foe
  const by = along(foe.way, Math.min(stalks.speed, far))
  return { ...foe, ...slide(arena, foe, by, radius) }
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
      return { foe: walksRound(foe, goal, hurriesOf(foe), around) }
    if (goal || foe.does !== "walks") {
      const did = act(foe, id, goal && aheadOf(foe, id, goal, around), around)
      return { ...did, foe: stalking(did.foe as Known, goal, around) }
    }
    return { foe: walksRound(foe, mind.at!, seeksOf(foe), around) }
  }
  // Whatever they were about to do they do first.
  if (foe.does !== "walks") return act(foe, id, null, around)
  return { foe: calmly(foe, id, fighters, around) }
}

/** All of them after a step in which these noises were made, and what they have spat in it. */
export const stepMinds = (
  yard: Pick<Yard, "foes" | "fighters" | "spits">,
  noises: readonly Noise[],
  surroundings: Surroundings,
  carried: Carried = {},
): Pick<Yard, "foes" | "spits"> => {
  const around: Around = { ...surroundings, noises, carried }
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
