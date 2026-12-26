const isSameList = (old: readonly unknown[], next: readonly unknown[]) => {
  if (old.length !== next.length) return false
  for (let i = 0; i < next.length; i += 1) if (old[i] !== next[i]) return false
  return true
}

/** The new list or record, or the old one if everything in it is the same. */
export const shared = <T extends object>(old: T, next: T): T => {
  if (old === next) return old
  if (Array.isArray(next))
    return isSameList(old as T & unknown[], next) ? old : next
  // By their keys alone, as nearly every rule asks this in each step
  const keys = Object.keys(next) as (keyof T)[]
  return keys.length === Object.keys(old).length &&
    keys.every((key) => Object.hasOwn(old, key) && old[key] === next[key])
    ? old
    : next
}

/** All of it with these changes, or the same if it is so already: most rules change nothing. */
export const withChanges = <T extends object>(
  all: T,
  changes: Partial<T>,
): T => {
  if (changes === all) return all
  for (const key in changes)
    if (changes[key] !== all[key]) return { ...all, ...changes }
  return all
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
