import type { Guest } from "./state"

/**
 * The walk-in of the opening, who rings the bell as the game begins. The story
 * needs them: they never leave by themselves, and ring until somebody comes.
 */
export const FIRST_GUEST = "soaked-guest"

/** Whether this is the first guest, still waiting at the desk for a room. */
export const isFirstWaiting = ({ id, plan }: Pick<Guest, "id" | "plan">) =>
  id === FIRST_GUEST && plan === "wait"
