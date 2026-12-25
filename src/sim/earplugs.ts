import { MINUTES_PER_DAY } from "./clock"
import type { Config } from "./config"
import type { GameState } from "./state"

/*
 * Once the inn has bought earplugs, there are some by each bed, and guests sleep with them
 * in at night. What would wake them does so half as often. But some don't hear their own
 * alarm either: who works stays in then, and who checks out does so once they have slept
 * enough. See waking.ts, singing.ts, racket.ts, washerNoise.ts, hiccups.ts, choir.ts and alarms.ts,
 * which ask here.
 */

type Owned = Pick<GameState, "innOwns">

const isNightTime = (now: number, { innShop }: Config): boolean => {
  const { from, until } = innShop.earplugs.night
  const minute = now % MINUTES_PER_DAY
  return minute >= from || minute < until
}

/** How likely something is to wake a guest at this time, that does so in so many percent. */
export const hearsAtNight = (
  { innOwns }: Owned,
  percent: number,
  /** In minutes since the game's first midnight. */
  now: number,
  config: Config,
): number =>
  innOwns.includes("earplugs") && isNightTime(now, config)
    ? (percent * config.innShop.earplugs.percent) / 100
    : percent

/** How likely who sleeps is to miss their alarm, in percent. */
export const missesAlarm = ({ innOwns }: Owned, { innShop }: Config): number =>
  innOwns.includes("earplugs") ? innShop.earplugs.missesAlarm : 0
