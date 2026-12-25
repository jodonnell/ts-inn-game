import type { Guest } from "./state"

/** Whether a guest was to check out, and stays in their room instead: see wontLeave.ts. */
export const isHoldingOut = ({
  wontLeave,
}: Pick<Guest, "wontLeave">): boolean =>
  wontLeave === "digsIn" || wontLeave === "holdsOut"
