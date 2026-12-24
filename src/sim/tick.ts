import { stepArrivals } from "./arrivals"
import { isNight, onlyAway, wakeUp } from "./bedtime"
import { CONFIG, type Config } from "./config"
import { payBill, stepCheckOuts } from "./checkingOut"
import { timeAfter } from "./clock"
import { stepBoards } from "./boards"
import { stepCoffee } from "./coffee"
import { stepWebs } from "./cobwebs"
import { stepDays } from "./days"
import { pressDoor } from "./doors"
import { stepGoose } from "./goose"
import { grumble } from "./grumbling"
import { stepGuests } from "./guests"
import { inputOf, type Inputs } from "./input"
import { disturbGuests, startleGuests } from "./intruding"
import { heldUp, isHeldUp, stepEnding } from "./stepEnding"
import { stepMorning } from "./stepMorning"
import { stepFire, stepJobs } from "./jobs"
import { plead } from "./mice"
import { tapKey, withoutKeyOf } from "./keys"
import { withBedsMade } from "./linen"
import { isLookingOn } from "./ending"
import { stepBlackout } from "./blackout"
import { stepFirstDay } from "./firstDay"
import { stepLeftOpen } from "./leftOpen"
import { withoutLitterOf } from "./litter"
import { stepMaid } from "./maid"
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
import { stepPassing } from "./passingBy"
import { stepPhone, takeCall } from "./phone"
import { payEvening } from "./money"
import { turnRestless } from "./restless"
import { stepScene } from "./scene"
import { buy } from "./shop"
import { shared } from "./shared"
import { askToHush, stepSinging } from "./singing"
import type { GameState } from "./state"
import {
  answer,
  callOut,
  ignore,
  keepPromises,
  letChoose,
  sendBack,
  speakUp,
  startTalk,
  turnAway,
  type Outcome,
  type TalkTap,
} from "./talking"
import { withCupsLeft } from "./cups"
import { stepToilets } from "./toilets"
import { stepWishes } from "./wishes"
import { stepSitting } from "./sitting"
import { stepSurprise } from "./surprise"
import { serve } from "./visit"
import { VISITOR } from "./visitor"
import { stepSleepers } from "./waking"
import type { World } from "./world"
import { hushed } from "./speech"
import { keptRoomOf } from "./freeRooms"
import { handle } from "./handling"
import { type Stepped, type Did, stepPlayer } from "./stepPlayer"

type Tick = (
  world: World,
  state: GameState,
  inputs: Inputs,
  config?: Config,
) => GameState

/** What was done to who has reserved a room, or null if it was to anybody or anything else. */
const doneToVisitor = (did: Did): TalkTap | Outcome | null =>
  "guest" in did && did.guest === VISITOR ? (did as TalkTap | Outcome) : null

/** What several players can act on in the same step. */
type Shared = Pick<
  GameState,
  | "players"
  | "keys"
  | "litter"
  | "bins"
  | "cans"
  | "bags"
  | "towels"
  | "cups"
  | "linen"
  | "laundry"
  | "doors"
  | "guests"
  | "maid"
  | "phone"
  | "payments"
  | "spent"
  | "fixtures"
  | "visit"
>

/**
 * The state after everything done to what is shared, one player at a time in
 * the order they are listed. So the first of two reaching for a key or a guest
 * gets it.
 */
const settle = (
  world: World,
  state: GameState,
  stepped: readonly Stepped[],
  config: Config,
): Shared => {
  const { step, keys, litter, bins, cans, bags, towels, cups, linen } = state
  const { doors, guests, maid, phone, payments, spent, fixtures } = state
  const kept = keptRoomOf(world, state)
  const { laundry, visit } = state
  const all = stepped.flatMap(({ player, did }) =>
    did.map((each) => ({ player, did: each })),
  )
  return all.reduce<Shared>(
    (current, { player, did }) => {
      const served = doneToVisitor(did)
      if (served) return serve(current, served, player.id, step + 1)
      switch (did.kind) {
        case "talk":
          return startTalk(
            current,
            player.id,
            did.guest,
            step + 1,
            config,
            kept,
          )
        case "answerPhone":
          return takeCall(current, player.id, step + 1)
        case "answered":
          return payBill(
            answer(current, did.guest, "given"),
            ...([did.guest, player.id, step + 1, config, kept] as const),
          )
        case "told":
          return answer(current, did.guest, "told")
        case "unanswered":
          return ignore(answer(current, did.guest, "none"), did.guest, config)
        case "turnAway":
          return turnAway(current, did.guest)
        case "letChoose":
          return letChoose(current, did.guest)
        case "sendBack":
          return sendBack(current, did.guest)
        case "hush":
          return {
            ...current,
            guests: askToHush(current.guests, did, step + 1),
          }
        case "calm":
          return { ...current, guests: plead(current.guests, did, step + 1) }
        case "chat":
          return { ...current, maid: grumble(state, current.maid, config) }
        case "pickUp":
        case "putDown":
        case "putBack":
        case "hangBack":
        case "tidyAway":
        case "throwAway":
        case "takeOut":
        case "dump":
        case "stripBed":
        case "washLinen":
        case "swapWash":
        case "takeWash":
        case "dryLinen":
        case "swapDry":
        case "takeDry":
        case "shelveLinen":
        case "takeLinen":
        case "notClean":
        case "noneClean":
        case "putInCan":
        case "emptyCan":
        case "canFull":
        case "binFull":
        case "needsLinen":
        case "needsTowels":
        case "takeTowel":
        case "returnTowel":
        case "giveTowel":
        case "leaveTowel":
        case "takeUsedTowels":
        case "hangTowels":
        case "pourCoffee":
        case "returnCup":
        case "giveCoffee":
        case "leaveCoffee":
          return handle(world, current, did, player, state, config)
        case "door":
          return { ...current, doors: pressDoor(world, current, did, config) }
        case "payMortgage":
          return payEvening(current, did.day, config)
        case "buy":
          return buy(current, player.id, did.item, config)
        // They hang up their key, and put down what they carry.
        case "leave":
          return {
            ...current,
            keys: withoutKeyOf(current.keys, player.id),
            ...withoutLitterOf(world, current, player, config),
          }
        default:
          return { ...current, keys: tapKey(current.keys, did, player.id) }
      }
    },
    {
      ...{ keys, litter, bins, bags, towels, doors, guests, phone, payments },
      ...{ cans, cups, linen, laundry, fixtures, maid, spent, visit },
      players: stepped.map(({ player }) => player),
    },
  )
}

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
  const worked = stepped.flatMap(({ worked }) => worked ?? [])
  const workers = stepped.flatMap(({ player, worked }) =>
    worked === null ? [] : [{ by: player.id, job: worked }],
  )
  const now = state.step + 1
  const asked = speakUp(
    world,
    keepPromises(world, settle(world, state, stepped, config), state),
    now,
    config,
    keptRoomOf(world, state),
  )
  const called = callOut(world, asked, now, config)
  const minutes = timeAfter(state, config)
  const jobs = stepJobs(
    ...([
      world,
      { ...state, fixtures: called.fixtures },
      worked,
      config,
    ] as const),
  )
  const settled = {
    ...withBedsMade(world, called, called.fixtures, jobs.fixtures, workers),
    guests: stepToilets(
      ...([
        world,
        {
          step: state.step,
          playFrom: state.playFrom,
          guests: called.guests,
        },
        worked,
        config,
      ] as const),
    ),
  }
  // Before guests use doors, which wakes nobody
  const sleepers = stepSleepers(world, state, settled, config)
  const { step, playFrom } = state
  const { players, phone, visit } = settled
  const down = stepSitting(
    world,
    {
      ...{ step, playFrom, visit, players, phone },
      ...{ mice: state.mice, ...sleepers },
    },
    config,
  )
  const { fixtures, ...served } = stepCoffee(
    world,
    { step, playFrom, ...down, fixtures: jobs.fixtures },
    config,
  )
  const days = stepDays(world, { step, playFrom, ...served }, config)
  const { guests: up, ...panic } = stepMice(
    world,
    {
      ...{ ...settled, step, playFrom, fixtures },
      ...{ mice: state.mice, guests: days.guests },
    },
    config,
  )
  const { keys, payments, ...left } = stepCheckOuts(
    world,
    { ...settled, step, playFrom, fixtures, guests: up },
    config,
  )
  const outings = stepOutings(
    {
      ...{ step, playFrom, mice: panic.mice, guests: left.guests },
      random: days.random,
    },
    config,
  )
  const {
    guests: out,
    arrivals,
    random,
  } = stepArrivals(
    world,
    { step, playFrom, arrivals: state.arrivals, ...outings },
    config,
  )
  const around = {
    ...{ ...settled, ...jobs, ...panic, ...left },
    ...{ step, playFrom, keys, guests: out },
    ...{ wind: state.wind, goose: state.goose, power: state.power },
  }
  const guests = stepGuests(world, around, config)
  const walked = {
    ...state,
    ...settled,
    ...jobs,
    ...{ mice: panic.mice, fixtures: left.fixtures },
    ...{ litter: left.litter, laundry: left.laundry },
    payments,
    ...guests,
    ...{ arrivals, random },
    cups: withCupsLeft(
      world,
      state.guests,
      { ...settled, guests: out },
      config,
    ),
    fire: stepFire(state, worked, minutes, config),
    step: state.step + 1,
    players: shared(
      state.players,
      seeOff(world, state.mice, {
        ...{ step: state.step + 1, mice: panic.mice },
        players: settled.players,
      }),
    ),
  }
  const next = stepRooms(world, out, walked, config)
  const disturbed = disturbGuests(world, state.players, next, config)
  const startled = startleGuests(
    ...([
      world,
      state.players,
      { ...next, guests: disturbed },
      config,
    ] as const),
  )
  const upset = { ...next, guests: startled }
  const near = { ...upset, ...stepSinging(world, state.guests, upset, config) }
  const shrieked = { ...near, guests: stepMouseSeen(world, near, config) }
  const minded = { ...shrieked, guests: stepMinding(world, shrieked, config) }
  const met = {
    ...minded,
    guests: stepLeftOpen(world, state, settled.doors, minded, config),
  }
  const all = { ...met, guests: stepPassing(world, state, met, config) }
  const phoned = stepPhone(world, state.phone, all, config)
  const calling = { ...all, ...phoned }
  const wanting = { ...calling, guests: stepWishes(calling, config) }
  const rested = { ...wanting, guests: turnMeters(wanting, config) }
  const about = turnRestless(state.guests, rested, config)
  const swept = stepWebs(world, rested, worked, minutes, config)
  const boards = stepBoards(world, rested, worked, config)
  const powered = stepPower(rested, worked, config)
  const seen = { ...rested, ...swept, boards, ...powered, guests: about }
  const shown = { ...seen, guests: stepShabbiness(world, seen, config) }
  const loud = { ...shown, guests: stepShouts(world, shown, config) }
  const stunned = { ...loud, guests: stepSurprise(world, loud, config) }
  const rowdy = { ...stunned, guests: stepQuarrel(world, stunned, config) }
  const told = { ...rowdy, players: stepBlackout(world, rowdy, config) }
  const cleaned = stepMaid(world, told, config)
  return wakeUp(stepMorning(world, cleaned, config), config)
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
  const chased = stepGoose(world, played, config)
  let next = stepEnding(world, stepFirstDay(world, chased, config), config)
  if (!isNight(state)) return next
  for (let i = 1; i < config.bedtime.nightSteps && isNight(next); i += 1) {
    next = stepPlay(world, next, onlyAway(inputs), config)
  }
  return next
}
