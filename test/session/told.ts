import { DIALOGUE, type LineId } from "@/src/sim/dialogue"
import type { Told } from "@/src/sim/talking"

/** A line, with every choice there can be on it for a new guest while Room 5 is free. */
export const told = (line: LineId): Told => ({
  line,
  choices: DIALOGUE[line].choices
    .filter(({ when }) => when !== "hasRoom" && when !== "mustStay")
    .map(({ id }) => id),
})
