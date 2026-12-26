import { Color, MathUtils } from "three"
import { stepsIn } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { Course } from "@/src/sim/state"
import type { Frame } from "./frame"
import type { Puffing } from "./puffs"

/*
 * How far something is that cooks, and how that is told of all of it alike: it jiggles under a
 * puff of steam as it gets ready, and goes on steaming a little. Before it burns there is
 * thin smoke, and then more and darker.
 */

const { smoothstep, lerp } = MathUtils

/** For how many seconds they jiggle, by how much of their size, and how often a second. */
const JIGGLE = { seconds: 0.9, by: 0.13, often: 4 }
/** How long the puff of steam goes on for, in seconds, and how much steam there is after it. */
const PUFF = { seconds: 2.6, after: 0.13 }
export const STEAM = new Color(0xfbfcfa)
const SMOKE = { thin: new Color(0x5d554d), dark: new Color(0x1c1a1a) }

/**
 * How far something is in one of its steps: `done` is 1 once that is ready, and then `burns`
 * is 1 once it is burnt. It is so many seconds past each.
 */
export type Cooks = Readonly<
  Record<"done" | "burns" | "ready" | "burnt", number>
>

/** For how many seconds something has been in its step, or null if nothing is made. */
export const secondsOn = (frame: Frame, course: Course, config: Config) => {
  const since = frame.current.kitchen?.[course]
  if (since === undefined) return null
  const steps = frame.current.step + frame.alpha - since
  return Math.max(0, steps) / config.stepsPerSecond
}

export const secondsFor = (minutes: number, config: Config) =>
  stepsIn(minutes, config) / config.stepsPerSecond

export const cooksAfter = (
  seconds: number,
  course: Course,
  stage: number,
  config: Config,
): Cooks => {
  const { takes, burnsAfter } = config.recipes[course].steps[stage]
  const until = secondsFor(takes, config)
  const ready = seconds - until
  const lasts = burnsAfter === null ? Infinity : secondsFor(burnsAfter, config)
  return {
    done: until > 0 ? Math.min(1, seconds / until) : 1,
    burns: Math.min(1, Math.max(0, ready / lasts)),
    ...{ ready, burnt: ready - lasts },
  }
}

/** How much wider than usual it is as it gets ready, and as much lower. */
export const wobbleAt = ({ ready }: Cooks): number =>
  ready >= 0 && ready < JIGGLE.seconds
    ? JIGGLE.by *
      (1 - ready / JIGGLE.seconds) *
      Math.sin(2 * Math.PI * JIGGLE.often * ready)
    : 0

/** The steam and smoke over it. Its color is mixed in the one that is given. */
export const puffsOver = (
  { burns, ready, burnt }: Cooks,
  color: Color,
): Omit<Puffing, "seconds"> => {
  const smokes = smoothstep(burns, 0.35, 0.8)
  const steams =
    ready < 0
      ? 0
      : lerp(1, PUFF.after, smoothstep(ready, 0.3 * PUFF.seconds, PUFF.seconds))
  const burnsOn = smoothstep(burnt, -1.5, 2)
  return {
    thick: Math.max(steams * (1 - smokes), lerp(0.45, 0.95, burnsOn) * smokes),
    color: color
      .copy(STEAM)
      .lerp(SMOKE.thin, smoothstep(burns, 0.3, 0.5))
      .lerp(SMOKE.dark, burnsOn),
  }
}
