import { isBarOpen, isBarTime, whoIsInBar } from "./bar"
import { freeSeats, isShut, nextInVisit, ordered, settledUp } from "./barVisits"
import { hasRoomToSpare, welcomeFromTown } from "./arrivals"
import {
  dayOf,
  minutesIntoDay,
  MINUTES_PER_DAY,
  timeOf,
  weekdayOf,
} from "./clock"
import type { Config } from "./config"
import type { RegularId } from "./config/bar"
import type { LineId } from "./dialogue"
import { isPowerOut } from "./power"
import { numberIn, randomBelow, seedRandom } from "@/src/shared/sim/random"
import { seatWith, type Seat } from "./seats"
import { shared } from "./shared"
import type { GameState, Town, Townsperson } from "./state"
import { isSaidBy } from "./speech"
import { isReeking } from "./stench"
import { isStormedIn } from "./storm"
import { REGULARS } from "./townRegulars"
import { walkToGoal } from "./strolling"
import { askToHush, keepQuiet, singOn, type HushTap } from "./singing"
import { distance, isInStreet, roomAt, type Place, type World } from "./world"

/*
 * People from the town, who come into the bar for a drink. In the evening they come in from the
 * street one after another, go by the lobby and the passage without stopping at the desk, take
 * a seat in the bar if one is free, and order, drink and pay as guests do there: see barVisits.ts
 * and barWork.ts. Then they go home.
 *
 * They are no guests: they have no room and no key, and give no stars. They are in the state of
 * the bar, with random numbers of their own, so that nothing else that is drawn changes with
 * them. An inn without a bar has nothing of it.
 *
 * How many come follows what they say of the bar: more after an evening on which they were
 * served, and fewer after one on which they waited in vain.
 */

/**
 * What they say: as they come into the lobby, so that nobody runs to the desk for them, as they
 * find no seat, and as they go.
 */
export const TOWN_LINES = {
  passes: ["townJustBar", "townDontGetUp", "townNoBags"],
  ...({ withThem: "townWithThem", full: "townFull" } as const),
  leaves: ["townGoodNight", "townHomeToBed"],
  ...({ waited: "townWaited", nobody: "barNobody" } as const),
  ...({ notTonight: "townNotTonight", snores: "townSnores" } as const),
  ...({ woken: "townWoken", wantsRoom: "townWantsRoom" } as const),
} as const satisfies Readonly<Record<string, LineId | readonly LineId[]>>

const saying = (who: Townsperson, line: LineId, since: number) => ({
  ...who,
  says: { line, since },
})

/** Somebody with the state around them, as they use doors and random numbers. */
type Turn = Readonly<{
  who: Townsperson | null
  doors: GameState["doors"]
  random: number
  /** Whether they go after a drink, or have waited in vain, as they get up. */
  was?: "pleased" | "vain"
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

/** Them as they come into the lobby, where they say what they are here for. */
const announced = (
  world: World,
  before: Townsperson,
  who: Townsperson,
  step: number,
  random: number,
): Readonly<{ who: Townsperson; random: number }> => {
  const lobby = roomAt(world, world.desk)
  const isNew =
    roomAt(world, before.place) !== lobby && roomAt(world, who.place) === lobby
  if (!isNew) return { who, random }
  if (who.regular) {
    const { passes } = REGULARS[who.regular]
    const line = passes[who.bar.day % passes.length]
    return { who: saying(who, line, step), random }
  }
  if (who.with !== undefined)
    return { who: saying(who, TOWN_LINES.withThem, step), random }
  const drawn = randomBelow(random, TOWN_LINES.passes.length)
  const line = TOWN_LINES.passes[drawn.value]
  return { who: saying(who, line, step), random: drawn.random }
}

/** The seat that somebody takes of those that are free: the nearest to who they came with. */
const seatFor = (
  world: World,
  { bar }: GameState,
  who: Townsperson,
  free: readonly Seat[],
  random: number,
): Readonly<{ seat: Seat; random: number }> => {
  const friend = bar!.town!.people.find(({ id }) => id === who.with)
  const beside = seatWith(world, friend?.seat)
  if (!beside) {
    const { value, random: after } = randomBelow(random, free.length)
    return { seat: free[value], random: after }
  }
  const far = ({ down }: Seat) => distance(down, beside.down)
  const seat = free.reduce((one, other) =>
    far(other) < far(one) ? other : one,
  )
  return { seat, random }
}

/** Somebody on their way in: to right inside the bar, where they look round for a seat, and to that. */
const comeIn = (
  world: World,
  state: GameState,
  who: Townsperson,
  random: number,
  config: Config,
): Turn => {
  const { step } = state
  // The second of two is a little behind.
  if (step < who.since) return { who, doors: state.doors, random }
  const seat = seatWith(world, who.seat)
  const { entrance } = world.rooms[world.bar!].markers
  const goal = seat?.beside ?? entrance
  const { moved, isThere, doors } = walk(world, state, who, goal, config)
  if (!isThere) return { ...announced(world, who, moved, step, random), doors }
  if (seat)
    return {
      who: { ...moved, place: seat.down, does: "sits", since: step },
      doors,
      random,
    }
  const free = freeSeats(world, state)
  if (free.length === 0) {
    const leaves = goHome(moved, step)
    return { who: saying(leaves, TOWN_LINES.full, step), doors, random }
  }
  const takes = seatFor(world, state, moved, free, random)
  return {
    who: { ...moved, seat: takes.seat.id },
    doors,
    random: takes.random,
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

const isDrunk = ({ bar }: Townsperson, config: Config) =>
  (bar.had ?? 0) >= config.bar.drunkFrom

/** Somebody who gets up from their seat to go home, drunk or not, */
const getUp = (
  who: Townsperson,
  since: number,
  config: Config,
): Townsperson => ({
  ...{ ...who, does: "rises", since },
  bar: settledUp(who.bar),
  ...(isDrunk(who, config) && { tipsy: { voice: "loudly" } }),
})

/** or who goes from where they are. */
const goHome = (who: Townsperson, since: number): Townsperson => {
  const { seat: _, ...others } = who
  void _
  return { ...others, does: "leaves", since }
}

/** The same for who has slept in their seat, and has been told so or woke by themselves. */
const wake = (who: Townsperson, since: number, config: Config): Townsperson =>
  saying(getUp(who, since, config), TOWN_LINES.woken, since)

/** The bar once a player has woken somebody there. */
export const wakeInBar = (
  bar: GameState["bar"],
  id: string,
  since: number,
  config: Config,
): GameState["bar"] => {
  if (!bar?.town) return bar
  const { town } = bar
  const people = town.people.map((who) =>
    who.id === id && who.bar.asleep ? wake(who, since, config) : who,
  )
  return { ...bar, town: { ...town, people: shared(town.people, people) } }
}

/** Whether a room is there for somebody who has had a drink, and isn't drunk, if they want one. */
const isForRoom = (
  world: World,
  state: GameState,
  who: Townsperson,
  now: number,
  config: Config,
): boolean =>
  !who.regular &&
  who.bar.had !== undefined &&
  !state.noVacancy &&
  minutesIntoDay(now, config) < config.bar.town.asksUntil &&
  hasRoomToSpare(world, state, who.bar.day, config)

/** Somebody who has had enough, or is to go: they get up with a word, or fall asleep there. */
const haveEnough = (
  world: World,
  state: GameState,
  who: Townsperson,
  random: number,
  config: Config,
): Turn => {
  const { doors, step } = state
  const now = timeOf(state, config)
  const { dozes, wantsRoom } = config.bar.town
  const isOver =
    isTimeToGo(state, who, now, config) ||
    isUnbearable(state, world.bar!, config)
  const isKept = isKeptHome(state, world.bar!, now, config)
  const was = who.bar.had ? { was: "pleased" as const } : {}
  const luck = randomBelow(random, 100)
  const drawn = randomBelow(luck.random, TOWN_LINES.leaves.length)
  const turn = (next: Townsperson): Turn => ({
    ...{ who: next, doors, random: drawn.random },
    ...was,
  })
  const goes = getUp(who, step, config)
  if (isKept) return turn(saying(goes, TOWN_LINES.notTonight, step))
  if (isDrunk(who, config)) {
    if (isOver || luck.value >= dozes) return turn(goes)
    const sleeps = {
      ...who,
      bar: { ...settledUp(who.bar), asleep: true as const },
    }
    return turn(saying(sleeps, TOWN_LINES.snores, step))
  }
  const asks =
    !isOver &&
    luck.value < wantsRoom &&
    isForRoom(world, state, who, now, config)
  if (asks)
    return turn(
      saying({ ...goes, wantsRoom: true }, TOWN_LINES.wantsRoom, step),
    )
  // Such as that they were only warming up
  if (who.says && !isSaidBy(who.says, step, config)) return turn(goes)
  const line = who.regular
    ? REGULARS[who.regular].leaves
    : TOWN_LINES.leaves[drawn.value]
  return turn(saying(goes, line, step))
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
  if (who.bar.asleep) {
    if (isOver) return { who: wake(who, step, config), doors, random }
    const isQuiet =
      !who.says || step >= who.says.since + config.bar.town.snoresEvery
    const sleeps = isQuiet ? saying(who, TOWN_LINES.snores, step) : who
    return { who: sleeps, doors, random }
  }
  const next = isOver
    ? "hadEnough"
    : nextInVisit(world, state, who.bar, !isPowerOut(state), now, config)
  switch (next) {
    case "goesOn":
      return { who, doors, random }
    case "orders": {
      const { regular } = who
      const usual = regular && config.bar.town.regulars[regular].drink
      const next = ordered(who.bar, step, random, usual)
      const orders = { ...who, bar: next.visit }
      const line = regular && REGULARS[regular].orders[who.bar.had ?? 0]
      return {
        ...{ who: line ? saying(orders, line, step) : orders, doors },
        random: next.random,
      }
    }
    case "inVain": {
      const isAlone = whoIsInBar(world, state).length === 0
      const line = isAlone ? TOWN_LINES.nobody : TOWN_LINES.waited
      const goes = saying(getUp(who, step, config), line, step)
      return { who: goes, doors, random, was: "vain" }
    }
    case "hadEnough":
      return haveEnough(world, state, who, random, config)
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

/** Who is drunk a line further in their song, or quiet, as they were asked to be. */
const sing = (
  world: World,
  who: Townsperson,
  step: number,
  config: Config,
): Townsperson => {
  const { tipsy, says, place } = who
  if (!tipsy || isInStreet(world, place)) return who
  if (!tipsy.voice) return keepQuiet(who, tipsy, step, config)
  const isSaying = says && !isSaidBy(says, step, config)
  return isSaying ? who : singOn(who, tipsy.voice, step, config)
}

/** On their way home. Who sings is slower. */
const leave = (
  world: World,
  state: GameState,
  who: Townsperson,
  random: number,
  config: Config,
): Turn => {
  const paced = who.tipsy
    ? { ...config, guestSpeed: config.singing.speed }
    : config
  const { moved, isThere, doors } = walk(
    ...([world, state, who, world.wayOut!, paced] as const),
  )
  const goes = isThere ? null : sing(world, moved, state.step, config)
  return { who: goes, doors, random }
}

/** The bar once a player has asked somebody from the town to keep it down. */
export const hushTown = (
  bar: GameState["bar"],
  tap: HushTap,
  since: number,
): GameState["bar"] => {
  if (!bar?.town) return bar
  const people = askToHush(bar.town.people, tap, since)
  return people === bar.town.people
    ? bar
    : { ...bar, town: { ...bar.town, people } }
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
  const goes = isToTurn
    ? saying(goHome(who, state.step), TOWN_LINES.notTonight, state.step)
    : who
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
  const { come } = config.bar.town
  const next = Math.floor(now)
  if (!town) {
    const random = seedRandom(step ^ 0x70a)
    return { random, day, came: 0, next, word: come.begins, people: [] }
  }
  const { random, people, pleased = 0, vain = 0 } = town
  const word = town.word + Math.sign(pleased - vain)
  return {
    ...{ random, people, day, came: 0, next },
    word: Math.max(0, Math.min(come.byWord.length - 1, word)),
  }
}

/** How many come on the evening of a day, with word having got so far round. */
export const howManyCome = (
  { players }: Pick<GameState, "players">,
  word: number,
  day: number,
  config: Config,
): number => {
  const { byWord, weekend, alone, most } = config.bar.town.come
  const isWeekend = ["friday", "saturday"].includes(weekdayOf(day))
  const isAlone = players.filter(({ away }) => !away).length < 2
  const percent = (isWeekend ? weekend : 100) * (isAlone ? alone : 100)
  return Math.min(most, Math.round((byWord[word] * percent) / 10_000))
}

/** The town with one more on their way, as they are drawn, maybe with who has just set off. */
const withComer = (
  world: World,
  { guests }: Pick<GameState, "guests">,
  town: Town,
  since: number,
  config: Config,
  friend?: Townsperson,
): Town => {
  const { most, looks, regulars, regularly } = config.bar.town
  const came = town.came + 1
  const will = numberIn(most, town.random)
  // Nobody is there twice, if it can be helped.
  const all = Array.from(
    { length: looks.to - looks.from },
    (_, i) => looks.from + i,
  )
  const isFree = (look: number) =>
    ![...town.people, ...guests].some((who) => who.look === look)
  const free = all.some(isFree) ? all.filter(isFree) : all
  const look = randomBelow(will.random, free.length)
  const { been = [] } = town
  const missing = (Object.keys(regulars) as RegularId[]).filter(
    (id) => !been.includes(id),
  )
  const chance = randomBelow(look.random, 100)
  const which = randomBelow(chance.random, Math.max(1, missing.length))
  const regular = chance.value < regularly ? missing[which.value] : undefined
  const who: Townsperson = {
    id: `town-${town.day}-${came}`,
    look: regular ? regulars[regular].look : free[look.value],
    ...(regular && { regular }),
    ...{ place: world.wayOut!, does: "comes", since },
    bar: { day: town.day, most: will.value },
    ...(friend && { with: friend.id }),
  }
  return {
    ...town,
    ...{ came, random: which.random, people: [...town.people, who] },
    ...(regular && { been: [...been, regular] }),
  }
}

/** The next one, or two, if it is time for them. */
const letIn = (
  world: World,
  state: GameState,
  town: Town,
  now: number,
  config: Config,
): Town => {
  const { lastComes, pairs, apartSteps } = config.bar.town
  const until = town.day * MINUTES_PER_DAY + config.bar.closes - lastComes
  const left = howManyCome(state, town.word, town.day, config) - town.came
  if (now < town.next || now >= until || left <= 0) return town
  if (isShut(state, now, config)) return town
  if (isKeptHome(state, world.bar!, now, config)) return town
  const chance = randomBelow(town.random, 100)
  const isPair = chance.value < pairs && left > 1
  const gap = Math.max(2, ((until - now) * (isPair ? 2 : 1)) / left)
  const range = { from: Math.floor(gap / 2), to: Math.ceil(gap * 1.5) }
  const wait = numberIn(range, chance.random)
  const drawn = {
    ...{ ...town, random: wait.random },
    next: Math.floor(now) + wait.value,
  }
  const one = withComer(world, state, drawn, state.step, config)
  return isPair
    ? withComer(
        ...([world, state, one, state.step + apartSteps, config] as const),
        one.people.at(-1),
      )
    : one
}

/** The bar and the doors after a step of everybody from the town. */
export const stepTown = (
  world: World,
  state: GameState,
  config: Config,
): Partial<GameState> => {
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
      const { was } = turn
      const tally = was && { [was]: (before![was] ?? 0) + 1 }
      const next: Town = {
        ...{ ...before!, random: turn.random, people },
        ...tally,
      }
      const later = {
        ...{ ...around, doors: turn.doors },
        bar: { ...bar, town: next },
      }
      return who.wantsRoom && !turn.who
        ? { ...later, ...welcomeFromTown(world, later, who.look, config) }
        : later
    },
    about === bar.town ? state : { ...state, bar: { ...bar, town: about } },
  )
  const { guests, arrivals, random, luggage, doors } = after
  return { bar: after.bar, doors, guests, arrivals, random, luggage }
}
