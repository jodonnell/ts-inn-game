import { NO_INPUT } from "@/src/shared/sim/input"
import { helpedAim } from "@/src/outside/combat/sim/yard/aimHelp"
import type { Arena } from "@/src/outside/combat/sim/yard/arena"
import type {
  FightingInput,
  FightInput,
} from "@/src/outside/combat/sim/yard/input"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Yard } from "@/src/outside/combat/sim/yard/state"
import { canHelp } from "@/src/outside/combat/sim/yard/waves"
import type { InputSource } from "@/src/shared/session/devices"
import {
  createFightKeys,
  createFightPad,
  type FightAction,
  type PadOptions,
} from "./fightDevices"

/** What the controls have to know of the fight on the screen. */
export type FightEyes = Readonly<{
  /** Which way it is from the player to a spot of the window, if it can be told. */
  aimAt: (spot: Readonly<{ x: number; y: number }>) => number | null
  look: () => Readonly<{
    arena: Arena
    yard: Yard
    id: string
  }> | null
}>

/** Whatever aims goes on doing so for as long after it was moved last, in ms. */
const KEEPS_MS = 150
/** From then on after the right stick was let go, one aims where one walks. */
const LOOKS_AHEAD_MS = 400
/**
 * For so many steps a click still wants to shoot in the yard. A pistol is ready again by then.
 * Outside the simulation sees to that: see trigger.ts in ../sim/yard.
 */
const CLICK_STEPS = YARD.pistol.every - 1

/** What puts something else in one's hands. */
const HANDS = [
  ...(["first", "second", "third"] as const),
  ...(["next", "previous", "swap"] as const),
]
const drawnBy = (
  pressed: ReadonlySet<FightAction>,
): Pick<FightInput, "draws" | "turns"> => {
  if (pressed.has("first")) return { draws: 1 }
  if (pressed.has("second")) return { draws: 2 }
  if (pressed.has("third")) return { draws: 3 }
  if (pressed.has("next")) return { turns: 1 }
  return pressed.has("previous") ? { turns: -1 } : {}
}

/**
 * Something that takes the keys and the buttons for itself while it is open, such as a
 * cupboard that one goes through. It hears of them before the fight does.
 */
export type Window = Readonly<{
  /** Looks at the gamepads again. */
  update: () => void
  /**
   * What is chosen in it in the next step, or opens it, or null while it isn't open. `isWay` says that
   * the directions of a gamepad's cross are held, which walk elsewhere.
   */
  take: () => Readonly<{ choice: string | null; isWay: boolean }> | null
}>

export type FightOptions = PadOptions &
  Readonly<{ now?: () => number; opened?: Window }>

export type FightControls = Omit<InputSource, "takeInput"> &
  Readonly<{
    takeInput: (...told: Parameters<InputSource["takeInput"]>) => FightingInput
    /** From now on there is a fight on the screen. Returns what ends that. */
    begin: (eyes: FightEyes) => () => void
    /** What the player does right now, between two steps, without any press. */
    live: () => FightingInput
    /** What aims: the mouse has a pointer of its own, and a stick has none. */
    aimsBy: () => "mouse" | "stick"
    dispose: () => void
  }>

/**
 * A player's controls, which say what they do in a fight too while there is one. All else is
 * as `base` has it. A mouse and a gamepad can be in use at once, as Steam has them: whatever
 * was moved last aims.
 */
export const createFightControls = (
  base: InputSource,
  { now = () => performance.now(), opened, ...pads }: FightOptions = {},
): FightControls => {
  let eyes: FightEyes | null = null
  let aimsBy: "mouse" | "stick" = "mouse"
  let spot: Readonly<{ x: number; y: number }> | null = null
  const movedAt = { mouse: -Infinity, stick: -Infinity }
  let turnedAt = -Infinity
  let aim = 0
  let clicked = 0
  /** The left stick was pressed, and hasn't been let go since. */
  let runsByPad = false
  let last: FightingInput = NO_INPUT

  const moves = (what: "mouse" | "stick") => {
    movedAt[what] = now()
    const other = what === "mouse" ? "stick" : "mouse"
    if (movedAt[what] - movedAt[other] >= KEEPS_MS) aimsBy = what
  }
  const keys = createFightKeys(
    () => eyes !== null,
    (to) => {
      if (spot && to.x === spot.x && to.y === spot.y) return
      spot = to
      moves("mouse")
    },
    now,
  )
  const pad = createFightPad(pads)

  /** Where they aim now. */
  const aimNow = (): number => {
    if (aimsBy === "mouse") {
      const way = spot && eyes?.aimAt(spot)
      if (typeof way === "number") aim = way
      return aim
    }
    const way = pad.aims()
    if (way !== null) aim = way
    else if (now() - turnedAt > LOOKS_AHEAD_MS) aim = pad.walks() ?? aim
    const seen = eyes?.look()
    const own = seen?.yard.fighters[seen.id]
    if (!seen || !own) return aim
    return helpedAim(seen.arena, seen.yard, own, aim)
  }
  const heldNow = () => keys.held().union(pad.held())

  /** What is held, for a step or a picture. */
  const goingOn = (shoots: boolean): FightInput => {
    const way = pad.walks()
    return {
      aim: aimNow(),
      ...(way !== null && { way }),
      ...(shoots && { shoots }),
    }
  }

  return {
    update() {
      base.update()
      if (!eyes) return
      pad.update()
      opened?.update()
      if (pad.aims() !== null) turnedAt = now()
      if (pad.aims() !== null || pad.walks() !== null) moves("stick")
      if (pad.held().has("run")) runsByPad = true
      if (pad.walks() === null) runsByPad = false
    },
    takeInput(told) {
      const input = base.takeInput(told)
      if (!eyes) return input
      const pressed = new Set<FightAction>([
        ...keys.takePressed(),
        ...pad.takePressed(),
      ])
      const held = heldNow()
      if (pressed.has("shoot")) clicked = CLICK_STEPS
      const shoots = held.has("shoot") || clicked > 0
      clicked = Math.max(0, clicked - 1)
      const seen = eyes.look()
      const helps = seen !== null && canHelp(seen.yard, seen.id, YARD)
      const taken = opened?.take()
      if (taken) {
        // A is for what the mark is on, X turns it, LB shoves it, Y is for all, and B leaves.
        for (const each of ["act", "reload", "bind", ...HANDS] as const)
          pressed.delete(each)
        if (taken.choice === "leave") pressed.delete("roll")
      }
      const rolls = pressed.has("roll") || (pressed.has("act") && !helps)
      const isHelping = held.has("help") || held.has("act")
      // What runs in the inn may shoot here.
      const { runs: _, ...others } = input
      void _
      const runs = runsByPad || keys.held().has("run")
      last = {
        ...{ ...others, interactHeld: input.interactHeld || isHelping },
        ...(runs && { runs }),
        ...(taken && { interactPressed: false, choice: taken.choice }),
        ...(taken?.isWay && { moveX: 0, moveY: 0 }),
        fight: {
          ...goingOn(shoots),
          ...(pressed.has("shoot") && { fires: true }),
          ...(rolls && { rolls }),
          ...(pressed.has("reload") && { reloads: true }),
          ...(pressed.has("swap") && { swaps: true }),
          ...drawnBy(pressed),
          ...(pressed.has("bind") && { binds: true }),
          ...(pressed.size > 0 && { starts: true }),
        },
      }
      return last
    },
    live: () => ({
      ...last,
      fight: goingOn(eyes !== null && heldNow().has("shoot")),
    }),
    release() {
      base.release()
      keys.release()
      pad.release()
      clicked = 0
      last = NO_INPUT
    },
    // Everybody would run about like mad.
    isFastForward: () => !eyes && (base.isFastForward?.() ?? false),
    begin(next) {
      eyes = next
      keys.release()
      pad.release()
      return () => {
        if (eyes === next) eyes = null
      }
    },
    aimsBy: () => aimsBy,
    dispose() {
      keys.dispose()
      pad.dispose()
    },
  }
}
