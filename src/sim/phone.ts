import {
  MINUTES_PER_DAY,
  minutesIntoDay,
  dayOf,
  stepsIn,
  timeOf,
} from "./clock"
import { ASKS_TO_BOOK, CALLER } from "./booked"
import { isWebOverBed } from "./cobwebs"
import type { Config } from "./config"
import { DIALOGUE, type LineId } from "./dialogue"
import { isToiletBlocked, toiletOf } from "./jobs"
import { plungingIn } from "./erupting"
import { isBothered } from "./mice"
import { numberIn, randomBelow } from "./random"
import { isInReach } from "./reach"
import { shared, withChanged } from "./shared"
import { OWNER } from "./shoe"
import type { Call, GameState, Guest, Phone, Player, Want } from "./state"
import { isStayingOn } from "./stays"
import { isAsked, withoutTalk } from "./talking"
import { hasUpgrade } from "./upgrades"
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
const WANTS = Object.keys(ASKS) as readonly Want[]

/** What somebody asks for who says this on the phone, if anything. */
const askedForIn = (line: LineId): Want | undefined =>
  WANTS.find((what) => ASKS[what] === line)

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
  T extends Pick<GameState, "players" | "phone" | "bookings">,
>(
  state: T,
  playerId: string,
  since: number,
): T => {
  const { rings, ...phone } = state.phone
  const what = phone.calls.find(({ by }) => by === rings?.by)?.what
  const who = rings?.by === CALLER ? state.bookings.call?.who : undefined
  const asks = who ? ASKS_TO_BOOK[who] : what && ASKS[what]
  const line: LineId | undefined = rings?.by === OWNER ? "leftShoe" : asks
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

/** Whether a guest could ring the desk now: nothing else is on their mind. */
const canCall = (
  { plan, doing, wants, calledAt, outing, shift, checkOutAt }: Guest,
  now: number,
  config: Config,
) =>
  plan === "stay" &&
  (doing === "reading" || doing === "working") &&
  !wants &&
  (calledAt === undefined || now - calledAt >= config.phone.apart) &&
  [outing?.at, shift?.from, checkOutAt].every(
    (goes) => goes === undefined || goes - now > config.phone.freeFor,
  )

type Around = Pick<
  GameState,
  | ("step" | "playFrom" | "phone" | "players" | "guests")
  | ("towels" | "laundry" | "innOwns" | "bins" | "webs" | "geyser")
>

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
  after: Around,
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

  const draw = (range: typeof comes) => {
    const drawn = numberIn(range, random)
    random = drawn.random
    return drawn.value
  }
  const guestWith = (id: string) => guests.find((guest) => guest.id === id)
  /** What a guest may call about: never what the last one wanted. */
  const mayWant = ({ room, craving }: Guest) => {
    const isBlocked =
      isToiletBlocked(guests, room) ||
      (room !== null && plungingIn(after, room, config) !== undefined)
    // Nobody asks for a towel that players have no way to bring.
    const towels = Object.values(after.towels)
      .filter(({ is }) => is === "clean")
      .reduce((sum, { count }) => sum + count, after.laundry.towels)
    const wanted = (what: Want) =>
      guests.filter(({ wants }) => wants?.what === what).length
    const hasToilet = room !== null && toiletOf(world, room) !== undefined
    return WANTS.filter(
      (what) =>
        what !== last &&
        (what !== "towel" || towels > wanted(what)) &&
        (what !== "sheets" || after.laundry.sheets > wanted(what)) &&
        (what !== "toilet" || (hasToilet && !isBlocked)) &&
        (what !== "cobweb" ||
          (room !== null && isWebOverBed(world, after, room))) &&
        (what !== "bin" || (room !== null && Object.hasOwn(bins, room))) &&
        // Some never drink any.
        (what !== "coffee" ||
          (craving !== undefined && world.coffee !== undefined)),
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
      change(by, { calledAt: Math.floor(now) })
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
  // That one is up to stepShoe.ts, as is who talks to them.
  if (rings && rings.by !== OWNER) {
    const caller = guestWith(rings.by)
    const isOver = step >= rings.since + stepsIn(ringMinutes, config)
    // Who phones from outside can do so for as long as it rings.
    const canRing =
      rings.by === CALLER || (caller !== undefined && canBeOnPhone(caller))
    if (isOver || !canRing) {
      miss(rings.by)
      rings = undefined
    }
  }

  players = players.map((player) => {
    const { talk } = player
    if (!talk || !isOnPhone(player) || talk.guest === OWNER) return player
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
    // What they want has been said all the same.
    return isLeft ? withoutTalk(player) : player
  })

  calls = calls.filter(({ by }) => {
    if (rings && by === rings.by) return true
    const caller = by === undefined ? undefined : guestWith(by)
    const isGone = by !== undefined && !(caller && isStayingOn(caller))
    return day === today && minuteOfDay < until && !isGone
  })

  // Whoever stands at the desk without a room comes first.
  const isFree =
    !rings &&
    !players.some(isOnPhone) &&
    !guests.some(({ plan }) => plan === "wait")
  for (const call of isFree ? calls : []) {
    if (call.at > now) break
    const others = calls.flatMap(({ by }) => (by === call.by ? [] : (by ?? [])))
    const able = guests.filter(
      (guest) =>
        canCall(guest, now, config) &&
        mayWant(guest).length > 0 &&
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
    const wanted = mayWant(caller)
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
    const known = { ...call, by, what }
    calls = calls.map((each) => (each === call ? known : each))
    rings = { by, since: step }
    break
  }

  const phone = {
    ...{ random, day, calls: shared(after.phone.calls, calls) },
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
