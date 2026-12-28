import { YARD } from "../yard/numbers"
import type { Held } from "./kit"
import { RAID } from "./numbers"

/*
 * What is made of a weapon at the inn, one step after another: it holds more, is loaded sooner,
 * and is then either quieter or has more of a punch. Each step keeps what the ones before it
 * have brought. See docs/raid.md.
 */

/** How many steps there are for whatever shoots, and for the knife. */
export const GUN_STEPS = 3
export const KNIFE_STEPS = 1

/** What of a weapon can be changed by them. */
export type Weapon = Readonly<{
  /** How many rounds are in it. The pistol's are in the gear of who has it. */
  holds: number
  every: number
  reload: number
  noise: number
  pellets: number
  spread: number
  range: number
  pushes: number
  /** One shot goes through whom it meets first, and on. */
  pierces?: boolean
}>

const { shotgun, nailer, knife } = RAID.arms
const { noises, betters } = RAID
const { holds } = RAID.pistol
const { every, reload, spread, range } = YARD.pistol

const PLAIN: Readonly<Record<Held, Weapon>> = {
  pistol: {
    ...{ holds, every, reload, spread, range },
    ...{ noise: noises.shot, pellets: 1, pushes: 100 },
  },
  shotgun: { ...shotgun, noise: noises.shotgun },
  nailer: { ...nailer, noise: noises.nailer },
  knife: {
    ...{ holds: 0, every: knife.every, reload: 0, noise: noises.knife },
    ...{ pellets: 0, spread: 0, range: knife.reach, pushes: knife.pushes },
  },
}

/** Each as it is after no step, one, two and so on. */
const stepped = (held: Held): readonly Weapon[] => {
  const all = [PLAIN[held]]
  for (const step of betters[held]) all.push({ ...all.at(-1)!, ...step })
  return all
}
const ALL: Readonly<Record<Held, readonly Weapon[]>> = {
  ...{ pistol: stepped("pistol"), knife: stepped("knife") },
  ...{ shotgun: stepped("shotgun"), nailer: stepped("nailer") },
}

export const numbersOf = (held: Held, steps = 0): Weapon =>
  ALL[held][Math.min(steps, ALL[held].length - 1)]

/** What a shot came out of. */
export const cameOutOf = ({
  arm = "pistol",
  steps,
}: Readonly<{ arm?: Held; steps?: number }>): Weapon => numbersOf(arm, steps)
