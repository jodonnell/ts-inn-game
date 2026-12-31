import { YARD } from "../yard/numbers"
import type { Held } from "./kit"
import { RAID } from "./numbers"

/** What a weapon does, by its numbers. */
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
}>

const { shotgun, nailer, knife } = RAID.arms
const { noises } = RAID
const { holds } = RAID.pistol
const { every, reload, spread, range } = YARD.pistol

const ALL: Readonly<Record<Held, Weapon>> = {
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

export const numbersOf = (held: Held): Weapon => ALL[held]
