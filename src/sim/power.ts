import type { GameState, Power } from "./state"
import type { Rect, World } from "./world"

/*
 * The electricity of the inn. Lightning can put it out, and it stays so until somebody has
 * seen to the fuse box: a job like any other. What happens meanwhile is in outage.ts.
 *
 * When it goes out is up to who calls `cutPower`: see firstDay.ts and weather.ts.
 */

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

/** How many steps of work the fuse box has had, while the power is out. */
export const workOnFuses = ({ power }: Pick<GameState, "power">): number =>
  isOut(power) ? power.work : 0

/** Whether it is out because somebody has pulled the fuses. */
export const isPulled = ({ power }: Pick<GameState, "power">): boolean =>
  isOut(power) && power.byHand === true

/** The same state, but with the power out from now on. Out already, it stays as it is. */
export const cutPower = <T extends Pick<GameState, "step" | "power">>(
  state: T,
  isByHand = false,
): T =>
  isPowerOut(state)
    ? state
    : {
        ...state,
        power: {
          ...{ out: state.step, work: 0 },
          ...(isByHand && { byHand: true as const }),
        },
      }

/** Whether it is out as there is nothing left to make it from: then no fuse is to blame. */
export const isOutOfFuel = ({ power }: Pick<GameState, "power">): boolean =>
  isOut(power) && power.noFuel === true

/** The same state, but with nothing left to make any from. It may have been out before. */
export const runDry = <T extends Pick<GameState, "step" | "power">>(
  state: T,
): T =>
  isOutOfFuel(state)
    ? state
    : {
        ...state,
        power: {
          ...{ out: cutSince(state.power) ?? state.step, work: 0 },
          noFuel: true,
        },
      }

/** Where the generator is that it comes from, if the inn has one. */
export const generatorIn = ({
  rooms,
}: Pick<World, "rooms">): Readonly<{ room: string; area: Rect }> | null => {
  for (const [room, { furniture }] of Object.entries(rooms)) {
    const area = furniture.find(({ kind }) => kind === "generator")
    if (area) return { room, area }
  }
  return null
}
