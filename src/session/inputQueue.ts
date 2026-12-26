import type { Used } from "@/src/net/messages"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import type { FightInput } from "@/src/sim/yard/input"
import type { InputSource } from "./controls"

/** How many steps a player goes on as they were when their input is late. */
const MOST_LATE = 5
/** For how many of them E stays held, so that a short stall ends no job. */
const MOST_LATE_HOLD = CONFIG.stepsPerSecond
/** With more waiting than this, they catch up at once, until few are left. */
const MOST_WAITING = 5
const FEW_WAITING = 2
/** No one who plays gets this far behind, so only the last of them are kept. */
export const MOST_KEPT = 10 * CONFIG.stepsPerSecond
/**
 * With some left over for so many steps in a row, one is skipped, unless they
 * walk: their own window would show them being put back for it.
 */
const SPARE_STEPS = 10

/**
 * The inputs of a player in another window, who sends one for each step. They
 * come at uneven times, but the rules take exactly one in each step.
 *
 * So each press and choice is given once, however late it is. With nothing
 * waiting, the player goes on as they were for a moment, and then stands still,
 * but holds on to E for longer. What that does can't go wrong, as walking can.
 * Steps they walked like that aren't walked again when their inputs come, unless
 * they did something else by then.
 * With too many waiting, steps are skipped that only go on as the one before.
 * They walk and work less for it, but nothing else is lost. The first steps of
 * holding E are never skipped, as they tell a hold from a tap.
 */
export type InputQueue = InputSource &
  Readonly<{
    /** Each has a higher number than the one before. */
    add: (input: PlayerInput, number: number) => void
    /** Which of them have had their effect by now. */
    used: () => Used
  }>

/** The same of a fight. Where they aim is always a little different. */
const goesOnFighting = (before?: FightInput, next?: FightInput) =>
  before?.way === next?.way &&
  before?.shoots === next?.shoots &&
  !next?.rolls &&
  !next?.reloads &&
  !next?.starts &&
  !next?.swaps &&
  !next?.takes &&
  !next?.binds

/** Whether a player only goes on in a step as in the one before. */
export const goesOn = (before: PlayerInput, next: PlayerInput) =>
  !next.interactPressed &&
  !next.cheats &&
  next.interactHeld === before.interactHeld &&
  next.choice === null &&
  next.moveX === before.moveX &&
  next.moveY === before.moveY &&
  next.runs === before.runs &&
  goesOnFighting(before.fight, next.fight)

const isWalking = ({ moveX, moveY, fight }: PlayerInput) =>
  moveX !== 0 || moveY !== 0 || fight?.way !== undefined || !!fight?.shoots

/** Without what is done but once, by a press. */
const heldOn = ({ aim, way, shoots }: FightInput): FightInput => ({
  aim,
  ...(way !== undefined && { way }),
  ...(shoots && { shoots }),
})

export const createInputQueue = (): InputQueue => {
  let waiting: Readonly<{ input: PlayerInput; number: number }>[] = []
  /** The last of their own inputs. */
  let last = NO_INPUT
  let used: Used = { input: 0, ahead: 0 }
  /** How many steps in a row had nothing waiting. At first, they stand still. */
  let late = MOST_LATE
  /** How many steps in a row left something waiting. */
  let spare = 0
  /** How many of the player's own steps E has been held for, since its press. */
  let held = 0

  /** Whether it is clear by now if holding E is a tap or a hold. */
  const isHoldClear = () => !last.interactHeld || held > CONFIG.tapSteps
  const canSkip = (input: PlayerInput) => isHoldClear() && goesOn(last, input)

  /** What they do in a step that nothing has come for. */
  const standIn = (): PlayerInput => {
    const { cheats: _, ...goingOn } = last
    void _
    const { interactHeld } = goingOn
    if (late <= MOST_LATE) {
      if (isWalking(last) && isHoldClear()) {
        used = { ...used, ahead: used.ahead + 1 }
      }
      const { fight } = goingOn
      return {
        ...{ ...goingOn, interactPressed: false, choice: null, isLate: true },
        ...(fight && { fight: heldOn(fight) }),
      }
    }
    return interactHeld && late <= MOST_LATE_HOLD
      ? { ...NO_INPUT, interactHeld, isLate: true }
      : NO_INPUT
  }

  const next = () => {
    const sent = waiting.shift()
    if (sent) used = { ...used, input: sent.number }
    return sent?.input
  }
  /** Skips what it can until so many are left. */
  const skipTo = (count: number) => {
    while (waiting.length > count && canSkip(waiting[0].input)) {
      next()
      spare = 0
    }
  }
  /** Drops what they have walked already. */
  const dropWalked = () => {
    while (used.ahead > 0 && waiting.length > 0) {
      const isWalked = goesOn(last, waiting[0].input)
      if (isWalked) next()
      used = { ...used, ahead: isWalked ? used.ahead - 1 : 0 }
      late = used.ahead
    }
  }

  return {
    add(input, number) {
      waiting.push({ input, number })
      if (waiting.length > MOST_KEPT) waiting.shift()
    },
    used: () => used,
    update() {},
    takeInput() {
      dropWalked()
      if (waiting.length > MOST_WAITING) skipTo(FEW_WAITING)
      else if (
        spare >= SPARE_STEPS &&
        waiting.length > 1 &&
        !isWalking(waiting[0].input)
      ) {
        skipTo(waiting.length - 1)
      }
      const input = next()
      spare = waiting.length > 0 ? spare + 1 : 0
      late = input ? 0 : late + 1
      if (!input) return standIn()
      const before = input.interactPressed ? 0 : held
      held = input.interactHeld ? before + 1 : 0
      last = input
      return input
    },
    release() {
      waiting = []
      last = NO_INPUT
      used = { input: 0, ahead: 0 }
      late = MOST_LATE
      spare = 0
      held = 0
    },
  }
}
