import { isBarOpen, isBarTime } from "./bar"
import { freeSeats, isShut, nextInVisit, ordered, settledUp } from "./barVisits"
import { dayOf, MINUTES_PER_DAY, timeOf } from "./clock"
import type { Config } from "./config"
import { isPowerOut } from "./power"
import { numberIn, randomBelow, seedRandom } from "./random"
import { seatWith } from "./seats"
import type { GameState, Town, Townsperson } from "./state"
import { isReeking } from "./stench"
import { isStormedIn } from "./storm"
import { walkToGoal } from "./strolling"
import type { Place, World } from "./world"

/*
 * People from the town, who come into the bar for a drink. In the evening they come in from the
 * street one after another, go by the lobby and the passage without stopping at the desk, take
 * a seat in the bar if one is free, and order, drink and pay as guests do there: see barVisits.ts
 * and barWork.ts. Then they go home.
 *
 * They are no guests: they have no room and no key, and give no stars. They are in the state of
 * the bar, with random numbers of their own, so that nothing else that is drawn changes with
 * them. An inn without a bar has nothing of it.
 */

/** Somebody with the state around them, as they use doors and random numbers. */
type Turn = Readonly<{
  who: Townsperson | null
  doors: GameState["doors"]
  random: number
}>

/** Them a step further towards somewhere in the inn. */
const walk = (
  world: World,
  state: GameState,
  { through: before, ...who }: Townsperson,
  goal: Place,
  config: Config,
) => {
  const at = { place: who.place, through: before }
  const { place, through, doors } = walkToGoal(world, state, at, goal, config)
  const moved: Townsperson = { ...who, place, ...(through && { through }) }
  const isThere = !through && place.x === goal.x && place.y === goal.y
  return { moved, isThere, doors }
}

/** Somebody on their way in: to right inside the bar, where they look round for a seat, and to that. */
const comeIn = (
  world: World,
  state: GameState,
  who: Townsperson,
  random: number,
  config: Config,
): Turn => {
  const seat = seatWith(world, who.seat)
  const { entrance } = world.rooms[world.bar!].markers
  const goal = seat?.beside ?? entrance
  const { moved, isThere, doors } = walk(world, state, who, goal, config)
  if (!isThere) return { who: moved, doors, random }
  if (seat)
    return {
      who: { ...moved, place: seat.down, does: "sits", since: state.step },
      doors,
      random,
    }
  const free = freeSeats(world, state)
  if (free.length === 0) return { who: moved, doors, random }
  const drawn = randomBelow(random, free.length)
  return {
    who: { ...moved, seat: free[drawn.value].id },
    doors,
    random: drawn.random,
  }
}

/** Whether something is so wrong in the inn that nobody stays who doesn't have to. */
const isUnbearable = (
  { smoke, geyser, fumes }: GameState,
  bar: string,
  config: Config,
): boolean =>
  (smoke?.thick ?? 0) >= config.smoke.drivesOut ||
  geyser !== undefined ||
  isReeking({ fumes }, bar)

/** Whether nobody comes out for a drink, for that or as it is dark there or storms. */
const isKeptHome = (
  state: GameState,
  bar: string,
  now: number,
  config: Config,
): boolean =>
  state.smoke !== null ||
  isPowerOut(state) ||
  isStormedIn(state, now) ||
  isUnbearable(state, bar, config)

/** Whether they are to go home, as it is late or nobody is up who could serve them. */
const isTimeToGo = (
  state: GameState,
  { bar: { day } }: Townsperson,
  now: number,
  config: Config,
): boolean => {
  const { closes, town } = config.bar
  return (
    isShut(state, now, config) ||
    now >= day * MINUTES_PER_DAY + closes - town.homeBefore
  )
}

/** Somebody who gets up from their seat to go home, */
const getUp = (who: Townsperson, since: number): Townsperson => ({
  ...{ ...who, does: "rises", since },
  bar: settledUp(who.bar),
})

/** or who goes from where they are. */
const goHome = (who: Townsperson, since: number): Townsperson => {
  const { seat: _, ...others } = who
  void _
  return { ...others, does: "leaves", since }
}

const sitOn = (
  world: World,
  state: GameState,
  who: Townsperson,
  random: number,
  config: Config,
): Turn => {
  const { doors, step } = state
  const now = timeOf(state, config)
  const isOver =
    isTimeToGo(state, who, now, config) ||
    isUnbearable(state, world.bar!, config)
  const next = isOver
    ? "hadEnough"
    : nextInVisit(world, state, who.bar, !isPowerOut(state), now, config)
  switch (next) {
    case "goesOn":
      return { who, doors, random }
    case "orders": {
      const { visit, random: after } = ordered(who.bar, step, random)
      return { who: { ...who, bar: visit }, doors, random: after }
    }
    case "inVain":
    case "hadEnough":
      return { who: getUp(who, step), doors, random }
  }
}

/** Somebody who gets up: once they stand beside their seat, they go. */
const rise = (
  world: World,
  { doors, step }: GameState,
  who: Townsperson,
  random: number,
  config: Config,
): Turn => {
  if (step - who.since < config.riseSteps) return { who, doors, random }
  const place = seatWith(world, who.seat)?.beside ?? who.place
  return { who: { ...goHome(who, step), place }, doors, random }
}

const leave = (
  world: World,
  state: GameState,
  who: Townsperson,
  random: number,
  config: Config,
): Turn => {
  const { moved, isThere, doors } = walk(
    ...([world, state, who, world.wayOut!, config] as const),
  )
  return { who: isThere ? null : moved, doors, random }
}

const TURNS = { comes: comeIn, sits: sitOn, rises: rise, leaves: leave }

const stepOne = (
  ...[world, state, who, random, config]: Parameters<typeof comeIn>
): Turn => {
  const { bar } = config
  const now = timeOf(state, config)
  const latest = who.bar.day * MINUTES_PER_DAY + bar.closes + bar.town.goneAfter
  if (now >= latest) return { who: null, doors: state.doors, random }
  const isToTurn =
    who.does === "comes" &&
    (isTimeToGo(state, who, now, config) ||
      isKeptHome(state, world.bar!, now, config))
  const goes = isToTurn ? goHome(who, state.step) : who
  return TURNS[goes.does](world, state, goes, random, config)
}

/** The town on an evening that has begun. */
const thisEvening = (
  { bar, step }: GameState,
  now: number,
  config: Config,
): Town => {
  const day = dayOf(now, config)
  const { town } = bar!
  if (town?.day === day) return town
  const { random, people } = town ?? {
    random: seedRandom(step ^ 0x70a),
    people: [],
  }
  return { random, day, came: 0, next: Math.floor(now), people }
}

/** The next one, if it is time for them. */
const letIn = (
  world: World,
  state: GameState,
  town: Town,
  now: number,
  config: Config,
): Town => {
  const { come, lastComes, most, looks } = config.bar.town
  const { closes } = config.bar
  const until = town.day * MINUTES_PER_DAY + closes - lastComes
  if (now < town.next || now >= until || town.came >= come) return town
  if (isShut(state, now, config)) return town
  if (isKeptHome(state, world.bar!, now, config)) return town
  const came = town.came + 1
  const gap = Math.max(2, (until - now) / (come - town.came))
  const range = { from: Math.floor(gap / 2), to: Math.ceil(gap * 1.5) }
  const wait = numberIn(range, town.random)
  const will = numberIn(most, wait.random)
  const look = numberIn(looks, will.random)
  const who: Townsperson = {
    ...{ id: `town-${town.day}-${came}`, look: look.value },
    ...{ place: world.wayOut!, does: "comes", since: state.step },
    bar: { day: town.day, most: will.value },
  }
  return {
    ...{ ...town, came, random: look.random },
    next: Math.floor(now) + wait.value,
    people: [...town.people, who],
  }
}

/** The bar and the doors after a step of everybody from the town. */
export const stepTown = (
  world: World,
  state: GameState,
  config: Config,
): Partial<Pick<GameState, "bar" | "doors">> => {
  const { bar } = state
  if (!bar || world.bar === undefined || !world.wayOut) return {}
  const now = timeOf(state, config)
  const isOn = isBarOpen(state, config) && isBarTime(now, config)
  if (!isOn && !bar.town?.people.length) return {}
  const town = isOn ? thisEvening(state, now, config) : bar.town!
  const about = letIn(world, state, town, now, config)
  const after = about.people.reduce<GameState>(
    (around, who) => {
      const { town: before } = around.bar!
      const turn = stepOne(world, around, who, before!.random, config)
      if (turn.who === who) return around
      const people = before!.people.flatMap((each) =>
        each !== who ? [each] : turn.who ? [turn.who] : [],
      )
      return {
        ...{ ...around, doors: turn.doors },
        bar: { ...bar, town: { ...before!, random: turn.random, people } },
      }
    },
    about === bar.town ? state : { ...state, bar: { ...bar, town: about } },
  )
  return { bar: after.bar, doors: after.doors }
}
