import { isAsleep, isUpset } from "./beds"
import type { Config } from "./config"
import { DIALOGUE, type LineId } from "./dialogue"
import { workAfter, type Work } from "./jobs"
import { goesOn } from "./laundry"
import { isRemark } from "./passingBy"
import { cutSince, FUSES, isOutOfFuel, isPowerOut, workOnFuses } from "./power"
import { shared, replaced } from "./shared"
import type { GameState, Guest } from "./state"
import { isInStreet, roomAt, type World } from "./world"
import { isSaidBy, withoutSaid } from "./speech"
import { isInTalk } from "./standing"

/*
 * What goes on while the power is out, see power.ts, until somebody has seen to the fuse
 * box.
 */

type Electric = Pick<
  GameState,
  "step" | "playFrom" | "power" | "laundry" | "foam"
>

/** The power as it comes back now, and what goes on with it. */
export const powerBack = (
  state: Electric,
  config: Config,
): Pick<GameState, "power" | "laundry"> => ({
  power: { back: state.step },
  laundry: goesOn(state, config),
})

/**
 * The power at the end of a step, given what was worked on, and what runs
 * on it.
 */
export const stepPower = (
  after: Electric,
  worked: readonly Work[],
  config: Config,
): Pick<GameState, "power" | "laundry"> => {
  const { power, laundry } = after
  if (!isPowerOut(after)) return { power, laundry }
  const before = workOnFuses(after)
  const work = workAfter(worked, FUSES, before)
  if (work >= config.power.workSteps) return powerBack(after, config)
  return { power: work === before ? power : { ...power!, work }, laundry }
}

/**
 * What guests shout about it, one after the other: in their room, and anywhere else in
 * the inn, where there may be others around them.
 */
const TURNS = [
  { inRoom: "whoTurnedOffTheLights", elsewhere: "whoTurnedOffTheLights" },
  { inRoom: "cannotSeeMyHand", elsewhere: "cannotSeeMyHand" },
  { inRoom: "stubbedMyToe", elsewhere: "whoseHandIsThis" },
  { inRoom: "isTheDarkExtra", elsewhere: "isTheDarkExtra" },
  { inRoom: "lickedMyFoot", elsewhere: "wasNotMyCoffee" },
  { inRoom: "wasOnLastPage", elsewhere: "whoIsBreathingOnMe" },
  { inRoom: "tryTheFuseBox", elsewhere: "tryTheFuseBox" },
] as const satisfies readonly Record<"inRoom" | "elsewhere", LineId>[]
/** All of it. */
export const SHOUTS: readonly LineId[] = [
  ...new Set(TURNS.flatMap(({ inRoom, elsewhere }) => [inRoom, elsewhere])),
]

type Around = Pick<GameState, "step" | "power" | "players" | "guests">

const isInRoom = (world: World, { room, place }: Guest) =>
  room !== null && roomAt(world, place) === room

/** Whether a guest is in the inn and awake, and doesn't shout already. */
export const canShout = (
  world: World,
  { step, players }: Pick<GameState, "step" | "players">,
  { id, plan, place, doing, says }: Guest,
  config: Config,
) =>
  plan !== "out" &&
  !isInStreet(world, place) &&
  !isAsleep({ doing }) &&
  !isUpset(doing) &&
  !isInTalk(players, id) &&
  // Who shouts about something else goes on about that.
  (!says ||
    isRemark(says.line) ||
    (!DIALOGUE[says.line].isShouted && isSaidBy(says, step, config)))

/** Whether a guest is up or lies awake in their room, and doesn't shout already. */
export const canShoutFromRoom = (
  world: World,
  state: Pick<GameState, "step" | "players">,
  guest: Guest,
  config: Config,
) =>
  guest.plan === "stay" &&
  isInRoom(world, guest) &&
  canShout(world, state, guest, config)

/**
 * The guests at the end of a step. While the power is out they shout now and then, in
 * turns, wherever in the inn they are, and nobody is less happy for it.
 */
export const stepShouts = (
  world: World,
  after: Around,
  config: Config,
): GameState["guests"] => {
  const { step, power } = after
  const guests = shared(
    after.guests,
    after.guests.map((guest) => withoutSaid(guest, SHOUTS, step, config)),
  )
  const since = cutSince(power)
  if (since === undefined) return guests
  const { firstShout, shoutEvery } = config.power
  const turn = (step - since - firstShout) / shoutEvery
  if (turn < 0 || !Number.isInteger(turn)) return guests
  const awake = guests.filter((guest) => canShout(world, after, guest, config))
  if (awake.length === 0) return guests
  const shouts = awake[turn % awake.length]
  const { inRoom, elsewhere } = TURNS[turn % TURNS.length]
  const line = isInRoom(world, shouts) ? inRoom : elsewhere
  // It would send players to where there is nothing to be done.
  if (line === "tryTheFuseBox" && isOutOfFuel(after)) return guests
  return replaced(guests, shouts, {
    ...shouts,
    says: { line, since: step },
  })
}
