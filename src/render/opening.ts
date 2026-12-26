import { playStepAt } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { sceneAt, sceneTexts } from "@/src/sim/scene"
import type { GameState } from "@/src/sim/state"
import { smooth } from "@/src/shared/render/easing"

/*
 * How the opening scene shows the inn: in black at first, and then in the dark
 * until the lamps come on. It goes by the state alone, so that every window, and
 * one that is opened again, shows the same.
 */

/** Each goes from 0 to 1. */
export type Opening = Readonly<{
  /** How much of the picture is seen: none of it is black. */
  seen: number
  /** How far the lamps are on. */
  lit: number
  /** How much is left of the scene's own light, like its lightning. */
  left: number
  /** How far the screen of the phone by the bed is on. */
  phone: number
}>

/** How long the picture takes to come up, and the lamps to come on. */
const SEEN_SECONDS = 1
const LIT_SECONDS = 1
/** How long the phone's screen takes to come on, and to go off again. */
const PHONE_SECONDS = { on: 0.15, off: 0.3 }
/** How long play takes to look as it should, from wherever the scene was cut. */
export const CUT_SECONDS = 1 / 3

type Moment = Pick<GameState, "step" | "playFrom">

const inScene = (moment: Moment, alpha: number, config: typeof CONFIG) => {
  const { part, seconds } = sceneAt(moment, alpha, config)!
  const texted =
    (moment.step + alpha - sceneTexts(config)[0]) / config.stepsPerSecond
  const isBlack = part === "bell" || part === "thunder" || part === "moreBells"
  return {
    seen: isBlack ? 0 : part === "dark" ? smooth(seconds / SEEN_SECONDS) : 1,
    lit: part === "getUp" ? smooth(seconds / LIT_SECONDS) : 0,
    phone:
      part === "getUp"
        ? 1 - smooth(seconds / PHONE_SECONDS.off)
        : smooth(texted / PHONE_SECONDS.on),
  }
}

/** `alpha` is how far the picture is past the state, in steps. */
export const openingAt = (
  state: Moment,
  alpha = 0,
  config = CONFIG,
): Opening => {
  const { playFrom } = state
  if (playFrom === null) return { ...inScene(state, alpha, config), left: 1 }
  const seconds = playStepAt(state, alpha) / config.stepsPerSecond
  // A game that starts at play has no scene to come from.
  if (playFrom === 0 || seconds >= CUT_SECONDS) {
    return { seen: 1, lit: 1, left: 0, phone: 0 }
  }
  const cut = inScene({ step: playFrom, playFrom: null }, 0, config)
  const left = 1 - smooth(seconds / CUT_SECONDS)
  return {
    seen: 1 - (1 - cut.seen) * left,
    lit: 1 - (1 - cut.lit) * left,
    left,
    phone: cut.phone * left,
  }
}
