/*
 * How well each part of a room is kept. What draws the inn asks only here, so this is
 * all there is to change for something that players buy to make a part good.
 */

export const PARTS = ["cobwebs", "floor", "walls", "furniture"] as const
export type Part = (typeof PARTS)[number]
export type Condition = "worn" | "good"
export type RoomCondition = Readonly<Record<Part, Condition>>

const all = (condition: Condition): RoomCondition => ({
  cobwebs: condition,
  floor: condition,
  walls: condition,
  furniture: condition,
})
export const WORN = all("worn")
export const GOOD = all("good")

/** What is built anew for the inn, rather than as run down as all else. */
const NEW: readonly string[] = ["bar"]

/** How a room is kept, by its name: the whole inn is run down for now, but for that. */
export const conditionOf = (room: string): RoomCondition =>
  NEW.includes(room) ? GOOD : WORN
