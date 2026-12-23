/*
 * How large each guest room is. What builds the inn asks only here, so this is all
 * there is to change for a room that is to be larger.
 */

/** A small one is narrower, and leaves the end of its plot empty. */
export type RoomSize = "small" | "large"

export const sizeOfRoom: (room: string) => RoomSize = () => "large"
