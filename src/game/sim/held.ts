import { heldByEvents } from "./events/state"
import { TOLD_AT_DESK } from "@/src/outside/town/sim/lines"
import type { Town } from "./state"

/** Guests who only do what the town has them do, by their ids. */
export const heldIn = ({
  teller,
  talks,
  events,
}: Pick<Town, "teller" | "talks" | "events">): readonly string[] => [
  ...(teller === undefined ? [] : [teller]),
  // Who is about to leave hears themselves out first.
  ...Object.values(talks).flatMap(({ who, line }) =>
    TOLD_AT_DESK.includes(line) ? [who] : [],
  ),
  ...heldByEvents(events),
]
