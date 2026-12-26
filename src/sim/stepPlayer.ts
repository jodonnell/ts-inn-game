import { saysBoo, type ScareTap } from "./hiccups"
import type { SilenceTap } from "./alarmClocks"
import type { ShowRoundTap } from "./valuer"
import type { LampTap } from "./bats"
import type { FlipSignTap } from "./vacancy"
import { comeBack, goAway } from "./away"
import { hasCart, type CartTap } from "./cart"
import { isAmongBees } from "./bees"
import { goToBed, isPastMidnight, stepInBed } from "./bedtime"
import { stepYelp } from "./bitten"
import { saysInBar, type BarTap } from "./barWork"
import type { ShooTap } from "./cat"
import type { CoaxTap } from "./choir"
import { saysTime, type TellTimeTap } from "./clocksBack"
import type { Config } from "./config"
import { saysCome, type DogTap } from "./dog"
import type { DoorTap } from "./doors"
import type { EggTap } from "./eggs"
import { saysSoothing, type SootheTap } from "./fedUp"
import { isInFoam } from "./foam"
import { canChat, type ChatTap } from "./grumbling"
import type { HandlingTap } from "./handling"
import type { PlayerInput } from "@/src/shared/sim/input"
import {
  answersWithInteract,
  interactionsOf,
  type BasketFullTap,
  type NeedsHandsTap,
} from "./interaction"
import type { Work } from "./jobs"
import type { KeyTap } from "./keys"
import { hasSuitcase } from "./luggage"
import { greet } from "./kindWords"
import type { LockTap } from "./lockedIn"
import type { CalmTap } from "./mice"
import type { TeethTap } from "./teeth"
import type { CatchToddlerTap } from "./toddler"
import type { PhoneTap } from "./phone"
import type { StallTap } from "./stalling"
import { stepPress } from "./press"
import type { BoardTap } from "./stories/board"
import type { CardTap } from "./stories/card"
import type { ThingTap } from "./stories/things"
import { stepReader, type PageDeed } from "./report"
import { go, rest } from "./running"
import type { CatchTap } from "./ring"
import { saysHush, type HushTap } from "./singing"
import { saysInSnow, type SnowTap } from "./snowTaps"
import { pace, type SpareTap } from "./spareBed"
import type { ChildTap } from "./mothersBox"
import type { BobTap } from "./bob"
import type { WaiterTap } from "./otherLobby"
import type { OwnerTap } from "./shoe"
import type { SorryTap } from "./shoeSorry"
import { descentAt, stairsAt } from "./stairs"
import { saysItIsStuck } from "./stuckDoor"
import type { GameState, Player } from "./state"
import { saysToStall, type PartyTap } from "./surpriseParty"
import {
  outcomeOf,
  stepTalk,
  withoutTalk,
  type Outcome,
  type TalkTap,
} from "./talking"
import { workInStep } from "./tools"
import { STUCK_BELL } from "./stuckBell"
import { saysWhoIsThere, type SearchTap } from "./vanished"
import type { WeddingTap } from "./wedding"
import type { World } from "./world"
import { saysSorryTo, type ApologyTap } from "./wrongHook"

/*
 * What one player does in a step: they walk, talk, work or read, and act from where that
 * took them.
 */

/** The same player if that is already so. Nothing is kept for no press. */
const withWorkIn = (player: Player, workIn: number | undefined): Player => {
  const { workIn: before, ...idle } = player
  if (before === workIn) return player
  return workIn === undefined ? idle : { ...idle, workIn }
}

/** How far a player walks in a step with something heavy, or null without. */
const burdenedSpeed = (
  world: World,
  state: GameState,
  { id, place }: Player,
  { moveX }: PlayerInput,
  { luggage }: Config,
): number | null => {
  const isPushing = hasCart(state, id)
  if (!isPushing && !hasSuitcase(state, id)) return null
  const speed = isPushing ? luggage.cart.speed : luggage.suitcaseSpeed
  // All stairs go up to the left.
  const climbs =
    moveX < 0 &&
    (stairsAt(world, place) ?? descentAt(world, place)) !== undefined
  return climbs ? Math.round((speed * luggage.stairsPercent) / 100) : speed
}

/** What somebody presses, but for running. */
const withoutRunning = ({ runs: _, ...input }: PlayerInput): PlayerInput => {
  void _
  return input
}

/** What a player does in a step. Only `player` is theirs alone to change. */
export type Stepped = Readonly<{
  player: Player
  /** What they worked on, if anything. */
  worked: Work | null
  /** What they did to what others can use too, in order, still to be settled. */
  did: readonly Did[]
}>

export type Did =
  | KeyTap
  | ThingTap
  | BoardTap
  | CardTap
  | TalkTap
  | HandlingTap
  | BasketFullTap
  | NeedsHandsTap
  | DoorTap
  | EggTap
  | LockTap
  | PhoneTap
  | HushTap
  | ScareTap
  | SilenceTap
  | CoaxTap
  | ApologyTap
  | TellTimeTap
  | SnowTap
  | SootheTap
  | CalmTap
  | SearchTap
  | PartyTap
  | TeethTap
  | CatchToddlerTap
  | ChatTap
  | CartTap
  | ShooTap
  | ShowRoundTap
  | StallTap
  | LampTap
  | FlipSignTap
  | DogTap
  | CatchTap
  | SpareTap
  | OwnerTap
  | ChildTap
  | WaiterTap
  | BobTap
  | SorryTap
  | Outcome
  | PageDeed
  | WeddingTap
  | BarTap
  | Readonly<{ kind: "leave" }>

/** Someone who goes to bed, or falls asleep where they are, with what comes of a talk. */
const asleep = (
  state: GameState,
  player: Player,
  config: Config,
  later = 0,
): Stepped => {
  const outcome = player.talk ? outcomeOf(player.talk) : null
  return {
    player: goToBed(state, withoutTalk(player), config, later),
    worked: null,
    did: [
      ...(outcome ? [outcome] : []),
      ...(hasCart(state, player.id) ? [{ kind: "leaveCart" as const }] : []),
    ],
  }
}

/**
 * Walks or runs, and then acts from where that took the player. Someone who talks
 * goes on with that meanwhile, and someone with a page open only reads.
 */
export const stepPlayer = (
  world: World,
  state: GameState,
  before: Player,
  input: PlayerInput,
  config: Config,
): Stepped => {
  if (input.away) {
    const did = input.away === "forGood" ? [{ kind: "leave" as const }] : []
    return { player: goAway(before, input.away), worked: null, did }
  }
  const player = comeBack(before)
  if (player.reads !== undefined) {
    const read = stepReader(world, state, rest(player), input, config)
    return { ...read, worked: null }
  }
  if (player.inBed !== undefined) {
    return {
      player: stepInBed(state, player, input, config),
      worked: null,
      did: [],
    }
  }
  // Nor goes on a talk with a guest whom it has bitten.
  const { bitten } = player
  const isTalkOver =
    player.talk &&
    (bitten ||
      state.guests.some(
        (each) => each.id === player.talk?.guest && each.bitten,
      ))
  if (bitten || isTalkOver) {
    const outcome = player.talk ? outcomeOf(player.talk) : null
    const over = isTalkOver ? withoutTalk(player) : player
    return {
      player: bitten ? stepYelp(world, state, over, bitten, config) : over,
      worked: null,
      did: outcome ? [outcome] : [],
    }
  }
  if (isPastMidnight(state, config))
    return asleep(state, player, config, config.bedtime.falls.liesSteps)
  const playerSpeed = burdenedSpeed(world, state, player, input, config)
  const percent = isAmongBees(world, state, player, config)
    ? config.bees.slowPercent
    : 100
  // Nobody runs where they can't see their feet.
  const wades = input.runs && isInFoam(world, state, player.place)
  const walked =
    playerSpeed === null
      ? go(
          ...([world, state.doors, player] as const),
          ...pace(
            ...([state, player] as const),
            ...([
              wades ? withoutRunning(input) : input,
              config,
              percent,
            ] as const),
          ),
          state.junk,
        )
      : go(
          ...([world, state.doors, player, withoutRunning(input)] as const),
          ...([{ ...config, playerSpeed }, percent, state.junk] as const),
        )
  const { talk, workIn } = walked
  const talked = talk
    ? stepTalk(world, state, walked, talk, input, config)
    : { player: walked, outcome: null }
  const said = talked.outcome ? [talked.outcome] : []
  // Beside their guest, with nothing else to use, a press can only be to answer.
  const isToAnswer =
    talk &&
    input.interactPressed &&
    answersWithInteract(world, state, walked, config)
  if (isToAnswer || (!input.interactPressed && workIn === undefined)) {
    const player = isToAnswer
      ? withWorkIn(talked.player, undefined)
      : talked.player
    return { player, worked: null, did: said }
  }
  const can = interactionsOf(world, state, walked, config)
  const press = stepPress(workIn, input, can, config)
  const pressed = withWorkIn(talked.player, press.workIn)
  const { hold } = can
  const isStill =
    walked.place.x === before.place.x && walked.place.y === before.place.y
  const worked =
    press.action === "work" && hold && (isStill || hold.id !== STUCK_BELL)
      ? { job: hold.id, work: workInStep(hold.type, walked, state, config) }
      : null
  const tap = press.action === "tap" ? can.tap : null
  if (tap?.kind === "greet") {
    const player = greet(state, pressed, tap, config)
    return { player, worked: null, did: said }
  }
  if (tap?.kind === "chat") {
    if (!canChat(state, pressed, config))
      return { player: pressed, worked: null, did: said }
    const player = greet(state, pressed, tap, config)
    return { player, worked: null, did: [...said, tap] }
  }
  if (tap?.kind === "tryStuckDoor") {
    const player = saysItIsStuck(pressed, state.step)
    return { player, worked: null, did: said }
  }
  if (tap?.kind === "stall") {
    const player = greet(state, pressed, tap, config)
    return { player, worked: null, did: [...said, tap] }
  }
  if (tap?.kind === "goToBed") {
    const slept = asleep(state, pressed, config)
    return { ...slept, did: [...said, ...slept.did] }
  }
  // These cut short what a guest is saying, and what comes of that still does.
  const isCut = tap?.kind === "answerPhone" || tap?.kind === "talk"
  const cut = isCut && pressed.talk ? outcomeOf(pressed.talk) : null
  const did = cut ? [...said, cut] : said
  // A key comes too late for a talk that this step has ended.
  if (!tap || (tap.kind === "talk" && talk && !pressed.talk)) {
    return { player: pressed, worked, did }
  }
  if (tap.kind === "hushFight" || tap.kind === "throwSnow") {
    const player = saysInSnow(pressed, tap, state.step + 1)
    return { player, worked, did: [...did, tap] }
  }
  const { step } = state
  const acts =
    tap.kind === "hush" || tap.kind === "coax"
      ? saysHush(pressed, step)
      : tap.kind === "lastOne" || tap.kind === "sendHome"
        ? saysInBar(pressed, tap, step)
        : tap.kind === "apologize"
          ? saysSorryTo(pressed, state.step)
          : tap.kind === "callDog"
            ? saysCome(pressed, state.step)
            : tap.kind === "scare" || tap.kind === "water"
              ? saysBoo(pressed, tap, state.step)
              : tap.kind === "search"
                ? saysWhoIsThere(pressed, state, tap)
                : tap.kind === "keepTalking"
                  ? saysToStall(pressed, state)
                  : tap.kind === "tellTime"
                    ? saysTime(pressed, step)
                    : tap.kind === "soothe"
                      ? saysSoothing(pressed, step)
                      : pressed
  return { player: acts, worked, did: [...did, tap] }
}
