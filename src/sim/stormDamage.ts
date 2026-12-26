import { putInLobby } from "./bringing"
import { cartAtHome, cartOnFloor } from "./cart"
import type { Config } from "./config"
import { doorOf, isInDoorway, isTouching } from "./doors"
import { isTaken } from "./freeRooms"
import { isLooseGoose } from "./goose"
import { isInSuite } from "./intruding"
import { isRubbish, litterIn, luggageIn, thingOf } from "./litter"
import { isLoose } from "./mice"
import { isMorningAfter } from "./morningAfter"
import { isClosing } from "./openRooms"
import { withoutRoom } from "./booked"
import { isReservedByWorld } from "./reserved"
import { staffIn } from "./staff"
import type { GameState } from "./state"
import { isOn, middleOf, type Place, type World } from "./world"

/*
 * The storm gets into some rooms, each on a day that the world has for it: see
 * `closesOn`. Such a room closes with nobody in it, as soon as that is so on that day:
 * once its last guest has checked out, or in the morning if nobody slept there. It is
 * boarded up from then on, until it is repaired: see openRooms.ts and repairs.ts. What
 * belongs elsewhere isn't lost in it.
 */

/** Where everybody is who could be shut in. */
const placesOf = ({
  players,
  guests,
  maid,
  handyman,
  cleaners,
  chef,
  inspector,
  goose,
}: GameState): Place[] =>
  [
    ...players,
    ...guests,
    ...staffIn({ maid, handyman, cleaners, chef }),
    ...(inspector ? [inspector] : []),
    ...(isLooseGoose(goose) ? [goose] : []),
  ].map(({ place }) => place)

/** Whether a place is in a room, its bathroom or its doorway. */
const isBehind = (world: World, room: string, place: Place): boolean => {
  const doorway = doorOf(world, room)?.doorway
  return (
    isInSuite(world, room, place) ||
    (doorway !== undefined && isOn(place, doorway))
  )
}

/** Whether somebody is there, or about to be. Nobody waits for who is away: see away.ts. */
const isAnybodyThere = (
  world: World,
  state: GameState,
  room: string,
  config: Config,
): boolean => {
  const { guests, maid, cleaners = {}, goose } = state
  const here = {
    ...state,
    players: state.players.filter(({ away }) => !away),
  }
  const door = doorOf(world, room)
  const walkers = [...guests, ...staffIn(state)]
  return (
    placesOf(here).some((place) => isBehind(world, room, place)) ||
    (door !== undefined &&
      (isInDoorway(door, here, config) ||
        (isLooseGoose(goose) && goose.door === door.id))) ||
    walkers.some((each) => each?.through?.to === room) ||
    [maid, ...Object.values(cleaners)].some(({ here }) => here?.room === room)
  )
}

/** Whether a room can close now: nobody is shut in, and everybody is up to hear of it. */
const canClose = (
  world: World,
  state: GameState,
  room: string,
  config: Config,
): boolean =>
  !isTaken(state.guests, room) &&
  !isReservedByWorld(world, state, room, config) &&
  !isMorningAfter(world, state, config) &&
  state.players.every(({ inBed, away }) => away || inBed === undefined) &&
  !isAnybodyThere(world, state, room, config)

/**
 * The players, with those who are away and in a room or in the way of its door out in the
 * hallway. They keep what they have in hand, for when they are back.
 */
const playersOutOf = (
  world: World,
  { players }: GameState,
  room: string,
  config: Config,
): GameState["players"] => {
  const { hallwayEntrance } = world.guestRooms[room]
  const door = doorOf(world, room)
  return players.map((player) => {
    const { place, away } = player
    const isInWay =
      isBehind(world, room, place) ||
      (door !== undefined && isTouching(door, place, config))
    return away && isInWay ? { ...player, place: hallwayEntrance } : player
  })
}

/** The mice, with any that is in a room, or in its doorway, out under its door. */
const miceOutOf = (
  world: World,
  { mice }: GameState,
  room: string,
): GameState["mice"] => {
  const { hallwayEntrance: place } = world.guestRooms[room]
  return Object.fromEntries(
    Object.entries(mice).map(([home, mouse]) => {
      if (!isLoose(mouse) || !isBehind(world, room, mouse.place))
        return [home, mouse]
      return [home, { place, random: mouse.random, sits: 1 }]
    }),
  )
}

/**
 * The things of the inn, with none left where nobody gets at it any more. What belongs to
 * other rooms goes back to its place there, and so does what belongs to this one and is
 * anywhere else, but for rubbish in somebody's hands, which any bin takes.
 */
const litterSorted = (
  world: World,
  { litter }: GameState,
  room: string,
  /** The ids of all that lies in the room or its bathroom. */
  inside: ReadonlySet<string>,
): GameState["litter"] =>
  Object.fromEntries(
    Object.entries(litter).map(([id, at]) => {
      const { thing, room: own } = thingOf(world, id)
      const isAstray =
        at.kind === "floor"
          ? inside.has(id) !== (own === room)
          : at.kind === "carried" && own === room && !isRubbish(thing.kind)
      return [id, isAstray ? { kind: "putAway" } : at]
    }),
  )

/** All but those with these ids. */
const except = <T>(
  all: Readonly<Record<string, T>>,
  ids: ReadonlySet<string>,
): Readonly<Record<string, T>> =>
  Object.fromEntries(Object.entries(all).filter(([id]) => !ids.has(id)))

/**
 * What can be carried, once nothing that is needed elsewhere lies in a room. Bags and cups
 * are thrown away, and trays are back on their shelf, and the number of a room is back on its door. Sheets and towels are back on their
 * shelves, also those that its guest was brought, so that there are still as many in all.
 * Luggage waits in the lobby again.
 */
const withThingsOut = (
  world: World,
  state: GameState,
  room: string,
  config: Config,
): GameState => {
  const { bags, cups, keepsakes, trays, linen, towels, numbers, laundry } =
    state
  const { bathroom } = world.guestRooms[room]
  const suite = [room, ...(bathroom === undefined ? [] : [bathroom])]
  const inside = new Set(
    suite.flatMap((each) =>
      litterIn(world, state, each, config).map(({ id }) => id),
    ),
  )
  const luggage = suite
    .flatMap((each) => luggageIn(world, state, each, config))
    .reduce((all, { id }) => putInLobby(world, all, id, config), state.luggage)
  const { [room]: lent = 0, ...others } = laundry.lent
  const sheetsIn = Object.keys(linen).filter((id) => inside.has(id))
  const towelsIn = Object.keys(towels).filter((id) => inside.has(id))
  return {
    ...state,
    luggage,
    litter: litterSorted(world, state, room, inside),
    ...{ bags: except(bags, inside), cups: except(cups, inside) },
    trays: except(trays, inside),
    // She is told that it is safe, and has it back.
    keepsakes: except(keepsakes, inside),
    ...{ linen: except(linen, inside), towels: except(towels, inside) },
    numbers: except(numbers, inside),
    laundry: {
      ...laundry,
      sheets: laundry.sheets + sheetsIn.length,
      towels: towelsIn.reduce(
        (sum, id) => sum + towels[id].count,
        laundry.towels + lent,
      ),
      lent: others,
    },
  }
}

/** The cart, back where it was at first if it stands in a room or in its doorway. */
const cartOutOf = (
  world: World,
  state: GameState,
  room: string,
  config: Config,
): GameState["cart"] => {
  const cart = cartOnFloor(state, config)
  return cart && isBehind(world, room, middleOf(cart))
    ? cartAtHome(world, config)
    : state.cart
}

const close = (
  world: World,
  state: GameState,
  room: string,
  config: Config,
): GameState => {
  const door = doorOf(world, room)?.id
  return {
    ...withThingsOut(world, state, room, config),
    players: playersOutOf(world, state, room, config),
    mice: miceOutOf(world, state, room),
    cart: cartOutOf(world, state, room, config),
    keys: { ...state.keys, [room]: "rack" },
    ...(door !== undefined && { doors: { ...state.doors, [door]: false } }),
    closedRooms: [...state.closedRooms, room],
    bookings: withoutRoom(state.bookings, room),
    stormHit: { ...state.stormHit, [room]: state.step },
  }
}

/** The state at the end of a step, with the rooms closed that the storm got into in it. */
export const stepStormDamage = (
  world: World,
  state: GameState,
  config: Config,
): GameState =>
  Object.keys(world.guestRooms)
    .filter((room) => isClosing(world, state, room, config))
    .reduce(
      (now, room) =>
        canClose(world, now, room, config)
          ? close(world, now, room, config)
          : now,
      state,
    )
