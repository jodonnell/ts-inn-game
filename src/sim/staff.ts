import type { GameState } from "./state"

/** Whoever works for the inn and is there now: Sally, Lyle, and those who clean a wing. */
export const staffIn = ({
  maid,
  handyman,
  cleaners = {},
}: Pick<GameState, "maid" | "handyman" | "cleaners">) =>
  [
    ...[maid.here, handyman?.here],
    ...Object.values(cleaners).map(({ here }) => here),
  ].filter((here) => here !== undefined)
