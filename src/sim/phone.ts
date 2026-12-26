import {
  MINUTES_PER_DAY,
  minutesIntoDay,
  dayOf,
  stepsIn,
  timeOf,
  todayOf,
} from "./clock"
import { askingDown, phonesForLuggage } from "./awaiting"
import { ASKS_TO_BOOK, CALLER } from "./booked"
import { chillyFor, isCozy, isTurnOf } from "./cold"
import { isWebOverBed } from "./cobwebs"
import { isExtraCall } from "./company"
import type { Config } from "./config"
import { DIALOGUE, type LineId } from "./dialogue"
import { isToiletBlocked, toiletOf } from "./jobs"
import { plungingIn } from "./erupting"
import { isBothered } from "./mice"
import { isCrowded, isQuiet } from "./pace"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import { isInReach } from "./reach"
import { shared, withChanged } from "./shared"
import { firstLineOf, isOutsider } from "./outsiders"
import type { Call, GameState, Guest, Phone, Player, Want } from "./state"
import { isStayingOn } from "./stays"
import { isAsked, withoutTalk } from "./talking"
import { hasUpgrade } from "./upgrades"
import { isStuck } from "./walking"
import { middleOf, roomAt, type Place, type World } from "./world"
import { heardFar } from "./hearing"
import { binHoldsOf } from "./litter"

/*
 * The phone at the front desk. By day, but for the first, a guest rings it now and then
 * from their room, to ask for something. Whoever takes the call hears them out there, and from
 * then on the state keeps what the guest wants. If nobody does, they try again
 * later, a few times. There is one line: nobody calls while it rings, or while
 * somebody is on it.
 */

/** What guests call about, and what they say then. */
const ASKS = {
  ...{ towel: "asksForTowel", toilet: "saysToiletBlocked" },
  ...{ coffee: "asksForCoffee", bin: "saysBinIsFull" },
  ...{ cobweb: "saysCobweb", sheets: "asksForSheets" },
} as const satisfies Record<Want, LineId>
/** And of a coffee, once the room next door has had one: see envy.ts. */
const ENVIES = "enviesCoffee" satisfies LineId
/** And of their luggage, to be brought down on their last day: see awaiting.ts. */
const ASKS_DOWN = "phonesLuggageDown" satisfies LineId
/** What they say in place of the first when they freeze, in turns: see cold.ts. */
export const COLD_ASKS = [
  ...(["wearsFourTowels", "seesTheirBreath", "wearsTheCurtains"] as const),
] as const satisfies readonly LineId[]
const WANTS = Object.keys(ASKS) as readonly Want[]
/** And who wants it as somebody else has got one: see ostranders.ts. */
const ASKS_TOO: Partial<Record<Want, LineId>> = {
  ...{ towel: "asksForHisTowel", coffee: "asksForHisCoffee" },
  sheets: "asksForHisSheets",
}

/** What somebody asks for who says this on the phone, if anything. */
const askedForIn = (line: LineId): Want | undefined =>
  COLD_ASKS.some((each) => each === line)
    ? "towel"
    : line === ENVIES
      ? "coffee"
      : WANTS.find((what) => ASKS[what] === line || ASKS_TOO[what] === line)

/** What a guest who calls says first. */
const asksOnPhone = (
  { envies }: Call,
  what: Want,
  caller: Guest | undefined,
  { since }: NonNullable<Phone["rings"]>,
  isChilly: boolean,
): LineId => {
  if (envies !== undefined) {
    if (caller?.named === "carla") return ASKS_TOO[what] ?? ASKS[what]
    return what === "coffee" ? ENVIES : ASKS[what]
  }
  if (isChilly && what === "towel") return COLD_ASKS[since % COLD_ASKS.length]
  return ASKS[what]
}

/** What a tap at the phone does while it rings. */
export type PhoneTap = Readonly<{ kind: "answerPhone" }>

/** The tap that takes the call, for someone in reach of the phone as it rings. */
export const phoneTapOf = (
  world: World,
  { phone }: Pick<GameState, "phone">,
  place: Place,
  config: Config,
): PhoneTap | null =>
  phone.rings &&
  world.phone &&
  roomAt(world, middleOf(world.phone)) === roomAt(world, place) &&
  isInReach(place, world.phone, config)
    ? { kind: "answerPhone" }
    : null

/** Whether a player is on the phone. */
export const isOnPhone = ({ talk }: Pick<Player, "talk">): boolean =>
  talk !== undefined && DIALOGUE[talk.line].isByPhone === true

/**
 * The state after a player has taken the call, with its first line said from
 * `since`. It changes nothing if someone settled before them has.
 */
export const takeCall = <
  T extends Pick<
    GameState,
    "players" | "guests" | "phone" | "bookings" | "otherLobby"
  >,
>(
  state: T,
  playerId: string,
  since: number,
  /** Whether they freeze as they call. */
  isChilly = false,
): T => {
  const { rings, ...phone } = state.phone
  const call = phone.calls.find(({ by }) => by === rings?.by)
  const who = rings?.by === CALLER ? state.bookings.call?.who : undefined
  const caller = state.guests.find(({ id }) => id === rings?.by)
  const asked =
    rings && call?.what && asksOnPhone(call, call.what, caller, rings, isChilly)
  const booking = who && ASKS_TO_BOOK[who]
  const line: LineId | undefined =
    rings && isOutsider(rings.by)
      ? firstLineOf(rings.by, state)
      : (booking ?? asked ?? (caller && !call ? ASKS_DOWN : undefined))
  if (!rings || !line) return state
  const talk = { guest: rings.by, line, since }
  return {
    ...state,
    phone,
    players: withChanged(state.players, playerId, (player) => ({
      ...player,
      talk,
    })),
  }
}

/**
 * Whether a guest can be on the phone: in their room, awake, and not in trouble.
 * They may get up or walk to their desk with it.
 */
export const canBeOnPhone = ({ plan, doing }: Guest): boolean =>
  plan === "stay" &&
  doing !== undefined &&
  doing !== "sleeping" &&
  !isBothered(doing)

/**
 * Where a guest stands who takes a call: in front of the desk, across from the phone. It is
 * null without one.
 */
export const besidePhone = (
  { rooms, phone, counter }: World,
  config: Config,
): Place | null => {
  if (!phone || !counter) return null
  const y = counter.front.y + config.playerHalfSize + 1
  const place = { x: middleOf(phone).x, y }
  return isStuck(place, rooms[counter.room], config) ? null : place
}

/** Whether a guest stays in for now, and hasn't only just called. */
const isFreeToCall = (
  { calledAt, outing, shift, checkOutAt }: Guest,
  now: number,
  config: Config,
  apart = config.phone.apart,
) =>
  (calledAt === undefined || now - calledAt >= apart) &&
  [outing?.at, shift?.from, checkOutAt].every(
    (goes) => goes === undefined || goes - now > config.phone.freeFor,
  )

/**
 * Whether a guest could ring the desk now: nothing else is on their mind. Who envies
 * somebody a coffee doesn't care what else they are about to do.
 */
export const canCall = (
  guest: Guest,
  { envies }: Call,
  now: number,
  config: Config,
  /** How long it is at least after their last call. */
  apart?: number,
) =>
  // He answers it: see porter.ts.
  guest.named !== "edgar" &&
  guest.plan === "stay" &&
  (guest.doing === "reading" || guest.doing === "working") &&
  !guest.wants &&
  (envies !== undefined || isFreeToCall(guest, now, config, apart))

/** What a guest may ask for now: only what players have a way to do. */
export const mayWantOf = (
  world: World,
  state: Pick<
    GameState,
    | ("guests" | "towels" | "laundry" | "bins" | "webs")
    | ("step" | "playFrom" | "troubles" | "geyser")
  >,
  { room, craving }: Guest,
  config: Config,
): readonly Want[] => {
  const { guests, bins, laundry } = state
  const { clogged = {}, soundUntil = 0 } = state.troubles
  const isBlocked =
    isToiletBlocked(guests, room) ||
    (room !== null &&
      (Object.hasOwn(clogged, room) ||
        plungingIn(state, room, config) !== undefined))
  /** A real plumber has been there: see plumber.ts. */
  const isSound = todayOf(state, config) < soundUntil
  // Nobody asks for a towel that players have no way to bring.
  const towels = Object.values(state.towels)
    .filter(({ is }) => is === "clean")
    .reduce((sum, { count }) => sum + count, laundry.towels)
  const wanted = (what: Want) =>
    guests.filter(({ wants }) => wants?.what === what).length
  const hasToilet = room !== null && toiletOf(world, room) !== undefined
  return WANTS.filter(
    (what) =>
      (what !== "towel" || towels > wanted(what)) &&
      (what !== "sheets" || laundry.sheets > wanted(what)) &&
      (what !== "toilet" || (hasToilet && !isBlocked && !isSound)) &&
      (what !== "cobweb" ||
        (room !== null && isWebOverBed(world, state, room))) &&
      (what !== "bin" || (room !== null && Object.hasOwn(bins, room))) &&
      // Some never drink any.
      (what !== "coffee" ||
        (craving !== undefined && world.coffee !== undefined)),
  )
}

/**
 * The phone at the end of a step, with those on it. `before` is how it was as the
 * step began. When calls come is drawn once a day, who calls as it first rings,
 * and when they do again as nobody takes it.
 *
 * A call that is taken counts as one that nobody took, until they have said what
 * they want. So one that is cut off before that comes again, whatever cut it off.
 */
export const stepPhone = (
  world: World,
  before: Phone,
  after: GameState,
  config: Config,
): Pick<GameState, "phone" | "players" | "guests" | "bins"> => {
  const { step } = after
  let { guests, players, bins } = after
  let { random, day, calls, rings, last } = after.phone
  if (!world.phone) return after
  const { fromDay, callsPerDay, comes, until } = config.phone
  const { ringMinutes, tries, again } = config.phone
  const now = timeOf(after, config)
  const today = dayOf(now, config)
  const minuteOfDay = minutesIntoDay(now, config)

  const chilly = chillyFor(after, config)
  const isChilly = chilly !== undefined
  const { cold } = config.troubles

  const draw = (range: typeof comes) => {
    const drawn = numberIn(range, random)
    random = drawn.random
    return drawn.value
  }
  const guestWith = (id: string) => guests.find((guest) => guest.id === id)
  const quiet = isQuiet(after, now, config)
  /** How long after their last call somebody may ring again. */
  const apart = isChilly
    ? cold.apart
    : quiet
      ? config.pace.apart
      : config.phone.apart
  /** What a guest may call about: never what the last one wanted, but for who envies them. */
  const mayWant = (
    guest: Guest,
    { envies, what: envied }: Call,
  ): readonly Want[] => {
    // Then also one who else never drinks any.
    if (envies !== undefined && envied === "coffee") return ["coffee"]
    return mayWantOf(world, { ...after, guests, bins }, guest, config).filter(
      (what) =>
        isChilly ? what === "towel" : envies !== undefined || what !== last,
    )
  }
  const change = (id: string, changed: Partial<Guest>) => {
    guests = withChanged(guests, id, (guest) => ({ ...guest, ...changed }))
  }
  /** Whether a toilet that was about to block doesn't, for better pipes. */
  const isSpared = () => {
    if (!hasUpgrade(after, "betterPipes")) return false
    const drawn = randomBelow(random, 100)
    random = drawn.random
    return drawn.value < config.innShop.betterPipes.percentFewer
  }
  /** Nobody has heard out who called: they try again, or give up for now. */
  const miss = (by: string) => {
    calls = calls.flatMap((call): Call[] => {
      if (call.by !== by) return [call]
      const missed = (call.missed ?? 0) + 1
      if (missed < tries)
        return [{ ...call, at: Math.floor(now) + draw(again), missed }]
      change(by, {
        calledAt: Math.floor(now),
        ...(call.envies !== undefined && { leftOut: true }),
      })
      return []
    })
  }

  if (today >= fromDay && day < today && minuteOfDay >= comes.from) {
    day = today
    rings = undefined
    // Each in a part of the day of its own, so that none of it goes without
    const count = draw(callsPerDay)
    const lasts = Math.floor((comes.to - comes.from) / count)
    calls = Array.from({ length: count }, (_, i) => ({
      at:
        today * MINUTES_PER_DAY +
        comes.from +
        i * lasts +
        draw({ from: 0, to: lasts }),
    }))
  }

  if (before.rings && !rings) miss(before.rings.by)
  // Those are up to outsideCall.ts, as is who talks to them.
  if (rings && !isOutsider(rings.by)) {
    const caller = guestWith(rings.by)
    const isOver = step >= rings.since + stepsIn(ringMinutes, config)
    // Who phones from outside can do so for as long as it rings.
    const canRing =
      rings.by === CALLER ||
      (caller !== undefined &&
        canBeOnPhone(caller) &&
        (calls.some(({ by }) => by === caller.id) ||
          phonesForLuggage(world, after, caller, config, true)))
    if (isOver || !canRing) {
      miss(rings.by)
      rings = undefined
    }
  }

  players = players.map((player) => {
    const { talk } = player
    if (!talk || !isOnPhone(player) || isOutsider(talk.guest)) return player
    // With no answer they hang up.
    const waits = stepsIn(config.phone.answerWithin, config)
    const isLeft =
      DIALOGUE[talk.line].choices.length > 0 &&
      isAsked(talk, step - waits, config)
    if (talk.guest === CALLER) return isLeft ? withoutTalk(player) : player
    const caller = guestWith(talk.guest)
    if (!caller || !canBeOnPhone(caller)) return withoutTalk(player)
    const what = askedForIn(talk.line)
    const isNewlyAsked =
      what !== undefined &&
      isAsked(talk, step, config) &&
      !isAsked(talk, step - 1, config)
    if (isNewlyAsked) {
      change(caller.id, {
        wants: { what, since: step },
        calledAt: Math.floor(now),
      })
      if (what === "bin" && caller.room !== null)
        bins = { ...bins, [caller.room]: binHoldsOf(after, config) }
      last = what
      calls = calls.filter(({ by }) => by !== caller.id)
    }
    if (talk.line === ASKS_DOWN && isAsked(talk, step, config))
      guests = guests.map((guest) =>
        guest === caller && guest.asksDown === undefined
          ? askingDown(guest, step)
          : guest,
      )
    // What they want has been said all the same.
    return isLeft ? withoutTalk(player) : player
  })

  calls = calls.filter(({ by }) => {
    if (rings && by === rings.by) return true
    const caller = by === undefined ? undefined : guestWith(by)
    const isGone = by !== undefined && !(caller && isStayingOn(caller))
    return day === today && minuteOfDay < until && !isGone
  })

  if (day === today && today >= fromDay && isExtraCall(after, config)) {
    // They call in the order of their times.
    calls = [
      ...calls.filter(({ at }) => at <= now),
      { at: Math.floor(now) },
      ...calls.filter(({ at }) => at > now),
    ]
  }

  // One more who freezes, but not while another waits to get through
  if (
    chilly !== undefined &&
    isTurnOf(chilly, cold.callEvery, config) &&
    minuteOfDay < until &&
    !calls.some(({ at }) => at <= now)
  )
    calls = [{ at: Math.floor(now) }, ...calls]

  // Whoever stands at the desk without a room comes first, but not for hours.
  const isFree =
    !rings &&
    // By a good fire they lack nothing.
    !isCozy(after, config) &&
    !players.some(isOnPhone) &&
    !guests.some(({ onCall }) => onCall) &&
    (quiet || !guests.some(({ plan }) => plan === "wait"))
  // Those of a cold evening are to be many: see pace.ts.
  const crowded = !isChilly && isCrowded(after, now, config)
  for (const call of isFree ? calls : []) {
    if (call.at > now && !quiet) break
    if (crowded && call.envies === undefined) continue
    const others = calls.flatMap(({ by }) => (by === call.by ? [] : (by ?? [])))
    const able = guests.filter(
      (guest) =>
        canCall(guest, call, now, config, apart) &&
        mayWant(guest, call).length > 0 &&
        (call.by === undefined || call.by === guest.id) &&
        !others.includes(guest.id),
    )
    if (able.length === 0) continue
    let [caller] = able
    if (call.by === undefined) {
      const drawn = randomBelow(random, able.length)
      random = drawn.random
      caller = able[drawn.value]
    }
    const { id: by } = caller
    // Who tries again wants the same, unless somebody else has asked for it since.
    const wanted = mayWant(caller, call)
    let { what } = call
    if (what === undefined || !wanted.includes(what)) {
      const drawn = randomBelow(random, wanted.length)
      random = drawn.random
      what = wanted[drawn.value]
      if (what === "toilet" && isSpared()) {
        calls = calls.filter((each) => each !== call)
        continue
      }
    }
    // Something else they want for themselves.
    const { envies: _, ...own } = call
    void _
    const at = Math.min(call.at, Math.floor(now))
    const known = { ...(what === call.what ? call : own), at, by, what }
    calls = calls.map((each) => (each === call ? known : each))
    rings = { by, since: step }
    break
  }

  const isLineFree =
    !rings && !players.some(isOnPhone) && !guests.some(({ onCall }) => onCall)
  const withLuggage = isLineFree
    ? guests.find((guest) => phonesForLuggage(world, after, guest, config))
    : undefined
  if (withLuggage) {
    const { id: by } = withLuggage
    // It is all that they call about from then on.
    calls = calls.filter((call) => call.by !== by)
    rings = { by, since: step }
  }

  const { news } = after.phone
  const phone = {
    ...{ random, day, calls: shared(after.phone.calls, calls) },
    ...(news && { news }),
    ...(last && { last }),
  }
  return {
    ...{ guests, bins },
    players: shared(after.players, players),
    phone: shared(after.phone, rings ? { ...phone, rings } : phone),
  }
}

/**
 * How much someone hears of the phone as it rings, from 1, all, to 0, nothing:
 * less the further away it is, and less through each shut door on the way there.
 */
export const ringHeardAt = (
  world: World,
  doors: GameState["doors"],
  listener: Place,
  { phone, unitsPerTile }: Config,
): number => {
  if (!world.phone) return 0
  const at = middleOf(world.phone)
  return heardFar(world, doors, listener, at, phone.heard, unitsPerTile)
}
