import type { Weather } from "./weather"

/** What the state of any game has, for it to be run, shown and sent. */
export type AnyState = Readonly<{
  /** Counts the steps, from 0. */
  step: number
  /**
   * How often that has begun at 0 again, as it does once an opening is over. It is missing
   * until then: see `isFurther`.
   */
  begunAnew?: number
  players: readonly Readonly<{ id: string }>[]
  /** That of all there is, inside and out, where the game has any: see weather.ts. */
  weather?: Weather
}>

/** How far a game is, which gives the time in the inn too. */
export type Moment = Pick<AnyState, "step" | "begunAnew">

export const momentOf = ({ step, begunAnew }: Moment): Moment => ({
  step,
  ...(begunAnew !== undefined && { begunAnew }),
})

/** Whether one state of a game comes after another of the same one. */
export const isFurther = (one: Moment, other: Moment): boolean => {
  const more = (one.begunAnew ?? 0) - (other.begunAnew ?? 0)
  return more === 0 ? one.step > other.step : more > 0
}

/**
 * The state after a step, which knows if its steps have begun at 0 again. One that says so itself
 * by a higher count keeps that.
 */
export const countedOn = <State extends Moment>(
  was: Moment,
  next: State,
): State =>
  (next.begunAnew ?? 0) > (was.begunAnew ?? 0) ||
  (next.step > was.step && next.begunAnew === was.begunAnew)
    ? next
    : {
        ...next,
        begunAnew: (was.begunAnew ?? 0) + Number(next.step <= was.step),
      }
