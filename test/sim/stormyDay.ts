import type { Config } from "@/src/sim/config"
import type { GameState, Guest } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { EAGER, morning, untilSo } from "./downstairs"
import { ALL_REPAIRED, DAY, HOUR, NOBODY_COMES, PILE_UP_OVER } from "./saturday"

/*
 * A day on which it storms and nobody goes out, see stormIn.ts: with guests who are up in
 * their rooms.
 */

export const STORMY = 2
/** 9 AM on it. */
export const NINE = STORMY * DAY + 9 * HOUR
export const STORM = {
  from: STORMY * DAY + 7 * HOUR,
  until: STORMY * DAY + 18 * HOUR,
}

type Start = Readonly<{
  minutes?: number
  rooms?: readonly string[]
  change?: Partial<Guest>
  /** When people come in for shelter. */
  due?: readonly number[]
  players?: Readonly<Record<string, Place>>
}>

export const stormyMorning = ({
  minutes = NINE,
  change,
  due = [],
  ...others
}: Start = {}): GameState => ({
  ...morning({
    ...{ ...others, minutes },
    change: { decided: STORMY, walked: undefined, ...change },
  }),
  ...{ ...ALL_REPAIRED, ...PILE_UP_OVER, ...NOBODY_COMES },
  troubles: { random: 1, day: STORMY, due: [], seen: [] },
  stormIn: { ...STORM, random: 1, due },
})

/** Every state from one until something is so, on a day like that. */
export const untilStormy = (
  start: GameState,
  isSo: (state: GameState) => boolean,
  most = 12 * HOUR,
  config: Config = EAGER,
) => untilSo(start, isSo, config, most)
