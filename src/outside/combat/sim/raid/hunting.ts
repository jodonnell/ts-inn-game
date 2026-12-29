import type { Point } from "@/src/shared/sim/places"
import { chance } from "../yard/chance"
import { isUp } from "../yard/fighters"
import { along, farBetween, TURN } from "../yard/geometry"
import type { Yard } from "../yard/state"
import { isHunter } from "./moods"
import { into, type Around, type Known } from "./noticing"
import { RAID } from "./numbers"
import type { Mind } from "./state"
import { lookingAbout, walksRound } from "./walking"

/*
 * Those who are out there to find somebody. They never doze and are at home nowhere: they
 * go by a rough idea of where somebody is, look about there, and get another one. An idea is
 * the better the nearer they are, so they come closer in sweeps.
 */

const { hunters: FEEL } = RAID
/** So near is as good as there. */
const THERE = 0.8 * 3200

/** Somebody who has come there to hunt, and has no idea yet. */
export const huntingAt = ({ x, y }: Point, now: number): Mind => ({
  ...{ x, y, wanders: 0, hunts: true, mood: "hunts", since: now },
})

/** Where they think that somebody is, the better if they carry what draws them. Who keeps something stays about it. */
const ideaOf = (
  foe: Known,
  id: string,
  fighters: Yard["fighters"],
  { arena, seed, now, carried }: Around,
): Point => {
  const { mind } = foe
  const all = Object.keys(fighters).filter((each) => isUp(fighters[each]))
  const whose: string | undefined =
    all[chance(seed, `${id} whom`, now, Math.max(1, all.length))]
  const whom = whose === undefined ? undefined : fighters[whose]
  const known = whose === undefined ? 100 : (carried[whose]?.strays ?? 100)
  const { least, most, share } = FEEL.strays
  const [from, off] =
    mind.wanders > 0
      ? [mind, mind.wanders]
      : whom
        ? [whom, (farBetween(foe, whom) * share) / 100]
        : [foe, most]
  const strays =
    mind.wanders > 0
      ? off
      : Math.round((Math.min(most, Math.max(least, off)) * known) / 100)
  const by = along(
    chance(seed, `${id} strays`, now, TURN),
    chance(seed, `${id} by`, now, strays + 1),
  )
  const { width, height } = arena.size
  const within = (at: number, end: number) =>
    Math.max(3200, Math.min(end - 3200, at))
  return { x: within(from.x + by.x, width), y: within(from.y + by.y, height) }
}

/** What they do in a step who hunt and have noticed nobody. */
export const hunting = (
  foe: Known,
  id: string,
  fighters: Yard["fighters"],
  around: Around,
): Known => {
  const { seed, now } = around
  const { mind } = foe
  if (!mind.at)
    return {
      ...foe,
      mind: into(mind, "hunts", now, ideaOf(foe, id, fighters, around)),
    }
  if (mind.there !== undefined) {
    const longer = chance(seed, `${id} looks for`, mind.there, FEEL.longer)
    return now - mind.there < FEEL.looksAbout + longer
      ? lookingAbout(foe, id, around)
      : { ...foe, mind: into(mind, "hunts", now) }
  }
  const most = mind.senses ? FEEL.roams : FEEL.most
  if (farBetween(foe, mind.at) < THERE || now - mind.since > most)
    return { ...foe, mind: { ...mind, there: now } }
  const speeds = mind.keen ? FEEL.chases : FEEL.hunts
  const speed = speeds[isHunter(foe.kind) ? foe.kind : "others"]
  return walksRound(foe, mind.at, speed, around)
}
