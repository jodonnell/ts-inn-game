import { into } from "@/src/outside/combat/sim/raid/noticing"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { farBetween, wayTo } from "@/src/outside/combat/sim/yard/geometry"
import { hunterOf } from "@/src/outside/town/sim/hunters"
import { CROSSINGS } from "@/src/outside/town/sim/map/twisted"
import type { Point } from "@/src/shared/sim/places"
import { HUNT } from "./numbers"
import type { TwistedYard } from "./state"

const IT = "it"

/** The one who hunts, again if somebody got rid of them: at a crossing far from the walker. */
export const withHunter = (yard: TwistedYard, now: number): TwistedYard => {
  if (yard.foes[IT] || now <= HUNT.starts) return yard
  const [walker] = Object.values(yard.fighters)
  const far = CROSSINGS.filter((each) => farBetween(each, walker) > HUNT.comes)
  const at = far[chance(yard.seed, "comes", now, far.length)]
  return {
    ...yard,
    foes: { [IT]: hunterOf("clay", at, wayTo(at, walker), now) },
  }
}

/** Has them go and see what sounds there, if they hear it. */
export const drawnTo = (
  yard: TwistedYard,
  at: Point,
  now: number,
  { heard, isFirst }: Readonly<{ heard: number; isFirst: boolean }>,
): TwistedYard => {
  const foe = yard.foes[IT]
  if (!foe?.mind || farBetween(foe, at) > heard) return yard
  if (!isFirst && foe.mind.mood !== "hunts") return yard
  const mind = into(foe.mind, "hunts", now, at)
  return { ...yard, foes: { ...yard.foes, [IT]: { ...foe, mind } } }
}
