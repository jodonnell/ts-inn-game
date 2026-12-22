import { stepsIn } from "./clock"
import type { Config } from "./config"
import type { Guest } from "./state"

/*
 * What a leak costs the guest whose room it is in, and what they were promised
 * about it: to fix it right away, which pleases them if it is so, or shortly,
 * which gives more time. A promise is the inn's, whoever gave it and whoever
 * keeps it.
 */

type Leaking = Pick<Guest, "leaked" | "promised" | "helpedAt">

/** How many of the times at which it costs them a star have come. */
const costsBy = (
  leaked: number,
  { costsAfter, costsMoreAfter }: Config["leak"]["promises"]["shortly"],
  config: Config,
) =>
  [costsAfter, costsMoreAfter].filter(
    (minutes) => leaked >= stepsIn(minutes, config),
  ).length

/**
 * How many times over the leak costs them something by now. What it had before
 * the promise stays, and from then on it goes by that.
 */
export const leakCostsOf = (
  { leaked, promised }: Leaking,
  config: Config,
): number => {
  if (leaked === undefined) return 0
  if (!promised) return costsBy(leaked, config.leak, config)
  const { fix, at } = promised
  return Math.max(
    costsBy(at, config.leak, config),
    costsBy(leaked - at, config.leak.promises[fix], config),
  )
}

/** How many steps of leaking are counted: until it costs them no more. */
export const mostLeaked = (
  promised: Guest["promised"],
  config: Config,
): number =>
  promised
    ? promised.at +
      stepsIn(config.leak.promises[promised.fix].costsMoreAfter, config)
    : stepsIn(config.leak.costsMoreAfter, config)

/** From how many steps of leaking on a promise is broken. */
export const brokenFrom = (
  { fix, at }: NonNullable<Guest["promised"]>,
  config: Config,
): number => at + stepsIn(config.leak.promises[fix].costsAfter, config)

/** Whether it was fixed right away, as they were promised. */
export const isFixedAtOnce = (
  { leaked = 0, promised, helpedAt }: Leaking,
  config: Config,
): boolean =>
  helpedAt !== undefined &&
  promised?.fix === "rightAway" &&
  leaked - promised.at <= stepsIn(config.leak.atOnceMinutes, config)
