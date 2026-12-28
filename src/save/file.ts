import { readSaveCode, type ReadCode } from "./code"
import { LONGEST_SAVE, type StateOf } from "./format"

/**
 * The game in a file, which holds the same text as a code. It can be any file, so it goes
 * through the same checks, and one that is far too big isn't opened at all.
 */
export const readSaveFile = async (
  file: Pick<Blob, "size" | "text">,
  stateOf?: StateOf,
): Promise<ReadCode> => {
  const notACode = { ok: false, problem: "notACode" } as const
  if (file.size > LONGEST_SAVE) return notACode
  try {
    return await readSaveCode(await file.text(), stateOf)
  } catch {
    // It is a folder, or it isn't there any more.
    return notACode
  }
}
