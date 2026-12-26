import { timeOf } from "./clock"
import { CLUES, cluesOf } from "./clues"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { OWN_REMARKS, ownRemarkOf } from "./named"
import { lootInHand } from "./loot"
import { isOut } from "./outings"
import { paceOf } from "./hangovers"
import { seatWith } from "./seats"
import { shared } from "./shared"
import type { GameState, Guest, Player } from "./state"
import { feelingOf, hasOpinion } from "./stays"
import { spotOf } from "./upgradeSpots"
import { roomAt, type Place, type World } from "./world"
import { isSaidBy, lineSteps } from "./speech"
import { isWithinTiles } from "./hearing"
import { isBehindCounter, isTalkedTo } from "./standing"

/*
 * A guest on their way through the inn who passes by a player says something that
 * fits how they feel about it, or hums a tune, without stopping for it. About every
 * other time it is a clue to what they are like instead, unless they are unhappy here:
 * see clues.ts. If a player has left their door open, they say so first. They do once
 * on each walk, so nobody hears it again and again. Who is drunk sings instead: see
 * singing.ts. A thief has an excuse for what they carry.
 */

/** What guests say in passing, by how they feel. */
export const REMARKS = {
  happy: ["hums", "humsAgain"],
  plain: ["saysHello", "asksToPass", "isNoBother"],
  unhappy: ["isMiserable", "regretsComing", "longsToLeave"],
} as const satisfies Record<ReturnType<typeof feelingOf>, readonly LineId[]>

/** What they say instead if a player has left their door open: see leftOpen.ts. */
export const DOOR_REMARKS = [
  ...(["asksToShutDoor", "doorWasOpen", "anybodyCouldWalkIn"] as const),
] as const satisfies readonly LineId[]

/** What they may say of the portrait of the manager as they pass somebody in the lobby. */
export const PORTRAIT_REMARKS = [
  ...(["isThatYou", "eyesFollowMe", "whatDidItCost"] as const),
] as const satisfies readonly LineId[]

/** What a thief says of what they have in hand: see thief.ts. */
export const EXCUSES = [
  ...(["nothingToSee", "isForAFriend", "foundItLikeThis"] as const),
] as const satisfies readonly LineId[]

const LINES: readonly LineId[] = [
  ...EXCUSES,
  ...Object.values(REMARKS),
  DOOR_REMARKS,
  PORTRAIT_REMARKS,
  ...Object.values(CLUES),
  OWN_REMARKS,
].flat()
export const isRemark = (line: LineId): boolean => LINES.includes(line)

/** Whether a guest is on a walk through the inn on which they may say something. */
export const isOnAWalk = ({ plan }: Pick<Guest, "plan">): boolean =>
  plan === "walk" ||
  plan === "bringKey" ||
  plan === "goAsk" ||
  plan === "goOut" ||
  plan === "comeBack" ||
  plan === "getCoffee" ||
  plan === "goSit" ||
  plan === "goUp" ||
  plan === "leave"

type Around = Pick<
  GameState,
  "step" | "playFrom" | "players" | "guests" | "doors" | "innOwns"
>

/** Whether a player is a few tiles from a guest, in the same room. */
const isBeside = (
  world: World,
  { doors }: Around,
  player: Player | undefined,
  guest: Guest | undefined,
  config: Config,
) =>
  player !== undefined &&
  guest !== undefined &&
  // Nobody has met them while they were out.
  !isOut(guest) &&
  roomAt(world, player.place) === roomAt(world, guest.place) &&
  isWithinTiles(world, doors, player, guest, config.passTiles, config)

/**
 * Whether a guest comes near a player in this step who wasn't near them in the
 * one before, and isn't busy. So who stands by them as they set off, such as to
 * give them their key, only counts once they have been apart. Who is behind the
 * counter doesn't count for a guest on their way there to check out or to ask.
 */
const passesSomebody = (
  world: World,
  before: Around,
  after: Around,
  guest: Guest,
  config: Config,
) => {
  const was = before.guests.find(({ id }) => id === guest.id)
  return after.players.some((player) => {
    const { id, talk, reads, away } = player
    if (talk || reads !== undefined || away) return false
    const isForDesk = guest.plan === "bringKey" || guest.plan === "goAsk"
    if (isForDesk && isBehindCounter(world, player.place)) return false
    const then = before.players.find((each) => each.id === id)
    return (
      isBeside(world, after, player, guest, config) &&
      !isBeside(world, before, then, was, config)
    )
  })
}

/** Where the walk of a guest ends, if there is such a place. */
const endOf = (
  world: World,
  { plan, room, seat }: Guest,
): Place | undefined => {
  if (plan === "getCoffee") return world.coffee?.beside
  if (plan === "goSit") return seatWith(world, seat)?.beside
  if (plan === "leave" || plan === "goOut") return world.wayOut
  if (plan === "bringKey" || plan === "goAsk") return world.desk
  return room === null ? undefined : world.guestRooms[room].guestDestination
}

/**
 * What a guest could say now and be done with before they are there, as it would
 * be cut short then. The way is at least as long as straight there. Who leaves
 * for good has just said goodbye, and doesn't say hello. That their door was left
 * open goes before all else, but who gives up the room asks for nothing.
 */
const remarksOf = (
  world: World,
  { innOwns }: Pick<GameState, "innOwns">,
  guest: Guest,
  now: number,
  config: Config,
): readonly LineId[] => {
  const end = endOf(world, guest)
  if (!end) return []
  const [dx, dy] = [end.x - guest.place.x, end.y - guest.place.y]
  const isDoneInTime = (line: LineId) =>
    dx * dx + dy * dy >=
    ((lineSteps(line, config) + 1) * paceOf(guest, config)) ** 2
  if (lootInHand(guest)) return EXCUSES.filter(isDoneInTime)
  if (guest.tellsOfDoor) {
    const isGoing = guest.plan === "bringKey" || guest.plan === "leave"
    const ofDoor = DOOR_REMARKS.filter(
      (line) => isDoneInTime(line) && !(isGoing && line === "asksToShutDoor"),
    )
    if (ofDoor.length > 0) return ofDoor
  }
  const own = ownRemarkOf(guest)
  if (own && isDoneInTime(own)) return [own]
  const feeling = feelingOf(guest, config)
  const clues = feeling === "unhappy" ? [] : cluesOf(guest, now, config)
  const seesPortrait =
    innOwns.includes("portrait") &&
    roomAt(world, guest.place) === spotOf(world, "portrait", config)?.room
  const ofPortrait = seesPortrait ? PORTRAIT_REMARKS : []
  // Twice as likely each, as often enough there is none to give
  return [...REMARKS[feeling], ...clues, ...clues, ...ofPortrait].filter(
    (line) =>
      isDoneInTime(line) && !(guest.plan === "leave" && line === "saysHello"),
  )
}

/** A guest whose walk is over, with nothing of it left to say. */
const arrived = ({ passed: _, ...guest }: Guest): Guest => {
  void _
  const { says, ...silent } = guest
  return says && isRemark(says.line) ? silent : guest
}

/** The guests, with the walk over of who has something else to do than to go on with it. */
export const endWalks = (guests: GameState["guests"]): GameState["guests"] => {
  const isOver = (guest: Guest) => guest.passed && !isOnAWalk(guest)
  // At most times there is nobody.
  if (!guests.some(isOver)) return guests
  return guests.map((guest) => (isOver(guest) ? arrived(guest) : guest))
}

/**
 * The guests at the end of a step, some of them with something to say to a
 * player they have just come near. Nothing else they say is cut short for it.
 */
export const stepPassing = (
  world: World,
  before: Around,
  after: Around,
  config: Config,
): GameState["guests"] => {
  const { step, playFrom, players, guests } = after
  const now = timeOf({ step, playFrom }, config)
  return shared(
    guests,
    guests.map((each) => {
      const was = before.guests.find(({ id }) => id === each.id)
      const isOver = each.passed && was?.plan !== each.plan
      const guest = isOver ? arrived(each) : each
      if (!isOnAWalk(guest) || guest.passed || guest.tipsy) return guest
      if (guest.trainAt !== undefined) return guest
      // They have their work on their mind.
      if (guest.shift && guest.plan !== "goUp") return guest
      if (!hasOpinion(guest, config) || isTalkedTo(players, guest.id))
        return guest
      if (guest.says && !isSaidBy(guest.says, step, config)) return guest
      if (!passesSomebody(world, before, after, guest, config)) return guest
      const lines = remarksOf(world, after, guest, now, config)
      if (lines.length === 0) return guest
      // As good as by chance, as nobody comes by at a set step
      const line = lines[step % lines.length]
      const { tellsOfDoor, ...others } = guest
      const isTold = DOOR_REMARKS.some((each) => each === line)
      return {
        ...{ ...others, ...(tellsOfDoor && !isTold && { tellsOfDoor }) },
        ...{ passed: true, says: { line, since: step } },
      }
    }),
  )
}
