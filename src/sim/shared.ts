/** The new list or record, or the old one if everything in it is the same. */
export const shared = <T extends object>(old: T, next: T): T => {
  const before = new Map<string, unknown>(Object.entries(old))
  const after = Object.entries(next)
  return after.length === before.size &&
    after.every(([key, value]) => before.get(key) === value)
    ? old
    : next
}
