/*
 * The host's game is found under a short code, which players can read out to
 * each other. Who knows the code can join, so it is never logged.
 */

import { CHARACTERS, TOKEN_LENGTH } from "@/src/shared/sim/token"

export { isToken } from "@/src/shared/sim/token"

const CODE_LENGTH = 6

/** The longest text read as a code, with its spaces and dashes. */
const MAX_TYPED_LENGTH = 64

/** Fills the bytes at random. It works on pages without https too. */
type Fill = (bytes: Uint8Array<ArrayBuffer>) => unknown
const fillAtRandom: Fill = (bytes) => crypto.getRandomValues(bytes)

/** Random characters, each as likely as any other. */
const randomText = (length: number, fill = fillAtRandom) => {
  // Bytes from here on would make the first few characters more likely.
  const limit = 256 - (256 % CHARACTERS.length)
  let text = ""
  while (text.length < length) {
    const bytes = new Uint8Array(length)
    fill(bytes)
    for (const byte of bytes)
      if (byte < limit) text += CHARACTERS[byte % CHARACTERS.length]
  }
  return text.slice(0, length)
}

/** Makes up the code of a new room. */
export const createCode = (fill?: Fill): string => randomText(CODE_LENGTH, fill)

/** The code a person typed, in any case, or null if it can't be one. */
export const readCode = (typed: string): string | null => {
  if (typed.length > MAX_TYPED_LENGTH) return null
  const code = typed.replace(/[\s-]/g, "").toUpperCase()
  const isCode =
    code.length === CODE_LENGTH &&
    [...code].every((character) => CHARACTERS.includes(character))
  return isCode ? code : null
}

/** The id under which the host of a room is found. */
export const peerIdOf = (code: string) => `inn-game-${code}`

/** Something only its owner knows, to be known by again. Never show or log it. */
export const createToken = () => randomText(TOKEN_LENGTH)

/** An id for somebody who joins, which nobody has to find. */
export const createGuestId = () => peerIdOf(randomText(TOKEN_LENGTH))

/** The address that leads a friend to a room, from the address of this page. */
export const inviteLink = (page: string, code: string): string => {
  const link = new URL(page)
  // The page alone is another game: see newGame.ts. The code is taken out of the link once it is used.
  link.search = "?new"
  // What comes after # is never sent to the web server, so it can't log it.
  link.hash = `room=${code}`
  return link.href
}

/** The code in an invite link, or null if it holds none. */
export const codeInLink = (link: string): string | null => {
  try {
    const values = new URLSearchParams(new URL(link).hash.slice(1))
    return readCode(values.get("room") ?? "")
  } catch {
    return null
  }
}
