import { ostranderDay } from "./sim/ostranderDay"
import type { createGame } from "./sim/state"

/** Days on which something happens, to try it out, by what the address calls it. */
const DAYS: Readonly<Record<string, typeof createGame>> = {
  ostranders: ostranderDay,
}

/** The day asked for with `?event=`, if there is one. The game that is out has none. */
export const eventDay = (event: string | null) =>
  import.meta.env.MODE === "production" || event === null
    ? undefined
    : DAYS[event]
