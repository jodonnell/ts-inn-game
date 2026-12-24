import { isAsleep, isUpset } from "./beds"
import type { Config } from "./config"
import { DIALOGUE, type LineId } from "./dialogue"
import { workAfter } from "./jobs"
import { goesOn } from "./laundry"
import { isRemark } from "./passingBy"
import { cutSince, FUSES, isPowerOut, workOnFuses } from "./power"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import { isSaidBy } from "./talking"
import { roomAt, type World } from "./world"

/*
 * What goes on while the power is out, see power.ts, until somebody has seen to the fuse
 * box.
 */

type Electric = Pick<GameState, "step" | "playFrom" | "power" | "laundry">

/**
 * The power at the end of a step, given the ids of the jobs worked on, and what runs on
 * it.
 */
export const stepPower = (
  after: Electric,
  worked: readonly string[],
  config: Config,
): Pick<GameState, "power" | "laundry"> => {
  const { step, power, laundry } = after
  if (!isPowerOut(after)) return { power, laundry }
  const before = workOnFuses(after)
  const work = workAfter(worked, FUSES, before)
  if (work >= config.power.workSteps)
    return { power: { back: step }, laundry: goesOn(after, config) }
  return { power: work === before ? power : { ...power!, work }, laundry }
}

/** What guests shout about it, one after the other. */
export const SHOUTS = [
  ...(["whoTurnedOffTheLights", "cannotSeeMyHand"] as const),
  ...(["stubbedMyToe", "tryTheFuseBox"] as const),
] as const satisfies readonly LineId[]

type Around = Pick<GameState, "step" | "power" | "players" | "guests">

/** The same without what they shouted, once it has been said. */
const hushed = (guest: Guest, step: number, config: Config): Guest => {
  const { says, ...silent } = guest
  const isOfIt = SHOUTS.some((line) => line === says?.line)
  return says && isOfIt && isSaidBy(says, step, config) ? silent : guest
}

/** Whether a guest is up or lies awake in their room, and doesn't shout already. */
export const canShoutFromRoom = (
  world: World,
  { step, players }: Pick<GameState, "step" | "players">,
  { id, plan, room, place, doing, says }: Guest,
  config: Config,
) =>
  plan === "stay" &&
  room !== null &&
  roomAt(world, place) === room &&
  !isAsleep({ doing }) &&
  !isUpset(doing) &&
  !players.some(({ talk }) => talk?.guest === id) &&
  // Who shouts about something else goes on about that.
  (!says ||
    isRemark(says.line) ||
    (!DIALOGUE[says.line].isShouted && isSaidBy(says, step, config)))

/**
 * The guests at the end of a step. While the power is out they shout from their rooms now
 * and then, in turns, and nobody is less happy for it.
 */
export const stepShouts = (
  world: World,
  after: Around,
  config: Config,
): GameState["guests"] => {
  const { step, power } = after
  const guests = shared(
    after.guests,
    after.guests.map((guest) => hushed(guest, step, config)),
  )
  const since = cutSince(power)
  if (since === undefined) return guests
  const { firstShout, shoutEvery } = config.power
  const turn = (step - since - firstShout) / shoutEvery
  if (turn < 0 || !Number.isInteger(turn)) return guests
  const awake = guests.filter((guest) =>
    canShoutFromRoom(world, after, guest, config),
  )
  if (awake.length === 0) return guests
  const { id } = awake[turn % awake.length]
  const says = { line: SHOUTS[turn % SHOUTS.length], since: step }
  return guests.map((guest) => (guest.id === id ? { ...guest, says } : guest))
}
