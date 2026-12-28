import { isNight, isSleepingOff, onlyAway } from "@/src/sim/bedtime"
import { minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { inputOf, NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { momentOf } from "@/src/shared/sim/state"
import type { StreetState } from "@/src/outside/town/sim/state"
import { heldOf } from "@/src/sim/loose"
import type { Player } from "@/src/sim/state"
import type { WholeState } from "./state"
import { isInStreet, type World } from "@/src/sim/world"
import { actOf, doAct, talksOn } from "./acts"
import { stepBarter } from "./barter"
import { stepBreakfast } from "./breakfastTime"
import { INN_ALONE, TOWN_CONFIG } from "./config"
import {
  keptSeatsOf,
  released,
  stepBakersDay,
  stepBread,
  stepLeaver,
  stepLook,
  stepPatient,
  withHeld,
  withoutTheirCalls,
} from "./home"
import { DAY } from "@/src/outside/town/sim/hours"
import { comeHome, goOut } from "./leaving"
import { withoutLuxuries } from "./luxuries"
import { stepFavors } from "./favors"
import { stepLeaving } from "@/src/outside/town/sim/leaving"
import { NIGHT } from "@/src/outside/town/sim/numbers"
import { stepEvents } from "./events/draw"
import { stepGenerator } from "./generator"
import type { Town } from "./state"
import { stepChest } from "./storeroom"
import { stepSupplies } from "./supplies"
import { withStray } from "@/src/outside/town/sim/stray"
import { stepStreet } from "@/src/outside/town/sim/stepStreet"
import { watched, withMeanwhile } from "./meanwhile"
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
  const step = night?.first && !isInOpening(town) ? night.began : state.step
  return minutesIntoDay(timeOf({ ...state, step }, config), config)
}

/** Without the report on the day, and what comes after it: the town has no bills. */
const withoutPages = (player: Player): Player => {
  if (player.reads === undefined && player.page === undefined) return player
  const { reads: _, page: __, ...rest } = player
  void [_, __]
  return rest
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

/** Whether all go out now, and since when somebody waits for that. */
const stepDoor = (
  world: World,
  state: WholeState,
  { waits, errands = [] }: Town,
  config: Config,
): Readonly<{ waits?: number; goes: boolean }> => {
  const minute = nightMinute(state, config)
  if (minute < DAY.opens || minute >= DAY.closes) return { goes: false }
  // Nobody leaves without the other, nor takes them out of bed after a fall.
  if (state.players.some(isSleepingOff)) return { goes: false }
  const there = state.players.filter(({ away }) => !away)
  const ready = there.filter(
    ({ id, place, inBed }) =>
      inBed === undefined && isInStreet(world, place) && !errands.includes(id),
  )
  if (ready.length === 0) return { goes: false }
  const since = waits ?? state.step
  const goes = ready.length === there.length || state.step - since >= DAY.waits
  return { waits: since, goes }
}

/** The inn a step on, in which nobody takes the seat of the baker, or of who is held. */
const stepInn = (
  inn: Inn,
  before: WholeState,
  inputs: Inputs,
  config: Config,
): WholeState => {
  const kept = keptSeatsOf(before.town, before.guests)
  if (!kept.keptSeats) return inn(before, inputs, config)
  const next: WholeState & typeof kept = inn(
    { ...before, ...kept },
    inputs,
    config,
  )
  const { keptSeats: _, ...rest } = next
  void _
  return rest
}

const stepInside = (
  world: World,
  was: WholeState,
  inputs: Inputs,
  inn: Inn,
  config: Config,
): WholeState => {
  const at = stepChest(world, was, inputs, config)
  const acted = stepActs(world, at.state, at.inputs, config)
  const before = acted.state
  const wasNight = isNight(before)
  const town = before.town!
  const stepped = withoutLuxuries(
    withoutTheirCalls(stepInn(inn, before, acted.inputs, config), town),
    town,
  )
  const now = timeOf(stepped, config)
  const isThanked = town.patient?.thanked && !was.town!.patient?.thanked
  const isTold = was.town!.teller !== undefined && town.teller === undefined
  const free = [
    ...(isThanked ? [town.patient!.id] : []),
    ...(isTold ? [was.town!.teller!] : []),
  ]
  const guests = withHeld(before.guests, stepped.guests, town).map((guest) =>
    free.includes(guest.id) ? released(guest, now, config) : guest,
  )
  const isSame =
    guests.length === stepped.guests.length &&
    guests.every((guest, i) => guest === stepped.guests[i])
  const players = stepped.players.map(withoutPages)
  const kept: WholeState = {
    ...stepped,
    guests: isSame ? stepped.guests : guests,
    players: players.every((each, i) => each === stepped.players[i])
      ? stepped.players
      : players,
  }
  const paid = stepBarter(world, was.guests, { ...kept, town }, config)
  const patient = stepPatient(world, paid, paid.town!, config)
  const better = stepGenerator(
    stepSupplies(stepBreakfast(world, patient, config), config),
    config,
    // Many go by at once while everybody sleeps.
    stepped.step - was.step,
  )
  const eventful = stepEvents(world, was, better, config)
  const about = stepBakersDay(
    ...([world, eventful, eventful.town!, wasNight, config] as const),
  )
  const baked = stepBread(about, stepFavors(world, about, config), config)
  const { waits: _, errands: __, ...rest } = baked
  void [_, __]
  const told = stepLook(world, about, stepLeaver(before, about, rest))
  const errands = errandsOf(world, about, baked)
  const door = { ...baked, errands }
  const { waits, goes } = stepDoor(world, about, door, config)
  const talks = talksOn(world, about, told.talks, config, inputs)
  const rests = restingStill(about, baked, inputs)
  const next: Town = {
    ...told,
    talks,
    rests: rests.length === baked.rests.length ? baked.rests : rests,
    ...(errands.length > 0 && { errands }),
    ...(waits !== undefined && { waits }),
  }
  return goes ? goOut(about, next) : watched({ ...about, town: next })
}

/** All of them as away, for the inn to go on without anybody. */
const nobody = ({ players }: WholeState, inputs: Inputs): Inputs =>
  Object.fromEntries(
    players.map(({ id }) => {
      const { away = "briefly" as const } = inputOf(inputs, id)
      return [id, { ...NO_INPUT, away }]
    }),
  )

/** The inn after a step out there, in which it does as many of its own as it is fast. */
const stepAlone = (
  world: World,
  state: WholeState,
  inputs: Inputs,
  inn: Inn,
  config: Config,
  percent: number,
): WholeState => {
  const { yard, town, ahead: _, ...rest } = state
  void _
  const { night, ...home } = town!
  const moment = momentOf(state)
  const stepsBy = (many: number) => Math.floor((many * percent) / 100)
  const went = moment - night!.began
  const steps = stepsBy(went + 1) - stepsBy(went)
  const given = nobody(state, inputs)
  let now: WholeState = { ...rest, town: home }
  for (let i = 0; i < steps; i += 1)
    now = stepInside(world, now, given, inn, config)
  const ahead = moment + 1 - now.step
  return {
    ...{ ...now, yard, town: { ...now.town!, night } },
    ...(ahead !== 0 && { ahead }),
  }
}

/** A step out there, and one of the inn, which nobody minds meanwhile. */
const stepOutside = (
  world: World,
  state: WholeState,
  inputs: Inputs,
  inn: Inn,
  config: Config,
  percent: number,
): WholeState => {
  const was = { yard: state.yard!, night: state.town!.night! }
  const map = mapOf(state.town!.map)
  const step = momentOf(state)
  const street = stepStreet(map, was, step, inputs)
  const out = withStray(map, street, inputs, step + 1)
  const alone = stepAlone(world, state, inputs, inn, config, percent)
  const town = alone.town!
  const next = { ...alone, yard: out.yard }
  const { phase } = out.yard
  const home = (how: "home" | "dawn" | "down") =>
    comeHome(world, next, town, out.night, how, config)
  if (phase.kind === "lost" && momentOf(next) - phase.since >= NIGHT.lost)
    return home("down")
  if (nightMinute(next, config) >= DAY.dawn) return home("dawn")
  const { night, goesIn } = stepLeaving(map, out)
  if (goesIn) return home("home")
  return { ...next, town: { ...town, night: { ...out.night, ...night } } }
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
  /** How fast the inn goes on while all are out, in percent. */
  percent = INN_ALONE,
): WholeState => {
  const config = TOWN_CONFIG
  if (town.night && state.yard)
    return stepOutside(world, state, inputs, inn, config, percent)
  let now = stepInside(world, state, inputs, inn, config)
  if (!areAllResting(state, config)) return now
  const still = onlyAway(inputs)
  for (let i = 1; i < DAY.restSteps && areAllResting(now, config); i += 1)
    now = stepInside(world, now, still, inn, config)
  if (areAllResting(now, config)) return now
  return { ...now, town: { ...now.town!, rests: [] } }
}
