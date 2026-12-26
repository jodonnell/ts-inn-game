import { letBatIn, stepBat } from "./bat"
import { stepBar } from "./barVisits"
import { stepBarWork } from "./barWork"
import { stepAlarms } from "./alarms"
import { stepArrivals, stepBooked } from "./arrivals"
import { stepLuggage } from "./awaiting"
import { stepBookings } from "./bookings"
import { stepAwaited } from "./awaited"
import { stepAstray } from "./astray"
import { isNight, onlyAway, stepRoused, wakeUp } from "./bedtime"
import { CONFIG, type Config } from "./config"
import { stepBus } from "./bus"
import { stepCat } from "./cat"
import { stepClocks } from "./clocksBack"
import { stepCheckOuts } from "./checkingOut"
import { turnCart } from "./cart"
import { timeAfter } from "./clock"
import { stepBeeScare, stepStings } from "./beeScare"
import { stepBees } from "./bees"
import { stepBoards } from "./boards"
import { stepJunk } from "./junk"
import { stepCheese } from "./cheese"
import { stepBreakfast } from "./breakfast"
import { stepChoir } from "./choir"
import { sleepOn, stepBedWaits, stepBrokenBed } from "./brokenBed"
import { haul } from "./spareBed"
import { stepCoffee } from "./coffee"
import { stepCold, stepFire } from "./cold"
import { stepWebs } from "./cobwebs"
import { stepDays } from "./days"
import { stepClaimants } from "./doubleBooked"
import { stepDoorClosers, withoutShut } from "./doorClosers"
import { stepFeud } from "./feud"
import { stepEnvy } from "./envy"
import { stepGoods, withGoodsPutAway } from "./goods"
import { stepEarly } from "./earlyGuest"
import { stepDog } from "./dog"
import { stepTruck } from "./garbage"
import { stepFoamMinded } from "./foamMinded"
import { stepFoam } from "./foamSpreads"
import { stepGeyser } from "./geyser"
import { stepGoose } from "./goose"
import { stepGooseReturns } from "./gooseReturns"
import { stepHen } from "./hen"
import { stepGuests } from "./guests"
import { beginHiccups, stepHiccups } from "./hiccups"
import { stepShowers } from "./hotWater"
import { inputOf, type Inputs } from "./input"
import { disturbGuests, startleGuests } from "./intruding"
import { heldUp, isHeldUp, stepEnding } from "./stepEnding"
import { stepMorning } from "./stepMorning"
import { stepJobs, type Work } from "./jobs"
import { withBedsMade } from "./linen"
import { isLookingOn } from "./ending"
import { stepBlackout } from "./blackout"
import { stepFedUp } from "./fedUp"
import { stepFirstDay } from "./firstDay"
import { stepChef } from "./chef"
import { stepCleaners } from "./cleaners"
import { stepHandyman } from "./handyman"
import { stepKaraoke } from "./karaoke"
import { stepLeftOpen } from "./leftOpen"
import { stepInspector } from "./inspector"
import { stepLockedIn, stepStuck } from "./lockedIn"
import { stepLeaks } from "./leaks"
import { stepMaid } from "./maid"
import { sumUpTakings, withCheats } from "./money"
import { stepPorter } from "./porter"
import { stepRooms } from "./makingUp"
import { turnMeters } from "./meters"
import { stepShabbiness } from "./shabbiness"
import { stepNap } from "./naps"
import { stepMinding } from "./minding"
import { stepPlumber } from "./plumber"
import { stepPower, stepShouts } from "./outage"
import { stepQuarrel } from "./quarrel"
import { stepOstranders } from "./ostranders"
import { stepNumbers } from "./numbers"
import { stepOutings } from "./outings"
import { seeOff } from "./mouseOut"
import { stepMouseSeen } from "./mouseSeen"
import { stepMice } from "./panic"
import { stepParrot } from "./parrot"
import { endWalks, stepPassing } from "./passingBy"
import { noteGuests, noteLast } from "./pace"
import { stepPhone } from "./phone"
import { stepRaccoon } from "./raccoon"
import { stepPriscilla } from "./priscilla"
import { turnRestless } from "./restless"
import { stepRacket } from "./racket"
import { stepRoomWishes } from "./roomWishes"
import { stepReservation } from "./reservation"
import { stepReopening } from "./reopening"
import { stepRustling } from "./rustling"
import { stepScene } from "./scene"
import { shared, withChanges } from "./shared"
import { stepSlipping } from "./slipping"
import { stepBob } from "./stepBob"
import { stepBox } from "./stepBox"
import { stepOtherLobby } from "./stepOtherLobby"
import { stepShoe } from "./stepShoe"
import { stepSinging } from "./singing"
import { stepReek } from "./reek"
import { stepSkunk } from "./skunk"
import { airOut, stepStench } from "./stench"
import { stepOnTheFloor } from "./onTheFloor"
import { stepSmoke } from "./smoke"
import { sayWhereFrom, stepSmokedOut } from "./smokedOut"
import type { GameState } from "./state"
import { callOut, keepPromises, speakUp } from "./talking"
import { withCupsLeft } from "./cups"
import { stepToddler } from "./toddler"
import { buyAnew, stepThief, stepThiefWaits } from "./thief"
import { stepUnpacking } from "./unpacking"
import { stepTown } from "./townspeople"
import { stepToilets } from "./toilets"
import { stepTrevor } from "./trevor"
import { stepNotes } from "./reviewer"
import { stepRing } from "./stepRing"
import { stepStories } from "./stories/step"
import { stepTrouble, stepTroubles } from "./troubles"
import { stepVanished } from "./vanished"
import { stepValuer } from "./valuer"
import { stepSnow } from "./snowballs"
import { stepWishes } from "./wishes"
import { stepSnacks } from "./snacks"
import { stepStuckBell } from "./stuckBell"
import { stepBellAsks } from "./stuckBellAsks"
import { stepBellHeard } from "./stuckBellHeard"
import { stepStormIn } from "./stormIn"
import { stepStormDamage } from "./stormDamage"
import { stepSitIn } from "./sitIn"
import { stepFeud as stepNotSpeaking } from "./notSpeaking"
import { stepSeance } from "./seance"
import { stepSitting } from "./sitting"
import { stepSleepwalk } from "./sleepwalking"
import { stepSurprise } from "./surprise"
import { stepParty } from "./surpriseParty"
import { stepPressing } from "./pressing"
import { stepSleepers } from "./waking"
import { stepWashingUp } from "./washingUp"
import { stepWeather } from "./weather"
import { stepWontLeave } from "./wontLeave"
import { stepTwoSingers } from "./twoSingers"
import { stepWedding } from "./wedding"
import { stepWalker } from "./walkingWasher"
import { stepWasherNoise } from "./washerNoise"
import { grow } from "./wings"
import type { World } from "./world"
import { hushed } from "./speech"
import { keptRoomsOf } from "./freeRooms"
import { type Stepped, stepPlayer } from "./stepPlayer"
import { settle } from "./settle"
import { stepSent, stepWrongHook } from "./wrongHook"
import { stepTown as stepTownAround } from "./town/step"
import { stepYard } from "./town/stepYard"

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
  worked: readonly (Work & Readonly<{ by: string }>)[]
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
    (now, rule) => withChanges(now, rule(world, now, config, when)),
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
  // Once it is known what is done by this step, and before anybody is woken or minds
  (world, state, config) => ({ guests: stepAwaited(world, state, config) }),
  // Before guests use doors, which wakes nobody
  (world, state, config, { before }) =>
    stepSleepers(world, before, state, config),
  stepBellAsks,
  (world, state, config) => ({ guests: stepEarly(world, state, config) }),
  // While the doors are as players have left them, too
  (world, state, config, { before }) =>
    stepSleepwalk(world, before, state, config),
  // Before anything else that has them leave their room
  stepThief,
  stepSitting,
  // Before days.ts has them do something else up there
  stepBar,
  // Before anybody else takes the seat
  beginHiccups,
  stepCoffee,
  // Before they would do something else, or go down
  stepWontLeave,
  stepDays,
  stepMice,
  (world, state, config, { before }) =>
    stepTrevor(world, before.players, state, config),
  (world, state, config, { before }) =>
    stepBat(world, before.players, state, config),
  stepCheckOuts,
  (_, state, config) => stepOutings(state, config),
  stepBeeScare,
  stepShowers,
  stepSmokedOut,
  stepTroubles,
  stepVanished,
  stepGoods,
  // As the day begins, for those who come to be drawn for its rooms too
  stepReopening,
  noteLast,
  stepArrivals,
  stepBooked,
  stepReservation,
  stepStormIn,
]

/** And what happens after they have walked, with the step counted. These are in order too. */
const AFTER_WALKING: readonly Rule<Moment>[] = [
  stepLuggage,
  (world, state, config) => ({ luggage: stepUnpacking(world, state, config) }),
  (_, state, __, { before }) => ({ cart: turnCart(before.players, state) }),
  (world, state, config, { atRest }) => stepRooms(world, atRest, state, config),
  (world, state, config, { before }) => ({
    guests: disturbGuests(world, before.players, state, config),
  }),
  (world, state, config, { before }) => ({
    guests: startleGuests(world, before.players, state, config),
  }),
  (world, state, _, { before }) => ({
    guests: stepSent(world, before, state),
  }),
  (world, state, config, { before }) => ({
    guests: stepAstray(world, before.guests, state, config),
  }),
  (world, state, config, { before }) =>
    stepSinging(world, before.guests, state, config),
  stepRacket,
  stepKaraoke,
  (world, state, config, { before }) =>
    stepHiccups(world, before.players, state, config),
  // Before their tiredness is turned, as whoever is woken isn't asleep any more
  stepAlarms,
  // Before their meters turn, as it may wake some
  stepWasherNoise,
  (world, state, config) => ({ guests: stepMouseSeen(world, state, config) }),
  (world, state, config) => ({ guests: stepStings(world, state, config) }),
  stepSnacks,
  (world, state, config, { before }) => ({
    guests: stepStench(world, before.guests, state, config),
  }),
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
    stepEnvy(world, before.guests, state, config),
  // Before the phone, for it not to ring as somebody comes in
  (_, state, config, { before }) => noteGuests(before, state, config),
  (world, state, config, { before }) =>
    stepPhone(world, before.phone, state, config),
  stepBookings,
  stepPorter,
  (world, state, config, { before }) => stepShoe(world, before, state, config),
  (_, state, config) => ({ guests: stepWishes(state, config) }),
  (world, state, config, { before }) =>
    stepOstranders(world, before, state, config),
  (_, { guests }) => ({ guests: sleepOn(guests) }),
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
  (world, state, config, { worked }) => ({
    junk: stepJunk(world, state, worked, config),
  }),
  (_, state, config, { worked }) => stepPower(state, worked, config),
  (world, state, config, { worked }) =>
    stepWashingUp(world, state, worked, config),
  (world, state, config, { worked }) =>
    stepBarWork(world, state, worked, config),
  stepTown,
  (_, state, config, { worked }) => ({
    kitchen: stepPressing(state, worked, config),
  }),
  (_, state, config, { worked }) => ({
    bell: stepStuckBell(state, worked, config),
  }),
  (world, state, config, { before }) => ({
    guests: stepBellHeard(world, before.bell, state, config),
  }),
  (_, state, config, { worked }) => ({
    players: stepReek(state, worked, config),
  }),
  (world, state, config, { worked }) => ({
    foam: stepFoam(world, state, worked, config),
  }),
  (world, state, config) => ({ guests: stepFoamMinded(world, state, config) }),
  (world, state, config, { worked }) => stepSmoke(world, state, worked, config),
  (world, state, config) => ({ guests: stepShabbiness(world, state, config) }),
  (_, state, config, { before }) => ({
    guests: stepNotes(before, state, config),
  }),
  (world, state, config) => ({ guests: stepShouts(world, state, config) }),
  (world, state, config) => ({ guests: stepRustling(world, state, config) }),
  (world, state, config) => ({ guests: stepCold(world, state, config) }),
  (world, state, config) => ({ guests: stepSurprise(world, state, config) }),
  (world, state, config) => ({ guests: stepQuarrel(world, state, config) }),
  (_, state, config) => ({ guests: stepSitIn(state, config) }),
  (world, state, config) => ({ guests: stepFedUp(world, state, config) }),
  (world, state, config) => ({ players: stepBlackout(world, state, config) }),
  (world, state, config, { before }) =>
    stepParrot(world, before, state, config),
  stepCat,
  (world, state, config, { worked }) =>
    stepPlumber(world, state, worked, config),
  (world, state, config) => ({ players: sayWhereFrom(world, state, config) }),
  stepMaid,
  stepCleaners,
  stepHandyman,
  stepChef,
  (world, state, config, { before }) => stepFeud(world, before, state, config),
  stepInspector,
  // Before the next one can stop, so that nobody walks in the step in which it does
  (world, state, config, { worked }) => stepBus(world, state, worked, config),
  stepMorning,
  (_, state, config) => wakeUp(state, config),
  (_, state, config) => sumUpTakings(state, config),
  stepStormDamage,
  (world, state, config, { before }) =>
    stepNumbers(world, before, state, config),
  stepTruck,
  stepNotSpeaking,
  stepNap,
  stepTrouble,
  stepGooseReturns,
  stepValuer,
  stepClaimants,
  (world, state, config, { before }) =>
    stepWrongHook(world, before, state, config),
  stepStuck,
  stepLockedIn,
  stepParty,
  stepWedding,
  (world, state, config, { worked }) => stepRing(world, state, worked, config),
  stepLeaks,
  stepBrokenBed,
  (world, state, config, { before }) => ({
    guests: stepOnTheFloor(world, before, state, config),
  }),
  (_, state, config, { before }) => buyAnew(before.guests, state, config),
  // After all that may have somebody turn round
  (_, state) => ({ guests: endWalks(state.guests) }),
]

/** What is shared once whoever hauls a bed, waits, or has something to say has had their turn. */
const talkedAfter = <T extends ReturnType<typeof settle>>(
  world: World,
  before: GameState,
  done: T,
  config: Config,
): T => {
  const now = before.step + 1
  const hauled = haul(world, before.players, done, config)
  const settled = withChanges<ReturnType<typeof settle>>(done, hauled) as T
  const promised = keepPromises(world, settled, before)
  const kept = keptRoomsOf(world, before)
  const asked = speakUp(world, promised, now, config, kept)
  return callOut(world, asked, now, config)
}

/** The state with what players did to what is shared. */
const withSettled = (
  world: World,
  before: GameState,
  done: ReturnType<typeof settle>,
  config: Config,
): GameState => {
  // `settle` says whether the sign is off, and leaves it out if a player has just lit it.
  const { noVacancy: _, ...others } = before
  void _
  return { ...others, ...talkedAfter(world, before, done, config) }
}

/** The state with the players as they are after a step in which they did nothing to it. */
const withPlayers = (state: GameState, stepped: readonly Stepped[]) =>
  withChanges<GameState>(state, {
    players: shared(
      state.players,
      stepped.map(({ player }) => player),
    ),
  })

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
  const called = stepped.some(({ did }) => did.length > 0)
    ? withSettled(world, state, settle(world, state, stepped, config), config)
    : talkedAfter(world, state, withPlayers(state, stepped), config)
  const jobs = stepJobs(world, called, worked, config)
  const acted = withChanges<GameState>(
    withBedsMade(world, called, called.fixtures, jobs.fixtures, worked),
    { ...jobs, fire: stepFire(state, worked, minutes, config) },
  )
  const tidied = withGoodsPutAway(acted, config)
  const about = follow(BEFORE_WALKING, world, tidied, config, {
    ...{ before: state, worked },
  })
  const walked = withChanges<GameState>(about, {
    ...{ ...stepGuests(world, about, config), step: now },
    cups: withCupsLeft(world, state.guests, about, config),
  })
  const seenOff = withChanges<GameState>(walked, {
    players: shared(state.players, seeOff(world, state.mice, walked)),
  })
  // Before their tiredness is turned, as whoever is woken isn't asleep any more
  const sung = stepChoir(world, seenOff, config)
  const pressed = called.doors
  const after = follow(AFTER_WALKING, world, sung, config, {
    ...{ before: state, pressed, atRest: about.guests },
    ...{ worked, minutes },
  })
  const slipped = stepSlipping(world, state, after, config)
  const laid = stepHen(world, slipped, config)
  const sprayed = stepSkunk(world, state, pressed, laid, config)
  const aired = airOut(world, sprayed, config)
  const flown = letBatIn(world, stepTwoSingers(aired, config), config)
  // None of those, as they take something out of the state once they are over
  const dried = stepGeyser(world, flown, worked, config)
  const parked = stepWalker(world, dried, worked, config)
  const held = stepSeance(world, parked, worked, config)
  const waited = stepThiefWaits(stepBedWaits(world, held, config), config)
  const boxed = stepBox(world, state, waited, config)
  const met = stepOtherLobby(world, state, boxed, config)
  const looked = stepBob(world, state, met, config)
  const fed = stepCheese(world, looked, config)
  const wanted = stepPriscilla(world, stepRoused(fed, config), config)
  return stepStories(world, state, wanted, config)
}

/**
 * Runs one step of the game, or many of a night that everybody sleeps through. It
 * returns a new state, sharing what didn't change, and never writes to anything it
 * is given. The world of the state can be one that has grown out of the one that is given.
 */
export const tick: Tick = (before, was, inputs, config = CONFIG) => {
  if (was.town)
    return stepTownAround(before, was, was.town, inputs, (state, given, own) =>
      stepInn(before, state, given, own),
    )
  return stepInn(before, was, inputs, config)
}

/** The same without the town around the inn. */
const stepInn: Tick = (before, was, inputs, config = CONFIG) => {
  if (was.yard)
    return {
      ...{ ...was, step: was.step + 1 },
      yard: stepYard(was.yard, was.step, inputs),
    }
  if (was.playFrom === null) return stepScene(was, inputs, config)
  // Also where players can do nothing else, as in the night
  const cheated = withCheats(was, inputs, config)
  const { world, state } = grow(before, cheated, config)
  const given = isLookingOn(state, config) ? onlyAway(inputs) : inputs
  const played = isHeldUp(state, config)
    ? stepHeldUp(world, state, given, config)
    : stepPlay(world, state, given, config)
  const tucked = stepToddler(world, played, config)
  const out = [stepGoose, stepBees, stepRaccoon].reduce(
    (now, step) => step(world, now, config),
    tucked,
  )
  const chased = stepSnow(world, stepDog(world, state, out, config), config)
  const struck = stepWeather(stepFirstDay(world, chased, config), config)
  const next = stepEnding(world, struck, config)
  if (!isNight(state)) return withoutShut(next)
  let night = { world, state: next }
  for (let i = 1; i < config.bedtime.nightSteps; i += 1) {
    if (!isNight(night.state)) break
    const now = grow(night.world, night.state, config)
    const { world: inn } = now
    night = {
      world: inn,
      state: stepPlay(inn, now.state, onlyAway(inputs), config),
    }
  }
  return withoutShut(night.state)
}
