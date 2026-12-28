import { into } from "@/src/outside/combat/sim/raid/noticing"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { farBetween, wayTo } from "@/src/outside/combat/sim/yard/geometry"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { hunterOf } from "@/src/outside/town/sim/hunters"
import { reachableIn } from "@/src/outside/town/sim/reachable"
import type { Point } from "@/src/shared/sim/places"
import type { Layout } from "./layouts"
import { HUNT } from "./numbers"

const IT = "it"

/** The one who hunts, again if somebody got rid of them: far from the walker. */
export const withHunter = (yard: Yard, map: Layout, now: number): Yard => {
  if (yard.foes[IT] || now <= HUNT.starts) return yard
  const [walker] = Object.values(yard.fighters)
  const far = reachableIn(map).filter(
    (each) => farBetween(each, walker) > HUNT.comes,
  )
  const at = far[chance(yard.seed, "comes", now, far.length)]
  return {
    ...yard,
    foes: { [IT]: hunterOf("clay", at, wayTo(at, walker), now) },
  }
}

/** Has them go and see what rings there. */
export const drawnTo = (yard: Yard, at: Point, now: number): Yard => {
  const foe = yard.foes[IT]
  if (!foe?.mind) return yard
  const mind = into(foe.mind, "hunts", now, at)
  return { ...yard, foes: { ...yard.foes, [IT]: { ...foe, mind } } }
}
