import { isUpset } from "./beds"
import { goesTo, isAtHome, putInLobby } from "./bringing"
import { stepsIn } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { luggageIn } from "./litter"
import { pieceOf } from "./luggage"
import { isBusy, isLooking } from "./minding"
import { shared } from "./shared"
import { withoutSaid } from "./speech"
import type { GameState, Guest } from "./state"
import { isStayingOn } from "./stays"
import type { World } from "./world"

/*
 * What guests do with their luggage, and think of it. They put it down in the lobby as they
 * come in, and take it along as they leave, wherever it is by then. So none is ever left
 * behind. Once they have settled in they wait for it, and ask for it more and more rudely.
 */

/** What they say while they wait, one after another, and then the last again and again. */
export const ASKS_FOR_LUGGAGE = [
  ...(["wantsLuggage", "wantsLuggageStill", "wantsLuggageNow"] as const),
] as const satisfies readonly LineId[]
/** And once all of it is there, by how long that took. */
export const THANKS_FOR_LUGGAGE = {
  ...{ soon: "getsLuggageSoon", inTime: "getsLuggage" },
  late: "getsLuggageLate",
} as const satisfies Record<NonNullable<Guest["luggageCame"]>, LineId>
const ALL_SAID: readonly LineId[] = [
  ...ASKS_FOR_LUGGAGE,
  ...Object.values(THANKS_FOR_LUGGAGE),
]

/** Whether a guest stands where luggage is put down as one comes in. */
const isByLuggage = (world: World, { plan, place }: Guest) =>
  plan === "comeIn" &&
  place.x === world.luggage?.beside.x &&
  place.y === world.luggage.beside.y

/** The luggage once guests have walked: put down, in the hands of who leaves, or gone. */
const moved = (
  world: World,
  { luggage, guests }: Pick<GameState, "luggage" | "guests">,
  config: Config,
): GameState["luggage"] =>
  Object.entries(luggage).reduce((all, [id, at]) => {
    const owner = pieceOf(id)?.owner
    const guest = guests.find((each) => each.id === owner)
    if (!guest) {
      const { [id]: _, ...others } = all
      void _
      return others
    }
    const isHeld = at.kind === "carried" && at.by === guest.id
    if (guest.plan === "leave" && !isHeld)
      return { ...all, [id]: { kind: "carried", by: guest.id } }
    return isHeld && isByLuggage(world, guest)
      ? putInLobby(world, all, id, config)
      : all
  }, luggage)

/** Whether all luggage of a guest is in their room. */
const isAllThere = (
  world: World,
  state: Pick<GameState, "luggage" | "guests">,
  own: readonly string[],
  config: Config,
): boolean => {
  const home = goesTo(state, own[0])
  if (home === null) return false
  const there = Object.keys(world.rooms)
    .filter((room) => isAtHome(world, room, home))
    .flatMap((room) => luggageIn(world, state, room, config))
  return own.every((id) => there.some((piece) => piece.id === id))
}

/** A guest after a step of waiting for all of their luggage, if they do. */
const waitFor = (
  world: World,
  state: GameState,
  before: Guest,
  own: readonly string[],
  config: Config,
): Guest => {
  const { step } = state
  const { soonWithin, asksEvery, lateAfter } = config.luggage
  const guest = withoutSaid(before, ALL_SAID, step, config)
  const { awaitsLuggage: since, luggageCame, ...others } = guest
  if (since === undefined) {
    const isToWait =
      own.length > 0 && luggageCame === undefined && isStayingOn(guest)
    return isToWait ? { ...guest, awaitsLuggage: step } : guest
  }
  // Too late to bring it now, as they check out
  if (!isStayingOn(guest)) return { ...others, luggageCame: "late" }
  const canSpeak = isLooking(world, state, guest) && !isUpset(guest.doing)
  const waited = step - since
  if (isAllThere(world, state, own, config)) {
    const came =
      luggageCame ??
      (waited < stepsIn(soonWithin, config) ? "soon" : ("inTime" as const))
    const says = { line: THANKS_FOR_LUGGAGE[came], since: step }
    return { ...others, luggageCame: came, ...(canSpeak && { says }) }
  }
  const isLate = waited >= stepsIn(lateAfter, config)
  const waiting: Guest =
    isLate && !luggageCame ? { ...guest, luggageCame: "late" } : guest
  const past = waited - stepsIn(soonWithin, config)
  const every = stepsIn(asksEvery, config)
  const isDue = past >= 0 && past % every === 0
  if (!isDue || !canSpeak || isBusy(state, guest, config)) return waiting
  const last = ASKS_FOR_LUGGAGE.length - 1
  const line = ASKS_FOR_LUGGAGE[Math.min(past / every, last)]
  return { ...waiting, says: { line, since: step } }
}

/** The luggage after guests have walked, and those as they wait for it. */
export const stepLuggage = (
  world: World,
  state: GameState,
  config: Config,
): Pick<GameState, "luggage" | "guests"> => {
  const luggage = moved(world, state, config)
  const ids = Object.keys(luggage)
  const now = { ...state, luggage }
  const guests = state.guests.map((guest) => {
    const own = ids.filter((id) => pieceOf(id)?.owner === guest.id)
    return waitFor(world, now, guest, own, config)
  })
  return { luggage, guests: shared(state.guests, guests) }
}
