import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import type { InputSource } from "./controls"

/** How many steps a player goes on as they were when their input is late. */
const MOST_LATE = 5
/** For how many of them E stays held, so that a short stall ends no job. */
const MOST_LATE_HOLD = CONFIG.stepsPerSecond
/** With more waiting than this, they catch up at once, until few are left. */
const MOST_WAITING = 5
const FEW_WAITING = 2
/** No one who plays gets this far behind, so only the last of them are kept. */
const MOST_KEPT = 10 * CONFIG.stepsPerSecond
/** With some left over for so many steps in a row, one is skipped. */
const SPARE_STEPS = 10

/**
 * The inputs of a player in another window, who sends one for each step. They
 * come at uneven times, but the rules take exactly one in each step.
 *
 * So each press and choice is given once, however late it is. With nothing
 * waiting, the player goes on as they were for a moment, and then stands still,
 * but holds on to E for longer. What that does can't go wrong, as walking can.
 * With too many waiting, steps are skipped that only go on as the one before.
 * They walk and work less for it, but nothing else is lost. The first steps of
 * holding E are never skipped, as they tell a hold from a tap.
 */
export type InputQueue = InputSource &
  Readonly<{ add: (input: PlayerInput) => void }>

export const createInputQueue = (): InputQueue => {
  let waiting: PlayerInput[] = []
  let last = NO_INPUT
  /** How many steps in a row had nothing waiting. At first, they stand still. */
  let late = MOST_LATE
  /** How many steps in a row left something waiting. */
  let spare = 0
  /** How many of the player's own steps E has been held for, since its press. */
  let held = 0

  const canSkip = ({
    moveX,
    moveY,
    interactPressed,
    interactHeld,
    choice,
  }: PlayerInput) =>
    !interactPressed &&
    interactHeld === last.interactHeld &&
    (!interactHeld || held > CONFIG.tapSteps) &&
    choice === null &&
    moveX === last.moveX &&
    moveY === last.moveY

  /** What they do in a step that nothing has come for. */
  const standIn = (): PlayerInput => {
    const { interactHeld } = last
    if (late <= MOST_LATE)
      return { ...last, interactPressed: false, choice: null, isLate: true }
    return interactHeld && late <= MOST_LATE_HOLD
      ? { ...NO_INPUT, interactHeld, isLate: true }
      : NO_INPUT
  }

  /** Skips what it can until so many are left. */
  const skipTo = (count: number) => {
    while (waiting.length > count && canSkip(waiting[0])) {
      waiting.shift()
      spare = 0
    }
  }

  return {
    add(input) {
      waiting.push(input)
      if (waiting.length > MOST_KEPT) waiting.shift()
    },
    update() {},
    takeInput() {
      if (waiting.length > MOST_WAITING) skipTo(FEW_WAITING)
      else if (spare >= SPARE_STEPS && waiting.length > 1) {
        skipTo(waiting.length - 1)
      }
      const next = waiting.shift()
      spare = waiting.length > 0 ? spare + 1 : 0
      late = next ? 0 : late + 1
      if (next) {
        const before = next.interactPressed ? 0 : held
        held = next.interactHeld ? before + 1 : 0
      }
      last = next ?? standIn()
      return last
    },
    release() {
      waiting = []
      last = NO_INPUT
      late = MOST_LATE
      spare = 0
      held = 0
    },
  }
}
