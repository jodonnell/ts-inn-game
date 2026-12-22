import { MINUTES_PER_DAY, minutesAt, playStepAt, stepsIn } from "./clock"
import type { Config } from "./config"
import { DIALOGUE } from "./dialogue"
import { shutDoorsBetween } from "./doors"
import { isUpForLeak } from "./leaks"
import { dayOf, timeIn } from "./nights"
import { randomBelow } from "./random"
import { isInReach } from "./reach"
import { shared } from "./shared"
import type { Call, GameState, Guest, Phone, Player } from "./state"
import { isStayingOn } from "./stays"
import { isAsked, withoutTalk } from "./talking"
import { findRoom, middleOf, roomAt, type Place, type World } from "./world"

/*
 * The phone at the front desk. By day a guest rings it now and then from their
 * room, to ask for something. Whoever takes the call hears them out there, and from
 * then on the state keeps what the guest wants. If nobody does, they try again
 * later, a few times. There is one line: nobody calls while it rings, or while
 * somebody is on it.
 */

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
export const takeCall = <T extends Pick<GameState, "players" | "phone">>(
  state: T,
  playerId: string,
  since: number,
): T => {
  const { rings, ...phone } = state.phone
  if (!rings) return state
  const talk = { guest: rings.by, line: "asksForTowel", since } as const
  return {
    ...state,
    phone,
    players: state.players.map((player) =>
      player.id === playerId ? { ...player, talk } : player,
    ),
  }
}

/** Whether a guest sits up in bed, upset at being woken. */
export const isUpset = (doing: Guest["doing"]): boolean =>
  typeof doing === "object" && "upset" in doing

/** Whether a guest is in trouble: somebody woke them, or their room leaks. */
export const isBothered = (doing: Guest["doing"]): boolean =>
  isUpset(doing) || isUpForLeak(doing)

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
  { plan, doing, wants, calledOn, outing, checkOutAt }: Guest,
  now: number,
  { phone }: Config,
) =>
  plan === "stay" &&
  (doing === "reading" || doing === "working") &&
  !wants &&
  calledOn !== dayOf(now) &&
  [outing?.at, checkOutAt].every(
    (goes) => goes === undefined || goes - now > phone.freeFor,
  )

type Around = Pick<
  GameState,
  "step" | "playFrom" | "phone" | "players" | "guests"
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
): Pick<GameState, "phone" | "players" | "guests"> => {
  const { step } = after
  let { guests, players } = after
  let { random, day, calls, rings } = after.phone
  if (!world.phone) return after
  const { callsPerDay, comes, until, ringMinutes, tries, again } = config.phone
  const now = minutesAt(playStepAt(after), config)
  const today = dayOf(now)
  const minuteOfDay = now - today * MINUTES_PER_DAY

  const draw = (range: typeof comes) => {
    const drawn = timeIn(range, random)
    random = drawn.random
    return drawn.time
  }
  const guestWith = (id: string) => guests.find((guest) => guest.id === id)
  const change = (id: string, changed: Partial<Guest>) => {
    guests = guests.map((guest) =>
      guest.id === id ? { ...guest, ...changed } : guest,
    )
  }
  /** Nobody has heard out who called: they try again, or give up for the day. */
  const miss = (by: string) => {
    calls = calls.flatMap((call): Call[] => {
      if (call.by !== by) return [call]
      const missed = (call.missed ?? 0) + 1
      if (missed < tries)
        return [{ at: Math.floor(now) + draw(again), by, missed }]
      change(by, { calledOn: today })
      return []
    })
  }

  if (day < today && minuteOfDay >= comes.from) {
    day = today
    rings = undefined
    calls = Array.from({ length: draw(callsPerDay) }, () => ({
      at: today * MINUTES_PER_DAY + draw(comes),
    })).toSorted((one, other) => one.at - other.at)
  }

  if (before.rings && !rings) miss(before.rings.by)
  if (rings) {
    const caller = guestWith(rings.by)
    const isOver = step >= rings.since + stepsIn(ringMinutes, config)
    if (isOver || !caller || !canBeOnPhone(caller)) {
      miss(rings.by)
      rings = undefined
    }
  }

  players = players.map((player) => {
    const { talk } = player
    if (!talk || !isOnPhone(player)) return player
    const caller = guestWith(talk.guest)
    if (!caller || !canBeOnPhone(caller)) return withoutTalk(player)
    const isNewlyAsked =
      talk.line === "asksForTowel" &&
      isAsked(talk, step, config) &&
      !isAsked(talk, step - 1, config)
    if (isNewlyAsked) {
      const wants = { what: "towel", since: step } as const
      change(caller.id, { wants, calledOn: today })
      calls = calls.filter(({ by }) => by !== caller.id)
    }
    // With no answer they hang up. What they want has been said all the same.
    const waits = stepsIn(config.phone.answerWithin, config)
    const isLeft =
      talk.line === "asksForTowel" && isAsked(talk, step - waits, config)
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
    calls = calls.map((each) => (each === call ? { ...call, by } : each))
    rings = { by, since: step }
    break
  }

  const phone = { random, day, calls: shared(after.phone.calls, calls) }
  return {
    guests,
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
  const here = findRoom(world, listener)
  if (!world.phone || here === undefined) return 0
  const at = middleOf(world.phone)
  const shut = shutDoorsBetween(world, doors, here, roomAt(world, at))
  if (shut === null) return 0
  const { allTiles, noneTiles, throughDoor } = phone.heard
  const tiles = Math.hypot(at.x - listener.x, at.y - listener.y) / unitsPerTile
  const share = (noneTiles - tiles) / (noneTiles - allTiles)
  return throughDoor ** shut * Math.min(1, Math.max(0, share))
}
