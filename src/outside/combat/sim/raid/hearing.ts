import type { Point } from "@/src/shared/sim/places"
import { chance } from "../yard/chance"
import { farBetween } from "../yard/geometry"
import type { Foe, Yard } from "../yard/state"
import { isOpen, type Ground } from "./ground"
import { RAID } from "./numbers"

/*
 * What a player hears of those who are about, in sight or not. It follows from the state, a
 * slot of time after the other, so that what sounds and what is drawn for it are the same.
 */

export type Sound =
  | "wheels"
  | "shuffles"
  | "snores"
  /** They say something to themselves: see `slot` for what. */
  | "mutters"
  /** One of clay, on its way and after somebody, and one of the Glazed */
  | ("pads" | "gallops" | "clinks")

export type Heard = Readonly<{
  id: string
  sound: Sound
  /** Where it comes from. */
  at: Point
  /** From just above 0 to 1 */
  loud: number
  /** Which slot of theirs it is. Each makes one sound in each, or none. */
  slot: number
  /** Which of all that they say it is, which takes longer. */
  says: number
}>

/** For so many steps each sound lasts. */
export const SLOT = 16

/** For so many of those they say one thing. */
const SAYS = 3

const soundOf = (
  { kind, mind }: Foe,
  id: string,
  seed: number,
  slot: number,
): Sound | null => {
  if (!mind) return null
  if (kind === "glazed") return "clinks"
  if (kind === "clay") return mind.mood === "chases" ? "gallops" : "pads"
  if (mind.mood === "dozes")
    return (slot + chance(seed, id, 0, 4)) % 4 === 0 ? "snores" : null
  if (mind.mood === "listens") return "mutters"
  if (
    chance(seed, `${id} mutters`, Math.floor(slot / SAYS), 100) <
    RAID.hearing.mutters
  )
    return "mutters"
  const isStill = mind.there !== undefined
  return kind === "spitter" || isStill ? "shuffles" : "wheels"
}

/** Nothing at all is heard from further off. */
const FURTHEST = Math.max(...Object.values(RAID.hearing.reach))

/** All that is heard at a place now, the loudest first. */
export const heardFrom = (
  ground: Ground,
  { seed, foes }: Pick<Yard, "seed" | "foes">,
  now: number,
  ear: Point,
): readonly Heard[] => {
  const all: Heard[] = []
  for (const id in foes) {
    const foe = foes[id]
    const far = farBetween(foe, ear)
    if (far >= FURTHEST) continue
    // Not all of them in step
    const slot = Math.floor((now + chance(seed, `${id} slot`, 0, SLOT)) / SLOT)
    const sound = soundOf(foe, id, seed, slot)
    if (!sound) continue
    const reach = RAID.hearing.reach[sound]
    if (far >= reach) continue
    const through = isOpen(ground, foe, ear) ? 1 : RAID.hearing.muffled / 100
    const loud = (1 - far / reach) * through
    all.push({
      id,
      sound,
      at: { x: foe.x, y: foe.y },
      loud,
      slot,
      says: Math.floor(slot / SAYS),
    })
  }
  return all.sort((one, other) => other.loud - one.loud)
}
