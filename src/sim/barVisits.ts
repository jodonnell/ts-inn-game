import { isBarOpen, isBarSeat, isBarTime, whoIsInBar } from "./bar"
import { getUp, headOut } from "./days"
import { MINUTES_PER_DAY, dayOf, minutesIntoDay, timeAfter } from "./clock"
import type { Config } from "./config"
import { isHangoverTime } from "./hangovers"
import { getTipsy } from "./singing"
import { bedtimeOf } from "./meters"
import { isWorkday } from "./purposes"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import { canComeDown, type Around } from "./routine"
import { takenSeats, type Seat, type Seated } from "./seats"
import { replaced } from "./shared"
import type { Drink, GameState, Guest } from "./state"
import { isReeking } from "./stench"
import { staysInFor } from "./stories/company"
import type { World } from "./world"

/*
 * Guests in the bar. In the evening those who are up in their rooms, and have nothing else to
 * do, come down one after another: more of them while somebody tends it. Each takes a seat
 * and orders, waits for a while, drinks, and orders again until they have had enough. Who
 * gets nothing goes up again and minds nothing, as do all once it closes, or all players
 * sleep. Who has to work on the next day, or has a hangover, doesn't come at all.
 *
 * They go there and back by the plans of who sits in the lobby: see sitting.ts.
 */

const DRINKS: readonly Drink[] = ["whiskey", "beer", "cocktail"]

type State = Around & Pick<GameState, "bar" | "stories">
type Visit = NonNullable<Guest["bar"]>
type Drawn = Readonly<{ guest: Guest; random: number }>

/** What is left of a visit once they are on their way: no order, and no glass. */
export const settledUp = ({
  wants: _,
  since: __,
  until: ___,
  asleep: ____,
  ...visit
}: Visit) => {
  void [_, __, ___, ____]
  return visit
}

/** Whether somebody has the time for a drink, before they go to bed or out. */
const hasTimeForDrink = (guest: Guest, now: number, config: Config) =>
  now + config.bar.leavesBefore <=
  Math.min(bedtimeOf(guest, config), guest.outing?.at ?? Infinity)

/** Whether nobody can be served any more: it is late, or everybody who could sleeps. */
export const isShut = (
  { players }: Pick<State, "players">,
  now: number,
  config: Config,
): boolean => {
  return (
    !isBarTime(now, config) ||
    players.every(({ inBed, away }) => inBed !== undefined || away)
  )
}

/** Whether somebody up in their room would come down now for a drink. */
const isUpForDrink = (
  state: State,
  guest: Guest,
  isTended: boolean,
  now: number,
  config: Config,
): boolean => {
  const { room, plan, doing, bar } = guest
  if (room === null || plan !== "stay" || guest.seat !== undefined) return false
  if (doing !== "reading" && doing !== "working") return false
  // Once in an evening, and again if they got nothing, but not to find nobody there
  if (bar && (bar.had !== undefined || !isTended)) return false
  if (guest.hungover || guest.shift || guest.hiccups) return false
  // Nobody could bring them what they wait for, unless a player has found the time for the bar.
  if (guest.wants && !isTended) return false
  if (state.party?.guest === guest.id || staysInFor(state, guest)) return false
  return (
    !isWorkday(guest, dayOf(now, config) + 1, config) &&
    canComeDown(state, guest, now, config) &&
    hasTimeForDrink(guest, now, config)
  )
}

/** The seats there that nobody has, or is on the way to. */
export const freeSeats = (
  { barSeats = [] }: World,
  state: Seated,
): readonly Seat[] => {
  const taken = takenSeats(state)
  return barSeats.filter(({ id }) => !taken.has(id))
}

/** The next one who comes down, if it is time for that and there is somebody. */
const letIn = (world: World, state: State, now: number, config: Config) => {
  const { comes, most } = config.bar
  const { bar, guests } = state
  if (!bar || isShut(state, now, config) || world.bar === undefined)
    return state
  const isTended = whoIsInBar(world, state).length > 0
  const wait = isTended ? comes.tended : comes.untended
  const { next = 0 } = bar
  // Whoever begins to tend it has somebody come soon.
  if (now < next && next - now <= wait.to) return state
  const drawn = numberIn(wait, state.random)
  const later = {
    ...state,
    bar: { ...bar, next: Math.floor(now) + drawn.value },
    random: drawn.random,
  }
  if (now < next || isReeking(state, world.bar)) return later
  const { closes, lastComes } = config.bar
  if (minutesIntoDay(now, config) >= closes - lastComes) return later
  const seats = freeSeats(world, state)
  const up = guests.filter((guest) =>
    isUpForDrink(state, guest, isTended, now, config),
  )
  if (seats.length === 0 || up.length === 0) return later
  const who = randomBelow(later.random, up.length)
  const where = randomBelow(who.random, seats.length)
  const will = numberIn(most, where.random)
  const guest = up[who.value]
  const comesDown: Guest = {
    ...headOut(guest, "goSit"),
    seat: seats[where.value].id,
    bar: { day: dayOf(now, config), most: will.value },
  }
  return {
    ...later,
    random: will.random,
    guests: replaced(guests, guest, comesDown),
  }
}

/** Somebody who gets up from their seat to go back to their room, drunk or not. */
const goUp = (
  guest: Guest,
  visit: Visit,
  random: number,
  config: Config,
): Drawn => {
  const { busyUntil: _, ...others } = guest
  void _
  const up: Guest = {
    ...{ ...others, plan: "goUp", doing: getUp("seat", "toBed") },
    bar: settledUp(visit),
  }
  if ((visit.had ?? 0) < config.bar.drunkFrom) return { guest: up, random }
  const drawn = getTipsy(config, random)
  return { guest: { ...up, tipsy: drawn.tipsy }, random: drawn.random }
}

/**
 * What comes next for who sits there with a visit: they go on waiting or drinking, have waited
 * in vain, have had enough, or order.
 */
export const nextInVisit = (
  world: World,
  { step, players }: Pick<State, "step" | "players">,
  { wants, since = step, until, had = 0, most }: Visit,
  hasTime: boolean,
  now: number,
  config: Config,
): "goesOn" | "inVain" | "hadEnough" | "orders" => {
  const { patience } = config.bar
  if (until !== undefined && now < until) return "goesOn"
  if (wants !== undefined) {
    const isTended = whoIsInBar(world, { players }).length > 0
    const waits = isTended ? patience.tended : patience.untended
    const waited = ((step - since) * MINUTES_PER_DAY) / config.stepsPerDay
    return waited < waits ? "goesOn" : "inVain"
  }
  return had >= most || !hasTime ? "hadEnough" : "orders"
}

/** A visit with what they order next, which is drawn unless they always have the same. */
export const ordered = (
  visit: Visit,
  since: number,
  random: number,
  usual?: Drink,
) => {
  const drawn = randomBelow(random, DRINKS.length)
  const next: Visit = {
    ...{ ...settledUp(visit), wants: usual ?? DRINKS[drawn.value] },
    since,
  }
  return { visit: next, random: drawn.random }
}

/** Somebody who sits there a step longer, orders, drinks up, or goes. */
const sitOn = (
  world: World,
  state: State,
  guest: Guest,
  visit: Visit,
  now: number,
  config: Config,
): Drawn => {
  const { random, step } = state
  const leaves = () => goUp(guest, visit, random, config)
  // Smoke has everybody get up: see smokedOut.ts.
  if (isShut(state, now, config) || guest.busyUntil === 0) return leaves()
  const hasTime = hasTimeForDrink(guest, now, config)
  switch (nextInVisit(world, state, visit, hasTime, now, config)) {
    case "goesOn":
      return { guest, random }
    case "hadEnough":
      return leaves()
    case "inVain": {
      const next = leaves()
      if (whoIsInBar(world, state).length > 0) return next
      const says = { line: "barNobody", since: step } as const
      return { ...next, guest: { ...next.guest, says } }
    }
    case "orders": {
      const next = ordered(visit, step, random)
      return { guest: { ...guest, bar: next.visit }, random: next.random }
    }
  }
}

/** The same for who has been there today, wherever they are. */
const goOn = (
  world: World,
  state: State,
  guest: Guest,
  visit: Visit,
  now: number,
  config: Config,
): Drawn => {
  const { random } = state
  const { plan, doing, seat } = guest
  if (visit.day < dayOf(now, config) && plan === "stay") {
    const { bar: _, ...rested } = guest
    void _
    const isIll =
      (visit.had ?? 0) >= config.bar.drunkFrom && isHangoverTime(now, config)
    return {
      guest: isIll ? { ...rested, hungover: true, drank: true } : rested,
      random,
    }
  }
  if (plan === "sit" && doing === "sitting" && isBarSeat(world, seat))
    return sitOn(world, state, guest, visit, now, config)
  // Something else has had them get up.
  const isOver = visit.wants !== undefined || visit.until !== undefined
  return {
    guest: isOver ? { ...guest, bar: settledUp(visit) } : guest,
    random,
  }
}

/** The guests as they begin a step, with those who come to the bar, sit there and go. */
export const stepBar = (
  world: World,
  state: State,
  config: Config,
): Partial<GameState> => {
  const { bar, guests } = state
  if (!bar) return {}
  const now = timeAfter(state, config)
  if (!isBarOpen(state, config)) return {}
  const been = guests.some((guest) => guest.bar)
    ? guests.reduce<State>((around, guest) => {
        if (!guest.bar) return around
        const next = goOn(world, around, guest, guest.bar, now, config)
        return next.guest === guest
          ? around
          : {
              ...around,
              random: next.random,
              guests: replaced(around.guests, guest, next.guest),
            }
      }, state)
    : state
  const next = letIn(world, been, now, config)
  const { random } = next
  return next === state ? {} : { bar: next.bar, random, guests: next.guests }
}
