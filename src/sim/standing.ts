import type { Config } from "./config"
import { DIALOGUE } from "./dialogue"
import { isInReach, isWithin } from "./reach"
import type { Guest, Player } from "./state"
import { roomAt, type Place, type Rect, type World } from "./world"

/*
 * Where guests stand, for players to talk to them, and who does.
 */

/** What a guest can be reached by: a square standing on their feet. */
export const bodyOf = (
  { place }: Pick<Guest, "place">,
  { guestSize }: Config,
): Rect => ({
  x: place.x - guestSize / 2,
  y: place.y - guestSize,
  width: guestSize,
  height: guestSize,
})

/** Whether anyone is talking to a guest in person, and not on the phone. */
export const isTalkedTo = (players: readonly Player[], guestId: string) =>
  players.some(
    ({ talk }) => talk?.guest === guestId && !DIALOGUE[talk.line].isByPhone,
  )

/** Whether anyone is talking to a guest, also on the phone. */
export const isInTalk = (players: readonly Player[], guestId: string) =>
  players.some(({ talk }) => talk?.guest === guestId)

/** Whether a guest stands at the desk in need of something. */
export const isAtFrontDesk = ({ plan }: Pick<Guest, "plan">) =>
  plan === "wait" || plan === "complain" || plan === "checkOut"

/** Whether they came in during play, and wait there for a room: see arrivals.ts. */
export const isNewAtDesk = ({ plan, cameLater }: Guest) =>
  plan === "wait" && cameLater === true

/** Whether they came in during play, and are on their way to the desk, or wait there. */
export const isNewWithoutRoom = (guest: Guest) =>
  isNewAtDesk(guest) || (guest.cameLater === true && guest.plan === "comeIn")

type Standing = Pick<Guest, "plan" | "place"> & Partial<Pick<Guest, "toTell">>

/** The counter that a guest waits in front of, if they do. */
export const counterOf = (world: World, guest: Standing) => {
  const { place } = guest
  const { counter } = world
  return isAtFrontDesk(guest) &&
    counter?.room === roomAt(world, place) &&
    isWithin(place, counter.front)
    ? counter
    : null
}

/** Whether someone stands in the row in front of the counter, whatever for. */
export const isAcrossCounter = (world: World, place: Place) =>
  world.counter?.room === roomAt(world, place) &&
  isWithin(place, world.counter.front)

/** Whether someone there stands behind the counter. */
export const isBehindCounter = (world: World, place: Place) =>
  world.counter?.room === roomAt(world, place) &&
  isWithin(place, world.counter.behind)

/** Whether somebody of a story, who is no guest, stands there to say something: see cast.ts. */
const hasComeToTell = (world: World, { plan, toTell, place }: Standing) =>
  plan === "leave" && toTell !== undefined && isAcrossCounter(world, place)

/** Whether somebody waits at the counter, as a guest or for something to say. */
export const isAtCounter = (world: World, guest: Standing) =>
  counterOf(world, guest) !== null || hasComeToTell(world, guest)

/** Whether somebody waits at the counter that someone stands behind. */
const isAcross = (world: World, from: Place, guest: Standing) =>
  isBehindCounter(world, from) && isAtCounter(world, guest)

/** Whether someone could talk to a guest in the same room: beside them, or across the counter. */
export const isInTalkingReach = (
  world: World,
  from: Place,
  guest: Standing,
  config: Config,
) =>
  roomAt(world, guest.place) === roomAt(world, from) &&
  (isInReach(from, bodyOf(guest, config), config) ||
    isAcross(world, from, guest))

/** The front desk, or null in an inn without one. */
export const deskOf = ({ rooms, desk }: World): Rect | null =>
  Object.values(rooms)
    .filter(({ markers }) =>
      Object.values(markers).some(({ x, y }) => x === desk.x && y === desk.y),
    )
    .flatMap(({ furniture }) => furniture)
    .find(({ kind }) => kind === "desk") ?? null
