import { isAsleep, isRising, isUpset } from "./beds"
import { hasBeesAtHome } from "./bees"
import { timeAfter } from "./clock"
import { withoutCup } from "./coffee"
import type { Config } from "./config"
import { getUp, headOut } from "./days"
import { isBusy, isLooking } from "./minding"
import { isFree, seatsFor, type Around } from "./routine"
import { seatWith } from "./seats"
import { replaced, shared } from "./shared"
import { withoutSaid } from "./speech"
import type { GameState, Guest } from "./state"
import { goOutside } from "./stormIn"
import { distance, roomAt, type World } from "./world"

/*
 * What guests do about bees: see bees.ts. Who is up in a room that they are in runs down to a
 * seat in the lobby, until they are out of it: see sitting.ts. Who sits in the lobby goes up
 * instead. Whoever they come too near to is stung, mildly, and minds that once a stay.
 */

type Scared = Around & Pick<GameState, "bees">

/** One who is up in their room, on their way out of it as soon as they are on their feet. */
const runDown = (
  world: World,
  around: Scared,
  guest: Guest,
  config: Config,
): Guest => {
  const now = timeAfter(around, config)
  if (isAsleep(guest) || isUpset(guest.doing)) return guest
  // Who gets up for their desk goes from there.
  if (isRising(guest.doing) && guest.doing.then !== "toBed") return guest
  if (!isFree(around, guest, now, config)) return guest
  if (guest.hungover && !guest.craving) return guest
  const seat = guest.seat ?? seatsFor(world, around, guest, now, config)[0]?.id
  if (seat === undefined) return guest
  const says = { line: "beesInMyRoom", since: around.step + 1 } as const
  return {
    ...{ ...headOut(guest, "goSit"), seat },
    says: guest.says?.line === "beesInMyRoom" ? guest.says : says,
  }
}

/** The guests before they walk in a step, some of them running from bees. */
export const stepBeeScare = (
  world: World,
  state: Scared,
  config: Config,
): Pick<GameState, "guests"> => {
  const { bees } = state
  if (!bees) return state
  const isInLobby = roomAt(world, bees.place) === roomAt(world, world.desk)
  const flee = (around: Scared, guest: Guest): Guest => {
    const isAtHome = hasBeesAtHome(world, around, guest)
    if (guest.plan === "stay" && isAtHome)
      return runDown(world, around, guest, config)
    if (guest.plan !== "sit" || !isInLobby) return guest
    // Not everybody there has a room to run to.
    if (guest.shelters)
      return {
        ...goOutside(guest),
        place: seatWith(world, guest.seat)?.beside ?? guest.place,
      }
    if (guest.room === null) return guest
    const { busyUntil: _, ...up } = guest
    void _
    return withoutCup({ ...up, plan: "goUp", doing: getUp("seat", "toBed") })
  }
  // One at a time, so that no two take the same seat
  const { guests } = state.guests.reduce<Scared>(
    (around, guest) => ({
      ...around,
      guests: replaced(around.guests, guest, flee(around, guest)),
    }),
    state,
  )
  return { guests: shared(state.guests, guests) }
}

/** The guests at the end of a step, some of them stung in it. */
export const stepStings = (
  world: World,
  state: GameState,
  config: Config,
): GameState["guests"] => {
  const { bees, step, guests } = state
  const within = config.bees.stingTiles * config.unitsPerTile
  const isNear = ({ place }: Guest) =>
    bees !== undefined &&
    roomAt(world, place) === roomAt(world, bees.place) &&
    distance(place, bees.place) <= within
  return shared(
    guests,
    guests.map((before): Guest => {
      const guest = withoutSaid(
        ...([before, ["beesInMyRoom", "beesStungMe"], step, config] as const),
      )
      if (guest.stung || !isNear(guest) || !isLooking(world, state, guest))
        return guest
      const isElse =
        guest.says?.line !== "beesInMyRoom" && isBusy(state, guest, config)
      const says = { line: "beesStungMe", since: step } as const
      return { ...guest, stung: true, ...(!isElse && { says }) }
    }),
  )
}
