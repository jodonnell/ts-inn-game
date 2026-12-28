import { isNight, isSleepingOff, onlyAway } from "@/src/sim/bedtime"
import { minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Hearing } from "@/src/sim/talking"
import type { BadAir } from "@/src/sim/badAir"
import type { Config } from "@/src/sim/config"
import { inputOf, NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import type { StreetState } from "@/src/outside/town/sim/state"
import type { LivingIn } from "@/src/sim/livingIn"
import { heldOf } from "@/src/sim/loose"
import type { WholeState } from "./state"
import { isInStreet, type World } from "@/src/sim/world"
import { actOf, doAct, talksOn } from "./acts"
import { badAirOf, stepAir } from "./air"
import {
  knowingOf,
  stepBarter,
  toldMeanwhile,
  withTips,
  type Tip,
} from "./barter"
import { stepBreakfast } from "./breakfastTime"
import { TOWN_CONFIG } from "./config"
import {
  hungUp,
  released,
  stepBread,
  stepLeaver,
  stepLook,
  stepPatient,
  withHeld,
  withoutTheirCalls,
} from "./home"
import { isAtIt, keptSeatsOf, staffAtInn, stepResidents } from "./residents"
import { worldOf } from "@/src/sim/wings"
import { stepChefsBreakfast } from "./chefsBreakfast"
import { stepDinners, withDinnerBrought, withFeastPaid } from "./dinner"
import { withoutReports } from "./shopByDay"
import { DAY } from "@/src/outside/town/sim/hours"
import { comeIn, goOut } from "./leaving"
import { withoutLuxuries } from "./luxuries"
import { stepFavors } from "./favors"
import { stepErrands } from "@/src/outside/town/sim/errands"
import { stepLeaving } from "@/src/outside/town/sim/leaving"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { stepNoAir } from "./noAir"
import { stepEvents } from "./events/draw"
import { stepCleaning } from "./events/filter"
import { neededOutside } from "./events/fever"
import { withSought } from "./events/seeking"
import { withWalked } from "./events/walkAlong"
import { stepGenerator } from "./generator"
import { building } from "./projects"
import type { Town } from "./state"
import { stepChest } from "./looking"
import { putAllAway } from "./storeroom"
import { stepTeller } from "./teller"
import { withStoriesOut } from "./stories/out"
import { stepStories } from "./stories/step"
import { stepSupplies } from "./supplies"
import { isSurging, withSurges } from "./surge"
import { withStray } from "@/src/outside/town/sim/stray"
import { stepStreet } from "@/src/outside/town/sim/stepStreet"
import { watched, withMeanwhile } from "./meanwhile"
import { asInStreet, elsewhereOf, isOut } from "./people"
import { mapOf } from "@/src/outside/town/sim/theMap"

/*
 * A step of a game in which there is a town: outside, or at the inn, which goes by its own
 * rules as ever, with what the town adds before and after them.
 */

/** A step of the inn by all of its rules. */
type Inn = (state: WholeState, inputs: Inputs, config: Config) => WholeState

/** Whether it is the opening, in which the clock doesn't go: see opening.ts. */
export const isInOpening = (town: StreetState["town"]): boolean =>
  town !== undefined && "opening" in town

/**
 * What time it is, in minutes after the midnight before: at night it goes on past the next one.
 * It stands still on the first trip, which has no hurry, whatever time it gets at the inn.
 */
export const nightMinute = (
  { town, ...state }: Pick<StreetState, "step" | "town">,
  config: Config,
): number => {
  const { night } = town ?? {}
  const step = night?.first ? night.began : state.step
  return minutesIntoDay(timeOf({ ...state, step }, config), config)
}

/** What players do that has to do with the town, and what they do besides. */
const stepActs = (
  world: World,
  state: WholeState,
  inputs: Inputs,
  config: Config,
): Readonly<{ state: WholeState; inputs: Inputs }> => {
  let now = state
  const others: Record<string, Inputs[string]> = { ...inputs }
  for (const { id } of state.players) {
    const input = inputOf(inputs, id)
    if (!input.interactPressed || input.away) continue
    const player = now.players.find((each) => each.id === id)!
    const act = actOf(world, now, player, config)
    if (!act) continue
    // In passing they are only greeted, and E that is held goes on to work.
    if (act.kind === "sell" && (input.moveX !== 0 || input.moveY !== 0))
      continue
    now = doAct(world, now, id, act, config)
    others[id] = { ...input, interactPressed: false, interactHeld: false }
  }
  return { state: now, inputs: others }
}

/** Who lies down by day gets up again as soon as they do anything. */
const restingStill = (state: WholeState, town: Town, inputs: Inputs) =>
  town.rests.filter((id) => {
    const { moveX, moveY, away } = inputOf(inputs, id)
    const player = state.players.find((each) => each.id === id)
    return player && !away && moveX === 0 && moveY === 0
  })

/**
 * Who is in the street only with a bag for the big bin. They stay so
 * until they are inside again, for nobody to be off into the town as soon as the bag is gone.
 */
const errandsOf = (
  world: World,
  { players, bags }: WholeState,
  { errands = [] }: Town,
): readonly string[] =>
  players.flatMap(({ id, place }) =>
    isInStreet(world, place) && (errands.includes(id) || heldOf(bags, id))
      ? [id]
      : [],
  )

/** Who goes out now: whoever is at the front door and up. Nobody waits there for anybody. */
const goersOf = (
  world: World,
  state: WholeState,
  { errands = [] }: Town,
  config: Config,
): readonly string[] => {
  const minute = nightMinute(state, config)
  if (minute < DAY.opens || minute >= DAY.closes) return []
  return state.players
    .filter(
      ({ id, place, inBed, away }) =>
        !away &&
        !isOut(state, id) &&
        inBed === undefined &&
        isInStreet(world, place) &&
        !errands.includes(id),
    )
    .map(({ id }) => id)
}

/**
 * The inn a step on, in which nobody takes the seat of who lives here, or is held, no hours
 * go by at once while somebody is out, guests are told how bad the air is, and
 * its staff that they work.
 */
const stepInn = (
  world: World,
  inn: Inn,
  before: WholeState,
  inputs: Inputs,
  config: Config,
): WholeState => {
  const known: Hints = {
    ...keptSeatsOf(before.town, before.guests),
    ...elsewhereOf(before),
    ...badAirOf(before),
    ...(before.town && hearingOf(before.town)),
    ...staffAtInn(world, before, config),
  }
  if (Object.keys(known).length === 0) return inn(before, inputs, config)
  const next: WholeState & Hints = inn({ ...before, ...known }, inputs, config)
  const { keptSeats: _, isUpElsewhere: __, badAir: ___, ...others } = next
  const { hearing: ____, atInn: _____, ...rest } = others
  void [_, __, ___, ____, _____]
  return rest
}
/** Who hears somebody of the town out, so that nobody at the desk talks to them meanwhile. */
const hearingOf = ({ talks, events }: Town): Hearing => {
  const hearing = Object.keys({ ...talks, ...events?.talks })
  return hearing.length > 0 ? { hearing } : {}
}
/** What the inn is told for a step, and never keeps. */
type Hints = ReturnType<typeof keptSeatsOf> &
  ReturnType<typeof elsewhereOf> &
  LivingIn &
  BadAir &
  Hearing

/** With all put away for who leaves the game for good, for the others to have it. */
const withoutGone = (state: WholeState, inputs: Inputs): WholeState => {
  const town = state.players
    .filter(
      ({ id }) => !isOut(state, id) && inputOf(inputs, id).away === "forGood",
    )
    .reduce((now, { id }) => putAllAway(now, id), state.town!)
  return town === state.town ? state : { ...state, town }
}

/** A step of the inn, and who goes out of it now. */
type Inside = Readonly<{ state: WholeState; goers: readonly string[] }>

const stepInside = (
  whole: World,
  was: WholeState,
  inputs: Inputs,
  inn: Inn,
  config: Config,
): Inside => {
  const at = stepChest(whole, withoutGone(was, inputs), inputs, config)
  const cleaned = stepCleaning(whole, at.state, at.inputs, config)
  const acted = stepActs(whole, cleaned.state, cleaned.inputs, config)
  const before = { ...acted.state, town: stepTeller(acted.state.town!) }
  const wasNight = isNight({ ...before, ...elsewhereOf(before) })
  const { town } = before
  const stepped = withoutLuxuries(
    withoutTheirCalls(
      stepInn(whole, building(inn), before, acted.inputs, config),
      town,
    ),
    town,
  )
  // A wing may just have opened.
  const world = worldOf(whole, stepped)
  const now = timeOf(stepped, config)
  const { fever } = was.town!.events ?? {}
  const isWell = fever?.isUp && !town.events?.fever
  const isTold = was.town!.teller !== undefined && town.teller === undefined
  const free = [
    ...(isWell ? [fever.who] : []),
    ...(isTold ? [was.town!.teller!] : []),
  ]
  const guests = withHeld(before.guests, stepped.guests, town).map((guest) =>
    free.includes(guest.id) ? released(guest, now, config) : guest,
  )
  const isSame =
    guests.length === stepped.guests.length &&
    guests.every((guest, i) => guest === stepped.guests[i])
  const kept = withoutReports({
    ...stepped,
    guests: isSame ? stepped.guests : guests,
  })
  const paid = stepBarter(world, was.guests, kept, config)
  const patient = stepPatient(world, paid, paid.town!, config)
  const supplied = stepSupplies(stepBreakfast(world, patient, config), config)
  const served = stepDinners(supplied, inputs, config)
  const ate = withFeastPaid(
    ...([was.guests, withDinnerBrought(served, config), config] as const),
  )
  // Many go by at once while everybody sleeps.
  const many = stepped.step - was.step
  const better = stepAir(
    stepGenerator(ate, config, many),
    ...([config, many] as const),
  )
  const breathed = stepNoAir(world, better, config)
  const eventful = hungUp(stepEvents(world, was, breathed, config))
  const storied = stepStories(world, eventful, config)
  const moved = stepResidents(world, storied, wasNight, config)
  const cooks = isAtIt(moved, "auguste", config)
  const about = stepChefsBreakfast(world, moved, cooks, config)
  const baked = stepBread(about, stepFavors(world, about, config), config)
  const { errands: _, ...rest } = baked
  void _
  const told = stepLook(world, about, stepLeaver(before, about, rest))
  const errands = errandsOf(world, about, baked)
  const goers = goersOf(world, about, { ...baked, errands }, config)
  const talks = talksOn(world, about, told.talks, config, inputs)
  const rests = restingStill(about, baked, inputs)
  const next: Town = {
    ...told,
    talks,
    rests: rests.length === baked.rests.length ? baked.rests : rests,
    ...(errands.length > 0 && { errands }),
  }
  return { state: withSurges(watched({ ...about, town: next })), goers }
}

const goingOut = ({ state, goers }: Inside): WholeState =>
  goers.length > 0 ? goOut(state, state.town!, false, goers) : state

/**
 * Those who are out as away, for the inn to go on without them. If somebody else minds it, what
 * they had in hand is put down for them.
 */
const withoutThoseOut = (state: WholeState, inputs: Inputs): Inputs => {
  const isMinded = state.players.some(
    ({ id }) => !isOut(state, id) && inputOf(inputs, id).away !== "forGood",
  )
  const how = isMinded ? "forGood" : "briefly"
  const out = state.players.flatMap(({ id }) => {
    const { away = how } = inputOf(inputs, id)
    return isOut(state, id) ? [[id, { ...NO_INPUT, away }] as const] : []
  })
  return { ...inputs, ...Object.fromEntries(out) }
}

/** What becomes of the inn meanwhile, and what was told there of the street. */
type Meantime = Inside & Readonly<{ told: readonly Tip[] }>

/** The inn after a step while somebody is out, with those who are at it. */
const stepMeanwhile = (
  world: World,
  { yard: _, town, ...rest }: WholeState,
  inputs: Inputs,
  inn: Inn,
  config: Config,
): Meantime => {
  void _
  const { night, ...home } = town!
  const state: WholeState = { ...rest, town: knowingOf(home, night!) }
  const given = withoutThoseOut(state, inputs)
  const { state: next, goers } = stepInside(world, state, given, inn, config)
  const { town: after, told } = toldMeanwhile(home, next.town!)
  // Somebody has only now come to need something from out there.
  const needed = neededOutside(home).length > 0 ? [] : neededOutside(after)
  return {
    ...{ state: { ...next, town: after }, goers },
    told: [...told, ...needed],
  }
}

/**
 * The state on the first trip, as somebody comes home from it: the inn has stood still, so it is
 * just after they left there. Only `step` has gone on, for who fights and for the link.
 */
const asTheyLeft = (state: WholeState): WholeState => {
  const { night } = state.town!
  return night?.first ? { ...state, step: night.began + 1 } : state
}

/** A step out there, and one of the inn by its rules, or by none. On the first trip it has none. */
const stepOutside = (
  world: World,
  state: WholeState,
  inputs: Inputs,
  inn: Inn | null,
  config: Config,
): WholeState => {
  const was = { yard: state.yard!, night: state.town!.night! }
  const map = mapOf(state.town!.map)
  const now = state.step + 1
  const left = stepErrands(map, was, inputs, now)
  const street = stepStreet(
    ...([map, left.street, state.step, left.inputs, isSurging(state)] as const),
  )
  const out = withStray(map, street, inputs, now)
  const {
    state: inside,
    goers,
    told,
  }: Meantime = inn && !was.night.first
    ? stepMeanwhile(world, state, inputs, inn, config)
    : { state: { ...state, step: state.step + 1 }, goers: [], told: [] }
  const { night, goIn } = stepLeaving(map, out)
  const people = asInStreet(inside.town!.people, out)
  const next: WholeState = {
    ...{ ...inside, yard: out.yard },
    town: {
      ...inside.town!,
      people,
      night: withTips({ ...out.night, ...night }, told),
    },
  }
  return goingOut({
    state: comingIn(
      world,
      withStoriesOut(withWalked(world, withSought(next)), config),
      goIn,
      inputs,
      config,
    ),
    goers,
  })
}

/** The state once whoever comes home now has. */
const comingIn = (
  world: World,
  state: WholeState,
  goIn: readonly string[],
  inputs: Inputs,
  config: Config,
): WholeState => {
  const { fighters, phase } = state.yard!
  const all = Object.keys(fighters)
  // The street stands still once it is lost, but whose window is back can still help.
  const isBack = (id: string) =>
    !fighters[id].down && inputOf(inputs, id).away === undefined
  if (phase.kind === "lost" && all.some(isBack)) {
    const fight = { kind: "fight", since: state.step } as const
    const yard = { ...state.yard!, phase: fight }
    return comingIn(world, { ...state, yard }, goIn, inputs, config)
  }
  const home = (
    now: WholeState,
    ids: readonly string[],
    how: "home" | "dawn" | "down",
  ) => (ids.length > 0 ? comeIn(world, asTheyLeft(now), ids, how, config) : now)
  // Whoever is only away for a moment, and on their feet, stays out there.
  const lie = all.filter((id) => fighters[id].down)
  const isOver = phase.kind === "lost" && state.step - phase.since >= NIGHT.lost
  if (isOver && lie.length > 0) return home(state, lie, "down")
  if (nightMinute(state, config) >= DAY.dawn) return home(state, all, "dawn")
  // Who won't be back is brought in, for nothing to wait for them. On the first trip all are.
  const isGone = (id: string) =>
    !state.town!.night!.first &&
    !goIn.includes(id) &&
    inputOf(inputs, id).away === "forGood"
  const gone = all.filter(isGone)
  const fell = gone.filter((id) => fighters[id].down)
  const walk = [...goIn, ...gone.filter((id) => !fell.includes(id))]
  return home(home(state, fell, "down"), walk, "home")
}

/** The state once only the street has gone a step on, for who sees nothing of the inn. */
export const stepStreetAlone = (
  world: World,
  state: WholeState,
  inputs: Inputs,
): WholeState => stepOutside(world, state, inputs, null, TOWN_CONFIG)

/** The state once only the inn has gone a step on, for who sees nothing of the street. */
export const stepInnAlone = (
  world: World,
  state: WholeState,
  inputs: Inputs,
  inn: Inn,
): WholeState => {
  const { yard } = state
  const { night } = state.town!
  const {
    state: next,
    goers,
    told,
  } = stepMeanwhile(...([world, state, inputs, inn, TOWN_CONFIG] as const))
  return goingOut({
    state: {
      ...next,
      yard,
      town: { ...next.town!, night: withTips(night!, told) },
    },
    goers,
  })
}

/** Whether all who are there rest, and it isn't evening yet. */
const areAllResting = (state: WholeState, config: Config): boolean => {
  const { rests = [] } = state.town ?? {}
  if (rests.length === 0) return false
  const minute = minutesIntoDay(timeOf(state, config), config)
  const there = state.players.filter(({ away }) => !away)
  return (
    minute < DAY.rests &&
    there.every((each) => rests.includes(each.id) || isSleepingOff(each))
  )
}

/** One step, or many of a day that everybody rests through, and what is told after a trip. */
export const stepTown = (...step: Parameters<typeof stepsOf>): WholeState =>
  withMeanwhile(stepsOf(...step), TOWN_CONFIG)

const stepsOf = (
  world: World,
  state: WholeState,
  town: Town,
  inputs: Inputs,
  inn: Inn,
): WholeState => {
  const config = TOWN_CONFIG
  if (town.night && state.yard)
    return stepOutside(world, state, inputs, inn, config)
  const step = (now: WholeState, given: Inputs) =>
    goingOut(stepInside(world, now, given, inn, config))
  let now = step(state, inputs)
  if (!areAllResting(state, config)) return now
  const still = onlyAway(inputs)
  for (let i = 1; i < DAY.restSteps && areAllResting(now, config); i += 1)
    now = step(now, still)
  if (areAllResting(now, config)) return now
  return { ...now, town: { ...now.town!, rests: [] } }
}
