/** The new list or record, or the old one if everything in it is the same. */
export const shared = <T extends object>(old: T, next: T): T => {
  const before = new Map<string, unknown>(Object.entries(old))
  const after = Object.entries(next)
  return after.length === before.size &&
    after.every(([key, value]) => before.get(key) === value)
    ? old
    : next
}

/** A list with another in the place of one that is in it. */
export const replaced = <T>(all: readonly T[], one: T, by: T): readonly T[] =>
  all.map((each) => (each === one ? by : each))

/** A list with the one of this id changed, of guests or of players. */
export const withChanged = <T extends Readonly<{ id: string }>>(
  all: readonly T[],
  id: string,
  change: (one: T) => T,
): readonly T[] => all.map((each) => (each.id === id ? change(each) : each))
