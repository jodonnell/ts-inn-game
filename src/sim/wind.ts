import { playStepAt, stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import { nearestSays } from "./mouseOut"
import { withPatch } from "./mud"
import type { GameState, Guest, Mud } from "./state"
import { frontDoorOf } from "./visitor"
import { insideFrontDoor } from "./ways"
import { isOverlapping, roomAt, type Place, type World } from "./world"

/*
 * The wind of the first day. It blows the front door open, with mud all over the lobby,
 * and keeps coming in, in gusts, until a player shuts the door. Then it blows it open
 * once more. No guest shuts it: it doesn't rise while one is on their way through.
 */

/** Where it blows mud to, in tiles from right inside the front door. */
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
export const WIND = "wind"
/** Whether it was the wind that brought this mud in. */
export const isBlownIn = ({ id }: Mud): boolean => id.endsWith(`-${WIND}`)

/** Whether the wind has blown the front door open by now, whether or not it is over. */
export const hasBlown = ({ step, wind }: Pick<GameState, "step" | "wind">) =>
  wind !== null && step >= wind.blows

/** The step at which it last threw the door open, if it has. */
export const openedAt = ({ step, wind }: Pick<GameState, "step" | "wind">) => {
  if (!wind || step < wind.blows) return null
  return wind.again !== undefined && step >= wind.again
    ? wind.again
    : wind.blows
}

/**
 * The step since which the gust rises, or blows, that is the last by now. It bangs with
 * the door `gustSteps` later. It is null while there is no wind.
 */
export const gustSince = (
  state: Pick<GameState, "step" | "wind">,
  { firstDay: { gustSteps, gustEvery } }: Config,
): number | null => {
  const { step, wind } = state
  if (!wind || wind.over !== undefined) return null
  const opened = openedAt(state)
  if (opened === null) return wind.blows - gustSteps
  if (wind.again !== undefined && step < wind.again)
    return wind.again - gustSteps
  const more = Math.floor((step - opened) / gustEvery)
  return more === 0 ? opened - gustSteps : opened + more * gustEvery
}

/** Where the mud that it blows in lies, clear of the furniture. */
export const blownTo = (
  world: World,
  { mudPatch, unitsPerTile }: Config,
): readonly Place[] => {
  const inside = insideFrontDoor(world)
  if (!inside) return []
  const { furniture } = world.rooms[roomAt(world, world.desk)]
  return BLOWN_TO.map(({ x, y }) => ({
    x: inside.x + Math.round(x * unitsPerTile) + mudPatch.x,
    y: inside.y + Math.round(y * unitsPerTile) + mudPatch.y,
  })).filter(
    (place) =>
      !furniture.some((each) => isOverlapping(each, { ...mudPatch, ...place })),
  )
}

const mudBlownIn = (
  world: World,
  { step, mud }: Pick<GameState, "step" | "mud">,
  config: Config,
): GameState["mud"] => {
  const { width, height } = config.mudPatch
  return blownTo(world, config)
    .map((place, i): Mud => ({
      ...{ ...place, width, height },
      ...{ id: `mud-${step + i}-${WIND}`, work: 0 },
    }))
    .reduce(withPatch, mud)
}

/** Whether a guest is in the front door, or about to go through it. */
export const isAtFrontDoor = (world: World, { through }: Guest) => {
  const [lobby, street] = [world.desk, world.wayOut!].map((each) =>
    roomAt(world, each),
  )
  const ways = through ? [through.from, through.to] : []
  return ways.includes(lobby) && ways.includes(street)
}

/** The front door flies open, out of the hands of whoever would have shut it. */
const throwOpen = (
  world: World,
  state: GameState,
  door: string,
): GameState => ({
  ...state,
  doors: { ...state.doors, [door]: true },
  guests: state.guests.map((guest): Guest => {
    const { through } = guest
    if (!through?.shut || !isAtFrontDoor(world, guest)) return guest
    return { ...guest, through: { ...through, shut: false } }
  }),
})

const isLobbyEmpty = (world: World, { players }: GameState) => {
  const lobby = roomAt(world, world.desk)
  return !players.some(({ place }) => roomAt(world, place) === lobby)
}

/** The first time it brings mud, and blows out the fire. */
const blowIn = (world: World, state: GameState, config: Config): GameState => {
  const now = Math.floor(timeOf(state, config))
  const fed = Math.max(0, Math.min(state.fire.fed, now - config.fire.lasts))
  return {
    ...state,
    mud: mudBlownIn(world, state, config),
    fire: { ...state.fire, fed },
    // They may have left again as it rose.
    players: isLobbyEmpty(world, state)
      ? state.players
      : nearestSays(
          state.players,
          insideFrontDoor(world)!,
          "theDoor",
          state.step,
        ),
  }
}

const COMES: readonly Guest["plan"][] = ["comeIn", "comeBack"]
const GOES: readonly Guest["plan"][] = ["goOut", "leave"]

/** Whether a guest is on their way through the front door, or about to be. */
const isDoorInUse = (world: World, { guests }: GameState) => {
  const [lobby, street] = [world.desk, world.wayOut!].map((each) =>
    roomAt(world, each),
  )
  return guests.some((guest) => {
    if (isAtFrontDoor(world, guest)) return true
    const at = roomAt(world, guest.place)
    return (
      (at === street && COMES.includes(guest.plan)) ||
      (at === lobby && GOES.includes(guest.plan))
    )
  })
}

/**
 * It rises once a player is in the lobby to see what it does, however late, as long as it
 * has the time for some gusts. It waits for guests in the doorway only so long.
 */
const rise = (world: World, state: GameState, config: Config): GameState => {
  const { firstDay, startMinute } = config
  const { wind, windBy, windOver, gustEvery } = firstDay
  const [from, by, over] = [wind, windBy, windOver].map((minute) =>
    stepsIn(minute - startMinute, config),
  )
  const now = playStepAt(state)
  if (now < from || now > over - 2 * gustEvery) return state
  if (isLobbyEmpty(world, state)) return state
  if (now < by && isDoorInUse(world, state)) return state
  return { ...state, wind: { blows: state.step + firstDay.gustSteps } }
}

/** The state after a step of play, with what the wind does in it. */
export const stepWind = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { step, wind, players } = state
  const door = frontDoorOf(world)?.id
  if (door === undefined || wind?.over !== undefined) return state
  if (!wind) return rise(world, state, config)
  if (step < wind.blows) return state
  if (step === wind.blows)
    return blowIn(world, throwOpen(world, state, door), config)
  if (step === wind.again) return throwOpen(world, state, door)
  const { windOver, gustSteps } = config.firstDay
  const over = { ...state, wind: { ...wind, over: step } }
  if (playStepAt(state) >= stepsIn(windOver - config.startMinute, config))
    return over
  if (state.doors[door]) return state
  if (wind.again === undefined)
    return { ...state, wind: { ...wind, again: step + gustSteps } }
  if (step < wind.again) return state
  const inside = insideFrontDoor(world)!
  return { ...over, players: nearestSays(players, inside, "andStayShut", step) }
}
