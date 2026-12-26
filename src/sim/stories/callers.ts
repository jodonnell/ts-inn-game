import type { StoryLineId } from "./lines"

/*
 * Who phones the desk in a story: each has an id by the line that they begin with. No guest
 * has one like it. What becomes of their calls is in calls.ts.
 */

const PREFIX = "caller-"

export const callerIdOf = (line: StoryLineId): string => `${PREFIX}${line}`

export const isStoryCaller = (id: string): boolean => id.startsWith(PREFIX)

/** What such a caller begins with. */
export const openingOf = (id: string): StoryLineId =>
  id.slice(PREFIX.length) as StoryLineId
