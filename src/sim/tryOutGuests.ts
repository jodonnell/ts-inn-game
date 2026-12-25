import { MINUTES_PER_DAY } from "./clock"
import type { Guest } from "./state"

/** A guest who checks out on this day instead of theirs, for a game that tries something out. */
export const checkingOutOn = (guest: Guest, checksOut: number): Guest => {
  const { alarm } = guest
  const later = (checksOut - guest.checksOut) * MINUTES_PER_DAY
  return {
    ...{ ...guest, checksOut },
    ...(alarm !== undefined && { alarm: alarm + later }),
  }
}
