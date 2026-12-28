import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { putAllAway } from "@/src/game/sim/storeroom"
import type { WholeState } from "@/src/game/sim/state"
import { tick } from "@/src/game/sim/tick"
import { afternoonInTown } from "@/src/game/sim/begin"
import { lobbySeats } from "@/src/game/sim/places"
import type { Resident, Town } from "@/src/game/sim/state"
import type { RescuedId } from "@/src/outside/town/sim/place"
import { withRoomFor } from "@/src/game/sim/residents"
import { allDone } from "../../sim/allDone"
import { dusted } from "../../dusted"
import type { Furniture, Place } from "@/src/sim/world"
import { isStuck } from "@/src/sim/walking"
import { bedOf, spotInBed } from "@/src/sim/beds"
import { upAndAbout } from "@/src/game/sim/events/now"
import { FEVER } from "@/src/game/sim/events/numbers"
import { heldIn } from "@/src/game/sim/held"
import { pieceOf } from "@/src/sim/luggage"
import { MINUTES_PER_DAY, stepsIn, timeOf, todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { goOut } from "@/src/game/sim/leaving"
import { TOWN } from "@/src/outside/town/sim/theMap"
import { unhunted } from "../../outside/town/sim/field"

/* Days at the inn and nights in the street, to look at what one brings the other. */

/** Whom most tests have living at the inn, as one brings them home first. */
export const BOTH = ["armorer", "baker"] as const

const afternoons = new Map<string, WholeState>()

/**
 * The first afternoon, in an inn that has its kitchen already, unless it is to be built yet. All
 * of the day before it is played for that, so once in each file.
 */
export const begun = (
  players: readonly string[] = ["ann"],
  seed = 5,
  hasKitchen = true,
): WholeState => {
  const key = JSON.stringify([players, seed, hasKitchen])
  const first =
    afternoons.get(key) ??
    afternoonInTown(innWorld, { seed, players, hasKitchen })
  afternoons.set(key, first)
  return first
}

export const pressing = { ...NO_INPUT, interactPressed: true }

/** So many steps later. */
export const after = (
  state: WholeState,
  steps: number,
  inputs: Inputs = {},
): WholeState => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = tick(innWorld, now, inputs)
  return now
}

export const withTown = (
  state: WholeState,
  more: Partial<Town>,
): WholeState => ({
  ...state,
  town: { ...state.town!, ...more },
})

export const withAt = (
  state: WholeState,
  place: Place,
  id?: string,
): WholeState => ({
  ...state,
  players: state.players.map((each) =>
    id === undefined || each.id === id ? { ...each, place } : each,
  ),
})

/** Where one stands at a piece of furniture of the inn, before it if that can be. */
export const beside = (kind: Furniture["kind"]): Place => {
  const off = CONFIG.playerHalfSize + 1
  for (const room of Object.values(innWorld.rooms)) {
    const piece = room.furniture.find((each) => each.kind === kind)
    if (!piece) continue
    const { x, y, width, height } = piece
    const [middleX, middleY] = [x + width / 2, y + height / 2]
    const place = [
      { x: middleX, y: y + height + off },
      // Something as narrow as a player may stand in a corner.
      { x: middleX + 1, y: y + height + off },
      { x: x + width + off, y: middleY },
      { x: x - off, y: middleY },
    ]
      .map((each) => ({ x: Math.round(each.x), y: Math.round(each.y) }))
      .find((each) => !isStuck(each, room, CONFIG))
    if (place) return place
  }
  throw new Error(`There is nowhere to stand at a ${kind}`)
}

/** With this guest ill in their bed, which nobody has heard of yet, until the next evening. */
export const withIll = (state: WholeState, who: string): WholeState => {
  const place = (room: string) => spotInBed(bedOf(innWorld, room)!, 0)
  const until = (todayOf(state, CONFIG) + 1) * MINUTES_PER_DAY + FEVER.until
  const fever = { who, does: "lies", since: state.step, until } as const
  return withTown(
    {
      ...state,
      guests: state.guests.map((each) =>
        each.id === who
          ? {
              ...{ ...upAndAbout(each), doing: "reading", ill: true },
              place: place(each.room!),
              busyUntil: Math.floor(timeOf(state, CONFIG)),
            }
          : each,
      ),
    },
    { events: { fever } },
  )
}
/** Who has a room there, and nothing else to do for the town. */
export const lodgerIn = ({ guests, town }: WholeState): string =>
  guests.find(
    ({ id, room, plan }) =>
      room !== null && plan !== "out" && !heldIn(town!).includes(id),
  )!.id

/** With all but weapons put away that they have in their backpacks. */
export const withPutAway = (state: WholeState): WholeState => ({
  ...state,
  town: state.players.reduce(
    (town, { id }) => putAllAway(town, id),
    state.town!,
  ),
})

/** Once this player has gone through all that somebody of an event has to say, or only so much of it. */
export const hearingOut = (
  state: WholeState,
  most = 8,
  id = "ann",
): WholeState => {
  let now = after(state, 1, { [id]: pressing })
  for (let i = 1; i < most && now.town!.events?.talks?.[id]; i += 1)
    now = after(now, 1, { [id]: pressing })
  return now
}

/** The same moment, but at another time of that day. */
export const atTime = (state: WholeState, minute: number): WholeState => {
  const now = timeOf(state, CONFIG)
  const day = Math.floor(now / MINUTES_PER_DAY)
  const step =
    state.step + stepsIn(day * MINUTES_PER_DAY + minute - now, CONFIG)
  return { ...state, step: Math.round(step) }
}

export const minuteOf = (state: WholeState) =>
  timeOf(state, CONFIG) % MINUTES_PER_DAY

/** Steps until something is so, or fails. */
export const until = (
  state: WholeState,
  isSo: (state: WholeState) => boolean,
  inputs: Inputs = {},
  most = 4000,
): WholeState => {
  let now = state
  for (let i = 0; i < most; i += 1) {
    if (isSo(now)) return now
    now = tick(innWorld, now, inputs)
  }
  throw new Error("It never came to that")
}

/** All are out there from now on, in a house where nobody comes and their minute stands still. */
export const hidden = (state: WholeState): WholeState => {
  const out = state.yard ? state : goOut(state, state.town!)
  const yard = out.yard!
  const fighters = Object.fromEntries(
    Object.entries(yard.fighters).map(([id, fighter]) => [
      id,
      { ...fighter, ...TOWN.people.baker },
    ]),
  )
  return {
    ...withTown(out, { night: unhunted(out.town!.night!) }),
    yard: { ...yard, foes: {}, fighters },
  }
}

/** With nobody in this room, and all of it made up. */
export const emptied = (state: WholeState, room: string): WholeState => ({
  ...{ ...state, ...dusted(innWorld), mud: [] },
  guests: state.guests.filter((guest) => guest.room !== room),
  keys: { ...state.keys, [room]: "rack" },
  fixtures: allDone(state.fixtures),
  litter: Object.fromEntries(
    Object.keys(state.litter).map((id) => [id, { kind: "putAway" }]),
  ),
})

/** With nobody at the desk who asks for a room, as if they had gone with all they brought. */
export const withoutAskers = (state: WholeState): WholeState => {
  const guests = state.guests.filter(({ room }) => room !== null)
  const isOfThem = (piece: string) =>
    guests.some(({ id }) => id === pieceOf(piece)?.owner)
  const luggage = Object.fromEntries(
    Object.entries(state.luggage).filter(([id]) => isOfThem(id)),
  )
  return { ...state, guests, luggage }
}

/** With these living at the inn, each in a room that a guest had, unless they are to have none yet. */
export const livingHere = (
  state: WholeState,
  all: Readonly<Partial<Record<RescuedId, Partial<Resident>>>>,
  hasRooms = true,
): WholeState => {
  const seats = lobbySeats(innWorld)
  const residents = Object.fromEntries(
    Object.entries(all).map(([who, more], i) => [
      who,
      { since: 0, place: seats[i].beside, thanked: [], ...more },
    ]),
  )
  const home = withTown(state, { residents })
  if (!hasRooms) return home
  return Object.keys(all).reduce<WholeState>((now, who) => {
    const room = Object.keys(innWorld.guestRooms).findLast(
      (each) => !now.closedRooms.includes(each) && !now.livedIn?.[each],
    )!
    const { teller, ...town } = now.town!
    const isTeller = now.guests.some(
      (guest) => guest.room === room && guest.id === teller,
    )
    return withRoomFor(
      { ...emptied(now, room), ...(isTeller && { town }) },
      who as RescuedId,
      room,
    )
  }, home)
}
