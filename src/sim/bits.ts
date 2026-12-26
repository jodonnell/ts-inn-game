/*
 * Work that takes too long for one picture is written as a generator that stops now and then,
 * for whoever needs it later on to do it bit by bit.
 */

/** Does all of it now, for whoever needs it at once. */
export const atOnce = <T>(work: Generator<unknown, T>): T => {
  let step = work.next()
  while (!step.done) step = work.next()
  return step.value
}
