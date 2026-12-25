import type { TimeRange } from "@/src/sim/config"

/*
 * How well somebody plays, for a player who plays by rules: see player.ts. All of it is
 * guessed, and none of it measured from people. Steps are 20 to a second.
 */

export type LevelId = "attentive" | "average" | "careless"

export type Level = Readonly<{
  /** How many steps they take to act on what they see, and to think of what to do next. */
  reacts: number
  thinks: TimeRange
  /** When they run: whenever it is far, only if somebody waits for them, or never. */
  runs: "often" | "inHaste" | "never"
  /** How often, in percent, they shut a guest's door behind them, and go to a phone that rings. */
  shutsDoors: number
  takesCalls: number
  /** Whether they make up the rooms of guests who are only out. */
  makesUpForGuests: boolean
  /** Whether they see to what guests don't pay for at once: mud and laundry. */
  tidies: boolean
  /**
   * Where they sweep cobwebs and repair floorboards. Who does so everywhere begins with the
   * room that they make up, while no guest is in it or waits for it, and others with nothing else to do.
   */
  mends: "everywhere" | "guestRooms" | "nowhere"
  /** Until when they make new coffee, in minutes after midnight, once the machine is empty. */
  coffeeUntil: number
  /** Whether they have guests choose, who like that. */
  letsChoose: boolean
  /** When they go to bed at the latest, in minutes after midnight, with work left to do. */
  bedBy: number
}>

const HOUR = 60

export const LEVELS: Readonly<Record<LevelId, Level>> = {
  attentive: {
    ...{ reacts: 5, thinks: { from: 5, to: 20 }, runs: "often" },
    ...{ shutsDoors: 100, takesCalls: 100, makesUpForGuests: true },
    ...{ tidies: true, mends: "everywhere", coffeeUntil: 17 * HOUR },
    ...{ letsChoose: true, bedBy: 23 * HOUR },
  },
  average: {
    ...{ reacts: 8, thinks: { from: 20, to: 80 }, runs: "inHaste" },
    ...{ shutsDoors: 90, takesCalls: 90, makesUpForGuests: true },
    ...{ tidies: true, mends: "guestRooms", coffeeUntil: 14 * HOUR },
    ...{ letsChoose: false, bedBy: 21 * HOUR },
  },
  careless: {
    ...{ reacts: 12, thinks: { from: 60, to: 200 }, runs: "never" },
    ...{ shutsDoors: 60, takesCalls: 60, makesUpForGuests: false },
    ...{ tidies: false, mends: "nowhere", coffeeUntil: 10 * HOUR },
    ...{ letsChoose: false, bedBy: 20 * HOUR },
  },
}
