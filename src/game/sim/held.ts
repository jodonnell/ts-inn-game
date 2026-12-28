import { heldByEvents } from "./events/state"
import type { Town } from "./state"

/** Guests who only do what the town has them do, by their ids. */
export const heldIn = ({
  patient,
  teller,
  events,
}: Town): readonly string[] => [
  ...(patient.thanked ? [] : [patient.id]),
  ...(teller === undefined ? [] : [teller]),
  ...heldByEvents(events),
]
