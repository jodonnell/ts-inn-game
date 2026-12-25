import { NO_COFFEE } from "./coffee"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { MINDS } from "./minding"
import { DOOR_REMARKS, REMARKS } from "./passingBy"
import { isNear } from "./reach"
import { isSaidBy } from "./speech"
import type { GameState } from "./state"
import { spotOf } from "./upgradeSpots"
import { roomAt, type Place, type World } from "./world"

/*
 * The parrot on the front desk. It remembers the last complaint that a guest has said near
 * it, to whomever, and says that to whoever comes into the lobby next, guest or player: once,
 * and then it is quiet until it hears another. Nobody minds it more than the first time.
 */

/** What it picks up: all that needs neither a room nor a bill to be understood. */
export const REPEATS: readonly LineId[] = [
  ...["needsRoomAngry", "callsOutAngry", "complaintAgain"],
  ...["goodbyeUnhappy", "leavesKey"],
  ...[...REMARKS.unhappy, ...DOOR_REMARKS, ...MINDS, ...NO_COFFEE],
] as const satisfies readonly LineId[]

type Before = Pick<GameState, "players" | "guests">

/** The complaint that has just begun to be said near it, if any. */
const heardNear = (
  { step, guests, players }: GameState,
  isBy: (place: Place) => boolean,
): LineId | undefined => {
  const said = guests.flatMap(({ id, place, says }) => {
    if (!isBy(place)) return []
    const talk = players.find((player) => player.talk?.guest === id)?.talk
    return [says, talk].flatMap((each) =>
      each && each.since === step ? [each.line] : [],
    )
  })
  return said.findLast((line) => REPEATS.includes(line))
}

/** Whether anybody has come into its room in this step. */
const hasSomebodyComeIn = (
  world: World,
  before: Before,
  { guests, players }: Before,
  room: string,
): boolean => {
  const was = [...before.players, ...before.guests]
  return [...players, ...guests].some(({ id, place }) => {
    if (roomAt(world, place) !== room) return false
    const then = was.find((each) => each.id === id)
    return then !== undefined && roomAt(world, then.place) !== room
  })
}

/** What the parrot does in a step, once the inn has one. */
export const stepParrot = (
  world: World,
  before: Before,
  state: GameState,
  config: Config,
): Pick<GameState, "parrot"> => {
  const { innOwns, step, parrot = {} } = state
  const perch = spotOf(world, "parrot", config)
  if (!innOwns.includes("parrot") || !perch) return {}
  const within = config.innShop.parrot.hearsWithin * config.unitsPerTile
  const { room, area } = perch
  const isBy = (place: Place) =>
    roomAt(world, place) === room && isNear(place, area, within)
  const heard = heardNear(state, isBy) ?? parrot.heard
  const says =
    parrot.says && !isSaidBy(parrot.says, step, config)
      ? parrot.says
      : undefined
  if (heard && !says && hasSomebodyComeIn(world, before, state, room))
    return { parrot: { says: { line: heard, since: step } } }
  if (heard === undefined && !says && !state.parrot) return {}
  const isSame = heard === parrot.heard && says === parrot.says
  return isSame
    ? { parrot }
    : { parrot: { ...(heard && { heard }), ...(says && { says }) } }
}
