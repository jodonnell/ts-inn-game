import type { NamedId } from "./config"
import type { LineId } from "./dialogue"
import { STORY_OWN_LINES } from "./stories/ownLines"
import type { Guest } from "./state"

/*
 * Guests with a name and a face of their own. Each is a guest like all others, who comes
 * in for a story: see stories/visits.ts.
 * What they are like is in config/named.ts, and what they say in place of others here.
 */

/** Theirs for a line, by the one that anybody else would say. */
const OWN_LINES: Readonly<Record<NamedId, Partial<Record<LineId, LineId>>>> =
  STORY_OWN_LINES

/** What one with a name says in place of a line, if they have their own for it. */
export const ownLineOf = (
  { named }: Pick<Guest, "named">,
  line: LineId,
): LineId | undefined => named && OWN_LINES[named][line]
