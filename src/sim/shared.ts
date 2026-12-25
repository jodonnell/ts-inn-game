/** The new list or record, or the old one if everything in it is the same. */
export const shared = <T extends object>(old: T, next: T): T => {
  if (old === next) return old
  // By their keys alone, as nearly every rule asks this in each step
  const keys = Object.keys(next) as (keyof T)[]
  return keys.length === Object.keys(old).length &&
    keys.every((key) => Object.hasOwn(old, key) && old[key] === next[key])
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
