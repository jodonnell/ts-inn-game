import { stepsIn } from "./clock"
import type { Config } from "./config"
import { trayOf } from "./cooking"
import { isSomebodyIn } from "./intruding"
import { isToMakeUp } from "./makingUp"
import { roomWithRing } from "./ring"
import { isOrderOn } from "./serving"
import { shared } from "./shared"
import type { Breakfast, GameState, Guest } from "./state"
import { isAtWork, isOnOuting } from "./stays"
import type { World } from "./world"

/*
 * Who has asked for something is never angry at who comes to bring or do it: not as they
 * come in, see intruding.ts, nor if the door wakes them, see waking.ts. Nor is who shares
 * the room with them. It lasts until a while after it is done, and
 * for as long as somebody is still in there then.
 */

/** Whether somebody has a tray in hand with all that a guest has ordered. */
const isOnItsWay = (
  { players, trays }: Pick<GameState, "players" | "trays">,
  breakfast: Breakfast,
): boolean =>
  players.some(({ id }) => {
    const tray = trayOf({ trays }, id)?.[1]
    return tray !== undefined && isOrderOn(breakfast, tray)
  })

/** Whether a guest is on their way to a room once more, as they have complained about one. */
const isAfterComplaint = ({ plan, wrong, wrongRoom }: Guest): boolean =>
  (wrong !== null || wrongRoom === true) &&
  (plan === "walk" || plan === "inspect")

/**
 * Whether a guest is out, with the card on their door that asks for their room to be made up,
 * and somebody is at it, or they are about to be back.
 */
const isMadeUpFor = (world: World, state: GameState, guest: Guest): boolean => {
  const { room, plan } = guest
  if (room === null || !(isOnOuting(guest) || isAtWork(guest))) return false
  const isOnWayBack = plan === "comeBack" || plan === "goUp"
  return (
    (isOnWayBack || isSomebodyIn(world, state.players, room)) &&
    isToMakeUp(world, state, room)
  )
}

/** Whether a guest waits for something that they asked for, to be brought up or done there. */
const isWaiting = (world: World, state: GameState, guest: Guest): boolean => {
  const { wants, awaitsLuggage, asksDown, breakfast, abed } = guest
  return (
    wants !== undefined ||
    awaitsLuggage !== undefined ||
    asksDown !== undefined ||
    // It is for the morning, so who sleeps only expects it once it is brought.
    (breakfast !== undefined && (!abed || isOnItsWay(state, breakfast))) ||
    isAfterComplaint(guest) ||
    isMadeUpFor(world, state, guest)
  )
}

const withoutExpecting = ({ expects: _, ...guest }: Guest): Guest => {
  void _
  return guest
}

/** The guests as they expect somebody by this step, or don't any more. */
export const stepAwaited = (
  world: World,
  state: GameState,
  config: Config,
): GameState["guests"] => {
  const { step, players, guests } = state
  const withRing = roomWithRing(state)
  const rooms = guests.flatMap(({ room }, i) =>
    room !== null && (room === withRing || isWaiting(world, state, guests[i]))
      ? [room]
      : [],
  )
  if (
    rooms.length === 0 &&
    !guests.some(({ expects }) => expects !== undefined)
  )
    return guests
  return shared(
    guests,
    guests.map((guest): Guest => {
      const { room, expects } = guest
      if (room !== null && rooms.includes(room))
        return expects === "now" ? guest : { ...guest, expects: "now" }
      if (expects === undefined) return guest
      if (expects === "now") return { ...guest, expects: step }
      if (step < expects + stepsIn(config.gratefulMinutes, config)) return guest
      // Whoever is still in there has yet to go out.
      return room !== null && isSomebodyIn(world, players, room)
        ? { ...guest, expects: step }
        : withoutExpecting(guest)
    }),
  )
}
