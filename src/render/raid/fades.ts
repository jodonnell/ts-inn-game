/** How long it takes to be seen, and to fade once nobody sees one, in seconds. */
const TAKES = { comes: 0.09, goes: 0.27 }

/** How much is to be seen of each, from 0 to 1: whoever leaves the cone isn't gone at once. */
export const createFades = () => {
  const all = new Map<string, number>()
  return {
    /** So many seconds after it was asked for them last. */
    show(id: string, isInSight: boolean, passed: number): number {
      const by = isInSight ? passed / TAKES.comes : -passed / TAKES.goes
      const shown = Math.min(1, Math.max(0, (all.get(id) ?? 0) + by))
      all.set(id, shown)
      return shown
    },
    /** Forgets all but these. */
    keep(ids: Readonly<Record<string, unknown>>) {
      for (const id of all.keys()) if (!(id in ids)) all.delete(id)
    },
  }
}
export type Fades = ReturnType<typeof createFades>
