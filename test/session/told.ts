import { DIALOGUE, type LineId } from "@/src/sim/dialogue"
import type { Told } from "@/src/sim/talking"

/** A line, with every choice there can be on it. */
export const told = (line: LineId): Told => ({
  line,
  choices: DIALOGUE[line].choices.map(({ id }) => id),
})
