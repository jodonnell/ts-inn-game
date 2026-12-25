import { DIALOGUE, type LineId } from "@/src/sim/dialogue"
import type { Told } from "@/src/sim/talking"

/** What is only so for others than a new guest who hasn't booked, or without Room 5. */
const OTHERS: readonly unknown[] = ["hasRoom", "mustStay", "hasBooked"]

/** A line, with every choice there can be on it for a new guest while Room 5 is free. */
export const told = (line: LineId): Told => ({
  line,
  choices: DIALOGUE[line].choices
    .filter(({ when }) => !OTHERS.includes(when))
    .map(({ id }) => id),
})
