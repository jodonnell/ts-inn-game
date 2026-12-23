import { DIALOGUE, type LineId } from "@/src/sim/dialogue"
import type { Told } from "@/src/sim/talking"

/** A line, with every choice there can be on it while Room 5 is free. */
export const told = (line: LineId): Told => ({
  line,
  choices: DIALOGUE[line].choices
    .filter(({ when }) => when !== "hasRoom")
    .map(({ id }) => id),
})
