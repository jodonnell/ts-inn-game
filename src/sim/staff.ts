import type { GameState } from "./state"

/** Whoever works for the inn and is there now: Sally, Lyle, the chef, and those who clean a wing. */
export const staffIn = ({
  maid,
  handyman,
  cleaners = {},
  chef,
}: Pick<GameState, "maid" | "handyman" | "cleaners" | "chef">) =>
  [
    ...[maid.here, handyman?.here, chef?.here],
    ...Object.values(cleaners).map(({ here }) => here),
  ].filter((here) => here !== undefined)
