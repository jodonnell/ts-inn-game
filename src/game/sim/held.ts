import { heldByEvents } from "./events/state"
import type { Town } from "./state"

/** Guests who only do what the town has them do, by their ids. */
export const heldIn = ({
  patient,
  teller,
  talks,
  events,
}: Pick<
  Town,
  "patient" | "teller" | "talks" | "events"
>): readonly string[] => [
  ...(!patient || patient.thanked ? [] : [patient.id]),
  ...(teller === undefined ? [] : [teller]),
  // Who is about to leave hears themselves out first.
  ...Object.values(talks).flatMap(({ who, line }) =>
    line === "leaverTells" ? [who] : [],
  ),
  ...heldByEvents(events),
]
