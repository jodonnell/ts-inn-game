import { bedOf, isAsleep, isRising, wayToDesk } from "./beds"
import { MINUTES_PER_DAY, dayOf, stepsIn, timeAfter } from "./clock"
import type { Config } from "./config"
import { getUp } from "./days"
import type { LineId } from "./dialogue"
import { isHoldingOut } from "./holdingOut"
import { withLinenUsed } from "./linen"
import { isKeptByMouse, isUpForMouse } from "./mice"
import { shared, replaced } from "./shared"
import { withoutSaid } from "./speech"
import { isInTalk } from "./standing"
import type { Doing, GameState, Guest } from "./state"
import type { World } from "./world"

/*
 * On some later days the first guest who is to check out won't. As their time comes they
 * sit down at the desk of their room, and stay there, while others come for it. They go
 * once somebody brings them what they love, a coffee or a towel, by the rules for what is
 * asked for on the phone (see wishes.ts), or takes something off their bill, or carries
 * off their used sheets and towels, as after any guest. If nobody does, they give in in
 * the evening. From then on they check out like all others: see checkingOut.ts.
 */

/** What they shout, now and then. */
const SHOUT = "wontLeave" satisfies LineId

/** What they say as they go at last. Who was paid has said so. */
const PARTING: Partial<Record<NonNullable<Guest["wontLeave"]>, LineId>> = {
  ...{ coaxed: "goesHappily", carriedOut: "sheetsAreGone" },
  gaveIn: "givesIn",
}
const LINES: readonly LineId[] = [SHOUT, ...Object.values(PARTING)]

/** One who has given in, as they set off, with what they say from this step on. */
export const withParting = (guest: Guest, since: number): Guest => {
  const line = guest.wontLeave && PARTING[guest.wontLeave]
  return line ? { ...guest, says: { line, since } } : guest
}

type Around = Pick<
  GameState,
  | ("step" | "playFrom" | "players" | "guests" | "troubles" | "phone")
  | ("fixtures" | "litter" | "laundry")
>
type Changed = Pick<
  GameState,
  "guests" | "troubles" | "fixtures" | "litter" | "laundry"
>

/** Whether it is time for somebody to go who could stay: alone in a room with a desk. */
const isToGo = (
  world: World,
  { guests, players, phone }: Around,
  guest: Guest,
  now: number,
): boolean => {
  const { id, plan, room, doing, checkOutAt = Infinity } = guest
  return (
    plan === "stay" &&
    room !== null &&
    now >= checkOutAt &&
    !isAsleep(guest) &&
    !isUpForMouse(doing) &&
    phone.rings?.by !== id &&
    !isInTalk(players, id) &&
    wayToDesk(world, room) !== null &&
    !guests.some((each) => each !== guest && each.room === room)
  )
}

/** What they do to get to their desk, from whatever they do. */
const toTheirDesk = (doing: Doing | undefined): Doing | undefined => {
  if (doing === "reading") return getUp("bed", "toDesk")
  if (doing === "toBed") return "toDesk"
  return isRising(doing) && doing.then === "toBed"
    ? { ...doing, then: "toDesk" }
    : doing
}

/** Whether neither sheets nor towels of the last guest are left in a room. */
const isBare = (
  world: World,
  { fixtures, litter }: Pick<GameState, "fixtures" | "litter">,
  room: string,
): boolean => {
  const bed = bedOf(world, room)
  const towels = world.rooms[room].litter.find(({ kind }) => kind === "towels")
  return (
    (!bed || fixtures[bed.id].linen !== "used") &&
    (!towels || litter[towels.id].kind !== "used")
  )
}

/** What has them give in now, if anything. */
const givesInTo = (
  world: World,
  state: Around,
  { wontLeave, wants, room, checksOut }: Guest,
  now: number,
  config: Config,
): "coaxed" | "carriedOut" | "gaveIn" | null => {
  const isSettled = wontLeave === "holdsOut"
  if (isSettled && !wants) return "coaxed"
  if (isSettled && room !== null && isBare(world, state, room))
    return "carriedOut"
  const evening = checksOut * MINUTES_PER_DAY + config.wontLeave.until
  return now >= evening ? "gaveIn" : null
}

/** One of them who goes after all. What they still wanted is of no matter any more. */
export const giveIn = (
  { wants: _, ...guest }: Guest,
  wontLeave: NonNullable<Guest["wontLeave"]>,
): Guest => {
  void _
  return { ...guest, wontLeave }
}

/** One of them after another step in which they stay. */
const holdOut = (
  { step, playFrom, players }: Around,
  guest: Guest,
  now: number,
  config: Config,
): Guest => {
  const doing = toTheirDesk(guest.doing)
  const there = doing === guest.doing ? guest : { ...guest, doing }
  const every = stepsIn(config.wontLeave.shoutsEvery, config)
  const shouts =
    guest.wontLeave === "holdsOut" &&
    (step + 1 - playFrom!) % every === 0 &&
    !isInTalk(players, guest.id)
  if (shouts) return { ...there, says: { line: SHOUT, since: step + 1 } }
  if (doing !== "working" || guest.wontLeave === "holdsOut") return there
  return {
    ...{ ...there, wontLeave: "holdsOut", calledAt: Math.floor(now) },
    wants: { what: guest.craving ? "coffee" : "towel", since: step + 1 },
  }
}

/** The state after a step, with who won't leave, and who has given in. */
export const stepWontLeave = (
  world: World,
  state: Around,
  config: Config,
): Changed => {
  const { step } = state
  const now = timeAfter(state, config)
  const { wontLeave: isDue, ...troubles } = state.troubles
  const first = isDue
    ? state.guests.find((guest) => isToGo(world, state, guest, now))
    : undefined
  const begun: Around = first
    ? {
        ...{ ...state, troubles },
        guests: replaced(state.guests, first, {
          ...{ ...first, wontLeave: "digsIn" },
          says: { line: SHOUT, since: step + 1 },
        }),
      }
    : state
  const after = begun.guests.reduce<Around>((current, guest) => {
    if (!guest.wontLeave) return current
    const quiet = withoutSaid(guest, LINES, step, config)
    const withThem = (changed: Guest): Around =>
      changed === guest
        ? current
        : { ...current, guests: replaced(current.guests, guest, changed) }
    if (!isHoldingOut(guest)) return withThem(quiet)
    const why = givesInTo(world, current, guest, now, config)
    // They hear out whoever talks to them first.
    if (why && !isInTalk(state.players, guest.id))
      return withThem(giveIn(quiet, why))
    const stays = holdOut(current, quiet, now, config)
    const next = withThem(stays)
    const hasSatDown = stays.wontLeave !== guest.wontLeave
    return hasSatDown && guest.room !== null
      ? withLinenUsed(world, next, guest.room)
      : next
  }, begun)
  const { fixtures, litter, laundry } = after
  return {
    guests: shared(state.guests, after.guests),
    ...{ troubles: after.troubles, fixtures, litter, laundry },
  }
}

/**
 * Any game as it would be with a guest who is to go now and won't: to look at it in a
 * development build, see bring.ts. It is somebody who already stays, up and in bed.
 */
export const bringWontLeave = (
  _: World,
  state: GameState,
  config: Config,
): GameState => {
  const now = Math.floor(timeAfter(state, config))
  const today = dayOf(now, config)
  const { guests, mice, troubles } = state
  const chosen = guests.find(
    (guest) =>
      guest.plan === "stay" &&
      (isAsleep(guest) || guest.doing === "reading") &&
      guest.cameOn < today &&
      !isKeptByMouse(mice, guest) &&
      !guests.some((each) => each !== guest && each.room === guest.room),
  )
  if (!chosen) return { ...state, troubles: { ...troubles, wontLeave: true } }
  const { abed: _abed, alarm: _alarm, ...rest } = chosen
  void [_abed, _alarm]
  return {
    ...{ ...state, troubles: { ...troubles, wontLeave: true } },
    guests: replaced(guests, chosen, {
      ...{ ...rest, doing: "reading", checksOut: today, checkOutAt: now },
      tired: { ...chosen.tired, isFalling: false, at: now },
    }),
  }
}

/** The guests once a player has offered one of them money to go. */
export const payOff = (
  guests: GameState["guests"],
  guestId: string,
): GameState["guests"] =>
  guests.map((guest) =>
    guest.id === guestId && isHoldingOut(guest) ? giveIn(guest, "paid") : guest,
  )
