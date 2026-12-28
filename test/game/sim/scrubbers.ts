import type { WholeState } from "@/src/game/sim/state"

/** With so many steps done of those that the scrubber is made better by, up to all three. */
export const withSteps = (state: WholeState, many: number): WholeState => {
  const { scrubber: _, ...others } = state.projects ?? {}
  void _
  return {
    ...state,
    projects: {
      ...others,
      ...(many < 3 && { scrubber: { stage: many, work: 0 } }),
    },
  }
}
