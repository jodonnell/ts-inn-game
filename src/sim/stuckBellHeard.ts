import { isAsleep } from "./beds"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { shutDoorsBetween } from "./doors"
import { canShout } from "./outage"
import { distanceSquared } from "./reach"
import { replaced, shared } from "./shared"
import { withoutSaid } from "./speech"
import type { GameState, Guest } from "./state"
import { isInStreet, roomAt, type World } from "./world"

/*
 * What the bell that is stuck, see stuckBell.ts, does to the guests who hear it: the
 * longer they do, the less happy they are, and now and then one of them shouts. Doors that
 * are shut spare them.
 */

/** What they shout, one after the other. */
export const BELL_SHOUTS = [
  ...(["whoIsRinging", "inEveryTooth", "answerThatBell"] as const),
] as const satisfies readonly LineId[]

/** Whether a guest in the inn is awake, and near enough with too few shut doors between. */
const hearsIt = (
  world: World,
  { doors }: Pick<GameState, "doors">,
  guest: Guest,
  { stuckBell, unitsPerTile }: Config,
): boolean => {
  const { plan, place } = guest
  if (plan === "out" || isInStreet(world, place) || isAsleep(guest))
    return false
  const { tiles, shutDoors } = stuckBell.heard
  if (distanceSquared(place, world.desk) > (tiles * unitsPerTile) ** 2)
    return false
  const [here, there] = [roomAt(world, place), roomAt(world, world.desk)]
  const shut = shutDoorsBetween(world, doors, here, there)
  return shut !== null && shut <= shutDoors
}

/** The guests at the end of a step, given the bell as it was before that. */
export const stepBellHeard = (
  world: World,
  before: GameState["bell"],
  after: Pick<GameState, "step" | "bell" | "doors" | "players" | "guests">,
  config: Config,
): GameState["guests"] => {
  const { step, bell } = after
  const isShout = ({ says }: Guest) =>
    says !== undefined && BELL_SHOUTS.some((line) => line === says.line)
  // At most times there is nothing to work out.
  if (!bell && !after.guests.some(isShout)) return after.guests
  const guests = shared(
    after.guests,
    after.guests.map((guest) => withoutSaid(guest, BELL_SHOUTS, step, config)),
  )
  const isHeld = (bell?.work ?? 0) > (before?.work ?? 0)
  if (!bell || isHeld) return guests
  const { annoysAfter, firstShout, shoutEvery } = config.stuckBell
  const most = Math.max(...annoysAfter)
  const hearing = guests.map((guest): Guest => {
    const { bellSteps = 0 } = guest
    return bellSteps < most && hearsIt(world, after, guest, config)
      ? { ...guest, bellSteps: bellSteps + 1 }
      : guest
  })
  const turn = (step - bell.since - firstShout) / shoutEvery
  if (turn < 0 || !Number.isInteger(turn)) return shared(guests, hearing)
  const able = hearing.filter(
    (guest) =>
      hearsIt(world, after, guest, config) &&
      canShout(world, after, guest, config),
  )
  if (able.length === 0) return shared(guests, hearing)
  const line = BELL_SHOUTS[turn % BELL_SHOUTS.length]
  const shouts = able[turn % able.length]
  return replaced(hearing, shouts, { ...shouts, says: { line, since: step } })
}
