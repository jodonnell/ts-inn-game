import { chance } from "@/src/outside/combat/sim/yard/chance"
import { strayPlace } from "@/src/outside/town/sim/stray"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { payBill } from "@/src/sim/checkingOut"
import {
  MINUTES_PER_DAY,
  minutesIntoDay,
  timeOf,
  todayOf,
} from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { withLinenUsed } from "@/src/sim/linen"
import { withEarned } from "@/src/sim/money"
import type { Guest } from "@/src/sim/state"
import { insideFrontDoor } from "@/src/sim/ways"
import type { World } from "@/src/sim/world"
import { heldIn } from "../held"
import type { WholeState } from "../state"
import { regularOfGuest } from "../stories/regulars"
import { told, upAndAbout, walked, withEvents, withGuest } from "./now"
import { WENT_OUT } from "./numbers"
import type { WentOut } from "./state"
import type { TownEvent } from "./townEvent"
import { towardsWall } from "./wall"

/*
 * A guest goes for a short walk and isn't back. They sit out there near the inn, and come
 * along with who finds them: see seeking.ts. If nobody does, they come back by themselves in the
 * night, stand there, and leave in the morning without a word.
 */

/** Whether somebody could go for a walk now: not in bed, nor on the day they leave. */
const canGo = (
  { room, plan, abed, checksOut }: Guest,
  today: number,
): boolean =>
  room !== null &&
  (plan === "stay" || plan === "sit") &&
  !abed &&
  checksOut > today

const start: TownEvent["start"] = (world, state, config) => {
  const town = state.town!
  const held = heldIn(town)
  const today = todayOf(state, config)
  const all = state.guests.filter(
    (guest) =>
      !held.includes(guest.id) &&
      !regularOfGuest(state, guest.id) &&
      canGo(guest, today),
  )
  if (all.length === 0 || !world.wayOut) return state
  const { seed } = town
  const { step } = state
  const guest = all[chance(seed, "went out", step, all.length)]
  const which = chance(seed, "sits", step, 2 ** 32)
  const wentOut: WentOut = {
    ...{ who: guest.id, does: "goes", since: step },
    at: strayPlace(mapOf(town.map), which),
  }
  return told(
    withEvents(withGuest(state, upAndAbout(guest)), { wentOut }),
    ...(["wentOutGoes", { room: guest.room! }] as const),
  )
}

/** A step of their way out, or in again and up to the wall. */
const goesOn = (
  world: World,
  state: WholeState,
  wentOut: WentOut,
  guest: Guest,
  config: Config,
): WholeState => {
  const isGoing = wentOut.does === "goes"
  const wall = () =>
    towardsWall(
      ...([world, guest.place] as const),
      ...([[state.town!.seed, wentOut.since], config] as const),
    )
  const { every, for: long } = WENT_OUT.stepsBack
  const isBack = state.step % every < long
  const goal = isGoing ? world.wayOut! : isBack ? wall().before : wall().goal
  const { who, doors, isThere } = walked(world, state, guest, goal, config)
  if (!isGoing || !isThere) return { ...withGuest(state, who), doors }
  return withEvents(
    { ...withGuest(state, { ...who, plan: "out" }), doors },
    { wentOut: { ...wentOut, does: "isOut" } },
  )
}

/** They leave what they owe and their key, and go, with nobody to see to it. */
const leaving = (
  world: World,
  state: WholeState,
  guest: Guest,
  config: Config,
): WholeState => {
  const room = guest.room!
  const goes = withGuest(state, {
    ...{ ...guest, plan: "checkOut", unanswered: 0 },
    checksOut: Math.min(guest.checksOut, todayOf(state, config)),
  })
  const left = withLinenUsed(world, goes, room)
  return withEvents(payBill(left, guest.id, null, state.step, config), {
    wentOut: undefined,
  })
}

const step: TownEvent["step"] = (world, state, many, config) => {
  const wentOut = state.town?.events?.wentOut
  if (!wentOut) return state
  const guest = state.guests.find(({ id }) => id === wentOut.who)
  if (!guest || guest.room === null)
    return withEvents(state, { wentOut: undefined })
  /** In minutes since the midnight before they went. */
  const minute =
    minutesIntoDay(timeOf(state, config), config) +
    (todayOf(state, config) - todayOf({ step: wentOut.since }, config)) *
      MINUTES_PER_DAY
  switch (wentOut.does) {
    case "sought":
      return state
    case "thanks": {
      const steps = (WENT_OUT.thanksFor * config.stepsPerDay) / MINUTES_PER_DAY
      return state.step - wentOut.since > steps
        ? withEvents(state, { wentOut: undefined })
        : state
    }
    case "isOut": {
      if (minute >= WENT_OUT.back) {
        const back = { ...guest, plan: "stay", place: world.wayOut! } as const
        return withEvents(withGuest(state, back), {
          wentOut: { ...wentOut, does: "stands" },
        })
      }
      if (wentOut.isTold || minute < WENT_OUT.missed) return state
      return told(
        withEvents(state, { wentOut: { ...wentOut, isTold: true } }),
        ...(["wentOutMissing", { room: guest.room }] as const),
      )
    }
    case "stands":
      if (minute >= MINUTES_PER_DAY + WENT_OUT.leaves)
        return told(
          leaving(world, state, guest, config),
          ...(["wentOutBack", { room: guest.room }] as const),
        )
  }
  let now = state
  for (let i = 0; i < many; i += 1) {
    const { does } = now.town!.events!.wentOut!
    if (does !== wentOut.does) break
    const who = now.guests.find(({ id }) => id === guest.id)!
    now = goesOn(world, now, wentOut, who, config)
  }
  return now
}

const talkers: TownEvent["talkers"] = (world, { town, guests }) => {
  const wentOut = town?.events?.wentOut
  const guest = guests.find(({ id }) => id === wentOut?.who)
  if (!wentOut || !guest) return []
  const { id: who, place, abed } = guest
  if (wentOut.does === "thanks" && !abed)
    return [{ who, place, line: "wentOutThanks", isNews: true }]
  return wentOut.does === "stands" && insideFrontDoor(world)
    ? [{ who, place, line: "wentOutIsOdd", isNews: true }]
    : []
}

const heardOut: TownEvent["heardOut"] = (_, state, { line }, __, config) =>
  line === "wentOutThanks" && state.town?.events?.wentOut?.does === "thanks"
    ? withEvents(
        {
          ...state,
          earned: withEarned(state, WENT_OUT.pays, todayOf(state, config)),
        },
        { wentOut: undefined },
      )
    : state

export const wentOut: TownEvent = {
  id: "went-out",
  fromDay: 1,
  comes: WENT_OUT.comes,
  ...{ start, step, talkers, heardOut },
}
