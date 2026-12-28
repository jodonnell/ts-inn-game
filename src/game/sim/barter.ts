import { chance } from "@/src/outside/combat/sim/yard/chance"
import { FOUND, outdoorsFor } from "@/src/outside/town/sim/gives"
import { spotsWithin } from "@/src/outside/town/sim/nearHome"
import type { LootId } from "@/src/outside/town/sim/place"
import type { Night } from "@/src/outside/town/sim/state"
import { whatIn } from "@/src/outside/town/sim/packing"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { leftOf } from "@/src/outside/town/sim/trips"
import { isAsleep, isOffFeet } from "@/src/sim/beds"
import { dayOf, MINUTES_PER_DAY, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { headOut } from "@/src/sim/days"
import { beginningWork, stepGuestAtWork } from "@/src/sim/guestWork"
import type { OfferId, PaidWith } from "@/src/sim/offers"
import { stayingIn } from "@/src/sim/outings"
import type { Guest } from "@/src/sim/state"
import type { World } from "@/src/sim/world"
import { heldIn } from "./held"
import type { Town, WholeState } from "./state"

/*
 * Whoever comes in to ask for a room says what they have for it: money, a box of food or water,
 * a day's work, or where something lies in the town. It is one's own to take or not. What they
 * have is there as soon as they get a key, and nobody holds a no against anybody.
 */

export const BARTER = {
  /** How often each is offered, out of all of these together. */
  often: { money: 40, food: 16, water: 16, tip: 18, work: 10 },
  /**
   * For a day's work they stay a night more than for a thing or a tip, and make up rooms on the day
   * between: after breakfast, in minutes after midnight.
   */
  works: {
    from: 10 * 60 + 30,
    to: 17 * 60,
    /** They begin no other room in so many minutes before that. */
    windsDown: 45,
  },
  /** So many tips are known at most. The oldest is forgotten then. */
  tips: 3,
} as const

/** Where something is that is still there. */
export type Tip = Readonly<{ spot: string; what: LootId }>

/** What is worth a bed to be told of. */
const TOLD: readonly LootId[] = [
  ...(["water", "fuel", "coffee"] as const),
  ...(["wood", "metal", "bandage", "silver", "painting"] as const),
]

/* ---- What is offered ---- */

const offerOf = (
  { seed, nights }: Town,
  { id }: Guest,
  others: readonly Guest[],
): OfferId => {
  const isOffered = (what: OfferId) =>
    others.some(({ offers }) => offers === what)
  const all = (Object.keys(BARTER.often) as OfferId[]).filter(
    (what) =>
      // One at a time is all that there is to do.
      !(what === "work" && isOffered(what)) && !(what === "tip" && !nights),
  )
  const sum = all.reduce((many, what) => many + BARTER.often[what], 0)
  let left = chance(seed, `offers ${id}`, 0, sum)
  return all.find((what) => (left -= BARTER.often[what]) < 0)!
}

/** Somebody new with what they offer, who stays for as long as that is worth. */
export const offering = (guest: Guest, offers: PaidWith): Guest => {
  if (offers === "money") return { ...guest, offers }
  const checksOut = guest.cameOn + (offers === "work" ? 2 : 1)
  const later = (checksOut - guest.checksOut) * MINUTES_PER_DAY
  const { alarm } = guest
  return {
    ...{ ...guest, offers, checksOut },
    ...(alarm !== undefined && { alarm: alarm + later }),
  }
}

/* ---- Tips ---- */

/** Something that is where one gets to by now, and that they have seen. */
export const tipIn = (town: Town, whose: string): Tip | undefined => {
  const { seed, map, owns, tips = [], today } = town
  const spots = spotsWithin(mapOf(map), outdoorsFor(owns)).filter(
    ({ id, always }) =>
      !always &&
      !tips.some(({ spot }) => spot === id) &&
      // Where one has just looked they can't have seen anything.
      today?.left?.uncovered[id] === undefined,
  )
  if (spots.length === 0) return undefined
  const { id, worth } = spots[chance(seed, `tip ${whose}`, 0, spots.length)]
  const lies = TOLD.filter((what) => FOUND[what].lies[worth] > 0)
  const what = lies[chance(seed, `tip of ${whose}`, 0, lies.length)]
  return { spot: id, what }
}

/** What lies out there, with all that was told of. */
export const withTips = <T extends Pick<Night, "lies">>(
  night: T,
  tips: readonly Tip[] = [],
): T =>
  tips.reduce((now, { spot, what }) => {
    const there = now.lies[spot] ?? []
    if (there.includes(what)) return now
    return { ...now, lies: { ...now.lies, [spot]: [...there, what] } }
  }, night)

/** The town with one more that is known, and so is there from now on. */
export const withTip = (town: Town, whose: string): Town => {
  const tip = tipIn(town, whose)
  if (!tip) return town
  const { today } = town
  return {
    ...town,
    tips: [...(town.tips ?? []), tip].slice(-BARTER.tips),
    ...(today?.left && {
      today: { ...today, left: withTips(today.left, [tip]) },
    }),
  }
}

/** All that lies out there now, or is with who is out. */
export const thereOn = ({ bags, packs, lies }: Night): readonly LootId[] => [
  ...bags.flatMap(({ what }) => what),
  ...Object.values(packs).flatMap((pack) => whatIn(pack)),
  ...Object.values(lies).flatMap((all) => all.filter((each) => each !== null)),
]

/**
 * The town for a step of the inn while somebody is out: what lies out there by now is as after a
 * trip, for tips to go by it, and so is what is made again for half.
 */
export const knowingOf = (town: Town, night: Night): Town => ({
  ...{ ...town, outThere: thereOn(night) },
  ...(town.today && {
    today: { ...town.today, left: leftOf(mapOf(town.map), night) },
  }),
})

/** The same after that step, and what was told of in it, which is out there from now on. */
export const toldMeanwhile = (
  { today, tips: before = [] }: Town,
  { outThere: _, ...now }: Town,
): Readonly<{ town: Town; told: readonly Tip[] }> => {
  void _
  return {
    town: today ? { ...now, today } : now,
    told: (now.tips ?? []).filter((tip) => !before.includes(tip)),
  }
}

/** Without those that somebody has gone after and found. */
const withoutFound = (town: Town): Town => {
  const { tips, today, ...rest } = town
  const lies = today?.left?.lies
  if (!tips || !lies) return town
  const left = tips.filter(({ spot, what }) => lies[spot]?.includes(what))
  if (left.length === tips.length) return town
  return { ...rest, today, ...(left.length > 0 && { tips: left }) }
}

/* ---- What comes of it ---- */

/** The town with what somebody has given for the room that they have just got. */
const withGiven = (town: Town, { id, offers }: Guest): Town => {
  if (offers === "tip") return withTip(town, id)
  if (offers !== "food" && offers !== "water") return town
  const { stock } = town
  return { ...town, stock: { ...stock, [offers]: stock[offers] + 1 } }
}

/** Whoever works for their bed, once it is time: they get up, or stay in for it. */
const readyForWork = (guest: Guest, today: number, minute: number): Guest => {
  const { plan, doing } = guest
  if (plan !== "stay" && plan !== "sit" && plan !== "stand" && plan !== "goSit")
    return guest
  // Nobody works with a hangover, nor before they have had their coffee.
  if (guest.hungover || guest.cup !== undefined) return guest
  if (guest.outing || guest.shift) return stayingIn(guest, today)
  const { from, to, windsDown } = BARTER.works
  if (minute < from || minute >= to - windsDown || isAsleep({ doing }))
    return guest
  return plan === "goSit" || !isOffFeet(guest)
    ? beginningWork(guest)
    : headOut(guest, "goSit")
}

/** The state after a step of who works for their bed on the day after they came. */
const stepWork = (
  world: World,
  state: WholeState,
  config: Config,
): WholeState => {
  const guest = state.guests.find(
    ({ offers, room }) => offers === "work" && room !== null,
  )
  if (!guest) return state
  const now = timeOf(state, config)
  const today = dayOf(now, config)
  const minute = minutesIntoDay(now, config)
  // An event may have them do something else.
  if (heldIn(state.town!).includes(guest.id)) return state
  if (guest.works) {
    const { to, windsDown } = BARTER.works
    const mayBegin = guest.checksOut - 1 === today && minute < to - windsDown
    return {
      ...state,
      ...stepGuestAtWork(world, state, guest, mayBegin, config),
    }
  }
  if (guest.checksOut - 1 !== today || guest.cameOn === today) return state
  const next = readyForWork(guest, today, minute)
  if (next === guest) return state
  const guests = state.guests.map((each) => (each === guest ? next : each))
  return { ...state, guests }
}

/** The inn after a step of what guests have for their rooms, by who was there before it. */
export const stepBarter = (
  world: World,
  was: WholeState["guests"],
  now: WholeState,
  config: Config,
): WholeState => {
  const before = now.town!
  let town = withoutFound(before)
  let { guests } = now
  if (guests !== was)
    for (const guest of guests) {
      const { id, plan, room, offers, booked, shelters } = guest
      if (plan === "comeIn" && !offers && !booked && !shelters) {
        const next = offering(guest, offerOf(town, guest, guests))
        guests = guests.map((each) => (each === guest ? next : each))
      }
      const isNew = was.some((each) => each.id === id && each.room === null)
      if (offers && isNew && room !== null) town = withGiven(town, guest)
    }
  const isSame = guests === now.guests && town === before
  return stepWork(world, isSame ? now : { ...now, guests, town }, config)
}
