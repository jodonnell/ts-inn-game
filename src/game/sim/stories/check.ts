import {
  isDay,
  isId,
  isStep,
  isTrue,
  keyOf,
  maybe,
  recordOf,
  setOf,
  whole,
  where,
  type Is,
} from "@/src/shared/sim/is"
import { STORIES, STORY_IDS, stepOf } from "./residents"
import { REGULAR } from "./regulars"
import type { KeepsakeId, Regular, Stories, Telling } from "./state"

/* Whether data from a friend's window is a state of the stories. */

const isTelling = recordOf<Telling>({
  step: whole(0, 100),
  does: keyOf<Telling["does"]>({
    ...{ rests: 0, asks: 0, waits: 0, left: 0, answers: 0, late: 0 },
  }),
  since: isDay,
})

const isRegular = where(
  recordOf<Regular>({
    visits: whole(0, REGULAR.visits),
    does: keyOf<Regular["does"]>({ away: 0, here: 0 }),
    day: isDay,
    last: maybe(keyOf<NonNullable<Regular["last"]>>({ well: 0, badly: 0 })),
    ...{ wasFull: maybe(isTrue), hasRoom: maybe(isTrue) },
    ...{ guest: maybe(isId), waits: maybe(isStep) },
    got: maybe(keyOf<NonNullable<Regular["got"]>>({ yes: 0, no: 0 })),
    heard: maybe(
      setOf(
        keyOf<NonNullable<Regular["heard"]>[number]>({
          ...{ Hello: 0, Chat: 0, Bye: 0 },
        }),
      ),
    ),
  }),
  ({ visits, does, guest }) =>
    (does === "here") === (guest !== undefined) &&
    !(does === "here" && visits === REGULAR.visits),
)

export const areStories: Is<Stories> = where(
  recordOf<Stories>({
    last: maybe(isDay),
    residents: recordOf<Stories["residents"]>({
      ...{ ambrose: maybe(isTelling), basil: maybe(isTelling) },
    }),
    regulars: maybe(
      recordOf<NonNullable<Stories["regulars"]>>({
        ...{ silas: maybe(isRegular), kevin: maybe(isRegular) },
        ...{ judith: maybe(isRegular), hugo: maybe(isRegular) },
        stanley: maybe(isRegular),
      }),
    ),
    made: setOf(
      keyOf<KeepsakeId>({
        ...{ sign: 0, lid: 0, ticket: 0, starter: 0, butter: 0, note: 0 },
        ...{ lighthouse: 0, clock: 0, cutting: 0, nightLight: 0 },
        photograph: 0,
      }),
    ),
  }),
  // Once all of one is over there is nothing left to be at.
  ({ residents }) =>
    STORY_IDS.every((id) => {
      const { step = 0, does } = residents[id] ?? {}
      const many = STORIES[id].steps.length
      // Only what is taken somewhere is answered later.
      if (does === "left" && stepOf(id, step)?.does !== "carry") return false
      return step < many || (step === many && does === "rests")
    }),
)
