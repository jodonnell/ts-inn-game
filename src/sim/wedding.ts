import { dayOf, MINUTES_PER_DAY, timeOf } from "./clock"
import type { Config } from "./config"
import { isInDoorway } from "./doors"
import { groundOf } from "./morningPlan"
import { withPatch } from "./mud"
import { deal, seedRandom } from "./random"
import { nearestInReach } from "./reach"
import { bodyOf } from "./standing"
import type { GameState, Mud, Wedding } from "./state"
import {
  beginsAt,
  canWed,
  doorsForParty,
  haveJustComeIn,
  partyAt,
  paysAt,
  waitingForSeat,
  weddingNeeds,
} from "./weddingParty"
import { distance, roomAt, type Place, type World } from "./world"

/*
 * A small wedding in the lobby, on some later days: see troubles.ts. In the morning somebody
 * pays for it up front. By the hour the lobby is to be clean, warm and to have coffee, and each
 * guest a seat, or they have their money back. What it does to the inn is here, and who is there for it, where they
 * are and what they say is in weddingParty.ts.
 */

/** The state with somebody on their way in to ask for one, if the inn has a place for it. */
export const askForWedding = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (!canWed(world) || state.wedding) return state
  const day = dayOf(timeOf(state, config), config)
  const { hour, guests } = config.wedding
  return {
    ...state,
    wedding: {
      booked: state.step,
      hour: day * MINUTES_PER_DAY + hour,
      seats: Array.from({ length: guests }, () => null),
    },
  }
}

/** The doors with those open that they go through, and shut again after the last. */
const doorsAfter = (
  world: World,
  state: GameState,
  config: Config,
): GameState["doors"] => {
  const [before, now] = [state.step - 1, state.step].map((step) =>
    doorsForParty(world, { ...state, step }, config),
  )
  const doors = Object.values(world.rooms).flatMap((room) => room.doors)
  const shut = before.filter(
    (id) =>
      !now.includes(id) &&
      // Nobody is shut in it.
      !isInDoorway(
        doors.find((door) => door.id === id)!,
        state,
        config,
      ),
  )
  const changed = [
    ...now.map((id) => [id, true] as const),
    ...shut.map((id) => [id, false] as const),
  ].filter(([id, isOpen]) => state.doors[id] !== isOpen)
  return changed.length === 0
    ? state.doors
    : { ...state.doors, ...Object.fromEntries(changed) }
}

/** Somebody who waits is shown to this seat. */
export type SeatTap = Readonly<{
  kind: "showToSeat"
  /** Which of the wedding's guests it is. */
  guest: number
  seat: string
}>

/** The seat of the lobby nearest to a place that nobody has, if there is any. */
const freeSeatBy = (
  { seats }: World,
  { guests, wedding }: Pick<GameState, "guests" | "wedding">,
  place: Place,
) => {
  const taken = [...guests, ...(wedding?.seats ?? [])].map((each) => each?.seat)
  return seats
    .filter(({ id }) => !taken.includes(id))
    .toSorted(
      (one, other) => distance(one.down, place) - distance(other.down, place),
    )[0]
}

/** What a tap does for a wedding where somebody stands, if anything. */
export const weddingTapOf = (
  world: World,
  state: GameState,
  from: Place,
  config: Config,
): SeatTap | null => {
  if (!state.wedding) return null
  const waiting = waitingForSeat(world, state, config)
    .filter(({ place }) => roomAt(world, place) === roomAt(world, from))
    .map((each) => ({ ...bodyOf(each, config), ...each }))
  const guest = nearestInReach(from, waiting, config)
  const seat = guest && freeSeatBy(world, state, guest.place)
  return seat ? { kind: "showToSeat", guest: guest.guest, seat: seat.id } : null
}

/** The state once somebody has been shown to a seat, by the step it is seen in. */
export const showToSeat = <T extends Pick<GameState, "guests" | "wedding">>(
  state: T,
  { guest, seat }: SeatTap,
  step: number,
): T => {
  const { wedding, guests } = state
  const isTaken = [...guests, ...(wedding?.seats ?? [])].some(
    (each) => each?.seat === seat,
  )
  if (!wedding || wedding.seats[guest] || isTaken) return state
  const seats = wedding.seats.map((each, i) =>
    i === guest ? { seat, since: step } : each,
  )
  return { ...state, wedding: { ...wedding, seats } }
}

/** How far apart the patches of mud are, and from doors and furniture, in tiles. */
const MUD = { apart: 2, clear: 0.7 }

/** The mud with what they bring in. */
const withTheirs = (
  world: World,
  { mud, step }: GameState,
  config: Config,
): GameState["mud"] => {
  const { mudPatch, wedding } = config
  const spots = spotsIn(world, roomAt(world, world.desk), config)
    .filter(({ clear }) => clear >= MUD.clear)
    .map(({ place }) => place)
  const { dealt } = deal(spots, spots.length, seedRandom(step))
  return dealt
    .reduce<readonly Place[]>(
      (taken, spot) =>
        taken.length < wedding.mud &&
        taken.every(
          (each) => distance(each, spot) >= MUD.apart * config.unitsPerTile,
        )
          ? [...taken, spot]
          : taken,
      [],
    )
    .map(({ x, y }, i): Mud => ({
      id: `mud-${step + i}-wedding`,
      ...{ width: mudPatch.width, height: mudPatch.height },
      ...{ x: x + mudPatch.x, y: y + mudPatch.y, work: 0 },
    }))
    .reduce(withPatch, mud)
}

/** Every spot of a room to stand on, half a tile apart, and how clear it is, in tiles. */
const spotsIn = (world: World, room: string, config: Config) => {
  const { floor, isFree, clearOf } = groundOf(world, room, config)
  const every = config.unitsPerTile / 2
  const across = Math.floor(floor.width / every)
  const down = Math.floor(floor.height / every)
  return Array.from({ length: (across + 1) * (down + 1) }, (_, i) => ({
    x: floor.x + (i % (across + 1)) * every,
    y: floor.y + Math.floor(i / (across + 1)) * every,
  }))
    .filter(isFree)
    .map((place) => ({ place, clear: clearOf(place) }))
}

/** The wedding after a step, and what it has brought in: over, if it can't begin. */
const goesOn = (
  world: World,
  state: GameState & Readonly<{ wedding: Wedding }>,
  config: Config,
): Pick<GameState, "wedding" | "fees"> => {
  const { wedding, step, fees = 0 } = state
  const { fee } = config.wedding
  if (step === paysAt(world, wedding, config))
    return { wedding, fees: fees + fee }
  if (wedding.over && partyAt(world, state, config).length === 0)
    return { wedding: undefined, fees }
  const needs = Object.values(weddingNeeds(world, state, config))
  if (step !== beginsAt(state, config) || !needs.includes(true))
    return { wedding, ...(state.fees !== undefined && { fees }) }
  const over = { how: "notReady", since: step } as const
  return { wedding: { ...wedding, over }, fees: fees - fee }
}

/** What a wedding changes in a step. */
export const stepWedding = (
  world: World,
  state: GameState,
  config: Config,
): Partial<GameState> => {
  const { wedding } = state
  if (!wedding) return {}
  const doors = doorsAfter(world, state, config)
  return {
    ...goesOn(world, { ...state, wedding }, config),
    ...(doors !== state.doors && { doors }),
    ...(haveJustComeIn(world, state, config) && {
      mud: withTheirs(world, state, config),
    }),
  }
}
