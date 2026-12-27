import type { Guest } from "./state"

/**
 * A guest who goes from the desk, for their room or for good, with nothing more to ask
 * there.
 */
export const withoutAnswer = (guest: Guest): Guest => {
  const { answer: _, kept: __, promisedKey: ___, ...rest } = guest
  void [_, __, ___]
  return rest
}
