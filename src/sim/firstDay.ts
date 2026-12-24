import { minutesAt, playStepAt, stepsIn } from "./clock"
import type { Config } from "./config"
import { endingStartOf } from "./ending"
import { goesOn } from "./laundry"
import { withPatch } from "./mud"
import { cutPower, isPowerOut } from "./power"
import type { GameState, Mud } from "./state"
import { frontDoorOf } from "./visitor"
import { insideFrontDoor } from "./ways"
import { isOverlapping, roomAt, type World } from "./world"

/*
 * What goes wrong on the first day, and when. It follows from the state alone, so it is
 * the same for every player. How it ends is in ending.ts.
 */

/** Where the wind blows mud to, in tiles from right inside the front door. */
const BLOWN_TO = [
  { x: 0, y: 0.9 },
  { x: -1.6, y: 2.2 },
  { x: 1, y: 2.4 },
  { x: -3, y: 3.4 },
  { x: 0.3, y: 4.2 },
  { x: -1.4, y: 5.4 },
  { x: 1, y: 6.4 },
  { x: -5.4, y: 3.8 },
] as const

/** Who it is by, as what a guest leaves is by them: a save has short words for that. */
const BY_WIND = "-wind"
/** Whether it was the wind that brought this mud in. */
export const isBlownIn = ({ id }: Mud): boolean => id.endsWith(BY_WIND)

/** The front door flies open, with mud all over the lobby, and the fire is blown out. */
const blowOpen = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const [door, inside] = [frontDoorOf(world), insideFrontDoor(world)]
  if (!door || !inside) return state
  const { furniture } = world.rooms[roomAt(world, world.desk)]
  const { mudPatch, unitsPerTile, fire } = config
  const mud = BLOWN_TO.map(({ x, y }, i): Mud => ({
    ...{ id: `mud-${state.step + i}${BY_WIND}`, work: 0 },
    ...{ width: mudPatch.width, height: mudPatch.height },
    x: inside.x + Math.round(x * unitsPerTile) + mudPatch.x,
    y: inside.y + Math.round(y * unitsPerTile) + mudPatch.y,
  }))
    .filter((patch) => !furniture.some((each) => isOverlapping(each, patch)))
    .reduce(withPatch, state.mud)
  const burnedDown =
    Math.floor(minutesAt(playStepAt(state), config)) - fire.lasts
  return {
    ...{ ...state, mud },
    doors: { ...state.doors, [door.id]: true },
    fire: {
      ...state.fire,
      fed: Math.max(0, Math.min(state.fire.fed, burnedDown)),
    },
  }
}

/** The wind rises once somebody is in the lobby to see what it does, but not too late. */
const stepWind = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { firstDay, startMinute } = config
  const { step, wind, players } = state
  if (wind) return step === wind.blows ? blowOpen(world, state, config) : state
  const [from, by] = [firstDay.wind, firstDay.windBy].map((minute) =>
    stepsIn(minute - startMinute, config),
  )
  const now = playStepAt(state)
  if (now < from || now > by) return state
  const lobby = roomAt(world, world.desk)
  const isSeen = players.some(({ place }) => roomAt(world, place) === lobby)
  if (!isSeen && now < by) return state
  return { ...state, wind: { blows: step + firstDay.gustSteps } }
}

/** The state after a step of play, with what goes wrong in it. */
export const stepFirstDay = (
  world: World,
  before: GameState,
  config: Config,
): GameState => {
  if (before.playFrom === null) return before
  const state = stepWind(world, before, config)
  const now = playStepAt(state)
  const { firstDay, startMinute } = config
  if (now === stepsIn(firstDay.powerOut - startMinute, config))
    return cutPower(state)
  // Nobody has seen to it all evening, but the ending is to be seen.
  if (now === endingStartOf("headlights", config) && isPowerOut(state))
    return {
      ...{ ...state, power: { back: state.step } },
      laundry: goesOn(state, config),
    }
  return state
}
