import { isAsleep, isUpset } from "./beds"
import { timeAfter } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { getUp, headOut } from "./days"
import { binHoldsOf } from "./litter"
import { isBothered } from "./mice"
import { canCall, mayWantOf } from "./phone"
import { shared } from "./shared"
import { withoutSaid } from "./speech"
import { isTalkedTo } from "./standing"
import type { GameState, Guest, Want } from "./state"
import type { World } from "./world"

/*
 * While the bell of the desk is stuck, see stuckBell.ts, guests come down one after another,
 * as it rings and they want something anyway. They ask whoever is near, who can't hold the
 * bell still meanwhile. Once they have an answer they go back up, and want it as if they
 * had called: see wishes.ts. If nobody has one for them, they give up after a while.
 */

/** Said by who gives up. */
const GIVES_UP: LineId = "neverMind"

type Around = Pick<
  GameState,
  | ("step" | "playFrom" | "bell" | "players" | "guests")
  | ("towels" | "laundry" | "bins" | "webs" | "troubles" | "innOwns")
>

/** Somebody who is done at the desk, and goes back to their room. */
const goUp = ({
  asks: _,
  answer: __,
  busyUntil: ___,
  ...guest
}: Guest): Guest => {
  void [_, __, ___]
  return { ...guest, plan: "goUp", doing: "toBed" }
}

/** Somebody who has something else to do than to go down and ask. */
const withoutAsking = ({ asks: _, ...guest }: Guest): Guest => {
  void _
  return guest
}

/** Somebody at the desk: until they have an answer, or have waited for one long enough. */
const waitForAnswer = (
  world: World,
  around: Around,
  guest: Guest,
  now: number,
  config: Config,
): Guest => {
  const { id, asks, answer, busyUntil } = guest
  const since = around.step + 1
  if (isTalkedTo(around.players, id)) return guest
  if (answer === "given") {
    const isToBeHad = mayWantOf(world, around, guest, config).some(
      (w) => w === asks,
    )
    if (!asks || !isToBeHad) return goUp(guest)
    const calledAt = Math.floor(now)
    return { ...goUp(guest), wants: { what: asks, since }, calledAt }
  }
  if (busyUntil === undefined) {
    const { waits } = config.stuckBell.asks
    return { ...guest, busyUntil: Math.floor(now) + waits }
  }
  return now < busyUntil
    ? guest
    : {
        ...goUp(guest),
        // It is as good as a call, so that somebody else comes next.
        calledAt: Math.floor(now),
        says: { line: GIVES_UP, since },
      }
}

/** Whether somebody sits in the lobby with nothing on their mind but the bell. */
const canGetUp = (
  { plan, doing, room, shift, cup, wants, calledAt, named, ...guest }: Guest,
  now: number,
  config: Config,
): boolean =>
  plan === "sit" &&
  doing === "sitting" &&
  // Who has none, as they only came in for shelter or much too early, needs nothing for it.
  room !== null &&
  !shift &&
  cup === undefined &&
  !wants &&
  !guest.hiccups &&
  // He never asks for anything: see porter.ts.
  named !== "edgar" &&
  (calledAt === undefined || now - calledAt >= config.phone.apart)

/** Somebody who is about to ask for this: they get up from wherever they are first. */
const setOff = (guest: Guest, asks: Want): Guest => {
  if (guest.plan !== "sit") return headOut({ ...guest, asks }, "goAsk")
  const { busyUntil: _, ...sits } = guest
  void _
  return { ...sits, asks, plan: "goUp", doing: getUp("seat", "toBed") }
}

/** Who sets off to ask in this step, if anybody does. */
const nextToAsk = (
  world: World,
  around: Around,
  now: number,
  config: Config,
): Guest | undefined => {
  const { step, bell, guests } = around
  const { first, every, most } = config.stuckBell.asks
  if (!bell || guests.filter(({ asks }) => asks).length >= most) return
  const turn = (step - bell.since - first) / every
  if (turn < 0 || !Number.isInteger(turn)) return
  const able = guests.filter(
    (guest) =>
      ((canCall(guest, { at: now }, now, config) && guest.seat === undefined) ||
        canGetUp(guest, now, config)) &&
      !guest.hungover &&
      mayWantOf(world, around, guest, config).length > 0,
  )
  return able[turn % Math.max(1, able.length)]
}

/** The guests as they begin a step, and the bins, which are full once one says so. */
export const stepBellAsks = (
  world: World,
  around: Around,
  config: Config,
): Pick<GameState, "guests" | "bins"> => {
  // At most times there is nothing to work out.
  const isQuiet =
    !around.bell &&
    !around.guests.some(({ asks, says }) => asks || says?.line === GIVES_UP)
  if (isQuiet) return { guests: around.guests, bins: around.bins }
  const now = timeAfter(around, config)
  const asker = nextToAsk(world, around, now, config)
  const guests = around.guests.map((each): Guest => {
    const guest = withoutSaid(each, [GIVES_UP], around.step, config)
    if (each === asker) {
      const wishes = mayWantOf(world, around, guest, config)
      // As good as by chance, as it sticks at no set step
      const asks = wishes[around.step % wishes.length]
      return setOff(guest, asks)
    }
    // They got a wish on the phone meanwhile, and one is enough.
    if (guest.asks && guest.wants)
      return guest.plan === "goAsk" || guest.plan === "ask"
        ? goUp(guest)
        : withoutAsking(guest)
    if (!guest.asks || guest.plan === "goAsk") return guest
    if (guest.plan === "ask")
      return waitForAnswer(world, around, guest, now, config)
    if (guest.plan === "goUp") {
      if (guest.doing !== "toBed") return guest
      const { doing: _, ...up } = guest
      void _
      return { ...up, plan: "goAsk" }
    }
    if (guest.plan !== "stay" || isAsleep(guest) || isBothered(guest.doing))
      return isUpset(guest.doing) ? guest : withoutAsking(guest)
    return headOut(guest, "goAsk")
  })
  const full = guests.flatMap(({ wants, room }, i) =>
    wants?.what === "bin" && !around.guests[i].wants && room !== null
      ? [[room, binHoldsOf(around, config)] as const]
      : [],
  )
  return {
    guests: shared(around.guests, guests),
    bins:
      full.length > 0
        ? { ...around.bins, ...Object.fromEntries(full) }
        : around.bins,
  }
}
