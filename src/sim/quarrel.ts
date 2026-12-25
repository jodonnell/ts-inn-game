import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { shared, replaced } from "./shared"
import type { GameState, Guest } from "./state"
import { isInStreet, type World } from "./world"
import { isSaidBy, lineSteps } from "./speech"
import { isNewWithoutRoom, isTalkedTo } from "./standing"

/*
 * Those who come in by day at the same time all want the same room, and shout at each
 * other over it, all at once: from when two of them are in the inn until all but one
 * have a room or have left. Whoever a player talks to talks to them meanwhile, and the
 * others go on over that. It changes nothing about what they do or how happy they are.
 */

/** What they shout, in this order, but never what another shouts at the same time. */
export const QUARREL = [
  ...(["wantsMaster", "wasHereFirst", "noIWas"] as const),
  ...(["isWettest", "toBackOfLine", "stopShoving"] as const),
  ...(["heldDoorForYou", "hasBadBack", "overDeadBody"] as const),
] as const satisfies readonly LineId[]

export const isQuarrel = (line: LineId): boolean =>
  QUARREL.some((each) => each === line)

/** Whether a guest is in the inn with no room, and nobody has promised them one. */
const isAfterRoom = (world: World, guest: Guest) =>
  isNewWithoutRoom(guest) &&
  guest.answer !== "given" &&
  !guest.plumber &&
  // They have other things to shout: see sitIn.ts.
  !guest.claims?.sitsIn &&
  !isInStreet(world, guest.place)

/** The others whom a guest quarrels with, if they do. */
export const rivalsOf = (
  world: World,
  guests: GameState["guests"],
  guest: Guest,
): readonly Guest[] =>
  isAfterRoom(world, guest)
    ? guests
        .filter(({ id }) => id !== guest.id)
        .filter((each) => isAfterRoom(world, each))
    : []

/**
 * The next line after the one a guest shouted last that nobody else shouts now, and
 * that is true of them: nobody is wet on a day without rain.
 */
const nextLine = ({ says: last, wet }: Guest, others: readonly Guest[]) => {
  const at = QUARREL.findIndex((line) => line === last?.line)
  const inTurn = QUARREL.map(
    (_, turn) => QUARREL[(at + 1 + turn) % QUARREL.length],
  )
  const isFree = (line: LineId) =>
    (wet || line !== "isWettest") &&
    !others.some(({ says }) => says?.line === line)
  return inTurn.find(isFree) ?? inTurn[0]
}

type Around = Pick<GameState, "step" | "players" | "guests">

/** The guests at the end of a step, with what those who quarrel shout next. */
export const stepQuarrel = (
  world: World,
  { step, players, guests }: Around,
  config: Config,
): GameState["guests"] =>
  shared(
    guests,
    guests.reduce<GameState["guests"]>((current, guest) => {
      const rivals = rivalsOf(world, current, guest)
      const { says } = guest
      if (rivals.length === 0 || isTalkedTo(players, guest.id)) return current
      const breath =
        says && isQuarrel(says.line) ? config.quarrel.breathSteps : 0
      if (says && step < says.since + lineSteps(says.line, config) + breath)
        return current
      const line = nextLine(guest, rivals)
      return replaced(current, guest, { ...guest, says: { line, since: step } })
    }, guests),
  )

/** Whether a guest shouts at the others right now, and doesn't only catch their breath. */
export const isShoutingAtOthers = (
  { says }: Guest,
  step: number,
  config: Config,
): boolean =>
  says !== undefined && isQuarrel(says.line) && !isSaidBy(says, step, config)
