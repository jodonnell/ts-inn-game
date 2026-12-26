/** Which player a window plays: the first runs the rules, the second doesn't. */
export type Seat = 1 | 2

/** How long to wait for a window that reloads to let go of its seat. */
const PATIENCE_MS = 1000

/**
 * Takes a seat for this window, until it closes or calls the function this
 * resolves with. That is null if another window has the seat.
 *
 * Browsers have locks only on https and localhost. Without them, every window
 * gets the seat it asks for, and the newest window 2 replaces the one before.
 */
export const claimSeat = (
  seat: Seat,
  locks: LockManager | undefined = navigator.locks,
): Promise<(() => void) | null> => {
  if (!locks) return Promise.resolve(() => {})
  return new Promise((resolve) => {
    const patience = new AbortController()
    const timer = setTimeout(() => patience.abort(), PATIENCE_MS)
    const hold = () => {
      clearTimeout(timer)
      return new Promise<void>((giveBack) => resolve(giveBack))
    }
    locks
      .request(`inn-game/seat-${seat}`, { signal: patience.signal }, hold)
      .catch(() => resolve(null))
  })
}
