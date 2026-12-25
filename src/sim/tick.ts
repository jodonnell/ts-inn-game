import { stepArrivals, stepBooked } from "./arrivals"
import { stepLuggage } from "./awaiting"
import { stepBookings } from "./bookings"
import { isNight, onlyAway, wakeUp } from "./bedtime"
import { CONFIG, type Config } from "./config"
import { stepCat } from "./cat"
import { stepClocks } from "./clocksBack"
import { stepCheckOuts } from "./checkingOut"
import { turnCart } from "./cart"
import { timeAfter } from "./clock"
import { stepBoards } from "./boards"
import { stepBedWaits, stepBrokenBed } from "./brokenBed"
import { haul } from "./spareBed"
import { stepBreakfast } from "./breakfast"
import { stepCoffee } from "./coffee"
import { stepWebs } from "./cobwebs"
import { stepDays } from "./days"
import { stepDoorClosers } from "./doorClosers"
import { stepFeud } from "./feud"
import { stepFoamMinded } from "./foamMinded"
import { stepFoam } from "./foamSpreads"
import { stepGeyser } from "./geyser"
import { stepGoose } from "./goose"
import { stepGuests } from "./guests"
import { stepShowers } from "./hotWater"
import { inputOf, type Inputs } from "./input"
import { disturbGuests, startleGuests } from "./intruding"
import { heldUp, isHeldUp, stepEnding } from "./stepEnding"
import { stepMorning } from "./stepMorning"
import { stepFire, stepJobs, type Work } from "./jobs"
import { withBedsMade } from "./linen"
import { isLookingOn } from "./ending"
import { stepBlackout } from "./blackout"
import { stepFedUp } from "./fedUp"
import { stepFirstDay } from "./firstDay"
import { stepHandyman } from "./handyman"
import { stepKaraoke } from "./karaoke"
import { stepLeftOpen } from "./leftOpen"
import { stepLeaks } from "./leaks"
import { stepMaid } from "./maid"
import { sumUpTakings } from "./money"
import { stepRooms } from "./makingUp"
import { turnMeters } from "./meters"
import { stepShabbiness } from "./shabbiness"
import { stepMinding } from "./minding"
import { stepPower, stepShouts } from "./outage"
import { stepQuarrel } from "./quarrel"
import { stepOutings } from "./outings"
import { seeOff } from "./mouseOut"
import { stepMouseSeen } from "./mouseSeen"
import { stepMice } from "./panic"
import { stepParrot } from "./parrot"
import { stepPassing } from "./passingBy"
import { stepPhone } from "./phone"
import { stepPriscilla } from "./priscilla"
import { turnRestless } from "./restless"
import { stepRacket } from "./racket"
import { stepRoomWishes } from "./roomWishes"
import { stepReopening } from "./reopening"
import { stepScene } from "./scene"
import { shared } from "./shared"
import { stepShoe } from "./stepShoe"
import { stepSinging } from "./singing"
import { stepSmoke } from "./smoke"
import { sayWhereFrom, stepSmokedOut } from "./smokedOut"
import type { GameState } from "./state"
import { callOut, keepPromises, speakUp } from "./talking"
import { withCupsLeft } from "./cups"
import { stepToddler } from "./toddler"
import { buyAnew, stepThief, stepThiefWaits } from "./thief"
import { stepToilets } from "./toilets"
import { stepRing } from "./stepRing"
import { stepTrouble, stepTroubles } from "./troubles"
import { stepSnow } from "./snowballs"
import { stepWishes } from "./wishes"
import { stepSnacks } from "./snacks"
import { stepStormIn } from "./stormIn"
import { stepStormDamage } from "./stormDamage"
import { stepSeance } from "./seance"
import { stepSitting } from "./sitting"
import { stepSleepwalk } from "./sleepwalking"
import { stepSurprise } from "./surprise"
import { stepSleepers } from "./waking"
import { stepWashingUp } from "./washingUp"
import { stepWeather } from "./weather"
import { stepWalker } from "./walkingWasher"
import { stepWasherNoise } from "./washerNoise"
import type { World } from "./world"
import { hushed } from "./speech"
import { keptRoomsOf } from "./freeRooms"
import { type Stepped, stepPlayer } from "./stepPlayer"
import { settle } from "./settle"

type Tick = (
  world: World,
  state: GameState,
  inputs: Inputs,
  config?: Config,
) => GameState

/** A step in which the inn is held up. Who leaves for good puts down what they have, as ever. */
const stepHeldUp = (
  world: World,
  state: GameState,
  inputs: Inputs,
  config: Config,
): GameState => {
  const next = heldUp(state, inputs, config)
  const stepped = next.players.map((player): Stepped => {
    const isLeaving = inputOf(inputs, player.id).away === "forGood"
    const did = isLeaving ? [{ kind: "leave" as const }] : []
    return { player, worked: null, did }
  })
  return stepped.some(({ did }) => did.length > 0)
    ? { ...next, ...settle(world, next, stepped, config) }
    : next
}

/** What the rules of a step go by besides the state as it is by then. */
type Moment = Readonly<{
  /** The state as the step began. */
  before: GameState
  /** The doors once players had used them, and guests hadn't. */
  pressed: GameState["doors"]
  /** The guests as they were before they walked. */
  atRest: GameState["guests"]
  /** What was worked on. */
  worked: readonly Work[]
  /** What time it is after the step. */
  minutes: number
}>

/** One rule of a step: what it changes of the state so far. */
type Rule<When> = (
  world: World,
  state: GameState,
  config: Config,
  when: When,
) => Partial<GameState>

const follow = <When>(
  rules: readonly Rule<When>[],
  world: World,
  state: GameState,
  config: Config,
  when: When,
): GameState =>
  rules.reduce(
    (now, rule) => ({ ...now, ...rule(world, now, config, when) }),
    state,
  )

/**
 * What happens once players have acted, up to where guests walk. The step isn't counted
 * yet: these rules add it themselves. They are in order, as each goes by what those before
 * it have changed, and draws the random numbers after theirs.
 */
const BEFORE_WALKING: readonly Rule<Pick<Moment, "before" | "worked">>[] = [
  (world, state, config, { worked }) => ({
    guests: stepToilets(world, state, worked, config),
  }),
  (world, state, config) => ({
    guests: stepRoomWishes(world, state, config),
  }),
  // Before guests use doors, which wakes nobody
  (world, state, config, { before }) =>
    stepSleepers(world, before, state, config),
  // While the doors are as players have left them, too
  (world, state, config, { before }) =>
    stepSleepwalk(world, before, state, config),
  // Before anything else that has them leave their room
  stepThief,
  stepSitting,
  stepCoffee,
  stepDays,
  stepMice,
  stepCheckOuts,
  (_, state, config) => stepOutings(state, config),
  stepShowers,
  stepSmokedOut,
  stepTroubles,
  // As the day begins, for those who come to be drawn for its rooms too
  stepReopening,
  stepArrivals,
  stepStormIn,
  stepBooked,
]

/** And what happens after they have walked, with the step counted. These are in order too. */
const AFTER_WALKING: readonly Rule<Moment>[] = [
  stepLuggage,
  (_, state, __, { before }) => ({ cart: turnCart(before.players, state) }),
  (world, state, config, { atRest }) => stepRooms(world, atRest, state, config),
  (world, state, config, { before }) => ({
    guests: disturbGuests(world, before.players, state, config),
  }),
  (world, state, config, { before }) => ({
    guests: startleGuests(world, before.players, state, config),
  }),
  (world, state, config, { before }) =>
    stepSinging(world, before.guests, state, config),
  stepRacket,
  stepKaraoke,
  // Before their meters turn, as it may wake some
  stepWasherNoise,
  (world, state, config) => ({ guests: stepMouseSeen(world, state, config) }),
  stepSnacks,
  (world, state, config) => ({ guests: stepMinding(world, state, config) }),
  stepDoorClosers,
  (world, state, config, { before, pressed }) => ({
    guests: stepLeftOpen(world, before, pressed, state, config),
  }),
  (world, state, config, { before }) => ({
    guests: stepPassing(world, before, state, config),
  }),
  (world, state, config) => ({ guests: stepClocks(world, state, config) }),
  (world, state, config, { before }) =>
    stepPhone(world, before.phone, state, config),
  (world, state, config, { before }) => stepShoe(world, before, state, config),
  stepBookings,
  (_, state, config) => ({ guests: stepWishes(state, config) }),
  (_, state, config) => ({ guests: turnMeters(state, config) }),
  // After the meters, which tell who has just gone to sleep
  (_, state, config, { before }) => ({
    guests: stepBreakfast(before.guests, state, config),
  }),
  (_, state, config, { before }) => ({
    guests: turnRestless(before.guests, state, config),
  }),
  (world, state, config, { worked, minutes }) =>
    stepWebs(world, state, worked, minutes, config),
  (world, state, config, { worked }) => ({
    boards: stepBoards(world, state, worked, config),
  }),
  (_, state, config, { worked }) => stepPower(state, worked, config),
  (world, state, config, { worked }) => ({
    foam: stepFoam(world, state, worked, config),
  }),
  (world, state, config) => ({ guests: stepFoamMinded(world, state, config) }),
  (world, state, config, { worked }) => stepSmoke(world, state, worked, config),
  (world, state, config, { worked }) =>
    stepWashingUp(world, state, worked, config),
  (world, state, config) => ({ guests: stepShabbiness(world, state, config) }),
  (world, state, config) => ({ guests: stepShouts(world, state, config) }),
  (world, state, config) => ({ guests: stepSurprise(world, state, config) }),
  (world, state, config) => ({ guests: stepQuarrel(world, state, config) }),
  (world, state, config) => ({ guests: stepFedUp(world, state, config) }),
  (world, state, config) => ({ players: stepBlackout(world, state, config) }),
  (world, state, config, { before }) =>
    stepParrot(world, before, state, config),
  stepCat,
  (world, state, config) => ({ players: sayWhereFrom(world, state, config) }),
  stepMaid,
  stepHandyman,
  (world, state, config, { before }) => stepFeud(world, before, state, config),
  stepMorning,
  (_, state, config) => wakeUp(state, config),
  (_, state, config) => sumUpTakings(state, config),
  stepStormDamage,
  stepTrouble,
  (world, state, config, { worked }) => stepRing(world, state, worked, config),
  stepLeaks,
  stepBrokenBed,
  (_, state, config, { before }) => buyAnew(before.guests, state, config),
]

/**
 * One step of play. Everyone chooses what to do from the state as the step began, so their order
 * doesn't matter for walking, doors or work. It matters only when several act
 * on the same shared thing: see `settle`.
 */
const stepPlay = (
  world: World,
  state: GameState,
  inputs: Inputs,
  config: Config,
): GameState => {
  const stepped = state.players.map((player) =>
    stepPlayer(
      world,
      state,
      hushed(player, state.step, config),
      inputOf(inputs, player.id),
      config,
    ),
  )
  const worked = stepped.flatMap(({ player, worked }) =>
    worked ? [{ by: player.id, ...worked }] : [],
  )
  const now = state.step + 1
  const minutes = timeAfter(state, config)
  const done = settle(world, state, stepped, config)
  const settled = { ...done, ...haul(world, state.players, done, config) }
  const promised = keepPromises(world, settled, state)
  const kept = keptRoomsOf(world, state)
  const asked = speakUp(world, promised, now, config, kept)
  const called = { ...state, ...callOut(world, asked, now, config) }
  const jobs = stepJobs(world, called, worked, config)
  const acted = {
    ...withBedsMade(world, called, called.fixtures, jobs.fixtures, worked),
    ...jobs,
    fire: stepFire(state, worked, minutes, config),
  }
  const about = follow(BEFORE_WALKING, world, acted, config, {
    ...{ before: state, worked },
  })
  const walked = {
    ...{ ...about, ...stepGuests(world, about, config), step: now },
    cups: withCupsLeft(world, state.guests, about, config),
  }
  const seenOff = {
    ...walked,
    players: shared(state.players, seeOff(world, state.mice, walked)),
  }
  const after = follow(AFTER_WALKING, world, seenOff, config, {
    ...{ before: state, pressed: called.doors, atRest: about.guests },
    ...{ worked, minutes },
  })
  // None of those, as they take something out of the state once they are over
  const dried = stepGeyser(world, after, worked, config)
  const parked = stepWalker(world, dried, worked, config)
  const held = stepSeance(world, parked, worked, config)
  const waited = stepThiefWaits(stepBedWaits(world, held, config), config)
  return stepPriscilla(world, waited, config)
}

/**
 * Runs one step of the game, or many of a night that everybody sleeps through. It
 * returns a new state, sharing what didn't change, and never writes to anything it
 * is given.
 */
export const tick: Tick = (world, state, inputs, config = CONFIG) => {
  if (state.playFrom === null) return stepScene(state, inputs, config)
  const given = isLookingOn(state, config) ? onlyAway(inputs) : inputs
  const played = isHeldUp(state, config)
    ? stepHeldUp(world, state, given, config)
    : stepPlay(world, state, given, config)
  const tucked = stepToddler(world, played, config)
  const chased = stepSnow(world, stepGoose(world, tucked, config), config)
  const struck = stepWeather(stepFirstDay(world, chased, config), config)
  let next = stepEnding(world, struck, config)
  if (!isNight(state)) return next
  for (let i = 1; i < config.bedtime.nightSteps && isNight(next); i += 1) {
    next = stepPlay(world, next, onlyAway(inputs), config)
  }
  return next
}
