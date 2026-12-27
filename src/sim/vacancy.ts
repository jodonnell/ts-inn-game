import type { Config } from "./config"
import { numberIn } from "@/src/shared/sim/random"
import { isOutOfFuel } from "./power"
import { isInReach } from "./reach"
import type { GameState } from "./state"
import { middleOf, roomAt, type Place, type World } from "./world"

/*
 * The neon sign out front. While it says that there are rooms, people come in from the
 * street to ask for one. Players can switch it off, and then only those still come who have
 * a room reserved or booked, or who want none. Of all others who would have come meanwhile,
 * now and then one is desperate enough to come in and ask all the same. The rest have gone
 * by, and don't come later. Without any fuel for the power it is as dark.
 */

/** Whether whoever comes by without a reservation sees that they can ask for a room. */
export const saysVacancy = ({
  noVacancy,
  power,
}: Pick<GameState, "noVacancy" | "power">): boolean =>
  !noVacancy && !isOutOfFuel({ power })

/** Whether whoever comes by comes in, and whether they had to be desperate to. */
export const drawWhoComesIn = (
  { random, ...sign }: Pick<GameState, "noVacancy" | "power" | "random">,
  { arrivals }: Config,
): Readonly<{ comesIn: boolean; desperate: boolean; random: number }> => {
  if (saysVacancy(sign)) return { comesIn: true, desperate: false, random }
  const drawn = numberIn({ from: 0, to: 100 }, random)
  const desperate = drawn.value < arrivals.desperatePercent
  return { comesIn: desperate, desperate, random: drawn.random }
}

/**
 * Puts the sign out, or on again. It says which, for two who press at once not to undo what
 * the other did.
 */
export type FlipSignTap = Readonly<{ kind: "flipSign"; lights: boolean }>

/** The switch of the sign, if a player can reach it from here. */
export const flipSignTapOf = (
  world: World,
  { noVacancy }: Pick<GameState, "noVacancy">,
  from: Place,
  config: Config,
): FlipSignTap | null => {
  const area = world.vacancy?.switch
  if (!area || roomAt(world, from) !== roomAt(world, middleOf(area)))
    return null
  return isInReach(from, area, config)
    ? { kind: "flipSign", lights: noVacancy === true }
    : null
}

/** The state once a player has done that. */
export const flipSign = <T extends Pick<GameState, "noVacancy">>(
  state: T,
  { lights }: FlipSignTap,
): T => {
  const { noVacancy: _, ...others } = state
  void _
  return (lights ? others : { ...others, noVacancy: true }) as T
}
