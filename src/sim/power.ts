import type { GameState, Power } from "./state"
import type { Strike } from "./storm"

/*
 * The electricity of the inn. Lightning can put it out, and it stays so until somebody has
 * seen to the fuse box: a job like any other. What happens meanwhile is in outage.ts.
 *
 * When it goes out is up to who calls `cutPower`. Nothing does so by itself.
 */

/** So many steps after its lightning one hears its thunder. */
const THUNDER_AFTER = 12

/** The id of the job that the fuse box is. */
export const FUSES = "fuses"

const isOut = (power: Power | null): power is Extract<Power, { out: number }> =>
  power !== null && "out" in power

/** Whether the power is out now. */
export const isPowerOut = ({ power }: Pick<GameState, "power">): boolean =>
  isOut(power)

/** The step since whose state the power is out, or nothing if it is on. */
export const cutSince = (power: Power | null): number | undefined =>
  isOut(power) ? power.out : undefined

/**
 * The lightning that has put the power out, right outside: each brings its own, as when it
 * goes out is not up to the storm.
 */
export const cutStrikes = ({
  power,
  playFrom,
}: Pick<GameState, "power" | "playFrom">): readonly Strike[] => {
  const since = cutSince(power)
  return since === undefined
    ? []
    : [{ step: since - (playFrom ?? 0), thunderAfter: THUNDER_AFTER }]
}

/** How many steps of work the fuse box has had, while the power is out. */
export const workOnFuses = ({ power }: Pick<GameState, "power">): number =>
  isOut(power) ? power.work : 0

/** The same state, but with the power out from now on. Out already, it stays as it is. */
export const cutPower = <T extends Pick<GameState, "step" | "power">>(
  state: T,
): T =>
  isPowerOut(state) ? state : { ...state, power: { out: state.step, work: 0 } }
