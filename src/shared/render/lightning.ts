import { nearnessOf, type Strike } from "@/src/shared/sim/lightning"
import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { lerp, smooth } from "./easing"

/* How lightning swells and fades, wherever it is seen. When it strikes is up to the rules. */

type Pace = Readonly<{ stepsPerSecond: number }>
const PACE: Pace = { stepsPerSecond: STEPS_PER_SECOND }

/** How bright lightning is now, from 0 to 1. */
export type Flash = Readonly<{
  /** The light of it that falls into the room. */
  room: number
  sky: number
}>

/** One swell of light, with how long it takes to come and to go, in seconds. */
type Glow = Readonly<{ at: number; rise: number; fall: number; size: number }>

/**
 * A flash is a soft swell and a slow fade, with a faint second glow in it. Never
 * more than that: light that flickers can make people ill.
 */
const GLOWS: readonly Glow[] = [
  { at: 0, rise: 0.15, fall: 0.5, size: 1 },
  { at: 0.5, rise: 0.22, fall: 1.2, size: 0.34 },
]
/** With reduced motion, the sky only lightens for a while. */
const CALM_GLOWS: readonly Glow[] = [{ at: 0, rise: 0.9, fall: 2, size: 0.3 }]

/** Strikes nearer than this light up the room, and fully from `full`. */
const IN_ROOM = { from: 0.35, full: 0.85 }
/** How much of a flash the furthest strike has in a room without power. */
const UNLIT_ROOM = 0.8
/** How much of the sky the furthest strike lights. */
const FAR_SKY = 0.4

const glowAt = (seconds: number, { at, rise, fall, size }: Glow) => {
  const since = seconds - at
  if (since < rise) return size * smooth(since / rise)
  return size * (1 - smooth((since - rise) / fall))
}

/**
 * Each flash swells twice, so with this long from one to the next there are
 * never more than three swells in a second. A strike that comes sooner has no
 * flash of its own, only its thunder.
 */
const APART_SECONDS = 1

const flashesOf = (strikes: readonly Strike[], { stepsPerSecond }: Pace) =>
  strikes.reduce<readonly Strike[]>((flashes, strike) => {
    const last = flashes.at(-1)
    const isTooSoon =
      last && strike.step - last.step < APART_SECONDS * stepsPerSecond
    return isTooSoon ? flashes : [...flashes, strike]
  }, [])

/**
 * What is seen of lightning at a step, which may be between two steps. Without power, from
 * `unlitFrom`, there is no lamp to outshine: every strike lights up the rooms.
 */
export const flashAt = (
  strikes: readonly Strike[],
  step: number,
  isCalm: boolean,
  config: Pace = PACE,
  unlitFrom = Infinity,
): Flash => {
  const glows = isCalm ? CALM_GLOWS : GLOWS
  const { from, full } = IN_ROOM
  const flashes = flashesOf(strikes, config).map((strike) => {
    const seconds = (step - strike.step) / config.stepsPerSecond
    const light = Math.max(...glows.map((glow) => glowAt(seconds, glow)))
    const near = nearnessOf(strike, config)
    if (strike.step >= unlitFrom) {
      const all = light * lerp(UNLIT_ROOM, 1, near)
      return { room: all, sky: all }
    }
    return {
      room: light * smooth((near - from) / (full - from)),
      sky: light * (FAR_SKY + (1 - FAR_SKY) * near),
    }
  })
  // The brightest of all, and not their sum or the last: one that starts while
  // another fades neither adds to it nor cuts it off.
  return {
    room: Math.max(0, ...flashes.map(({ room }) => room)),
    sky: Math.max(0, ...flashes.map(({ sky }) => sky)),
  }
}
