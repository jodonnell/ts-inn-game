import { clockAt, playStepAt } from "@/src/sim/clock"
import type { Moment } from "@/src/shared/net/messages"
import type { Words } from "./words"

/** The day and the time in a saved game. */
export const When = ({
  words,
  state,
}: Readonly<{ words: Words; state: Moment }>) => {
  const clock = clockAt(playStepAt(state))
  return (
    <small>
      {words.date(clock)} <time>{words.time(clock)}</time>
    </small>
  )
}
