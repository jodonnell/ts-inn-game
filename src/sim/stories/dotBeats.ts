import type { StoryBeat } from "./story"
import { beatOf } from "./deeds"
import { CROWDS, hasRooms } from "./suits"
import { enter } from "./cast"
import { wasHelped } from "./dotSoFar"
import { comeIn } from "./visits"

/*
 * The four beats of Dot Marsh, who drives the only taxi: see dot.ts.
 */

const HOUR = 60

export const DOT_BEATS: readonly StoryBeat[] = [
  {
    ...{ id: "dot-1", story: "dot" },
    // She asks about the man in the hat, if there was one.
    begins: ({ state, config }) => {
      const hat = beatOf(state, "affair-1")
      return hat ? hat.day + 1 : config.stories.dot.fromDay
    },
    comes: { from: 9 * HOUR, to: 10 * HOUR },
    start: (world, state) => enter(world, state, "dot"),
    tryOut: { past: { "dot-1": [["affair-1"]] } },
  },
  {
    ...{ id: "dot-2", story: "dot", after: { beat: "dot-1", days: 4 } },
    // Before most guests check out
    comes: { from: 7 * HOUR, to: 8 * HOUR },
    start: (world, state) => enter(world, state, "dot"),
    tryOut: { past: { "dot-2": [["dot-1"]] } },
  },
  {
    ...{ id: "dot-3", story: "dot", notWith: CROWDS, needs: hasRooms(1) },
    after: { beat: "dot-2", days: 4 },
    // She is gone for a week if nobody has helped her.
    only: ({ state, day, config }) =>
      wasHelped(state) ||
      day > (beatOf(state, "dot-2")?.day ?? day) + config.stories.dot.goneFor,
    comes: { from: 14 * HOUR, to: 16 * HOUR },
    start: (world, state, config) =>
      comeIn(
        ...([world, enter(world, state, "dot")] as const),
        wasHelped(state) ? "dotsFare" : "dotsOther",
        config,
      ),
    tryOut: {
      past: {
        "dot-3-helped": [["dot-1"], ["dot-2", "lent"]],
        "dot-3-alone": [["dot-1"], ["dot-2"]],
      },
    },
  },
  {
    ...{ id: "dot-4", story: "dot", notWith: CROWDS, needs: hasRooms(1) },
    after: { beat: "dot-3", days: 5 },
    comes: { from: 15 * HOUR, to: 17 * HOUR },
    start: (world, state, config) => comeIn(world, state, "dotGuest", config),
    tryOut: {
      past: {
        "dot-4-helped": [["dot-1"], ["dot-2", "lent"], ["dot-3"]],
        "dot-4-alone": [["dot-1"], ["dot-2"], ["dot-3"]],
      },
    },
  },
]
