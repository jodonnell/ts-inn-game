import { MINUTES_PER_DAY } from "./clock"
import type { Config } from "./config"
import { amountFor } from "./money"
import type { GameState, Guest } from "./state"
import { placeOf, type World } from "./world"

/*
 * What the inn needs for games that begin shortly before an event, to try it out: see
 * `tryOut` in pickEvents.ts, and laterDay.ts. No game of players goes by any of it.
 */

/** Nobody checks out before the night after that day is over. */
export const stayOn = (_: World, state: GameState): GameState => ({
  ...state,
  guests: state.guests.map((guest): Guest => ({
    ...{ ...guest, checksOut: guest.checksOut + 1 },
    ...(guest.alarm !== undefined && {
      alarm: guest.alarm + MINUTES_PER_DAY,
    }),
  })),
})

/** The same, in an inn whose kitchen is open. */
export const withKitchen = (world: World, state: GameState): GameState => ({
  ...stayOn(world, state),
  innOwns: [...state.innOwns, "kitchen"],
  kitchen: { opensOn: 1 },
})

/** Guests stay on, and none is off to work or out for the night. */
const atLeisure = (world: World, state: GameState): GameState => ({
  ...state,
  guests: stayOn(world, state).guests.map(
    ({ hungover: _, worksHere: __, ...guest }): Guest => {
      void [_, __]
      return { ...guest, purpose: "rest" }
    },
  ),
})

/** The same, and one of them is Priscilla Oake: see priscilla.ts. */
export const withPriscilla = (
  world: World,
  state: GameState,
  { keepsakes: { look } }: Config,
): GameState => {
  const { guests, ...others } = atLeisure(world, state)
  const [her, ...rest] = guests
  return { ...others, guests: [{ ...her, look }, ...rest] }
}

/**
 * Guests stay on, and none is off to work or out for the night. Players are in the hallway,
 * in front of the supply closet, to see who comes by.
 */
export const byTheCloset = (world: World, state: GameState): GameState => {
  const closet = Object.values(world.rooms).find(({ furniture }) =>
    furniture.some(({ kind }) => kind === "towels"),
  )
  const place = closet && placeOf(world.rooms, closet.doors[0].to)
  const quiet = atLeisure(world, state)
  return {
    ...quiet,
    ...(place && {
      players: quiet.players.map((each) => ({ ...each, place })),
    }),
  }
}

/**
 * One guest has left early that morning, and has paid. All others stay on, one of them in the
 * room that was theirs, and whatever shoe is in the room of any is in its wardrobe.
 */
export const afterFormerGuest = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const [former, ...staying] = stayOn(world, state).guests
  const [{ room }] = staying
  const shoes = staying.flatMap(({ room }) =>
    world.rooms[room!].litter.filter(({ kind }) => kind === "shoe"),
  )
  const fullPrice = config.roomPrices[room!]
  const stars = 4
  return {
    ...state,
    guests: staying,
    keys: { ...state.keys, [former.room!]: "rack" },
    litter: {
      ...state.litter,
      ...Object.fromEntries(
        shoes.map(({ id }) => [id, { kind: "putAway" as const }]),
      ),
    },
    payments: [
      ...state.payments,
      {
        ...{ guest: former.id, room: room!, stars, reasons: [], fullPrice },
        ...{ amount: amountFor(fullPrice, stars, config), paidAt: state.step },
      },
    ],
  }
}
