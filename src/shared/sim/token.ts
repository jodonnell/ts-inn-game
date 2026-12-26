/*
 * Ids that are made up at random, in src/shared/net/rooms.ts. The check of them is here
 * as saves need it too.
 */

/** Without 0 and O, or 1, I and L, which look alike. */
export const CHARACTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
export const TOKEN_LENGTH = 24

export const isToken = (value: unknown): value is string =>
  typeof value === "string" &&
  value.length === TOKEN_LENGTH &&
  [...value].every((character) => CHARACTERS.includes(character))
