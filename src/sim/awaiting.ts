import { isUpset } from "./beds"
import { goesTo, isAtHome, putInLobby } from "./bringing"
import { stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { luggageIn } from "./litter"
import { pieceOf } from "./luggage"
import { isBusy, isLooking } from "./minding"
import { replaced, shared } from "./shared"
import { withoutSaid } from "./speech"
import type { GameState, Guest } from "./state"
import { isInTalk } from "./standing"
import { isStayingOn } from "./stays"
import type { World } from "./world"

/*
 * What guests do with their luggage, and think of it. They put it down in the lobby as they
 * come in, and take it along as they leave, wherever it is by then. So none is ever left
 * behind. Once they have settled in they wait for it, and ask for it more and more rudely.
 * On their last day they phone the desk for it to be brought down, or call out if nobody
 * answers, and in the end do that themselves.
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
/** What they say on their last day, for it to be brought down, and then again and again. */
export const ASKS_DOWN = [
  ...(["asksLuggageDown", "asksLuggageDownAgain"] as const),
] as const satisfies readonly LineId[]
export const THANKS_FOR_DOWN = "getsLuggageDown" as const satisfies LineId
const ALL_SAID: readonly LineId[] = [
  ...[...ASKS_DOWN, THANKS_FOR_DOWN],
  ...ASKS_FOR_LUGGAGE,
  ...Object.values(THANKS_FOR_LUGGAGE),
]

/** Whether a guest stands where luggage is put down as one comes in. */
const isByLuggage = (world: World, { plan, place }: Guest) =>
  plan === "comeIn" &&
  place.x === world.luggage?.beside.x &&
  place.y === world.luggage.beside.y

/** Whether a piece of luggage stands in the room of its guest, or in the bathroom of it. */
const isUpstairs = (
  world: World,
  state: Pick<GameState, "luggage" | "guests">,
  { room }: Guest,
  id: string,
  config: Config,
): boolean =>
  room !== null &&
  Object.keys(world.rooms)
    .filter((each) => isAtHome(world, each, room))
    .flatMap((each) => luggageIn(world, state, each, config))
    .some((piece) => piece.id === id)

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
    // As they go down they take what is still up in their room.
    const isTaken =
      guest.plan === "leave" ||
      ((guest.plan === "bringKey" || guest.plan === "checkOut") &&
        isUpstairs(world, { luggage, guests }, guest, id, config))
    if (isTaken && !isHeld)
      return { ...all, [id]: { kind: "carried", by: guest.id } }
    return isHeld && isByLuggage(world, guest)
      ? putInLobby(world, all, id, config)
      : all
  }, luggage)

/** Whether all luggage of a guest is where it goes. */
const isAllThere = (
  world: World,
  state: Pick<GameState, "luggage" | "guests">,
  own: readonly string[],
  config: Config,
): boolean => {
  const home = goesTo(world, state, own[0])
  if (home === null) return false
  const there = Object.keys(world.rooms)
    .filter((room) => isAtHome(world, room, home))
    .flatMap((room) => luggageIn(world, state, room, config))
  return own.every((id) => there.some((piece) => piece.id === id))
}

/** The guest without what is known of their wait for it. */
const withoutWait = (guest: Guest): Guest => {
  const { awaitsLuggage: _, luggageCame: __, ...others } = guest
  void [_, __]
  return others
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
  const { awaitsLuggage: since, luggageCame } = guest
  if (since === undefined) {
    // Who waits for a room has it by them in the lobby: see earlyGuest.ts.
    const isToWait =
      own.length > 0 &&
      guest.room !== null &&
      luggageCame === undefined &&
      isStayingOn(guest)
    return isToWait ? { ...guest, awaitsLuggage: step } : guest
  }
  // Too late to bring it now, as they check out
  if (!isStayingOn(guest)) return { ...withoutWait(guest), luggageCame: "late" }
  const canSpeak = isLooking(world, state, guest) && !isUpset(guest.doing)
  const waited = step - since
  if (isAllThere(world, state, own, config)) {
    const came =
      luggageCame ??
      (waited < stepsIn(soonWithin, config) ? "soon" : ("inTime" as const))
    const says = { line: THANKS_FOR_LUGGAGE[came], since: step }
    return {
      ...{ ...withoutWait(guest), luggageCame: came },
      ...(canSpeak && { says }),
    }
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

const piecesOf = (luggage: GameState["luggage"], { id: owner }: Guest) =>
  Object.keys(luggage).filter((id) => pieceOf(id)?.owner === owner)

/** From then on they wait for it down there, and no more for it to come up. */
export const askingDown = (guest: Guest, step: number): Guest => {
  const { awaitsLuggage, ...asking } = { ...guest, asksDown: step }
  const isLate = awaitsLuggage !== undefined
  return { ...asking, ...(isLate && { luggageCame: "late" as const }) }
}

/** Whether a guest has yet to ask for luggage to be brought down that isn't there. */
const isToAskDown = (
  world: World,
  state: GameState,
  guest: Guest,
  own: readonly string[],
  config: Config,
): boolean => {
  const { asksDown, checkOutAt, plan, luggageDown } = guest
  if (plan !== "stay" || checkOutAt === undefined || own.length === 0)
    return false
  if (asksDown !== undefined || luggageDown) return false
  const guests = state.guests.map((each) =>
    each.id === guest.id ? askingDown(guest, state.step) : each,
  )
  return !isAllThere(world, { ...state, guests }, own, config)
}

/**
 * Whether a guest means to phone the desk for their luggage to be brought down. They try that
 * for as long as the phone rings, before they would call out for it. `isOnIt` is for who
 * rings already.
 */
export const phonesForLuggage = (
  world: World,
  state: GameState,
  guest: Guest,
  config: Config,
  isOnIt = false,
): boolean => {
  const { checkOutAt, doing, named } = guest
  // One answers it himself: see porter.ts.
  if (checkOutAt === undefined || named === "edgar") return false
  if (doing !== "reading" && doing !== "working" && !isOnIt) return false
  const callsOut = checkOutAt - config.luggage.asksBefore
  const now = timeOf(state, config)
  if (now < callsOut - config.phone.ringMinutes) return false
  if (now >= callsOut && !isOnIt) return false
  const own = piecesOf(state.luggage, guest)
  return isToAskDown(world, state, guest, own, config)
}

/**
 * A guest after a step of their last day, on which they ask for their luggage to be brought
 * down to the lobby, if any isn't there and nobody has heard them on the phone. They wait
 * for that a little: see checkingOut.ts.
 */
const askDown = (
  world: World,
  before: GameState,
  state: GameState,
  guest: Guest,
  own: readonly string[],
  config: Config,
): Guest => {
  const { step } = state
  const { asksBefore, asksEvery } = config.luggage
  const { asksDown: since, checkOutAt, plan, luggageDown } = guest
  if (checkOutAt === undefined || own.length === 0 || luggageDown) return guest
  const canSpeak = isLooking(world, state, guest) && !isUpset(guest.doing)
  if (since === undefined) {
    const isTime = timeOf(state, config) >= checkOutAt - asksBefore
    const isOnPhone =
      state.phone.rings?.by === guest.id || isInTalk(state.players, guest.id)
    if (!isTime || isOnPhone) return guest
    if (!isToAskDown(world, state, guest, own, config)) return guest
    return {
      ...askingDown(guest, step),
      ...(canSpeak && { says: { line: ASKS_DOWN[0], since: step } }),
    }
  }
  if (plan !== "stay") {
    const carries = own.some((id) =>
      isUpstairs(world, before, guest, id, config),
    )
    if (carries) return { ...guest, luggageDown: "carried" }
  }
  if (isAllThere(world, state, own, config))
    return {
      ...{ ...guest, luggageDown: "brought" },
      ...(canSpeak && { says: { line: THANKS_FOR_DOWN, since: step } }),
    }
  const isDue = (step - since) % stepsIn(asksEvery, config) === 0
  if (plan !== "stay" || step === since || !isDue) return guest
  if (!canSpeak || isBusy(state, guest, config)) return guest
  return { ...guest, says: { line: ASKS_DOWN[1], since: step } }
}

/** The luggage after guests have walked, and those as they wait for it. */
export const stepLuggage = (
  world: World,
  state: GameState,
  config: Config,
): Pick<GameState, "luggage" | "guests"> => {
  const luggage = moved(world, state, config)
  // Most of the time nothing is up with it, and nothing is copied then.
  const now = luggage === state.luggage ? state : { ...state, luggage }
  const guests = state.guests.map((guest) => {
    const own = piecesOf(luggage, guest)
    const waited = waitFor(world, now, guest, own, config)
    const then =
      waited === guest
        ? now
        : { ...now, guests: replaced(now.guests, guest, waited) }
    return askDown(world, state, then, waited, own, config)
  })
  return { luggage, guests: shared(state.guests, guests) }
}
