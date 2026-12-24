import { isAsleep, isUpset } from "./beds"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { isInSuite } from "./intruding"
import { isUpForMouse } from "./mice"
import { isTheirs } from "./morningAfter"
import { litterIn, type Lying } from "./litter"
import { isOut } from "./outings"
import { isRemark } from "./passingBy"
import { isNear } from "./reach"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import { isSaidBy, isTalkedTo } from "./talking"
import { isInStreet, roomAt, type World } from "./world"

/*
 * A guest who sees something lying on the floor, whatever it is, is less happy for
 * it, once a stay, and says so. It has to lie near them for a little while first,
 * so that players can put something down for a moment.
 */

/** What they say of it. */
export const MINDS = [
  ...(["isThatToLieThere", "somebodyCouldTrip", "doesNobodyTidy"] as const),
] as const satisfies readonly LineId[]

type Around = Pick<
  GameState,
  | "step"
  | "playFrom"
  | "visit"
  | "players"
  | "guests"
  | "litter"
  | "bags"
  | "towels"
  | "cups"
  | "linen"
>

/** Whether a guest has a room, but hasn't settled in there yet. */
const isStillToSettle = ({ plan }: Guest) =>
  plan === "walk" ||
  plan === "inspect" ||
  plan === "return" ||
  plan === "complain"

/**
 * Whether a guest minds something that lies in the room they are in. In their own
 * room and its bathroom they don't mind the things that belong there, which they
 * leave on the floor themselves as they go out, to be made up. Before they settle
 * in they mind nothing there, as they complain of it all instead.
 */
const isMinded = (
  world: World,
  around: Around,
  guest: Guest,
  lying: Lying,
  config: Config,
) => {
  const { minds, unitsPerTile } = config
  const { room, place } = guest
  // One of them had it.
  if (lying.kind === "emptyCup") return false
  if (isTheirs(world, around, lying.id, config)) return false
  if (!isNear(place, lying, minds.tiles * unitsPerTile)) return false
  if (room === null || !isInSuite(world, room, place)) return true
  const isOwn = world.rooms[room].litter.some(({ id }) => id === lying.id)
  return !isOwn && !isStillToSettle(guest)
}

/** Whether a guest is up in the inn, and sober, with nobody talking to them. */
export const isLooking = (
  world: World,
  { players }: Pick<GameState, "players">,
  guest: Guest,
) =>
  !isAsleep(guest) &&
  !isOut(guest) &&
  !guest.tipsy &&
  !isInStreet(world, guest.place) &&
  !isTalkedTo(players, guest.id)

/**
 * Whether a guest is in the middle of saying something else, or of shouting. What
 * they say in passing can be cut short: nobody hums at what they mind.
 */
export const isBusy = (
  { step, players }: Pick<GameState, "step" | "players">,
  { id, says, doing }: Guest,
  config: Config,
) =>
  (says !== undefined &&
    !isRemark(says.line) &&
    !isSaidBy(says, step, config)) ||
  players.some(({ talk }) => talk?.guest === id) ||
  isUpset(doing) ||
  isUpForMouse(doing)

/** The same without what they said of it, once it has been said. */
const hushed = (guest: Guest, step: number, config: Config): Guest => {
  const { says, ...silent } = guest
  const isOfIt = MINDS.some((line) => line === says?.line)
  return says && isOfIt && isSaidBy(says, step, config) ? silent : guest
}

/**
 * The guests at the end of a step, some of them having seen something lie on the
 * floor for long enough to mind it.
 */
export const stepMinding = (
  world: World,
  after: Around,
  config: Config,
): GameState["guests"] => {
  const { step, guests } = after
  return shared(
    guests,
    guests.map((each): Guest => {
      const guest = hushed(each, step, config)
      if (guest.sawLitter) return guest
      const { seesLitter = 0, ...others } = guest
      const isSeen =
        isLooking(world, after, guest) &&
        litterIn(world, after, roomAt(world, guest.place), config).some(
          (lying) => isMinded(world, after, guest, lying, config),
        )
      if (!isSeen) return seesLitter > 0 ? others : guest
      if (seesLitter + 1 < config.minds.steps)
        return { ...guest, seesLitter: seesLitter + 1 }
      // As good as by chance, as nobody sees it at a set step
      const line = MINDS[step % MINDS.length]
      return {
        ...{ ...others, sawLitter: true },
        ...(!isBusy(after, guest, config) && { says: { line, since: step } }),
      }
    }),
  )
}
