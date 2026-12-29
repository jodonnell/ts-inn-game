import { isOpen } from "@/src/outside/combat/sim/raid/ground"
import { into, type Known } from "@/src/outside/combat/sim/raid/noticing"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { isBefore } from "@/src/outside/combat/sim/raid/sight"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { DRONE, isDown, type Drone } from "./drone"
import { isLured } from "./gadgets"
import { HUNT } from "./numbers"
import type { SpotterState, TwistedYard } from "./state"

/*
 * The drone draws who hears or sees it, for as long as they know of nobody: whoever notices the
 * walker lets it be at once, and so does who is drawn by something that it has set off. Whoever gets to it knocks it
 * down, and then it is nothing to them for as long as it lies there.
 */

const { bait: FEEL } = HUNT

const isNoticed = (foe: Known, state: SpotterState) => {
  const { yard, hunt } = state
  const { drone } = hunt
  if (drone.up > FEEL.upTo || isDown(drone)) return false
  if (foe.mind.senses === "hears") return farBetween(foe, drone) <= FEEL.heard
  if (foe.mind.senses !== "sees") return false
  return (
    isBefore({ ...foe, aim: foe.way }, RAID.foes.sight, drone) &&
    isOpen(arenasOf(mapOf(yard.map)).ways, foe, drone)
  )
}

/** Those who notice the drone go after it. */
export const baited = (state: SpotterState, yard: TwistedYard): TwistedYard => {
  const { hunt, players, step } = state
  if (players.length < 2) return yard
  const { x, y } = hunt.drone
  const drawn = Object.entries(yard.foes).flatMap(([id, foe]) => {
    const { mind } = foe
    if (mind?.mood !== "hunts" || isLured(state, foe)) return []
    if (!isNoticed({ ...foe, mind }, state)) return []
    // Whoever is under it looks about there.
    const isSame =
      mind.keen && mind.at && farBetween(mind.at, { x, y }) < FEEL.moves
    if (isSame) return []
    const after = {
      ...into(mind, "hunts", step, { x, y }),
      keen: true as const,
    }
    return [[id, { ...foe, mind: after }] as const]
  })
  return drawn.length === 0
    ? yard
    : { ...yard, foes: { ...yard.foes, ...Object.fromEntries(drawn) } }
}

/** The drone, knocked down if whoever follows it is there. */
export const knocked = (state: SpotterState, yard: TwistedYard): Drone => {
  const { drone } = state.hunt
  if (drone.down || drone.up > FEEL.upTo || state.players.length < 2)
    return drone
  const isHit = Object.values(yard.foes).some(
    (foe) =>
      foe.mind?.mood === "hunts" &&
      foe.mind.keen &&
      !isLured(state, foe) &&
      farBetween(foe, drone) <= HUNT.hits,
  )
  return isHit ? { ...drone, down: DRONE.lies + DRONE.spared } : drone
}
