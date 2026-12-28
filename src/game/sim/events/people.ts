import type { Guest } from "@/src/sim/state"
import { AS_GUEST } from "@/src/sim/townSeen"
import type { EventsNow } from "./state"

/* Whom an event brings, for who draws them: as guests, though the inn knows nothing of them. */

export const walkersOf = ({
  noMask,
  twoGroups,
  visit,
}: EventsNow = {}): readonly Guest[] =>
  [noMask, ...(twoGroups?.ones ?? []), ...(visit?.ones ?? [])].flatMap(
    (who) => {
      if (!who) return []
      const { id, look, place, through } = who
      return [
        {
          ...{
            ...AS_GUEST,
            id,
            look,
            place,
            room: null,
            plan: "leave" as const,
          },
          tired: { ...AS_GUEST.tired, isFalling: false },
          ...(through && { through }),
        },
      ]
    },
  )
