import { dayOf, MINUTES_PER_DAY, timeOf } from "./clock"
import type { Config } from "./config"
import { isInDoorway } from "./doors"
import { withPatch } from "./mud"
import { deal, seedRandom } from "./random"
import { isInReach, nearestInReach } from "./reach"
import { bodyOf } from "./standing"
import type { GameState, Mud, Player, Wedding } from "./state"
import {
  beginsAt,
  canWed,
  doorsForParty,
  haveJustComeIn,
  partyAt,
  paysAt,
  ringOf,
  ruinedAt,
  spotsIn,
  theTwo,
  waitingForSeat,
  weddingNeeds,
} from "./weddingParty"
import { distance, roomAt, type Place, type World } from "./world"

/*
 * A small wedding in the lobby, on some later days: see troubles.ts. In the morning somebody
 * pays for it up front. By the hour the lobby is to be clean, warm and to have coffee, and each
 * guest a seat, or they have their money back. In the ceremony the ring rolls off, and whoever
 * brings it back in time has saved the day. What it does to the inn is here, and who is there for it, where they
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

/** The ring that was lost is picked up, or given back to one of the two. */
export type RingTap = Readonly<{ kind: "takeRing" | "giveRing" }>

export type WeddingTap = SeatTap | RingTap

/** What a tap does about the ring where a player stands, if anything. */
const ringTapOf = (
  world: World,
  state: GameState,
  { id, place: from }: Player,
  config: Config,
): RingTap | null => {
  const ring = ringOf(world, state, config)
  if (!ring) return null
  const isBy = (places: readonly Place[]) =>
    places.some(
      (place) =>
        roomAt(world, place) === roomAt(world, from) &&
        isInReach(from, bodyOf({ place }, config), config),
    )
  if (ring.by === undefined)
    return isBy([ring.place]) ? { kind: "takeRing" } : null
  const two = theTwo(world, config).map(({ place }) => place)
  return ring.by === id && isBy(two) ? { kind: "giveRing" } : null
}

/** The state once a player has picked the ring up, or given it back. */
export const passRing = <T extends Pick<GameState, "wedding" | "fees">>(
  state: T,
  { kind }: RingTap,
  playerId: string,
  step: number,
  { wedding: { tip } }: Config,
): T => {
  const { wedding, fees = 0 } = state
  if (!wedding || wedding.over) return state
  const { ringBy, ...others } = wedding
  if (kind === "takeRing")
    return ringBy === undefined
      ? { ...state, wedding: { ...others, ringBy: playerId } }
      : state
  const over = { how: "wed", since: step } as const
  return ringBy === playerId
    ? { ...state, wedding: { ...others, over }, fees: fees + tip }
    : state
}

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
  player: Player,
  config: Config,
): WeddingTap | null => {
  if (!state.wedding) return null
  const ring = ringTapOf(world, state, player, config)
  if (ring) return ring
  const from = player.place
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

/** The wedding with the ring where it was found, if whoever has it is gone or in bed. */
const withRingBack = ({
  wedding,
  players,
}: Pick<GameState, "players"> & Readonly<{ wedding: Wedding }>): Wedding => {
  const { ringBy, ...others } = wedding
  if (ringBy === undefined) return wedding
  const holder = players.find(({ id }) => id === ringBy)
  return holder && !holder.away && holder.inBed === undefined ? wedding : others
}

/** The wedding after a step, and what it has brought in: over, if it can't begin or go on. */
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
  const endsAs = (how: NonNullable<Wedding["over"]>["how"]) => {
    const { ringBy: _, ...others } = wedding
    void _
    const over = { how, since: step }
    return { wedding: { ...others, over }, fees: fees - fee }
  }
  const needs = Object.values(weddingNeeds(world, state, config))
  if (step === beginsAt(state, config) && needs.includes(true))
    return endsAs("notReady")
  if (step === ruinedAt(state, config) && !wedding.over) return endsAs("ruined")
  return {
    wedding: withRingBack(state),
    ...(state.fees !== undefined && { fees }),
  }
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
