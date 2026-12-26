import {
  MINUTES_PER_DAY,
  minutesIntoDay,
  dayOf,
  timeAfter,
  timeOf,
} from "./clock"
import { aheadBy } from "./clocksBack"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { isUpset } from "./beds"
import { paceOf } from "./hangovers"
import { levelAt, refreshed } from "./meters"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import { seatWith, type Seat } from "./seats"
import { shared } from "./shared"
import { EMPTY, withCupTaken } from "./pot"
import type { GameState, Guest } from "./state"
import { isFetchingCoffee } from "./stays"
import { minutesToWalk } from "./ways"
import type { World } from "./world"
import { lineSteps } from "./speech"

/*
 * Guests come down for a coffee once they want one enough. That is a meter which
 * rises day and night, for each at a rate of their own, until they have had a cup:
 * so all want one in the morning, and some another later. A few never do.
 *
 * They go by the rules of who comes down to sit: see sitting.ts. They have a seat
 * already, and stop at the machine on their way to it. Who has a hangover comes down
 * for one too, and for nothing else. They go one at a time, so
 * that no two are ever at it.
 *
 * The machine is empty every morning, until a player makes coffee. Then there are so
 * many cups in it, and with the last one it is empty again: see pot.ts. Who finds it empty
 * says so, and minds, but once a stay. One of those who phone for a room leaves none in it
 * for anybody: see config/bookings.ts.
 */

/** What they say in front of an empty machine, */
export const NO_COFFEE = [
  ...(["whatKindOfInn", "machineIsEmpty", "onlyWantedOne"] as const),
] as const satisfies readonly LineId[]
/** and now and then as they fill their cup. */
export const PRAISES = [
  ...(["smellsGood", "justWhatINeeded"] as const),
] as const satisfies readonly LineId[]
const LINES: readonly LineId[] = [...NO_COFFEE, ...PRAISES]

/** How much each wants a coffee as the game starts, or as they come, drawn for each but a few. */
export const settleCravings = (
  guests: readonly Guest[],
  drawnBefore: number,
  { coffee, startMinute }: Config,
  /** When that is, in minutes since the game's first midnight. */
  at = startMinute,
): Readonly<{ guests: readonly Guest[]; random: number }> => {
  let random = drawnBefore
  const settled = guests.map((guest): Guest => {
    const drinks = randomBelow(random, 100)
    random = drinks.random
    if (drinks.value < coffee.none) return guest
    const rises = numberIn(coffee.rises, random)
    const level = numberIn(coffee.atStart, rises.random)
    random = level.random
    const craving = { level: level.value, at, rises: rises.value }
    return { ...guest, craving }
  })
  return { guests: settled, random }
}

/** How much somebody wants a coffee, from nothing on. */
export const cravingAt = (
  { craving }: Pick<Guest, "craving">,
  now: number,
  { coffee }: Config,
): number => (craving ? levelAt(craving, now, coffee.full) : 0)

/**
 * Whether somebody would go for a coffee at this time: not late in the day, nor before
 * players have had the time to make it.
 */
export const wantsCoffee = (
  world: World,
  guest: Guest,
  now: number,
  config: Config,
): boolean => {
  const { firstFrom, from, until, fetchFrom } = config.coffee
  const today = dayOf(now, config)
  const minute = minutesIntoDay(now, config)
  const opens = today > 0 ? from : firstFrom
  return (
    world.coffee !== undefined &&
    minute >= opens - aheadBy(guest, config) &&
    minute < until &&
    cravingAt(guest, now, config) >= fetchFrom
  )
}

/**
 * Whether nobody else is at the machine, on the way there, or about to be. Who is held
 * up by somebody in their room isn't: they look again once they have calmed down.
 */
export const isMachineFree = (
  world: World,
  around: Pick<GameState, "guests">,
  { id }: Guest,
  now: number,
  config: Config,
): boolean =>
  !around.guests.some(
    (other) =>
      other.id !== id &&
      (isFetchingCoffee(other) ||
        (other.plan === "stay" &&
          other.seat !== undefined &&
          !isUpset(other.doing) &&
          wantsCoffee(world, other, now, config))),
  )

/** How many minutes it takes to a seat from somewhere, with a stop at the machine. */
export const minutesByMachine = (
  world: World,
  guest: Guest,
  { beside }: Seat,
  config: Config,
): number => {
  const { coffee } = world
  const pace = paceOf(guest, config)
  return coffee
    ? minutesToWalk(world, guest.place, coffee.beside, config, pace) +
        config.coffee.pours +
        minutesToWalk(world, coffee.beside, beside, config, pace)
    : minutesToWalk(world, guest.place, beside, config, pace)
}

/** Somebody whose cup is empty, if they had one. */
export const withoutCup = (guest: Guest): Guest => {
  if (guest.cup === undefined) return guest
  const { cup: _, ...others } = guest
  void _
  return others
}

type Around = Pick<
  GameState,
  "step" | "playFrom" | "guests" | "fixtures" | "random"
>
type Served = Readonly<{ guest: Guest; random: number }>

/** Somebody at the machine who fills a cup. */
const takeCup = (
  world: World,
  { guest, random }: Served,
  step: number,
  now: number,
  config: Config,
): Served => {
  const { pours, lasts, oneInPraises } = config.coffee
  const at = Math.floor(now)
  const drinks = numberIn(lasts, random)
  const praises = randomBelow(drinks.random, oneInPraises)
  const seat = seatWith(world, guest.seat)
  const pace = paceOf(guest, config)
  const walks = seat
    ? minutesToWalk(world, guest.place, seat.beside, config, pace)
    : 0
  const line = PRAISES[step % PRAISES.length]
  return {
    guest: {
      ...guest,
      ...(guest.craving && { craving: { ...guest.craving, level: 0, at } }),
      tired: refreshed(guest, now, config),
      busyUntil: at + pours,
      cup: at + pours + walks + drinks.value,
      ...(praises.value === 0 && { says: { line, since: step } }),
    },
    random: praises.random,
  }
}

/** Somebody who has found the machine empty. They look again when they want to. */
const goWithout = (
  guest: Guest,
  step: number,
  now: number,
  config: Config,
): Guest => {
  const { afterNone } = config.coffee
  const at = Math.floor(now)
  // As good as by chance, as nobody gets there at a set step
  const line = NO_COFFEE[step % NO_COFFEE.length]
  const says = (lineSteps(line, config) * MINUTES_PER_DAY) / config.stepsPerDay
  return {
    ...{ ...guest, noCoffee: true },
    ...(guest.craving && {
      craving: { ...guest.craving, level: afterNone, at },
    }),
    busyUntil: at + Math.ceil(says) + 1,
    says: { line, since: step },
  }
}

/**
 * Somebody who is done at the machine, and goes to their seat: or back up, if they have
 * a hangover and got nothing.
 */
const goOn = ({ busyUntil: _, ...guest }: Guest): Guest => {
  void _
  const { says, ...silent } = guest
  const isOfIt = LINES.some((line) => line === says?.line)
  const next = isOfIt ? silent : guest
  if (!guest.hungover || guest.cup !== undefined)
    return { ...next, plan: "goSit" }
  const { seat: __, ...leaves } = next
  void __
  return { ...leaves, plan: "goUp", doing: "toBed" }
}

/**
 * The guests and the machine after a step, as they fetch a cup from it one at a time,
 * and drink up. Who has found it empty takes one all the same if a player has made
 * some while they stood there.
 */
export const stepCoffee = (
  world: World,
  state: Around,
  config: Config,
): Pick<GameState, "guests" | "fixtures" | "random"> => {
  const { guests, fixtures } = state
  const step = state.step + 1
  const [before, now] = [timeOf(state, config), timeAfter(state, config)]
  const id = world.coffee?.machine
  if (id === undefined) return state
  let { random } = state
  const isNewDay = dayOf(now, config) > dayOf(before, config)
  const { done } = fixtures[id]
  // Who makes coffee just then goes on.
  let machine = isNewDay && done ? EMPTY : fixtures[id]
  const next = guests.map((each): Guest => {
    const isDrunkUp = each.cup !== undefined && now >= each.cup
    const guest = isDrunkUp ? withoutCup(each) : each
    if (guest.plan !== "atMachine") return guest
    const { busyUntil, cup } = guest
    const isDue = busyUntil === undefined || now >= busyUntil
    if (!isDue) return guest
    if (cup === undefined && machine.done) {
      const served = takeCup(
        ...([world, { guest, random }, step, now, config] as const),
      )
      random = served.random
      const { booked } = guest
      const takesAll = booked && config.bookings.callers[booked].fillsUp
      machine = takesAll ? EMPTY : withCupTaken(machine)
      return served.guest
    }
    return busyUntil === undefined
      ? goWithout(guest, step, now, config)
      : goOn(guest)
  })
  return {
    guests: shared(guests, next),
    fixtures:
      machine === fixtures[id] ? fixtures : { ...fixtures, [id]: machine },
    random,
  }
}
