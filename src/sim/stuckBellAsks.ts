import { isAsleep, isUpset } from "./beds"
import { timeAfter } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { headOut } from "./days"
import { isBothered } from "./mice"
import { canCall, mayWantOf } from "./phone"
import { shared } from "./shared"
import { withoutSaid } from "./speech"
import { isTalkedTo } from "./standing"
import type { GameState, Guest } from "./state"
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
  | ("towels" | "laundry" | "bins" | "webs")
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
    const isToBeHad = mayWantOf(world, around, guest).some((w) => w === asks)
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
    : { ...goUp(guest), says: { line: GIVES_UP, since } }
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
      canCall(guest, now, config) &&
      !guest.hungover &&
      guest.seat === undefined &&
      mayWantOf(world, around, guest).length > 0,
  )
  return able[turn % Math.max(1, able.length)]
}

/** The guests as they begin a step, and the bins, which are full once one says so. */
export const stepBellAsks = (
  world: World,
  around: Around,
  config: Config,
): Pick<GameState, "guests" | "bins"> => {
  const now = timeAfter(around, config)
  const asker = nextToAsk(world, around, now, config)
  const guests = around.guests.map((each): Guest => {
    const guest = withoutSaid(each, [GIVES_UP], around.step, config)
    if (each === asker) {
      const wishes = mayWantOf(world, around, guest)
      // As good as by chance, as it sticks at no set step
      const asks = wishes[around.step % wishes.length]
      return headOut({ ...guest, asks }, "goAsk")
    }
    if (!guest.asks || guest.plan === "goAsk") return guest
    if (guest.plan === "ask")
      return waitForAnswer(world, around, guest, now, config)
    if (guest.plan !== "stay" || isAsleep(guest) || isBothered(guest.doing))
      return isUpset(guest.doing) ? guest : withoutAsking(guest)
    return headOut(guest, "goAsk")
  })
  const full = guests.flatMap(({ wants, room }, i) =>
    wants?.what === "bin" && !around.guests[i].wants && room !== null
      ? [[room, config.binHolds] as const]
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
