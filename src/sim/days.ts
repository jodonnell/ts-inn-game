import { beforeUpset, isInBed, isOffFeet, isRising, wayToDesk } from "./beds"
import { timeAfter } from "./clock"
import type { Config, TimeRange } from "./config"
import { isHoldingOut } from "./holdingOut"
import { restingAt } from "./meters"
import { numberIn } from "@/src/shared/sim/random"
import { shared, replaced } from "./shared"
import type { Doing, Errand, GameState, Guest, Rising } from "./state"
import type { World } from "./world"

/*
 * What guests do in their rooms while they are awake. Once they have read their
 * phone in bed for a while, they work at the desk for longer, and so on by turns.
 * Once they are tired enough they go to bed from wherever they are.
 */

/** Gets up from the bed, the chair or their seat, and then does this. */
export const getUp = (from: Rising["from"], then: Errand): Doing => ({
  ...{ rises: 0, from, then },
})

/** Who waited in the lobby for a room, as they begin to get up: see earlyGuest.ts. */
export const upFromSeat = ({
  busyUntil: _,
  cup: __,
  ...guest
}: Guest): Guest => {
  void [_, __]
  return { ...guest, plan: "sit", doing: getUp("seat", "toBed") }
}

/**
 * Someone who stays, and is to go out of their room with this plan: they get up
 * from their bed or chair, and go as soon as they stand, whatever they were about
 * to do. Who was upset halfway up goes on from there. A seat that they were about
 * to go down to is free again.
 */
export const headOut = (
  guest: Guest,
  plan:
    | (
        | "bringKey"
        | "goOut"
        | "getCoffee"
        | "goSit"
        | "toPhone"
        | "goAsk"
        | "getOut"
        | "toAsk"
      )
    | ("goSteal" | "potter"),
): Guest => {
  if (isRising(guest.doing)) return guest
  const { says: _, busyUntil: __, doing: ___, seat: ____, ...going } = guest
  void [_, __, ___, ____]
  const up = beforeUpset(guest.doing)
  if (isRising(up)) return { ...going, doing: up }
  return isOffFeet(guest)
    ? { ...going, doing: getUp(isInBed(guest) ? "bed" : "desk", "toBed") }
    : { ...going, plan }
}

/** Whether what someone does takes them to the desk, or has them there. */
const isForDesk = (doing: Doing | undefined): boolean =>
  typeof doing === "object" && "then" in doing
    ? isForDesk(doing.then)
    : doing === "working" || doing === "toDesk"

/**
 * The guests as they begin a step, some of them with something else to do. Only
 * one of a room is at its desk. Whoever takes to something draws a random number
 * for how long. Nobody else draws any.
 */
export const stepDays = (
  world: World,
  { step, playFrom, guests, random: drawnBefore }: DaysState,
  config: Config,
): Pick<GameState, "guests" | "random"> => {
  const now = timeAfter({ step, playFrom }, config)
  let random = drawnBefore
  const goOn = (guest: Guest, range: TimeRange, doing = guest.doing): Guest => {
    const drawn = numberIn(range, random)
    random = drawn.random
    const until = Math.floor(now) + drawn.value
    // They are ready to go down to work once it is time: see sitting.ts.
    const { from = 0 } = guest.shift ?? {}
    const busyUntil = now < from ? Math.min(until, from) : until
    return { ...guest, doing, busyUntil }
  }
  const { readFirst, work, read } = config.byDay

  const stepDay = (guest: Guest, all: readonly Guest[]): Guest => {
    const { doing, busyUntil, room } = guest
    if (isHoldingOut(guest)) return guest
    if (doing === "sleeping") {
      if (busyUntil === undefined) return guest
      const { busyUntil: _, ...asleep } = guest
      void _
      return asleep
    }
    if (restingAt(guest, now, config) === "sleeping") {
      if (doing === "toDesk") return { ...guest, doing: "toBed" }
      if (doing === "working")
        return { ...guest, doing: getUp("desk", "toBed") }
      return guest
    }
    if (doing !== "reading" && doing !== "working") return guest
    if (busyUntil === undefined) return goOn(guest, readFirst)
    if (now < busyUntil) return guest
    if (doing === "working") return goOn(guest, read, getUp("desk", "toBed"))
    const isDeskFree =
      room !== null &&
      wayToDesk(world, room) !== null &&
      !all.some((each) => each.room === room && isForDesk(each.doing))
    return isDeskFree
      ? goOn(guest, work, getUp("bed", "toDesk"))
      : goOn(guest, read)
  }

  // One at a time, so that two can't take to the same desk
  const after = guests.reduce<readonly Guest[]>(
    (all, guest) => replaced(all, guest, stepDay(guest, all)),
    guests,
  )
  return { guests: shared(guests, after), random }
}

type DaysState = Pick<GameState, "step" | "playFrom" | "guests" | "random">
