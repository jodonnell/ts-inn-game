import { isAsleep, isSleepwalking, isUpset } from "./beds"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { isInSuite } from "./intruding"
import { isUpForMouse } from "./mice"
import { isTheirs } from "./morningAfter"
import { goesTo } from "./bringing"
import { isGood } from "./goods"
import { keepsakeOf } from "./keepsakes"
import { litterIn, luggageIn, type Lying } from "./litter"
import { isOut } from "./outings"
import { isRemark } from "./passingBy"
import { isRoofPuddle } from "./mud"
import { isNear } from "./reach"
import { shared } from "./shared"
import type { GameState, Guest, Mud } from "./state"
import { isInStreet, middleOf, roomAt, type World } from "./world"
import { isSaidBy, withoutSaid } from "./speech"
import { isTalkedTo, isInTalk } from "./standing"

/*
 * A guest who sees something lying on the floor, whatever it is, is less happy for
 * it, once a stay, and says so. It has to lie near them for a little while first,
 * so that players can put something down for a moment. So does a puddle under a leak in
 * the roof: see leaks.ts.
 */

/** What they say or shout of what they mind here, or of a leak over their bed. */
export const MINDS = [
  ...(["isThatToLieThere", "somebodyCouldTrip", "doesNobodyTidy"] as const),
] as const satisfies readonly LineId[]
/** The same of luggage that isn't theirs. */
const MINDS_LUGGAGE = "notMyLuggage" satisfies LineId
const OVER_SOON: readonly LineId[] = [
  ...([...MINDS, MINDS_LUGGAGE, "rainsOnMyBed"] as const),
]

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
  | "trays"
  | "keepsakes"
  | "linen"
  | "luggage"
  | "numbers"
  | "mud"
>

/** Whether a guest has a room, but hasn't settled in there yet. */
const isStillToSettle = ({ plan }: Guest) =>
  plan === "walk" ||
  plan === "inspect" ||
  plan === "return" ||
  plan === "complain"

/** Whether something that lies there is a player's doing, and not a guest's. */
export const isLitter = (
  world: World,
  around: Pick<Around, "step" | "playFrom" | "visit">,
  lying: Lying,
  config: Config,
) =>
  // One of them had it.
  lying.kind !== "emptyCup" &&
  lying.kind !== "usedTray" &&
  !isTheirs(world, around, lying.id, config)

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
  // It was in their own hands a moment ago.
  if (lying.id === guest.snack?.left) return false
  // They might like to have it.
  if (keepsakeOf(lying.id)) return false
  // The quicker question first: most things are far from most guests.
  if (!isNear(place, lying, minds.tiles * unitsPerTile)) return false
  if (!isLitter(world, around, lying, config)) return false
  if (room === null || !isInSuite(world, room, place)) return true
  const isOwn = world.rooms[room].litter.some(({ id }) => id === lying.id)
  return !isOwn && !isStillToSettle(guest)
}

/** Whether luggage of others is near a guest in the room where they have settled in. */
const isLuggageMinded = (
  world: World,
  around: Around,
  guest: Guest,
  { minds, unitsPerTile }: Config,
) => {
  const { room, place } = guest
  if (room === null || isStillToSettle(guest)) return false
  if (!isInSuite(world, room, place)) return false
  return luggageIn(world, around, roomAt(world, place)).some(
    (piece) =>
      goesTo(world, around, piece.id) !== room &&
      isNear(place, piece, minds.tiles * unitsPerTile),
  )
}

/** Whether a guest minds water from the roof: none of it lies in a guest room. */
const isByPuddle = (
  world: World,
  { place }: Guest,
  puddle: Mud,
  { minds, unitsPerTile }: Config,
) =>
  isNear(place, puddle, minds.tiles * unitsPerTile) &&
  roomAt(world, middleOf(puddle)) === roomAt(world, place)

/** Whether a guest is up in the inn, and sober, with nobody talking to them. */
export const isLooking = (
  world: World,
  { players }: Pick<GameState, "players">,
  guest: Guest,
) =>
  !isAsleep(guest) &&
  !isSleepwalking(guest.doing) &&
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
  isInTalk(players, id) ||
  isUpset(doing) ||
  isUpForMouse(doing)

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
  const puddles = after.mud.filter(isRoofPuddle)
  return shared(
    guests,
    guests.map((each): Guest => {
      const guest = withoutSaid(each, OVER_SOON, step, config)
      // Who waits for a room in the lobby takes longer over it: see earlyGuest.ts.
      if (guest.sawLitter || guest.early) return guest
      const looks = isLooking(world, after, guest)
      const seesLuggage = looks && isLuggageMinded(world, after, guest, config)
      const isSeen =
        seesLuggage ||
        (looks &&
          (litterIn(world, after, roomAt(world, guest.place), config).some(
            (lying) =>
              !isGood(lying.id) && isMinded(world, after, guest, lying, config),
          ) ||
            puddles.some((puddle) => isByPuddle(world, guest, puddle, config))))
      if (!isSeen && !guest.seesLitter) return guest
      const { seesLitter = 0, ...others } = guest
      if (!isSeen) return others
      if (seesLitter + 1 < config.minds.steps)
        return { ...guest, seesLitter: seesLitter + 1 }
      // As good as by chance, as nobody sees it at a set step
      const line = seesLuggage ? MINDS_LUGGAGE : MINDS[step % MINDS.length]
      return {
        ...{ ...others, sawLitter: true },
        ...(!isBusy(after, guest, config) && { says: { line, since: step } }),
      }
    }),
  )
}
