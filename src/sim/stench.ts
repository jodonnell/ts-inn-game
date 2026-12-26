import type { Config } from "./config"
import { timeOf } from "./clock"
import type { LineId } from "./dialogue"
import { isBusy, isLooking } from "./minding"
import { shared } from "./shared"
import { withoutSaid } from "./speech"
import { isAtFrontDesk } from "./standing"
import type { GameState, Guest } from "./state"
import { distance, isInStreet, roomAt, type World } from "./world"

/*
 * What guests make of the skunk (see skunk.ts), and of the smell of it. Who smells it, on a
 * player near them or in a room that it has sprayed in, minds that once a stay. Nobody
 * talks to who reeks, and nobody sits in the lobby while that does. That takes hours, and
 * is over sooner with the front door open.
 */

/** What they say of the smell. */
export const SMELLS = [
  ...(["whatIsThatSmell", "iCanTasteIt", "burnMyCoat"] as const),
] as const satisfies readonly LineId[]

/** Whether a room reeks of the skunk. */
export const isReeking = (
  { fumes }: Pick<GameState, "fumes">,
  room: string,
): boolean => fumes?.room === room

/** The state after a step for the room that reeks: with a way out for it, that is over sooner. */
export const airOut = (
  world: World,
  before: GameState,
  { skunk: { airs } }: Config,
): GameState => {
  // Mostly there are none.
  if (!Object.hasOwn(before, "fumes")) return before
  const { fumes, ...state } = before
  if (!fumes) return state
  const isOpen = world.rooms[fumes.room].doors.some(
    ({ id, to }) =>
      state.doors[id] &&
      world.rooms[to.room].markers[to.marker] !== undefined &&
      isInStreet(world, world.rooms[to.room].markers[to.marker]),
  )
  const left = fumes.left - (isOpen ? airs : 1)
  return left > 0 ? { ...state, fumes: { ...fumes, left } } : state
}

/** Whether somebody who comes along has just got near enough to the skunk to see it. */
const seesIt = (
  world: World,
  { skunk }: GameState,
  before: GameState["guests"],
  guest: Guest,
  { skunk: { seenTiles }, unitsPerTile }: Config,
): boolean => {
  if (!skunk || guest.plan === "out") return false
  if (roomAt(world, guest.place) !== roomAt(world, skunk.place)) return false
  const isNear = ({ place }: Guest) =>
    distance(place, skunk.place) <= seenTiles * unitsPerTile
  const last = before.find(({ id }) => id === guest.id)
  return isNear(guest) && last !== undefined && !isNear(last)
}

const LINES = [...SMELLS, "notSoClose", "isThatASkunk"] as const

/** The guests at the end of a step, some of whom see the skunk, or smell it. */
export const stepStench = (
  world: World,
  before: GameState["guests"],
  state: GameState,
  config: Config,
): GameState["guests"] => {
  const { step, guests, players } = state
  const { reekTiles, asksEvery } = config.skunk
  const near = reekTiles * config.unitsPerTile
  const reeking = players.filter(({ reeks, away }) => reeks && !away)
  // Mostly there is nothing of it anywhere.
  const isClear = reeking.length === 0 && !state.skunk && !state.fumes
  return shared(
    guests,
    guests.map((each): Guest => {
      const guest = withoutSaid(each, LINES, step, config)
      if (isClear) return guest
      const isSilent = !isBusy(state, guest, config)
      if (seesIt(world, state, before, guest, config) && isSilent)
        return { ...guest, says: { line: "isThatASkunk", since: step } }
      const room = roomAt(world, guest.place)
      const isBeside = reeking.some(
        ({ place }) =>
          roomAt(world, place) === room && distance(place, guest.place) <= near,
      )
      if (!isBeside && !isReeking(state, room)) return guest
      if (!isLooking(world, state, guest)) return guest
      const { busyUntil, plan } = guest
      const now = Math.floor(timeOf(state, config))
      const smells: Guest = {
        ...{ ...guest, smelledSkunk: true },
        // Whoever sits there has had enough of that, but for who has no room to go up to.
        ...(plan === "sit" &&
          !guest.early &&
          busyUntil !== undefined &&
          busyUntil > now && { busyUntil: now }),
      }
      const isNew = !guest.smelledSkunk
      const asks = isBeside && isAtFrontDesk(guest) && step % asksEvery === 0
      if (!isSilent || (!isNew && !asks)) return smells
      const line = isNew ? SMELLS[step % SMELLS.length] : "notSoClose"
      return { ...smells, says: { line, since: step } }
    }),
  )
}
