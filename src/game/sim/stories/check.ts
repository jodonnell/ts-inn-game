import {
  isDay,
  keyOf,
  maybe,
  recordOf,
  setOf,
  whole,
  where,
  type Is,
} from "@/src/shared/sim/is"
import { STORIES, STORY_IDS } from "./residents"
import type { KeepsakeId, Stories, Telling } from "./state"

/* Whether data from a friend's window is a state of the stories. */

const isTelling = recordOf<Telling>({
  step: whole(0, 100),
  does: keyOf<Telling["does"]>({
    ...{ rests: 0, asks: 0, waits: 0, left: 0, answers: 0, late: 0 },
  }),
  since: isDay,
})

export const areStories: Is<Stories> = where(
  recordOf<Stories>({
    last: maybe(isDay),
    residents: recordOf<Stories["residents"]>({
      ...{ ambrose: maybe(isTelling), basil: maybe(isTelling) },
    }),
    made: setOf(
      keyOf<KeepsakeId>({
        ...{ sign: 0, lid: 0, ticket: 0, starter: 0, butter: 0, note: 0 },
      }),
    ),
  }),
  // Once all of one is over there is nothing left to be at.
  ({ residents }) =>
    STORY_IDS.every((id) => {
      const { step = 0, does } = residents[id] ?? {}
      const many = STORIES[id].steps.length
      return step < many || (step === many && does === "rests")
    }),
)
