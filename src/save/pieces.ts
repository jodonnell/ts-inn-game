import { SHORT, SHORTEST } from "./pieceList"

/*
 * A code has one character for each of the pieces of text that most lengthen it. Nothing gets
 * lost by it, whatever a save says: a piece that isn't in the list is only packed as it is. So
 * nothing new in the game needs anything here, and the list stays as it is.
 */

/** Each piece with its character, the longest first, as others may be part of it. */
const PIECES = [
  ...SHORTEST.map((long, i) => ({ long, short: String.fromCharCode(i) })),
  ...SHORT.map((long, i) => ({ long, short: String.fromCharCode(0x80 + i) })),
].toSorted((one, other) => other.long.length - one.long.length)

/** The same JSON without any character that stands for a piece, if somebody's name has one. */
const escaped = (save: string) =>
  save.replace(
    /[\u0080-\u07ff]/g,
    (character) =>
      `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  )

/** JSON with all pieces as their characters. */
export const shortened = (save: string): string =>
  PIECES.reduce(
    (text, { long, short }) => text.replaceAll(long, short),
    escaped(save),
  )

const LONG = new Map(PIECES.map(({ long, short }) => [short, long]))

/** And the JSON that such a text was made of. In one go, as the text may be one to choke on. */
export const lengthened = (text: string): string =>
  text.replace(
    // eslint-disable-next-line no-control-regex
    /[\0-\x1f\u0080-\u07ff]/g,
    (short) => LONG.get(short) ?? short,
  )
